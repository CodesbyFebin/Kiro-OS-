import { randomUUID } from 'node:crypto';
import {
  bindingMatches,
  type ApprovalBinding,
  type ApprovalContext,
  type Capability,
} from '@kiro-os/shared-contracts';
import { hashParameters } from '../security/canonical-params';

export type AuthenticatedPrincipal =
  | { readonly type: 'user'; readonly id: string }
  | { readonly type: 'agent' | 'system' | 'runtime'; readonly id: string };

export interface IssueApprovalInput {
  readonly approvalId?: string;
  readonly workspaceId: string;
  readonly approver: AuthenticatedPrincipal;
  readonly capability: Capability;
  readonly params: Record<string, unknown>;
  readonly requestedAt: string;
  readonly expiresAt: string;
  readonly nonce?: string;
}

export interface ApprovalBindingStore {
  insert(binding: ApprovalBinding): Promise<void>;
  get(approvalId: string): Promise<ApprovalBinding | null>;
  /** Must atomically consume the nonce once, scoped to the approval record. */
  consume(binding: ApprovalBinding): Promise<boolean>;
}

/** Test/development-only store. Production must use a transactional durable store. */
export class InMemoryApprovalBindingStore implements ApprovalBindingStore {
  private readonly bindings = new Map<string, ApprovalBinding>();
  private readonly consumedNonces = new Set<string>();

  async insert(binding: ApprovalBinding): Promise<void> {
    if (this.bindings.has(binding.approvalId)) throw new Error('APPROVAL_ID_ALREADY_EXISTS');
    if ([...this.bindings.values()].some((stored) => stored.nonce === binding.nonce)) {
      throw new Error('APPROVAL_NONCE_ALREADY_EXISTS');
    }
    this.bindings.set(binding.approvalId, Object.freeze({ ...binding }));
  }

  async get(approvalId: string): Promise<ApprovalBinding | null> {
    return this.bindings.get(approvalId) ?? null;
  }

  async consume(binding: ApprovalBinding): Promise<boolean> {
    const stored = this.bindings.get(binding.approvalId);
    if (!stored || stored.nonce !== binding.nonce || stored.workspaceId !== binding.workspaceId
      || stored.principal !== binding.principal || stored.capability !== binding.capability
      || stored.paramsHash !== binding.paramsHash || this.consumedNonces.has(binding.nonce)) return false;
    // No await occurs between check and set: atomic for this in-process test adapter.
    this.consumedNonces.add(binding.nonce);
    return true;
  }
}

export class ApprovalAuthority {
  readonly #store: ApprovalBindingStore;

  constructor(store: ApprovalBindingStore) {
    this.#store = store;
  }

  /** Call only after the server has authenticated a human and recorded APPROVED. */
  async issue(input: IssueApprovalInput): Promise<string> {
    if (input.approver.type !== 'user') throw new Error('HUMAN_APPROVER_REQUIRED');
    if (!input.approver.id.trim() || !input.workspaceId.trim()) throw new Error('INVALID_APPROVAL_PRINCIPAL');
    if ((input.approvalId !== undefined && !input.approvalId.trim()) || (input.nonce !== undefined && !input.nonce.trim())) {
      throw new Error('INVALID_APPROVAL_ID_OR_NONCE');
    }
    const requestedAt = Date.parse(input.requestedAt);
    const expiresAt = Date.parse(input.expiresAt);
    if (!Number.isFinite(requestedAt) || !Number.isFinite(expiresAt) || expiresAt <= requestedAt) {
      throw new Error('INVALID_APPROVAL_WINDOW');
    }
    const binding: ApprovalBinding = {
      approvalId: input.approvalId ?? randomUUID(),
      workspaceId: input.workspaceId,
      principal: input.approver.id,
      principalType: 'user',
      capability: input.capability,
      paramsHash: hashParameters(input.params),
      requestedAt: new Date(requestedAt).toISOString(),
      expiresAt: new Date(expiresAt).toISOString(),
      nonce: input.nonce ?? randomUUID(),
    };
    await this.#store.insert(binding);
    return binding.approvalId;
  }

  /** Retrieves the server-side binding; callers cannot supply or alter the binding. */
  async authorizeAndConsume(input: {
    readonly approvalId: string;
    readonly workspaceId: string;
    readonly capability: Capability;
    readonly params: Record<string, unknown>;
    readonly now: string;
  }): Promise<boolean> {
    const binding = await this.#store.get(input.approvalId);
    if (!binding) return false;
    const context: ApprovalContext = {
      workspaceId: input.workspaceId,
      principal: binding.principal,
      principalType: 'user',
      capability: input.capability,
      paramsHash: hashParameters(input.params),
      now: input.now,
    };
    if (!bindingMatches(binding, context)) return false;
    return this.#store.consume(binding);
  }
}

export { bindingMatches, hashParameters, type ApprovalBinding, type ApprovalContext };

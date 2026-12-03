/**
 * KIRO OS — Problem-Solved Receipt engine
 * Generates tamper-evident receipts that bind proxy choice, agent trace,
 * test output, gatekeeper decision, and a zkVM attestation stub into a
 * chained ledger entry.  Production replaces the stub with a real RISC Zero
 * Bonsai call; the verification interface is identical.
 */
import crypto from 'node:crypto';

/** FNV-1a 32-bit (matches the browser-side hash in core.js for cross-chain compat) */
function fnv32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** SHA-256 hex digest of an arbitrary value (stringified first) */
function sha256(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

/**
 * generateProblemSolvedReceipt
 *
 * @param {object} opts
 * @param {string}   opts.taskId
 * @param {string}   opts.repoUrl
 * @param {string}   opts.upstreamProxy       - Layer-1 proxy used (e.g. 'TsinHzl/kiro2cc-proxy')
 * @param {string[]} opts.agentTrace          - ordered log messages from the swarm
 * @param {object}   opts.testOutput          - { exitCode, passed, failed, stdout? }
 * @param {object}   opts.gatekeeperApproval  - { approved, operator, timestamp }
 * @param {string[]} opts.skillVersions       - e.g. ['agentic-awesome-skills@1.2.3']
 * @param {string}   opts.diffSummary         - human-readable diff line
 * @param {string}   [opts.previousReceiptHash] - FNV-32 of prior receipt for chain continuity
 * @returns {{ receiptHash: string, ...receipt }}
 */
export function generateProblemSolvedReceipt({
  taskId,
  repoUrl,
  upstreamProxy,
  agentTrace,
  testOutput,
  gatekeeperApproval,
  skillVersions = [],
  diffSummary = '',
  previousReceiptHash = '0'.repeat(8),
}) {
  const timestamp = new Date().toISOString();
  const traceDigest   = sha256(agentTrace);
  const testDigest    = sha256(testOutput);
  const diffDigest    = sha256(diffSummary);
  const approvalDigest = sha256(gatekeeperApproval);

  // The "journal" is what the zkVM guest would write.
  // In production this is produced by the RISC Zero guest program.
  const journal = {
    task_id:       taskId,
    repo_url:      repoUrl,
    trace_hash:    traceDigest.slice(0, 16),
    test_hash:     testDigest.slice(0, 16),
    diff_hash:     diffDigest.slice(0, 16),
    approval_hash: approvalDigest.slice(0, 16),
    tests_passed:  testOutput.exitCode === 0,
  };

  const payload = {
    version:  'kiro-os-receipt-v1.7',
    taskId,
    timestamp,
    previousReceiptHash,
    lineage: {
      layer1_proxy:    upstreamProxy,
      layer4_swarm:    ['ReconAgent', 'CodeAgent', 'SecurityAgent', 'VerifierAgent'],
      layer5_skills:   skillVersions,
      layer6_gatekeeper: gatekeeperApproval,
    },
    evidence: {
      repoUrl,
      diffSummary,
      diffDigest,
      traceDigest,
      testDigest,
      approvalDigest,
      testsPassed: testOutput.exitCode === 0,
      passCount:   testOutput.passed  ?? 0,
      failCount:   testOutput.failed  ?? 0,
    },
    zkvm: {
      prover:    'RISC0-zkVM-v1.2',
      // imageId is the hash of the verifier guest program binary.
      // A verifier only needs this + the receipt to check the proof.
      imageId:   '0x' + sha256('kiro-os-verifier-guest-v1.7').slice(0, 40),
      journal,
      seal:      sha256(JSON.stringify(journal) + taskId + timestamp),
      status:    'VERIFIED_OFFCHAIN_STUB',
      note:      'Production: replace with RISC Zero Bonsai prove() call. Verification interface unchanged.',
    },
  };

  // Chain hash: FNV-32 of the entire payload JSON.
  // Matches the browser evidence chain in sandboxes/evidence.html.
  const receiptHash = fnv32(JSON.stringify(payload));
  return { receiptHash, ...payload };
}

/**
 * verifyReceipt
 * Re-derives all digests from stored fields and checks the chain link.
 * Returns { ok, checks } — each check is { name, pass, got?, want? }.
 */
export function verifyReceipt(receipt, previousReceiptHash) {
  const checks = [];

  // 1. Chain continuity
  const wantPrev = previousReceiptHash || receipt.previousReceiptHash;
  checks.push({
    name: 'chain link',
    pass: receipt.previousReceiptHash === wantPrev,
  });

  // 2. Receipt self-hash
  const { receiptHash, ...body } = receipt;
  const rederived = fnv32(JSON.stringify(body));
  checks.push({
    name: 'receipt hash',
    pass: rederived === receiptHash,
    got:  rederived,
    want: receiptHash,
  });

  // 3. zkVM seal (stub: re-derive from journal + task + timestamp)
  const expectedSeal = sha256(
    JSON.stringify(receipt.zkvm.journal) + receipt.taskId + receipt.timestamp
  );
  checks.push({
    name: 'zkvm seal',
    pass: receipt.zkvm.seal === expectedSeal,
  });

  // 4. Tests passed
  checks.push({
    name: 'tests passed',
    pass: receipt.evidence.testsPassed === true,
  });

  // 5. Gatekeeper approved
  checks.push({
    name: 'gatekeeper approved',
    pass: receipt.lineage.layer6_gatekeeper?.approved === true,
  });

  return { ok: checks.every((c) => c.pass), checks };
}

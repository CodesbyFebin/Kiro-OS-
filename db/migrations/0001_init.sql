-- Kiro OS Baseline v1.0: 18 metadata tables. PostgreSQL 16 target.
-- This schema is a starting contract, not a security-complete production model.
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE users (id uuid PRIMARY KEY, email citext UNIQUE NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE workspaces (id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE workspace_members (id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), user_id uuid NOT NULL REFERENCES users(id), role text NOT NULL, UNIQUE (workspace_id, user_id));
CREATE TABLE agents (id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), name text NOT NULL, role text NOT NULL, config jsonb NOT NULL);
CREATE TABLE harness_sessions (id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), harness_name text NOT NULL, harness_version text NOT NULL, protocol_version integer, transport text NOT NULL, capabilities jsonb NOT NULL, state text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE tasks (id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), spec_id text NOT NULL, state text NOT NULL, graph jsonb NOT NULL);
CREATE TABLE task_attempts (id uuid PRIMARY KEY, task_id uuid NOT NULL REFERENCES tasks(id), session_id uuid REFERENCES harness_sessions(id), state text NOT NULL, started_at timestamptz, ended_at timestamptz);
CREATE TABLE runtime_instances (id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), adapter text NOT NULL, runtime_id text NOT NULL, capability_matrix jsonb NOT NULL, state text NOT NULL);
CREATE TABLE tool_registry (id uuid PRIMARY KEY, name text NOT NULL, capability text NOT NULL, manifest jsonb NOT NULL, UNIQUE (name, capability));
CREATE TABLE tool_invocations (id uuid PRIMARY KEY, attempt_id uuid NOT NULL REFERENCES task_attempts(id), capability text NOT NULL, params_hash text NOT NULL, decision text NOT NULL, approval_id uuid, started_at timestamptz NOT NULL);
CREATE TABLE approval_requests (id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), attempt_id uuid NOT NULL REFERENCES task_attempts(id), capability text NOT NULL, params_hash text NOT NULL, principal uuid NOT NULL REFERENCES users(id), state text NOT NULL, nonce text NOT NULL UNIQUE, expires_at timestamptz NOT NULL);
CREATE TABLE approval_decisions (id uuid PRIMARY KEY, approval_id uuid NOT NULL REFERENCES approval_requests(id), decision text NOT NULL, decided_by uuid NOT NULL REFERENCES users(id), binding_hash text NOT NULL, decided_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE ledger_events (event_id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), task_id uuid REFERENCES tasks(id), attempt_id uuid REFERENCES task_attempts(id), sequence bigint NOT NULL CHECK (sequence > 0), event_type text NOT NULL, actor jsonb NOT NULL, runtime_id text, occurred_at timestamptz NOT NULL, timestamp_source text NOT NULL, payload_hash text NOT NULL, previous_event_hash text, event_hash text NOT NULL, UNIQUE (workspace_id, sequence));
CREATE TABLE verification_runs (id uuid PRIMARY KEY, attempt_id uuid NOT NULL REFERENCES task_attempts(id), method text NOT NULL, independent boolean NOT NULL, passed boolean, output_hash text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE work_receipts (id uuid PRIMARY KEY, task_id uuid NOT NULL REFERENCES tasks(id), attempt_id uuid NOT NULL REFERENCES task_attempts(id), state text NOT NULL DEFAULT 'COLLECTING' CHECK (state IN ('COLLECTING','SEALED','VERIFYING','VERIFIED','ATTESTED','REJECTED')), claims jsonb NOT NULL, ledger_head_hash text, limitations jsonb NOT NULL);
CREATE TABLE artifacts (id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), kind text NOT NULL, storage_uri text NOT NULL, content_hash text NOT NULL);
CREATE TABLE workspace_snapshots (id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id), storage_uri text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE outbox (id uuid PRIMARY KEY, aggregate text NOT NULL, aggregate_id uuid NOT NULL, event_type text NOT NULL, payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz);

ALTER TABLE tool_invocations ADD CONSTRAINT fk_tool_invocations_approval FOREIGN KEY (approval_id) REFERENCES approval_requests(id);

CREATE INDEX idx_tasks_workspace_state ON tasks(workspace_id, state);
CREATE INDEX idx_attempts_task_state ON task_attempts(task_id, state);
CREATE INDEX idx_approval_workspace_state ON approval_requests(workspace_id, state);
CREATE INDEX idx_ledger_workspace_sequence ON ledger_events(workspace_id, sequence);
CREATE INDEX idx_outbox_unpublished ON outbox(created_at) WHERE published_at IS NULL;

-- Serialize append operations per workspace and reject update/delete.
CREATE TABLE workspace_ledger_heads (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id),
  head_sequence bigint NOT NULL DEFAULT 0,
  head_hash text
);

CREATE OR REPLACE FUNCTION enforce_ledger_append() RETURNS trigger AS $$
DECLARE current_sequence bigint;
DECLARE current_hash text;
BEGIN
  INSERT INTO workspace_ledger_heads(workspace_id, head_sequence, head_hash)
    VALUES (NEW.workspace_id, 0, NULL) ON CONFLICT (workspace_id) DO NOTHING;
  SELECT head_sequence, head_hash INTO current_sequence, current_hash
    FROM workspace_ledger_heads WHERE workspace_id = NEW.workspace_id FOR UPDATE;
  IF NEW.sequence <> current_sequence + 1 THEN
    RAISE EXCEPTION 'ledger sequence gap: expected %, received %', current_sequence + 1, NEW.sequence;
  END IF;
  IF NEW.previous_event_hash IS DISTINCT FROM current_hash THEN
    RAISE EXCEPTION 'ledger previous hash mismatch for workspace %', NEW.workspace_id;
  END IF;
  UPDATE workspace_ledger_heads SET head_sequence = NEW.sequence, head_hash = NEW.event_hash
    WHERE workspace_id = NEW.workspace_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ledger_append_guard BEFORE INSERT ON ledger_events
  FOR EACH ROW EXECUTE FUNCTION enforce_ledger_append();

CREATE OR REPLACE FUNCTION reject_ledger_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger_events is append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER ledger_no_update BEFORE UPDATE OR DELETE ON ledger_events
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();

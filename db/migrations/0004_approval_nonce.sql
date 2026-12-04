-- Durable, one-time approval consumption. This migration adds an atomic consume function.
ALTER TABLE approval_requests
  ADD COLUMN consumed_at timestamptz;

CREATE INDEX approval_requests_unconsumed_idx
  ON approval_requests (id, nonce)
  WHERE consumed_at IS NULL;

CREATE OR REPLACE FUNCTION consume_approval_nonce(
  p_approval_id uuid,
  p_workspace_id uuid,
  p_principal uuid,
  p_capability text,
  p_params_hash text,
  p_nonce text
) RETURNS boolean AS $$
DECLARE changed_rows integer;
BEGIN
  UPDATE approval_requests
     SET consumed_at = clock_timestamp()
   WHERE id = p_approval_id
     AND workspace_id = p_workspace_id
     AND principal = p_principal
     AND capability = p_capability
     AND params_hash = p_params_hash
     AND nonce = p_nonce
     AND state = 'APPROVED'
     AND consumed_at IS NULL
     AND expires_at > clock_timestamp();

  GET DIAGNOSTICS changed_rows = ROW_COUNT;
  RETURN changed_rows = 1;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION consume_approval_nonce(uuid, uuid, uuid, text, text, text)
  IS 'Atomically consumes an approved one-time authorization. Exactly one concurrent caller can succeed.';

CREATE OR REPLACE FUNCTION protect_approved_binding() RETURNS trigger AS $$
BEGIN
  IF OLD.state = 'APPROVED' AND (
    NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR
    NEW.principal IS DISTINCT FROM OLD.principal OR
    NEW.capability IS DISTINCT FROM OLD.capability OR
    NEW.params_hash IS DISTINCT FROM OLD.params_hash OR
    NEW.nonce IS DISTINCT FROM OLD.nonce OR
    NEW.expires_at IS DISTINCT FROM OLD.expires_at
  ) THEN
    RAISE EXCEPTION 'approved binding fields are immutable';
  END IF;
  IF OLD.consumed_at IS NOT NULL AND NEW.consumed_at IS DISTINCT FROM OLD.consumed_at THEN
    RAISE EXCEPTION 'consumed approval nonce cannot be reset or changed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER approval_binding_immutable
  BEFORE UPDATE ON approval_requests
  FOR EACH ROW EXECUTE FUNCTION protect_approved_binding();

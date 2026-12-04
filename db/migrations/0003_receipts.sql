-- Enforce receipt state transitions in the database; this is not a signature system.
CREATE OR REPLACE FUNCTION enforce_receipt_transition() RETURNS trigger AS $$
BEGIN
  IF OLD.state = NEW.state THEN RETURN NEW; END IF;
  IF NOT (
    (OLD.state = 'COLLECTING' AND NEW.state IN ('SEALED','REJECTED')) OR
    (OLD.state = 'SEALED' AND NEW.state IN ('VERIFYING','REJECTED')) OR
    (OLD.state = 'VERIFYING' AND NEW.state IN ('VERIFIED','REJECTED')) OR
    (OLD.state = 'VERIFIED' AND NEW.state = 'ATTESTED')
  ) THEN
    RAISE EXCEPTION 'illegal receipt transition: % -> %', OLD.state, NEW.state;
  END IF;
  IF NEW.state = 'VERIFIED' AND NOT EXISTS (
    SELECT 1 FROM verification_runs vr
    WHERE vr.attempt_id = NEW.attempt_id
      AND vr.independent = true AND vr.passed = true
  ) THEN
    RAISE EXCEPTION 'cannot mark receipt VERIFIED without an independent passing verification run';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE OR REPLACE FUNCTION require_receipt_initial_state() RETURNS trigger AS $$
BEGIN
  IF NEW.state <> 'COLLECTING' THEN
    RAISE EXCEPTION 'new receipts must begin in COLLECTING state';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER work_receipt_initial_state BEFORE INSERT ON work_receipts
  FOR EACH ROW EXECUTE FUNCTION require_receipt_initial_state();

CREATE OR REPLACE FUNCTION require_attestation_evidence() RETURNS trigger AS $$
BEGIN
  IF NEW.state = 'ATTESTED' AND COALESCE(NEW.claims #>> '{evidence,signatureVerified}', 'false') <> 'true' THEN
    RAISE EXCEPTION 'cannot mark receipt ATTESTED without independently verified signature evidence';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER work_receipt_attestation_guard BEFORE UPDATE OF state ON work_receipts
  FOR EACH ROW EXECUTE FUNCTION require_attestation_evidence();

CREATE TRIGGER work_receipt_state_guard BEFORE UPDATE OF state ON work_receipts
  FOR EACH ROW EXECUTE FUNCTION enforce_receipt_transition();

-- ============================================================================
-- VAMOSTIO · Comités · Integridad de elecciones y votos
-- Asegura que candidato, elección y comité pertenezcan al mismo proceso y que
-- el voto no pueda apuntar a un candidato de otro comité.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.assert_committee_candidate_integrity()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_committee_id uuid;
BEGIN
  SELECT committee_id
    INTO v_committee_id
    FROM sst.committee_elections
   WHERE id = NEW.election_id;

  IF v_committee_id IS NULL OR v_committee_id <> NEW.committee_id THEN
    RAISE EXCEPTION
      'committee_candidate_integrity: el candidato no pertenece al comité de la elección'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_committee_candidates_integrity ON sst.committee_candidates;
CREATE TRIGGER trg_committee_candidates_integrity
  BEFORE INSERT OR UPDATE OF election_id, committee_id ON sst.committee_candidates
  FOR EACH ROW EXECUTE FUNCTION app.assert_committee_candidate_integrity();

CREATE OR REPLACE FUNCTION app.assert_committee_vote_integrity()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_committee_id uuid;
  v_election_id uuid;
BEGIN
  SELECT committee_id, election_id
    INTO v_committee_id, v_election_id
    FROM sst.committee_candidates
   WHERE id = NEW.candidate_id;

  IF v_committee_id IS NULL
     OR v_committee_id <> NEW.committee_id
     OR v_election_id <> NEW.election_id THEN
    RAISE EXCEPTION
      'committee_vote_integrity: el voto no pertenece al candidato, elección y comité indicados'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_committee_votes_integrity ON sst.committee_votes;
CREATE TRIGGER trg_committee_votes_integrity
  BEFORE INSERT OR UPDATE OF candidate_id, election_id, committee_id ON sst.committee_votes
  FOR EACH ROW EXECUTE FUNCTION app.assert_committee_vote_integrity();

DROP POLICY IF EXISTS committee_votes_self_insert ON sst.committee_votes;
CREATE POLICY committee_votes_self_insert ON sst.committee_votes
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND voter_employee_id = app.current_employee_id()
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1
        FROM sst.committees c
       WHERE c.id = committee_id
         AND c.tenant_id = app.current_tenant_id()
         AND c.status = 'voting'
         AND c.deleted_at IS NULL
    )
    AND EXISTS (
      SELECT 1
        FROM sst.committee_candidates cand
       WHERE cand.id = candidate_id
         AND cand.election_id = election_id
         AND cand.committee_id = committee_id
         AND cand.tenant_id = app.current_tenant_id()
         AND cand.party = 'worker'
         AND cand.status = 'approved'
         AND cand.deleted_at IS NULL
    )
  );

COMMIT;

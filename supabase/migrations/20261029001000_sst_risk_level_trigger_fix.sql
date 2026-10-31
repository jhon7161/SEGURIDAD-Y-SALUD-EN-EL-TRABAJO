-- ============================================================================
-- VAMOSTIO · Corrección del trigger de nivel de riesgo GTC 45
-- La columna risk_score es generada y no está disponible en BEFORE INSERT;
-- el nivel se resuelve con probability * consequence.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION sst.resolve_risk_level()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_score integer;
BEGIN
  v_score := NEW.probability * NEW.consequence;

  SELECT level INTO NEW.risk_level
    FROM sst.risk_matrix_levels
   WHERE tenant_id = NEW.tenant_id
     AND v_score BETWEEN min_score AND max_score
   LIMIT 1;

  IF NEW.risk_level IS NULL THEN
    RAISE EXCEPTION
      'No hay banda de riesgo configurada para el puntaje %', v_score;
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;

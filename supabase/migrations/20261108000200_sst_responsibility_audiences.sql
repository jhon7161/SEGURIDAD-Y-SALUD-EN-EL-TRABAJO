-- ============================================================================
-- Amplía los niveles de responsabilidad SST (ARL, comités y contratistas)
-- ============================================================================
BEGIN;

ALTER TABLE sst.responsibility_assignments
  DROP CONSTRAINT IF EXISTS responsibility_assignments_audience_check;

ALTER TABLE sst.responsibility_assignments
  ADD CONSTRAINT responsibility_assignments_audience_check
  CHECK (
    audience IN (
      'sst_responsible',
      'manager',
      'all_workers',
      'standard',
      'other',
      'arl',
      'copasst',
      'convivencia',
      'contractor',
      'management'
    )
  );

COMMIT;

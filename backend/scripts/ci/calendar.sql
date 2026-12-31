-- Solo para la base desechable que valida scripts/ci/supabase.mjs.
INSERT INTO sst.committee_meetings (tenant_id, committee_id, meeting_date, agenda, status)
SELECT c.tenant_id, c.id, make_date(2026, month_no, 10), 'Sesión mensual de prueba', 'held'
FROM sst.committees c JOIN core.tenants t ON c.tenant_id=t.id
CROSS JOIN generate_series(1,12) month_no
WHERE t.slug='demo-integral' AND c.type='copasst' AND c.year=2026 AND c.status='conformed'
  AND NOT EXISTS (
    SELECT 1 FROM sst.committee_meetings m WHERE m.committee_id=c.id AND m.status='held'
    AND m.deleted_at IS NULL AND date_trunc('month', m.meeting_date)=make_date(2026, month_no, 1)
  );

WITH assets AS (
  INSERT INTO sst.equipment (tenant_id, site_id, code, name)
  SELECT t.id, (SELECT s.id FROM core.sites s WHERE s.tenant_id=t.id ORDER BY s.id LIMIT 1),
    'CI-EQ-'||n, 'Equipo de prueba '||n
  -- El montacargas de la semilla ya aporta un mantenimiento para 2027.
  FROM core.tenants t CROSS JOIN generate_series(1,2) n
  WHERE t.slug='demo-integral' AND NOT EXISTS (
    SELECT 1 FROM sst.equipment e WHERE e.tenant_id=t.id AND e.code='CI-EQ-'||n
  )
  RETURNING id,tenant_id
)
INSERT INTO sst.equipment_events(tenant_id,equipment_id,kind,event_date,next_date,result)
SELECT tenant_id,id,'maintenance','2026-11-01','2027-07-01','ok' FROM assets;

-- El profesiograma solo permite altas en una vigencia de trabajo existente.
INSERT INTO sst.cycles(tenant_id,year,risk_level,worker_count)
SELECT id, extract(year FROM now() AT TIME ZONE 'America/Bogota')::int,risk_level,worker_count
FROM core.tenants WHERE slug='demo-integral'
ON CONFLICT (tenant_id,year) DO NOTHING;

-- Contactos ficticios exclusivos de las pruebas de comunicación.
INSERT INTO sst.communication_channels (tenant_id,kind,label,value,sort_order)
SELECT t.id, c.kind, c.label, c.value, c.position
FROM core.tenants t
CROSS JOIN (VALUES
  ('email','Correo SST','sst@example.invalid',1),
  ('whatsapp','WhatsApp SST','0000000000',2)
) AS c(kind,label,value,position)
WHERE t.slug='demo-integral' AND NOT EXISTS (
  SELECT 1 FROM sst.communication_channels prev
  WHERE prev.tenant_id=t.id AND prev.kind=c.kind AND prev.deleted_at IS NULL
);

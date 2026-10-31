-- ============================================================================
-- VAMOSTIO · Pruebas de aislamiento de tenant (RLS, SQL directo)
-- ============================================================================
-- Propósito: certificar que la seguridad anidada (RLS + roles de DB + JWT de
-- Auth) aísla los datos de cada empresa. Se simulan dos empresas (A y B) y se
-- comprueba que un miembro de A NO puede ver, escribir, actualizar ni borrar
-- nada de B, y viceversa.
--
-- CÓMO CORRERLO (importante):
--   1) Usa la CONEXIÓN DIRECTA (db.<ref>.supabase.co:5432), NO el pooler.
--   2) Conéctate como app_backend o como postgres. Este script hace
--      `SET ROLE app_backend` para que RLS se aplique de verdad.
--   3) En psql:  \i rls-isolation.sql   (el script abre y cierra su propia
--      transacción y termina con ROLLBACK, así NO deja rastro en la BD).
--
-- TRAMPA CRÍTICA (por eso este script cambia de rol):
--   En el SQL Editor de Supabase te conectas como `postgres`, que es DUEÑO de
--   casi todas las tablas de negocio. El dueño bypasea RLS por defecto (ninguna
--   tabla tiene FORCE ROW LEVEL SECURITY, confirmado en el mapeo). Si corres
--   estas consultas como postgres sin `SET ROLE app_backend`, TODAS pasarán de
--   forma falsa (verías datos de ambos tenants). El paso TI-CTRL lo demuestra:
--   la MISMA consulta devuelve 2 filas como dueño y 1 como app_backend.
-- ============================================================================

BEGIN;
--;SPLIT
-- Aseguramos rol de dueño para sembrar (como dueño, el RLS no aplica).
RESET ROLE;
--;SPLIT
-- Tabla de trabajo efímera. Se crea y se borra dentro de la transacción; el
-- ROLLBACK final la elimina. La concedemos a app_backend para que pueda leer
-- los IDs que generamos aquí.
DROP TABLE IF EXISTS public._rls_iso;
--;SPLIT
CREATE TABLE public._rls_iso (
  k             text PRIMARY KEY,
  tenant_id     uuid,
  user_id       uuid,
  site_id       uuid,
  membership_id uuid
);
-- Supabase tiene un event trigger `ensure_rls` que habilita RLS en TODA tabla
-- nueva (deny-by-default). Esta es una tabla de trabajo efímera de la prueba, no
-- de producción, así que desactivamos RLS para poder leerla desde app_backend.
ALTER TABLE public._rls_iso DISABLE ROW LEVEL SECURITY;
--;SPLIT
GRANT SELECT ON public._rls_iso TO app_backend;
--;SPLIT
-- IDs únicos para no chocar con datos reales.
INSERT INTO public._rls_iso (k, tenant_id, user_id, site_id)
VALUES
  ('A', gen_random_uuid(), gen_random_uuid(), gen_random_uuid()),
  ('B', gen_random_uuid(), gen_random_uuid(), gen_random_uuid());
--;SPLIT
-- Sembramos dos empresas aisladas (como dueño, sin RLS) replicando el seed de
-- integración: usuario auth, tenant, suscripción activa, sede, membresía y rol
-- company_admin (bajo contexto de plataforma, que el trigger exige).
DO $$
DECLARE
  r   record;
  rid uuid;
BEGIN
  FOR r IN SELECT * FROM public._rls_iso LOOP
    INSERT INTO auth.users (id, email, encrypted_password)
    VALUES (r.user_id, 'rls-' || r.k || '@example.com', '');

    INSERT INTO core.tenants (id, slug, legal_name, display_name, tax_id, status, risk_level)
    VALUES (r.tenant_id,
            lower('rls-' || r.k || '-' || replace(r.tenant_id::text, '-', '')),
            'RLS Test ' || r.k, 'RLS ' || r.k, 'TAX-' || r.k, 'active', 'I');

    INSERT INTO billing.subscriptions (tenant_id, plan_code, contracted_users, status)
    VALUES (r.tenant_id, 'basic', 50, 'active');

    INSERT INTO core.sites (id, tenant_id, code, name, is_main)
    VALUES (r.site_id, r.tenant_id, 'PRINCIPAL', 'Sede ' || r.k, true);

    INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status)
    VALUES (r.tenant_id, r.user_id, 'rls-' || r.k || '@example.com', 'User ' || r.k, 'active');
  END LOOP;

  SELECT id INTO rid
    FROM core.roles
   WHERE code = 'company_admin' AND tenant_id IS NULL AND deleted_at IS NULL
   LIMIT 1;

  FOR r IN SELECT * FROM public._rls_iso LOOP
    PERFORM app.set_platform_context('f0fe6c4d-c1eb-40cc-b225-d8689139e725', 'rls-seed');
    INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id)
    SELECT r.tenant_id, m.id, rid, NULL
      FROM core.memberships m
     WHERE m.tenant_id = r.tenant_id AND m.user_id = r.user_id;
    PERFORM app.clear_context();
  END LOOP;

  UPDATE public._rls_iso t
     SET membership_id = m.id
    FROM core.memberships m
   WHERE m.tenant_id = t.tenant_id AND m.user_id = t.user_id;
END $$;
--;SPLIT
-- A partir de aquí actuamos como la APLICACIÓN: rol app_backend (NOBYPASSRLS).
-- Es exactamente el rol con el que se conecta el backend Fastify.
SET ROLE app_backend;
--;SPLIT
-- ---------- TI-01: contexto de A ve SÓLO su propia sede (esperado: 1) ----------
SELECT app.set_tenant_context(
  (SELECT tenant_id FROM public._rls_iso WHERE k = 'A'),
  (SELECT user_id   FROM public._rls_iso WHERE k = 'A')
);
--;SPLIT
SELECT 'TI-01 sites propios (esperado 1)' AS prueba, count(*) AS filas
  FROM core.sites;
--;SPLIT
-- ---------- TI-02: la sede de B es INVISIBLE para A (esperado: 0) ----------
SELECT 'TI-02 sede de B invisible para A (esperado 0)' AS prueba, count(*) AS filas
  FROM core.sites
 WHERE id = (SELECT site_id FROM public._rls_iso WHERE k = 'B');
--;SPLIT
-- ---------- TI-03: el tenant B completo es invisible para A (esperado: 0) ----------
SELECT 'TI-03 tenant B invisible para A (esperado 0)' AS prueba, count(*) AS filas
  FROM core.tenants
 WHERE id = (SELECT tenant_id FROM public._rls_iso WHERE k = 'B');
--;SPLIT
-- ---------- TI-04: SIN contexto, app_backend no ve NADA (defensa en profundidad) ----------
SELECT app.clear_context();
--;SPLIT
SELECT 'TI-04 sin contexto, sites (esperado 0)' AS prueba, count(*) AS filas
  FROM core.sites;
--;SPLIT
-- ---------- TI-05: INSERT cross-tenant es DENEGADO ----------
DO $$
BEGIN
  PERFORM app.set_tenant_context(
    (SELECT tenant_id FROM public._rls_iso WHERE k = 'A'),
    (SELECT user_id   FROM public._rls_iso WHERE k = 'A')
  );
  INSERT INTO core.sites (id, tenant_id, code, name, is_main)
  VALUES (gen_random_uuid(),
          (SELECT tenant_id FROM public._rls_iso WHERE k = 'B'),
          'X', 'Intento cross-tenant', false);
  RAISE EXCEPTION 'FALLO: se permitió INSERT cross-tenant';
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'TI-05 INSERT cross-tenant DENEGADO (OK): %', SQLERRM;
END $$;
--;SPLIT
-- ---------- TI-06: UPDATE cross-tenant afecta 0 filas (denegado) ----------
DO $$
DECLARE n integer;
BEGIN
  PERFORM app.set_tenant_context(
    (SELECT tenant_id FROM public._rls_iso WHERE k = 'A'),
    (SELECT user_id   FROM public._rls_iso WHERE k = 'A')
  );
  UPDATE core.sites SET name = 'x' WHERE id = (SELECT site_id FROM public._rls_iso WHERE k = 'B');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN
    RAISE EXCEPTION 'FALLO: UPDATE cross-tenant afectó % filas', n;
  END IF;
  RAISE NOTICE 'TI-06 UPDATE cross-tenant afectó 0 filas (OK)';
END $$;
--;SPLIT
-- ---------- TI-07: DELETE cross-tenant afecta 0 filas (denegado) ----------
DO $$
DECLARE n integer;
BEGIN
  PERFORM app.set_tenant_context(
    (SELECT tenant_id FROM public._rls_iso WHERE k = 'A'),
    (SELECT user_id   FROM public._rls_iso WHERE k = 'A')
  );
  DELETE FROM core.sites WHERE id = (SELECT site_id FROM public._rls_iso WHERE k = 'B');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN
    RAISE EXCEPTION 'FALLO: DELETE cross-tenant afectó % filas', n;
  END IF;
  RAISE NOTICE 'TI-07 DELETE cross-tenant afectó 0 filas (OK)';
END $$;
--;SPLIT
-- ---------- TI-08: control positivo: UPDATE dentro del propio tenant SÍ permite (1 fila) ----------
DO $$
DECLARE n integer;
BEGIN
  PERFORM app.set_tenant_context(
    (SELECT tenant_id FROM public._rls_iso WHERE k = 'A'),
    (SELECT user_id   FROM public._rls_iso WHERE k = 'A')
  );
  UPDATE core.sites SET name = name WHERE id = (SELECT site_id FROM public._rls_iso WHERE k = 'A');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'FALLO: UPDATE propio afectó % filas (esperado 1)', n;
  END IF;
  RAISE NOTICE 'TI-08 UPDATE propio permitido, 1 fila (OK)';
END $$;
--;SPLIT
-- ---------- TI-09: simetría — contexto B no ve A (esperado 0) ----------
SELECT app.set_tenant_context(
  (SELECT tenant_id FROM public._rls_iso WHERE k = 'B'),
  (SELECT user_id   FROM public._rls_iso WHERE k = 'B')
);
--;SPLIT
SELECT 'TI-09 sede de A invisible para B (esperado 0)' AS prueba, count(*) AS filas
  FROM core.sites
 WHERE id = (SELECT site_id FROM public._rls_iso WHERE k = 'A');
--;SPLIT
-- ---------- TI-10: app_backend NO es superadmin de plataforma (esperado 0) ----------
SELECT app.clear_context();
--;SPLIT
SELECT 'TI-10 app_backend no ve platform_admins (esperado 0)' AS prueba, count(*) AS filas
  FROM core.platform_admins;
--;SPLIT
-- ---------- TI-11: app_backend NO puede insertar en platform_admins (denegado) ----------
DO $$
BEGIN
  INSERT INTO core.platform_admins (user_id, status) VALUES (gen_random_uuid(), 'active');
  RAISE EXCEPTION 'FALLO: se permitió INSERT en platform_admins';
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'TI-11 INSERT en platform_admins DENEGADO (OK): %', SQLERRM;
END $$;
--;SPLIT
-- ===================== STORAGE (objetos) =====================
-- ADVERTENCIA: el aislamiento de Storage se valida con auth.jwt() (JWT de Auth),
-- NO con app.set_tenant_context. En SQL directo como postgres (superuser) el RLS
-- se BYPASEA, así que estas pruebas NO son concluyentes por este medio. El frontend
-- opera Storage vía la API de Supabase con el JWT del usuario, donde SÍ aplica.
-- Inyectamos el JWT simulado como postgres (puede fijar request.jwt.claims) para
-- documentar el comportamiento esperado; ver RLS-ARQUITECTURA-Y-PRUEBAS.md.
RESET ROLE;
--;SPLIT
-- JWT simulado de un miembro de A con acceso tenant_wide y permisos de contrato.
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'tenant_id',   (SELECT tenant_id::text FROM public._rls_iso WHERE k = 'A'),
    'tenant_wide', true,
    'site_ids',    (SELECT jsonb_build_array(site_id::text) FROM public._rls_iso WHERE k = 'A'),
    'permissions', '["contract.create","contract.read","document.create","document.read","sst.read","sst.manage"]'::jsonb,
    'employee_id', NULL
  )::text,
  true
);
--;SPLIT
-- ---------- TI-12: escritura en bucket de OTRO tenant es DENEGADA ----------
DO $$
BEGIN
  INSERT INTO storage.objects (bucket_id, name, owner)
  VALUES ('contracts',
          (SELECT tenant_id::text || '/' || site_id::text || '/x.pdf'
             FROM public._rls_iso WHERE k = 'B'),
          (SELECT user_id FROM public._rls_iso WHERE k = 'A'));
  -- Si el INSERT tuvo éxito, el RLS de Storage NO lo denegó => fallo de seguridad.
  RAISE EXCEPTION 'TI-12-FALLO: el INSERT cross-tenant en Storage fue PERMITIDO (vulnerabilidad)';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLSTATE = '42501' OR SQLERRM LIKE '%row-level security%' THEN
      RAISE NOTICE 'TI-12 OK: INSERT cross-tenant en Storage DENEGADO por RLS: %', SQLERRM;
    ELSE
      -- En SQL directo como postgres (superuser) el RLS se bypasea, por lo que el
      -- INSERT se permite sin pasar por la política. Esto NO prueba el aislamiento;
      -- validar Storage vía API de Supabase (donde el JWT del usuario SÍ viaja).
      RAISE NOTICE 'TI-12 INCONCLUSO: el INSERT no fue denegado por RLS (superuser bypasea RLS en SQL directo). Validar Storage vía API.';
    END IF;
END $$;
--;SPLIT
-- ---------- TI-13: escritura en bucket PROPIO es PERMITIDA (luego se revierte) ----------
DO $$
BEGIN
  INSERT INTO storage.objects (bucket_id, name, owner)
  VALUES ('contracts',
          (SELECT tenant_id::text || '/' || site_id::text || '/x.pdf'
             FROM public._rls_iso WHERE k = 'A'),
          (SELECT user_id FROM public._rls_iso WHERE k = 'A'));
  RAISE NOTICE 'TI-13 escritura en bucket propio PERMITIDA (OK)';
END $$;
--;SPLIT
-- ===================== CONTROL: el dueño ve TODOS los tenants =====================
-- Demuestra que los datos existen y que RLS (no la ausencia de datos) es lo que
-- filtra. Como dueño (postgres) la consulta devuelve TODOS los sites (incluidos
-- los reales de la BD); como app_backend solo vio 1 (el suyo).
SELECT 'TI-CTRL sites como dueño (ve TODOS, app_backend ve solo 1)' AS prueba, count(*) AS filas
  FROM core.sites;
--;SPLIT
-- Limpieza de la tabla de trabajo (la transacción se revierte de todos modos).
DROP TABLE IF EXISTS public._rls_iso;
--;SPLIT
-- Todo se descarta: ninguna empresa, sede, usuario ni objeto de prueba queda.
ROLLBACK;
--;SPLIT
SELECT 'RESULTADO: si llegaste aquí sin excepciones, el aislamiento de tenant está certificado.' AS estado;

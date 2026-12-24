# Design

## Context

Ver `proposal.md` para la motivación. El esquema actual tiene `core.tenants.risk_level` y `worker_count`, `core.sites.risk_level`, `core.positions.risk_level` y `sst.tenant_profiles`, pero ningún campo de actividad económica. `app.refresh_tenant_standards` materializa el set de 7/21/60 a partir de `sst.tenant_profiles.standard_set`; `app.on_tenant_profile_change` lo recalcula cuando cambia la empresa. La autoevaluación conserva ítems y evidencias por estándar, y `sst.tenant_standards` es la fuente de los ítems aplicables.

La tabla oficial aplicable es el **Anexo I del Decreto 768 de 2022**, que adopta la CIIU Rev. 4 A.C. y asigna una clase de riesgo I–V a 1.104 actividades de 7 dígitos. La estructura CIIU se toma de la publicación DANE 2022. La tabla del extinto Decreto 1607 de 2002 no se usa como fuente principal; solo sirve para entender históricos.

## Goals / Non-Goals

**Goals:**
- Cargar y consultar el catálogo oficial completo sin depender de una lista escrita a mano en el frontend.
- Resolver el riesgo de empresa y sede desde la actividad, con ajuste manual justificado.
- Ofrecer perfiles sectoriales configurables y sugerencias accionables.
- Recalcular el set SST y conservar la autoevaluación existente.
- Mantener la app usable para empresas sin actividad configurada, mostrando un estado pendiente.

**Non-Goals:**
- Calcular la cotización ARL; solo se expone la clase de riesgo para que nómina la use.
- Decidir por la empresa o la ARL cuando la actividad no está en la tabla; se ofrece la actividad más afín y un ajuste manual.
- Implementar todavía los 60 componentes visuales de los estándares.
- Reescribir los módulos de riesgos, EPP, EMO o higiene; solo se alimentan de sugerencias.

## Decisions

### 1. Fuente oficial y generación del catálogo

Se usa el Anexo I del Decreto 768 de 2022 para las 1.104 actividades y la estructura DANE 2022 para secciones, divisiones, grupos y clases. El catálogo se genera una vez desde los archivos oficiales y se versiona en la migración. Cada fila conserva `source_decreto`, `source_url`, `source_version` y `loaded_at`.

**Alternativa descartada:** mantener una lista curada de sectores. No cubriría “cualquier empresa” y mezclaría clasificación oficial con interpretación propia.

### 2. Catálogo denormalizado y buscable

Se crean `sst.ciiu_sections`, `sst.ciiu_divisions`, `sst.ciiu_classes` y `sst.sgrl_activities`. La actividad guarda el código de 7 dígitos, la clase CIIU de 4, la clase de riesgo 1–5, el nivel I–V, la sección, la división y la descripción. La búsqueda usa `ILIKE` sobre código y descripción con índices; 1.104 filas no justifican un motor de búsqueda adicional.

**Alternativa descartada:** usar solo el código CIIU de 4 dígitos. El riesgo se asigna por subactividad de 2 dígitos; dos empresas con la misma clase CIIU pueden tener clases de riesgo distintas.

### 3. Perfiles por reglas con prioridad

`sst.activity_profiles` agrupa el contenido. `sst.activity_profile_rules` relaciona un perfil con una sección, división, clase o actividad. La resolución aplica la regla más específica: actividad > clase > división > sección > perfil genérico. Las reglas tienen prioridad y vigencia.

El contenido se reparte en tablas de referencia:
- `sst.activity_profile_hazards` → `sst.hazard_catalog.code`.
- `sst.activity_profile_epp` → código de `sst.epp_catalog` (catálogo por empresa).
- `sst.activity_profile_exams` → `sst.paraclinical_catalog.code`.
- `sst.activity_profile_critical_activities` → `sst.critical_activity_catalog.code`.
- `sst.activity_profile_standards` → `sst.standards_catalog.code`.

Las referencias EPP se validan al consultar porque el catálogo EPP es por empresa; las demás se validan con llave foránea. Si una referencia EPP no existe en la empresa, la sugerencia se muestra como “no configurada” y no se crea nada.

**Alternativa descartada:** un JSONB único por perfil. Es más rápido de escribir, pero no permite validar referencias ni consultar “qué perfiles usan este peligro” sin abrir todos los documentos.

### 4. Riesgo efectivo y espejo en la empresa

`sst.tenant_activity_settings` guarda la actividad principal, el indicador `use_activity_risk`, el ajuste manual y el motivo. `sst.tenant_secondary_activities` guarda las secundarias. `sst.site_activity_settings` guarda la actividad y el ajuste por sede.

La función `app.resolve_tenant_effective_risk` aplica este orden:
1. Ajuste manual vigente.
2. Riesgo de la actividad principal si `use_activity_risk`.
3. `core.tenants.risk_level` como valor heredado.

El riesgo efectivo se escribe en `sst.tenant_profiles.risk_level` y se refleja en `core.tenants.risk_level` como actualización de sistema (`app.system_update`). Esto mantiene alineados el plan, la nómina y el set SST. El cambio de `core.tenants.risk_level` no se considera edición manual de la empresa.

**Alternativa descartada:** dejar `core.tenants.risk_level` intacto y usar solo `sst.tenant_profiles`. Rompería la elegibilidad del plan y la tarifa ARL de nómina, que ya leen `core.tenants`/`sst.tenant_profiles` en puntos distintos.

### 5. Set SST y actividades críticas

Se conserva `app.compute_standard_set(worker_count, risk_level)` como regla base. Se añade `app.recompute_tenant_profile(tenant_id)` que:
1. Resuelve el riesgo efectivo.
2. Calcula el set base.
3. Si hay una actividad crítica activa y `force_full_set_on_critical`, usa 60.
4. Si alguna sede activa tiene riesgo IV o V, usa 60.
5. Escribe `sst.tenant_profiles` con `activity_code`, `activity_profile_id`, `risk_source`, `critical_activity_count`, `site_risk_max` y una justificación legible.
6. Llama a `app.refresh_tenant_standards`.

La regla de forzar 60 por actividad crítica es una decisión de adaptación configurable, no una afirmación legal. La UI muestra el motivo y permite desactivarla.

**Alternativa descartada:** ampliar el set con estándares extra fuera de los 60. La Resolución 0312 define 7/21/60; agregar códigos fuera de esos sets rompería el conteo y la autoevaluación. En su lugar, el perfil marca estándares prioritarios dentro del set aplicable.

### 6. Autoevaluación sin pérdida de evidencia

`app.refresh_tenant_standards` sigue materializando `sst.tenant_standards` como una vista calculada. Al cambiar el set, `sst.self_assessment_items` conserva sus filas; los ítems que dejan de aplicar se marcan `is_applicable = false` y los nuevos se insertan como pendientes. No se eliminan evidencias, responsables, fechas ni historial. Si la autoevaluación está finalizada, no se toca el documento finalizado; la UI advierte que el cambio aplica al siguiente periodo o a una reapertura.

**Alternativa descartada:** borrar y recrear la autoevaluación. Perdería la trazabilidad que exige el Ministerio.

### 7. Trigger de perfil compatible

Se reemplaza `app.on_tenant_profile_change` por una llamada a `app.recompute_tenant_profile(NEW.id)`. Para evitar recursión cuando `recompute` actualiza `core.tenants.risk_level`, se usa el indicador de sesión `app.recomputing_profile`: el trigger lo respeta y no vuelve a entrar. El resto de triggers de empresa (worker count, EPP, matriz de riesgo) se conservan.

### 8. API y UI

Backend, módulo `sst/economic-activity`:
- `GET /v1/tenant/sst/economic-activities?search=&risk=&section=&page=&page_size=`
- `GET /v1/tenant/sst/economic-activities/:code`
- `GET /v1/tenant/sst/economic-activity` (configuración + perfil resuelto + sugerencias)
- `PUT /v1/tenant/sst/economic-activity` (principal, secundarias, use_activity_risk, override, force_full_set)
- `PUT /v1/tenant/sst/economic-activity/sites/:siteId`
- `GET /v1/tenant/sst/economic-activity/preview/:code`
- `GET /v1/tenant/sst/critical-activities` (catálogo)
- `POST /v1/tenant/sst/critical-activities` / `DELETE /v1/tenant/sst/critical-activities/:id` (registro de la empresa)

Frontend:
- `/app/sst/actividad-economica`: buscador, actividad principal, secundarias, sedes, resumen y sugerencias.
- Tarjeta de resumen en `/app/sst/autoevaluacion` con actividad, riesgo, set y enlace a la configuración.
- Enlaces a riesgos, EPP, EMO e higiene con el perfil como contexto.

### 9. Seguridad y auditoría

Catálogos globales: lectura para usuarios autenticados, escritura solo `app.is_platform_admin()`. Tablas por empresa: `sst.read` para lectura y `sst.manage` + `app.tenant_write_allowed` para escritura. Triggers de auditoría en configuración de actividad, ajustes de riesgo y actividades críticas.

### 10. Seed de perfiles y demo

Se siembran 21 perfiles de sección y reglas de división para salud (86), construcción (41–43), minería (05–09), manufactura química (20), transporte (49), educación (85), alimentos (56), agricultura (01–03) y tecnología (62). Los perfiles usan los códigos existentes de peligros, EPP, exámenes y estándares. Para `demo-integral` se carga la actividad 8610 (actividades de hospitales y clínicas) y se conserva el riesgo V con un ajuste demo justificado, porque la empresa ya está clasificada en V.

## Risks / Trade-offs

- [Riesgo] La tabla oficial cambia por decreto → el catálogo guarda versión y fuente; una nueva carga es idempotente y no borra asignaciones históricas.
- [Riesgo] El riesgo de la actividad no coincide con el de la ARL → ajuste manual con motivo y auditoría; la UI muestra ambas fuentes.
- [Riesgo] Los perfiles sectoriales se confunden con obligaciones → etiqueta visible de “sugerencia configurable” y fuente; no se crean entregas, EMO ni evidencias automáticamente.
- [Riesgo] Empresas existentes sin actividad → estado pendiente; no se inventa una actividad ni se cambia su riesgo.
- [Riesgo] Cambio de set en autoevaluación finalizada → no se modifica el documento finalizado; se advierte y se aplica al siguiente periodo.
- [Riesgo] Actualizar `core.tenants.risk_level` desde la actividad choca con la protección de columnas → actualización de sistema con `app.system_update` y auditoría; el trigger se protege contra recursión.
- [Riesgo] El catálogo generado aumenta el tamaño de la migración → se genera desde los archivos oficiales, se revisa el conteo y se prueba en la base de integración antes del remoto.

## Migration Plan

1. Migración aditiva: tablas de catálogo, perfiles, configuración por empresa/sede y actividades críticas.
2. Carga idempotente del catálogo oficial y de los perfiles base.
3. Funciones `app.resolve_tenant_effective_risk`, `app.recompute_tenant_profile` y reemplazo controlado de `app.on_tenant_profile_change`.
4. Backfill: crear `sst.tenant_activity_settings` para empresas existentes con `use_activity_risk = false` y sin actividad; no cambiar su riesgo. Para `demo-integral`, cargar 8610 y el ajuste demo V.
5. Backend: servicio, esquemas, rutas y pruebas.
6. Frontend: página, navegación, tipos/hooks y E2E.
7. Verificar suite unitaria, integración, E2E, typecheck y build.
8. Rollback: desactivar rutas y navegación; las tablas nuevas son aditivas y pueden eliminarse sin afectar las tablas SST existentes. El trigger anterior se restaura con la función de `20261024000650_trigger_functions.sql`.

## Open Questions

Ninguna que cambie el alcance de esta fase. La validación con el responsable SST y la ARL se hace en la operación, no en el código; el sistema expone fuentes y ajustes para esa validación.

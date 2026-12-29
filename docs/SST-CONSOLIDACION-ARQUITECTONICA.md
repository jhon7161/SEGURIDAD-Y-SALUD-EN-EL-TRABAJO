# Consolidación arquitectónica SG-SST

Esta etapa conserva las rutas, componentes y contratos existentes, y fortalece
los cálculos y la trazabilidad con un modelo relacional compatible.

## 1. Actividades, programaciones y ejecuciones

La migración `20261230000100_sst_activity_coverage_model.sql` crea:

- `sst.activities`: identidad de cada actividad del plan o capacitación.
- `sst.activity_sources`: relación común con el módulo y registro de origen.
- `sst.activity_schedules`: programación mensual independiente.
- `sst.activity_executions`: ejecuciones reales con fecha, participantes,
  responsable, evidencia y resultado.
- `sst.activity_participants`, `sst.activity_evidence` y
  `sst.activity_reviews`: participantes, evidencias y evaluación de eficacia.

El diseño anual JSON sigue siendo la interfaz de edición compatible y se
sincroniza en bloque con estas tablas mediante `syncCycleActivities`
(`activity-service.ts`). Los registros antiguos se migraron en la misma
migración y la inferencia por prefijos quedó solo como compatibilidad histórica.

### Indicadores de emergencias

`emergencyIndicators` lee las actividades normalizadas con el alcance de sedes
del usuario (`app.is_site_accessible`). Una ejecución solo suma en el mes de su
fecha real; no se replica en todos los meses programados. La API
`GET/POST /v1/tenant/sst/activities` permite consultar actividades y registrar
ejecuciones independientes.

## 2. Reglas de cobertura por estándar

`sst.standard_coverage_rules` contiene reglas globales (`tenant_id NULL`) y
ajustes por empresa. Cada estándar decide qué criterios exige:

- autoevaluación;
- verificación con evidencia;
- actividad en el plan anual;
- actividad de capacitación;
- indicador (cuando aplique).

La cobertura calcula el porcentaje solo con los criterios aplicables y la UI
de la matriz permite guardar y restaurar ajustes por empresa con `sst.manage`.
Endpoints: `GET/PUT/DELETE /v1/tenant/sst/ecosystem/coverage-rules`.

## 3. Salud ocupacional individual

`GET /v1/tenant/sst/workers/:employeeId/occupational-health` acepta `year`,
`view` (`summary`, `year`, `history`, `current`, `upcoming`), `page` y
`pageSize`. La respuesta conserva los campos existentes y agrega `views.year`,
`views.history` paginada, `views.current` (restricciones/recomendaciones
activas) y `views.upcoming` (EMO y SVE pendientes). Se eliminaron los límites
fijos de 60 y 80 registros.

## 4. Versionado normativo y cierre anual

La migración `20261230000200_sst_legal_versioning.sql` agrega:

- `sst.legal_norm_versions` y `sst.legal_requirement_versions`: cada cambio
  conserva la versión anterior y registra una nueva versión inmutable.
- `sst.tenant_legal_override_history`: historial de ajustes por empresa.
- `sst.cycle_legal_snapshots`: fotografía legal por ciclo cerrado.

Al cerrar un ciclo se guarda su snapshot legal y el ciclo siguiente hereda las
brechas con sus actividades normalizadas. Al consultar un ciclo cerrado,
`getLegalEngine` resuelve las normas, requisitos, alertas y ajustes desde su
snapshot histórico. Endpoints adicionales:
`GET /v1/tenant/sst/legal-engine/norms/:normKey/versions`,
`GET /v1/tenant/sst/legal-engine/requirements/:requirementKey/versions` y
`GET /v1/tenant/sst/legal-engine/overrides/history`.

## 5. Verificación

- Todas las tablas nuevas tienen RLS y políticas de lectura/escritura.
- Migraciones registradas: 214 archivos = 214 versiones en Supabase.
- Pruebas unitarias de ejecuciones, cobertura, salud ocupacional y motor legal.
- Pruebas E2E de reglas de cobertura, vistas de salud ocupacional, sincronización
  del plan, accesibilidad y cierre/apertura anual con restauración de Empresa
  Demo.

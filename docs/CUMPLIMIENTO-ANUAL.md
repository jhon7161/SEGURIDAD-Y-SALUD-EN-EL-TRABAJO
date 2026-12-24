# Cumplimiento anual, PESV, AT/EL y Convivencia laboral

Este documento describe la implementación full-stack del **motor de cumplimiento anual**
y los módulos P0 asociados. Conserva compatibilidad con `/app/vencimientos`
(`hr.document_compliance`) y con los registros de gestión SST existentes.

## 1. Rutas de la aplicación

| Módulo | Ruta | Permiso de acceso | Edición |
|---|---|---|---|
| Tablero de cumplimiento | `/app/cumplimiento` | `compliance.read` | — |
| Calendario de obligaciones | `/app/cumplimiento/calendario` | `compliance.read` | — |
| Detalle de obligación | `/app/cumplimiento/obligaciones/:id` | `compliance.read` o responsable asignado | `compliance.manage`, `compliance.close` o responsable asignado |
| Cierre anual | `/app/cumplimiento/cierre` | `compliance.read` | `compliance.close` |
| PESV | `/app/pesv` | módulo habilitado por el superadmin + `sst.read`, `pesv.manage` o `sst.manage` | `pesv.manage` o `sst.manage` (y módulo habilitado) |
| AT/EL | `/app/sst/eventos` | `sst.read` o `sst.manage` | `sst.manage` |
| Convivencia laboral y canal de acoso sexual | `/app/convivencia` | cualquier sesión de empresa | reuniones: `sst.manage`; casos: ver abajo; canal: cualquier colaborador |
| Plantillas del catálogo normativo | `/plataforma` (panel) | superadministrador de plataforma | superadministrador |

El perfil propio (`/app/mi-perfil`) incluye el bloque **Mis pendientes**, que consulta
`GET /v1/tenant/compliance/my` para la vigencia en curso y la siguiente cuando aplica.

## 2. Permisos

Se agregaron los permisos:

- `compliance.read`: consultar tablero, calendario, cierre, obligaciones y responsables.
- `compliance.manage`: administrar obligaciones, responsables, fechas, evidencias y comentarios.
- `compliance.close`: cerrar/radicar la vigencia y gestionar el canal reservado de acoso sexual.
- `pesv.manage`: administrar el módulo PESV (`pesv.*`: plan, actividades, conductores, vehículos, documentos, mantenimientos, inspecciones, rutas, viajes, capacitaciones y siniestros). El módulo además debe estar habilitado por el superadmin para la empresa; el registro espejo en `sst.management_records` se conserva.
- `convivencia.case.read`: habilitar el acceso a casos confidenciales de convivencia.

Asignación recomendada (aplicada por la migración a los roles de sistema):

| Rol | Permisos nuevos |
|---|---|
| `company_admin` | todos |
| `sst_manager` | `compliance.read`, `compliance.manage`, `compliance.close`, `pesv.manage`, `convivencia.case.read` |
| `hr_manager`, `th_manager`, `nm_manager`, `jr_manager` | `compliance.read`, `compliance.manage` |
| `supervisor`, `auditor`, `national_hr_manager`, `national_sst_coordinator` | `compliance.read` |

Los permisos se validan en el backend con `tenantDbGuard`/`tenantDbAnyGuard` y RLS.
El frontend usa `RequirePermission` como defensa en profundidad.

## 3. Base de datos

Migraciones:

1. `supabase/migrations/20261222000100_compliance_annual.sql`
   - Esquema `compliance`: `templates`, `instances`, `evidence`, `activities`,
     `year_closures`, `notification_log`, `convivencia_cases`,
     `sexual_harassment_reports`.
   - Semilla de 8 plantillas curadas (convivencia mensual, PESV, autoevaluación,
     cuotas de discapacidad y aprendices, reglamento interno, parámetros y calendario de nómina).
   - Funciones `app.compliance_materialize_year(uuid, integer)`,
     `app.compliance_sync_alerts(uuid)`, `app.compliance_notify_confidential_report(uuid, uuid)`,
     `app.can_access_convivencia_cases()`.
   - Job `pg_cron` diario `vamostio_compliance_alerts` a las 12:00 UTC si la extensión existe.
   - RLS y grants para `app_backend`.
2. `supabase/migrations/20261222000200_compliance_adjustments.sql`
   - Columna `sst.committee_meetings.meeting_type` (`ordinary` / `extraordinary`).
   - Acceso a casos: `convivencia.case.read` **y** (membresía activa del Comité de
     Convivencia Laboral o `sst.manage`/`compliance.close`).
   - RLS de obligaciones permite al responsable asignado actualizar su avance.
   - RLS de reportes de acoso permite triaje con `compliance.close`.
3. `supabase/migrations/20261222000300_pesv_management_permissions.sql`
   - `sst.management_records`: `pesv.manage` solo puede leer y administrar el registro
     PESV (`record_type='otro'` y `metadata.conditional_requirement='pesv'`).
4. `supabase/migrations/20261222000400_compliance_alert_escalation.sql`
   - Escalamiento de alertas: una obligación vencida con responsable asignado notifica al
     responsable y escala a los usuarios con `compliance.manage` (sin duplicar destinatarios).
5. `supabase/migrations/20261222000500_compliance_sgsst_sync.sql`
   - Plantillas mensuales de **reunión del COPASST** e **inspecciones planeadas del mes**, y
     simulacro anual de emergencias.
   - Función `app.compliance_sync_sgsst_sources(uuid, integer)` que sincroniza el calendario
     con las fuentes del SG-SST (ver sección 4.1).
6. `supabase/migrations/20261222000600_pesv_module.sql`
   - `core.tenant_features` (feature flag `pesv` por empresa; ausencia = deshabilitado; solo
     `demo-integral` queda habilitado en la semilla) y funciones `app.tenant_feature_enabled`,
     `app.pesv_can_read`, `app.pesv_can_manage`.
   - Esquema `pesv` con 12 tablas: `plans`, `plan_activities`, `drivers`, `vehicles`,
     `vehicle_documents`, `vehicle_maintenance`, `vehicle_inspections`, `routes`,
     `route_assignments`, `trips`, `trainings`, `road_incidents`, con RLS por tenant y
     permisos, triggers de auditoría e índices.
   - Datos demo de PESV (plan 2027, 5 actividades, 4 conductores, 3 vehículos, 8 documentos,
     3 mantenimientos, 2 inspecciones, 2 rutas, 3 asignaciones, 2 viajes y 2 capacitaciones).
7. `supabase/migrations/20261222000700_pesv_compliance_sync.sql`
   - `app.compliance_materialize_year` omite plantillas `area='pesv'` si el módulo no está habilitado.
   - `app.compliance_sync_pesv_sources(uuid, integer)` sincroniza licencias, documentos
     vehiculares, mantenimientos, actividades del plan, capacitaciones y revisión de rutas
     (ver sección 4.1).
8. `supabase/migrations/20261222000800_pesv_disable_cleanup.sql`
   - `app.compliance_sync_pesv_sources` elimina las obligaciones `pending`/`in_progress`
     generadas por PESV (`source_type LIKE 'pesv%'`) de la vigencia consultada cuando el módulo
     está deshabilitado, conservando cumplidas/anuladas como histórico.

### Materialización y estados

- Al consultar una vigencia se materializan automáticamente:
  - plantillas curadas anuales/mensuales (la reunión mensual del CCL genera una obligación por mes);
  - los estándares mínimos aplicables (`sst.standards_catalog` según la autoevaluación del año),
    con vencimientos por ciclo PHVA (Planear marzo, Hacer septiembre, Verificar noviembre, Actuar diciembre).
- 2026 se conserva como vigencia histórica/comparativa y 2027 se materializa como vigencia de ejemplo.
- El **backend calcula** `effective_status`, `days_remaining`, conteos y porcentajes:
  - `done` / `not_applicable` se respetan;
  - si está abierta y `due_date < CURRENT_DATE` → `overdue`;
  - si está abierta y vence en los próximos 15 días → `due_soon`;
  - en otro caso conserva `pending` / `in_progress`.
- `not_applicable` exige justificación; el cierre la vuelve a validar.

### Alertas

- Alertas internas en la app insertadas en `hr.notifications` con
  `entity_type='compliance_instance'` y `kind='compliance.overdue'|'compliance.due_soon'`.
- Idempotencia diaria por `(tenant_id, instance_id, alert_type, alert_date, recipient_user_id)`.
- Destinatario: responsable usuario/colaborador; si la obligación no tiene responsable,
  usuarios activos con `compliance.manage`.
- Escalamiento: si una obligación **vencida** tiene responsable asignado, además del
  responsable se notifica a los usuarios con `compliance.manage` con
  `kind='compliance.escalated'`. La bitácora diaria evita duplicados.
- En convivencia el título de la notificación es genérico y no expone nombres ni casos.
- Respaldo en `backend/src/server.ts` cada hora cuando `pg_cron` no está disponible.
- **Correo:** queda detrás de la bandera `COMPLIANCE_EMAIL_ALERTS_ENABLED=false` y de un
  proveedor futuro; esta entrega no envía correos.

### 4.1 Sincronización con fuentes del SG-SST

Cada consulta de una vigencia ejecuta `app.compliance_materialize_year`, luego
`app.compliance_sync_sgsst_sources(tenant_id, year)` y
`app.compliance_sync_pesv_sources(tenant_id, year)` (esta última solo inserta/actualiza si el
módulo PESV está habilitado). Ambas sincronizaciones son idempotentes y limpian pendientes
obsoletos:

| Fuente | Tarea generada / sincronizada | Comportamiento |
|---|---|---|
| `sst.committees` + `sst.committee_meetings` | Reunión mensual COPASST y del Comité de Convivencia | Se marca cumplida cuando existe una reunión `held` en el mes |
| `sst.committees` | Próximas elecciones (60 días antes de `period_end`) y conformación si no hay comité vigente | Tarea de comité/elecciones con ruta a Comités y elecciones |
| `sst.management_records` (`inspeccion`, `mantenimiento`, etc.) | Inspección mensual planeada | Se marca cumplida cuando hay una inspección registrada en el mes |
| `sst.management_records` pendientes con `due_date` | Registros de gestión SST (capacitaciones, compras, auditorías, mejoras, etc.) | Se sincroniza como cumplida/anulada cuando cambia el estado de origen |
| `sst.occupational_exams.next_exam_date` | Exámenes médicos ocupacionales periódicos/controles | Un recordatorio por colaborador y tipo; se limpian pendientes obsoletos si se reprograma |
| `hr.employee_requests` (`incapacidad`, aprobada) | EMO post-incapacidad cuando suma **30 o más días** en el año | Vencimiento al día siguiente del último periodo de incapacidad; se actualiza el conteo |
| `sst.committee_inspections` abiertas | Seguimiento de inspección del comité | Se cierra al marcar la inspección como `closed` |
| `sst.emergency_drills` | Simulacro programado / simulacro anual | El simulacro ejecutado cierra la tarea y el simulacro anual |
| `sst.epp_special_items.next_inspection_at` | Inspección de EPP especial | Un recordatorio por ítem y fecha; limpia pendientes obsoletos |
| `sst.equipment_events.next_date` | Inspección o mantenimiento de equipos | Último evento por equipo y tipo; limpia pendientes obsoletos |
| `pesv.drivers.license_expiry_date` | Renovación de licencia de conducción | Un recordatorio por conductor; se limpia si cambia el vencimiento |
| `pesv.vehicle_documents.expiry_date` | Renovación de SOAT, tecnomecánica y seguros | Un recordatorio por vehículo y documento |
| `pesv.vehicle_maintenance.next_date` | Mantenimiento preventivo/correctivo | Último mantenimiento programado por vehículo |
| `pesv.plan_activities.due_date` | Actividades del Plan PESV por componente y año | Se sincroniza con el plan y se marca cumplida según el estado de la actividad |
| `pesv.trainings.expiry_date` | Renovación de capacitación vial | Un recordatorio por capacitación con vencimiento |
| `pesv.routes.review_date` | Revisión de matriz de riesgo de ruta | Un recordatorio por ruta con próxima revisión |

Los registros provenientes del módulo PESV usan `source_type` `pesv`,
`pesv_driver_license`, `pesv_vehicle_doc`, `pesv_maintenance`, `pesv_plan_activity`,
`pesv_training_expiry` y `pesv_route_review`; si el módulo se deshabilita o se elimina la
fuente, los pendientes generados se limpian.

Los registros manuales usan `template_code='manual'`, `source_type='manual'` y
`source_key='manual-<uuid>'`; solo estos se pueden eliminar desde el detalle.

## 4. API

### Tenant (`/v1/tenant`)

| Método | Ruta | Uso |
|---|---|---|
| GET | `/compliance/summary?year=` | Tablero: conteos, por área, comparativo con año anterior, autoevaluación y cierre |
| GET | `/compliance/instances?year=&area=&status=&search=&from=&to=&responsible_user_id=&site_id=&limit=` | Calendario/listado |
| GET | `/compliance/instances/:id` | Detalle, evidencias e historial |
| POST | `/compliance/instances` | Crear tarea manual en el calendario (`compliance.manage`) |
| DELETE | `/compliance/instances/:id` | Eliminar una tarea manual (`compliance.manage`) |
| PATCH | `/compliance/instances/:id` | Estado, justificación, notas; gestión de fecha/responsables con `compliance.manage` |
| POST | `/compliance/instances/:id/evidence` | Registrar evidencia ya subida a Storage |
| POST | `/compliance/instances/:id/comments` | Comentario de seguimiento |
| POST | `/storage/upload-url` (`purpose='compliance_evidence'`, `instance_id`) | URL firmada para evidencia de obligación |
| GET | `/compliance/my?year=` | Obligaciones del usuario/colaborador actual |
| GET | `/compliance/year-close?year=` | Checklist de cierre y bloqueos |
| POST | `/compliance/years/:year/close` | Cerrar/radicar vigencia |
| POST | `/compliance/alerts/sync` | Sincronización manual de alertas con `compliance.manage` |
| GET | `/compliance/convivencia/overview?year=` | Comité, miembros, reuniones, actas, casos (si autorizado) y reportes reservados (si `compliance.close`) |
| POST/PATCH | `/compliance/convivencia/cases`, `/cases/:id` | Casos confidenciales (código `CCL-AAAA-NNN`) |
| POST | `/compliance/convivencia/sexual-harassment-report` | Radicar reporte confidencial (cualquier usuario) |
| PATCH | `/compliance/convivencia/sexual-harassment-reports/:id` | Triaje del reporte con `compliance.close` |

Se conservan sin cambios las rutas existentes de `/v1/tenant/compliance` (`hr.document_compliance`).
Las reuniones y actas reutilizan `/v1/tenant/committees` y su tabla `sst.committee_meetings`.
El almacenamiento de evidencias usa el bucket `sst-evidence` con prefijo
`<tenant>/compliance/<instance_id>/` y `<tenant>/pesv/`.

### Plataforma (`/v1/platform`)

| Método | Ruta | Uso |
|---|---|---|
| GET | `/compliance/templates` | Listar plantillas curadas |
| POST | `/compliance/templates` | Crear plantilla |
| PATCH | `/compliance/templates/:id` | Editar/activar plantilla |
| GET | `/tenants/:id/features` | Consultar features de la empresa (`pesv`) |
| PUT | `/tenants/:id/features/:feature` | Habilitar/deshabilitar `pesv` por empresa (superadmin) |
| POST | `/tenants` | Crear empresa; acepta `enable_pesv: boolean` |

## 5. Frontend

- `frontend/src/features/compliance/ComplianceBoardPage.tsx`: KPIs (vencidas, próximos 15 días,
  cumplidas, autoevaluación), avance por área, comparativo de vigencias, alertas y próximos vencimientos.
- `ComplianceCalendarPage.tsx`: vistas Mes/Año/Lista, filtros en URL (`year`, `view`, `month`,
  `area`, `status`, `q`, `responsible_user_id`, `from`, `to`), exportación CSV e `.ics`,
  creación de tareas manuales con «Nueva tarea» o el botón `+` de cada día y eliminación de
  tareas manuales desde el detalle. En móvil la vista mensual muestra una lista.
- `ComplianceInstanceDetailPage.tsx`: pasos, norma, evidencia esperada, carga de evidencias,
  historial, comentarios y actualización de estado/responsable/fecha.
- `ComplianceClosurePage.tsx`: cierre en 4 pasos (revisión, autoevaluación e indicadores,
  plan siguiente, cierre/radicación) y paquete de cierre descargable en HTML.
- `ComplianceMyPendingCard.tsx`: bloque “Mis pendientes” en `/app/mi-perfil`.
- `features/tenant/pesv/`: módulo completo PESV por pestañas (Tablero, Plan PESV, Conductores,
  Vehículos, Documentos, Mantenimiento, Inspecciones, Rutas, Viajes, Capacitación y Siniestros)
  con CRUD, evidencias, filtros, estados de carga/error/vacío/solo lectura y aviso de módulo
  no habilitado. El enlace de navegación solo aparece si `context.enabled_features` incluye
  `pesv` y el backend responde `403 module_disabled` cuando está deshabilitado.
- `features/tenant/sst/SstAtelPage.tsx` y `features/tenant/convivencia/ConvivenciaPage.tsx`: módulos P0.
- `features/platform/ComplianceTemplatesPanel.tsx`: editor del catálogo normativo en `/plataforma`.
- `features/compliance/compliance.css`: estilos responsivos y accesibles. Verificado con Axe
  (`wcag2a`, `wcag2aa`) sin violaciones en tablero, calendario, cierre, PESV, AT/EL y convivencia.
- `NotificationsPanel` enruta notificaciones `compliance_instance` al detalle y
  `sexual_harassment_report` al canal de convivencia.

### Privacidad

- Los casos de convivencia se muestran solo a usuarios con permiso **y** membresía activa del
  comité o liderazgo autorizado. No hay buscador de casos ni nombres de personas en tarjetas,
  notificaciones o tablero.
- El canal de acoso sexual es independiente del comité: no notifica al CCL, no incluye
  descripción ni nombres en las notificaciones y solo lo consulta `compliance.close`.
- El detalle clínico EMO y sus permisos (`sst.medical.read`) no se modificaron.

## 6. Pruebas

```powershell
cd backend; npm run typecheck
cd frontend; npm run typecheck; npm run build
cd frontend; $env:PLAYWRIGHT_SKIP_WEBSERVER='1'; npx playwright test e2e/compliance.spec.ts e2e/compliance-employee.spec.ts --project=chromium
```

Cobertura E2E añadida:

- `frontend/e2e/compliance.spec.ts`: tablero 2027 y comparativo 2026, calendario/filtros/exportaciones,
  sincronización COPASST/elecciones/EMO/inspecciones y fuentes PESV (SOAT, rutas, mantenimiento),
  creación y eliminación de tareas manuales, móvil en lista, detalle, cierre bloqueado, PESV
  completo (tablero, plan, alta/baja de conductor y pestañas operativas), AT/EL y
  convivencia/canal confidencial; verificación Axe WCAG AA en pestañas PESV y sin desbordes en móvil.
- `frontend/e2e/compliance-employee.spec.ts`: colaborador con “Mis pendientes”, acceso denegado al
  tablero y al módulo PESV, acceso restringido al comité y canal confidencial disponible.
- Verificación adicional contra la API/BD demo: CRUD completo de las 12 tablas PESV, cálculo de
  estados/alertas, espejo en gestión SST y gating por empresa (contexto `enabled_features`,
  `403 module_disabled`, activación/desactivación por superadmin).
- Flujos verificados adicionalmente contra la base demo: asignación temporal de una obligación y
  actualización/evidencia/comentario por el colaborador; creación/edición de reunión extraordinaria
  con acta; caso confidencial y reporte de acoso con triaje; notificación de reporte sin contenido
  sensible; CRUD de plantillas de plataforma.

## 7. Pendientes conocidos

- Integrar proveedor de correo cuando se habilite `COMPLIANCE_EMAIL_ALERTS_ENABLED` y se defina
  el remitente/plantilla institucional.
- Verificación oficial de novedades normativas 2025-2026 marcadas como pendientes en el asistente
  (el buscador web del entorno sigue bloqueado); no se presentan como vigentes.

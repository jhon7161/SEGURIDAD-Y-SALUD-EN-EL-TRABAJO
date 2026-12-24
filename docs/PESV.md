# PESV · Plan Estratégico de Seguridad Vial

Módulo especializado de VAMOSTIO para administrar el PESV por vigencia, articulado con el
SG-SST y con el calendario de Cumplimiento anual. Solo se muestra a las empresas que el
superadministrador de plataforma habilita; `demo-integral` queda habilitada para visualización
y pruebas.

## 1. Habilitación por empresa (feature flag)

- Tabla `core.tenant_features` (`tenant_id`, `feature_code`, `enabled`, `enabled_by`,
  `enabled_at`, `created_at`, `updated_at`), única por `(tenant_id, feature_code)`.
- **La ausencia de fila equivale a deshabilitado.** La migración
  `20261222000600_pesv_module.sql` solo habilita `pesv` para `demo-integral`.
- Funciones SQL:
  - `app.tenant_feature_enabled(feature_code)` (por `app.current_tenant_id()`).
  - `app.pesv_can_read()`: feature habilitado + `sst.read`/`sst.manage`/`pesv.manage`.
  - `app.pesv_can_manage()`: feature habilitado + `sst.manage`/`pesv.manage`.
- Backend:
  - `GET /v1/auth/context` devuelve `enabled_features`, que el frontend guarda en
    `context.enabled_features` y usa para ocultar el enlace de navegación y mostrar la
    pantalla «Módulo PESV no habilitado» en `/app/pesv`.
  - Los endpoints `/v1/tenant/pesv/*` combinan `tenantDbAnyGuard` + `tenantFeatureGuard('pesv')`;
    si el módulo no está habilitado responden `403` con `code: 'module_disabled'`.
  - `GET /v1/platform/tenants?page=&page_size=` incluye `pesv_enabled` por empresa.
  - `GET /v1/platform/tenants/:id/features` y
    `PUT /v1/platform/tenants/:id/features/pesv` (`{ "enabled": true|false }`) permiten
    consultar y activar/desactivar el módulo (solo superadmin de plataforma).
  - `POST /v1/platform/tenants` acepta `enable_pesv: boolean` (checkpoint «Habilitar módulo
    PESV» en el diálogo de creación de empresa).
  - En el panel `/plataforma` la tabla de empresas muestra el estado «PESV activo/inactivo» y
    un botón «Activar PESV» / «Desactivar PESV».
- Calendario: `app.compliance_materialize_year` omite las plantillas con `area='pesv'` cuando
  el feature no está habilitado; `app.compliance_sync_pesv_sources` no sincroniza fuentes PESV
  en empresas deshabilitadas y limpia pendientes generados si el módulo se desactiva.
- La página de Requisitos condicionales del SG-SST ya no muestra la tarjeta de PESV: enlaza a
  «Abrir módulo PESV» cuando el feature está habilitado y avisa cuando no lo está.

## 2. Base de datos (`pesv`)

Migraciones:

- `supabase/migrations/20261222000600_pesv_module.sql`: `core.tenant_features`, funciones de
  permisos, esquema `pesv`, RLS, triggers, índices y datos demo.
- `supabase/migrations/20261222000700_pesv_compliance_sync.sql`: gating de materialización y
  sincronización con el calendario.
- `supabase/migrations/20261222000800_pesv_disable_cleanup.sql`: al deshabilitar el módulo,
  `app.compliance_sync_pesv_sources` elimina los pendientes/en curso generados por PESV
  (`source_type LIKE 'pesv%'`) de la vigencia consultada y conserva cumplidas/anuladas.

Tablas (todas con `tenant_id`, `created_at`, `updated_at`, `created_by`, `updated_by` y RLS):

| Tabla | Contenido |
|---|---|
| `pesv.plans` | Plan anual por vigencia (`tenant_id`, `year` único): título, estado, alcance, política, objetivos, metodología, responsables, líder, presupuesto, fechas, aprobación, evidencia y notas |
| `pesv.plan_activities` | Actividades del plan: componente metodológico, título, descripción, responsable, fecha objetivo, presupuesto, estado, avance, evidencia y notas |
| `pesv.drivers` | Conductores internos/externos/contratistas: vínculo a empleado, documento, contacto, tipo, estado, licencia (número, categorías, expedición, vencimiento, emisor, restricciones, archivo), EMO (fecha, vencimiento, concepto, restricciones), ARL, contacto de emergencia |
| `pesv.vehicles` | Flota: sede, placa, código interno, tipo, marca, modelo, año, color, VIN, motor, tenencia, estado, kilometraje, capacidad, conductor habitual, GPS, notas |
| `pesv.vehicle_documents` | SOAT, tecnomecánica, seguros todo riesgo/responsabilidad civil, tarjeta de circulación, permiso de transporte u otro: póliza, emisor, cobertura, vigencia, archivo |
| `pesv.vehicle_maintenance` | Preventivos, correctivos e inspecciones: fecha, kilometraje, próxima fecha/km, taller, costo, hallazgos, acciones, evidencia |
| `pesv.vehicle_inspections` | Inspecciones preoperacionales, periódicas o extraordinarias: vehículo, conductor, fecha, resultado, kilometraje, checklist, hallazgos, acciones, evidencia, inspector |
| `pesv.routes` | Rutas y matriz de riesgo: código, nombre, origen, destino, tipo, distancia, duración, nivel de riesgo, condiciones de vía/seguridad, límites de velocidad, puntos de descanso, controles, contactos de emergencia, estado de aprobación, revisión |
| `pesv.route_assignments` | Asignaciones operativas de conductor y vehículo a una ruta: horario, vigencia desde/hasta, estado, notas |
| `pesv.trips` | Viajes: ruta, vehículo, conductor, fecha, horas de salida/llegada, origen/destino, pasajeros, carga, kilometraje inicial/final, checklist, estado, incidentes, notas |
| `pesv.trainings` | Capacitaciones viales: título, tema, fecha, horas, proveedor, modalidad, vigencia, conductores asistentes, certificado, notas |
| `pesv.road_incidents` | Siniestros viales: vehículo, conductor, ruta, fecha/hora, lugar, tipo, severidad, descripción, lesionados, fallecidos, reporte de seguro, estado, acciones, evidencia |

### Cálculos del backend

El servidor (`backend/src/modules/tenant/pesv/service.ts`) calcula y devuelve, sin confiar en el
cliente:

- Licencia y EMO de conductores: estado (`missing`/`expired`/`warning`/`valid`) y días restantes
  (aviso a 30 días).
- Documentos vehiculares: estado y días restantes; conteos por vehículo de vencidos y por vencer.
- Mantenimientos: estado del próximo servicio por fecha y alerta por kilometraje cuando el
  odómetro del vehículo alcanza el próximo kilometraje.
- Capacitaciones: estado de vigencia y días restantes.
- Tablero (`GET /pesv/overview?year=`): avance del plan, contadores por módulo, alertas ordenadas
  por severidad (vencidas, próximas, informativas) con pestaña destino, próximos documentos y
  próximos mantenimientos.
- Fechas normalizadas a `AAAA-MM-DD` en todas las respuestas.

### Espejo con gestión SST

Al guardar el Plan PESV se crea/actualiza un registro condicional espejo en
`sst.management_records` (`record_type='otro'`,
`metadata.conditional_requirement='pesv'`, `metadata.pesv_source='pesv_module'`) con los
estándares `2.4.1`, `2.7.1` y `6.1.1`. Así los estándares siguen alimentándose y se conserva la
trazabilidad histórica. Los permisos `pesv.manage`/`sst.manage` permiten administrar ese espejo.

## 3. API (`/v1/tenant/pesv`)

Todas las rutas usan `Cache-Control: no-store`, RLS y los guards de permisos + feature.
Lectura: `sst.read`, `pesv.manage` o `sst.manage`. Escritura: `pesv.manage` o `sst.manage`.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/overview?year=` | Tablero, contadores, alertas, próximos vencimientos |
| GET | `/plan?year=` | Plan y actividades de la vigencia con avance |
| PUT | `/plan` | Crear o actualizar plan (sincroniza espejo SST) |
| POST | `/plan/activities` | Crear actividad del plan |
| PATCH/DELETE | `/plan/activities/:id` | Editar o eliminar actividad |
| GET/POST | `/drivers` | Listar o crear conductores |
| PATCH/DELETE | `/drivers/:id` | Editar o eliminar conductor |
| GET/POST | `/vehicles` | Listar o crear vehículos |
| PATCH/DELETE | `/vehicles/:id` | Editar o eliminar vehículo |
| GET/POST | `/vehicle-documents` | Listar o crear documentos vehiculares |
| PATCH/DELETE | `/vehicle-documents/:id` | Editar o eliminar documento |
| GET/POST | `/maintenance` | Listar o crear mantenimientos |
| PATCH/DELETE | `/maintenance/:id` | Editar o eliminar mantenimiento |
| GET/POST | `/inspections` | Listar o crear inspecciones |
| PATCH/DELETE | `/inspections/:id` | Editar o eliminar inspección |
| GET/POST | `/routes` | Listar rutas con asignaciones o crear ruta |
| PATCH/DELETE | `/routes/:id` | Editar (devuelve asignaciones) o eliminar ruta |
| POST | `/routes/:id/assignments` | Asignar conductor y vehículo a la ruta |
| DELETE | `/route-assignments/:id` | Quitar asignación |
| GET/POST | `/trips` | Listar o crear viajes |
| PATCH/DELETE | `/trips/:id` | Editar o eliminar viaje |
| GET/POST | `/trainings` | Listar o crear capacitaciones |
| PATCH/DELETE | `/trainings/:id` | Editar o eliminar capacitación |
| GET/POST | `/road-incidents` | Listar o crear siniestros viales |
| PATCH/DELETE | `/road-incidents/:id` | Editar o eliminar siniestro |

Las evidencias usan el bucket `sst-evidence`, propósito de subida `pesv_evidence`, prefijo
`<tenant>/pesv/...`; se aceptan PDF, PNG, JPG y WEBP hasta 10 MB.

## 4. Sincronización con el calendario de Cumplimiento anual

`app.compliance_sync_pesv_sources(tenant_id, year)` se invoca al materializar/consultar una
vigencia y es idempotente. Genera o actualiza obligaciones con `area='pesv'`:

| Fuente | Obligación generada |
|---|---|
| `pesv.drivers.license_expiry_date` | Renovar licencia de conducción (número, nombre, categorías) |
| `pesv.vehicle_documents.expiry_date` | Renovar SOAT, tecnomecánica, seguros u otros documentos |
| `pesv.vehicle_maintenance.next_date` | Mantenimiento preventivo/correctivo del vehículo |
| `pesv.plan_activities.due_date` | Actividad del Plan PESV por componente metodológico; se marca cumplida si la actividad está `done` |
| `pesv.trainings.expiry_date` | Renovación de capacitación vial |
| `pesv.routes.review_date` | Revisión de matriz de riesgo de la ruta |

- Solo se sincronizan fuentes cuyo vencimiento/fecha cae en el año consultado.
- Se actualizan título, descripción, fecha, estado y cumplimiento cuando cambia la fuente.
- Los pendientes generados por PESV que ya no tienen fuente se eliminan; nunca se tocan tareas
  manuales ni obligaciones de otras áreas. Si el módulo se deshabilita, los pendientes/en curso
  con `source_type LIKE 'pesv%'` de la vigencia consultada se eliminan y se conservan las
  cumplidas/anuladas como histórico.
- La plantilla base «Reporte y actualización del PESV» también se omite si el módulo no está
  habilitado.

## 5. Frontend

`frontend/src/features/tenant/pesv/`:

- `PesvPage.tsx`: cabecera con vigencia y navegación por pestañas (Tablero, Plan PESV,
  Conductores, Vehículos, Documentos, Mantenimiento, Inspecciones, Rutas, Viajes, Capacitación,
  Siniestros). Gate por `enabled_features` con pantalla «Módulo PESV no habilitado».
- `PesvPlanTab.tsx`: formulario del plan, carga de evidencia y cronograma de actividades.
- `PesvDriversTab.tsx`: CRUD de conductores, vínculo opcional a empleado, licencia/EMO y archivo.
- `PesvVehiclesTab.tsx`: CRUD de vehículos con sede, conductor habitual y estado documental.
- `PesvFleetRecordsTabs.tsx`: documentos, mantenimientos e inspecciones con filtros, evidencias y
  CRUD.
- `PesvOperationsTabs.tsx`: rutas con asignaciones, viajes, capacitaciones con multiselección de
  conductores y siniestros viales con evidencias.
- `pesvUi.ts` / `pesvShared.tsx`: etiquetas, formato, carga de archivos y estados compartidos.
- `PesvPage.tsx` y el resto de componentes usan los estados de carga, error con reintento, vacío,
  solo lectura y confirmación propia; estilos responsivos y accesibles en
  `frontend/src/features/compliance/compliance.css`.

`frontend/src/features/api/tenantApi.ts` expone tipos y hooks RTK Query con tag `'Pesv'`; las
mutaciones invalidan `'Pesv'`, `'ComplianceAnnual'` y, cuando aplica,
`'SstManagement'`/`'SstSelfAssessment'`. `platformApi.ts` incorpora `pesv_enabled`,
`enable_pesv`, `getTenantFeatures` y `setTenantFeature`.

## 6. Verificación

- `backend`: `npm run typecheck`, `npm run lint`.
- `frontend`: `npm run typecheck`, `npm run build`, `npm run test:standards`.
- E2E:
  - `frontend/e2e/compliance.spec.ts`: PESV completo (tablero, plan, alta/baja de conductor,
    pestañas operativas), calendario con fuentes PESV y Axe WCAG AA en pestañas PESV + móvil.
  - `frontend/e2e/compliance-employee.spec.ts`: empleado sin acceso a PESV.
  - `frontend/e2e/sst-workspaces-ux.spec.ts`: requisitos condicionales enlazan a PESV.
- Pruebas manuales contra la API/BD demo: CRUD de todas las entidades PESV, cálculo de estados,
  gating con empresa sin feature (`403 module_disabled`), activación/desactivación por
  superadmin y contexto con `enabled_features`.

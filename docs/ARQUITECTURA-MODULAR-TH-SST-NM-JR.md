# Arquitectura modular TH · SST · Nómina · Jurídica

Documento de diagnóstico, diseño y plan por fases. Basado en el estado real del repositorio y de la base de datos (Supabase `rsvxxzleljbnczsmplrw`) al 2026-10-27.

---

## 1. Diagnóstico de la arquitectura actual

### 1.1 Stack

- **Frontend:** React + Redux Toolkit + RTK Query + React Router + Vite.
- **Backend:** Fastify + Node.js + `pg` + Zod.
- **Base de datos:** Supabase Postgres 17, Auth, Storage.
- **Seguridad:** JWT de Supabase, `app.current_tenant_id()`, RLS por empresa, permisos por rol, funciones `SECURITY DEFINER`.

### 1.2 Estructura actual

Backend (`backend/src/modules`):
- `auth`, `platform`, `public`, `invitations`.
- `tenant/employees`, `tenant/job-profiles`, `tenant/employee-requests`, `tenant/recruitment`, `tenant/roles`, `tenant/settings`, `tenant/sites`, `tenant/storage`, `tenant/users`.

Frontend (`frontend/src/features`):
- `auth`, `platform`, `public`, `tenant`, `api`.
- Páginas tenant: inicio, sedes, perfiles de cargo, colaboradores, usuarios, roles, novedades, reclutamiento, configuración.

Base de datos:
- `core`: tenants, sites, areas, positions, roles, permissions, role_permissions, memberships, membership_roles, tenant_settings, public_pages, invitations, platform_admins, tenant_domains.
- `hr`: employees, contracts, job_profiles, job_profile_requirements, employee_documents, employee_requests, document_requests, employee_sites, notifications, job_requisitions, vacancies, candidates, applications, selection_stages, selection_decisions, employment_contracts.
- `sst`: tenant_profiles, standards_catalog, tenant_standards.
- `billing`: plans, plan_prices, plan_eligibility, subscriptions, events.
- `audit`: event_log, login_events.

### 1.3 Fortalezas

- Multiempresa real: `tenant_id` en todas las tablas de dominio + RLS.
- Permisos granulares por módulo/acción y alcance (tenant/site).
- Funciones de provisión de usuarios y roles con autorización en base de datos.
- Auditoría existente (`audit.event_log`, `audit.login_events`).
- Módulo de reclutamiento inicial ya creado (requisición, vacante, candidato, postulación, selección, contratación).
- Portal público por empresa y vacantes públicas.
- Storage para documentos y perfiles.

### 1.4 Deuda y brechas frente a la especificación

| # | Brecha | Impacto |
|---|---|---|
| 1 | `hr.employment_contracts` duplica `hr.contracts` | Dos fuentes de verdad para contratos. |
| 2 | Reclutamiento vive en un solo módulo `tenant/recruitment` | No separa TH de SST/JR; difícil ampliar. |
| 3 | No existen tablas de exámenes ocupacionales, conceptos ni recomendaciones | SST no puede gestionar la etapa 5. |
| 4 | No existen tablas de nómina (turnos, novedades, horas extras, liquidación) | NM no existe. |
| 5 | No existen tablas jurídicas (casos, documentos, vencimientos) | JR no existe. |
| 6 | No existe planta/necesidad de personal por área y cargo | No se puede comparar requerido vs. vinculado. |
| 7 | Aprobaciones de requisición son un campo de estado, no un flujo con historial | No hay niveles, devoluciones ni trazabilidad completa. |
| 8 | No hay tablas de entrevistas, pruebas o evaluaciones separadas | La selección no conserva resultados por prueba. |
| 9 | No hay historial laboral ni retiros | No se cubre el ciclo de vida completo. |
| 10 | Permisos `recruitment.*` solo asignados a roles del sistema | Roles personalizados deben asignarlos manualmente. |
| 11 | Frontend plano en `features/tenant` | No refleja los cuatro módulos. |
| 12 | Tabla residual `public.diag_child` | Basura de pruebas. |
| 13 | `user_id` sin FK a `auth.users` en varias tablas | Integridad solo a nivel app. |
| 14 | Acceso a información médica no está restringido por columnas/tablas | Riesgo de confidencialidad. |

---

## 2. Propuesta de separación de los cuatro módulos

### 2.1 Backend

```
backend/src/modules/
  shared/            # notificaciones, storage, auditoría, aprobaciones genéricas
  th/                # Talento Humano
    areas/           # áreas y planta de personal
    positions/       # cargos
    requisitions/    # requisición + aprobaciones
    vacancies/       # publicación
    candidates/      # candidatos y postulaciones
    selection/       # etapas, entrevistas, pruebas, decisión final
    hiring/          # contratación y vinculación
    employees/       # administración del trabajador (mover desde tenant/employees)
    contracts/       # contratos (reutilizar hr.contracts)
  sst/               # Seguridad y Salud en el Trabajo
    occupational-exams/
    concepts/
    recommendations/
    follow-ups/
  nm/                # Nómina
    shifts/
    novelties/
    payroll/
  jr/                # Jurídica
    cases/
    documents/
    deadlines/
```

### 2.2 Frontend

```
frontend/src/features/
  th/
    structure/       # sedes, áreas, cargos, planta
    requisitions/
    vacancies/
    candidates/
    selection/
    hiring/
    employees/
  sst/
    exams/
    concepts/
    recommendations/
  nm/
    shifts/
    novelties/
    payroll/
  jr/
    cases/
    documents/
  shared/
  auth/
  platform/
  public/
```

### 2.3 Regla de migración

No mover todo de golpe. Crear los módulos nuevos y mover cada página/servicio cuando se implemente su fase, dejando re-exports temporales para no romper rutas existentes.

---

## 3. Diagrama del proceso completo de selección

```mermaid
flowchart TD
  A[Necesidad de personal] --> B[Requisición]
  B --> C{¿Cargo existe?}
  C -- No --> D[Propuesta de cargo nuevo]
  D --> E[Aprobación de cargo]
  E --> F[Requisición]
  C -- Sí --> F
  F --> G[Aprobación de requisición]
  G -- Rechazada/Devuelta --> B
  G -- Aprobada --> H[Publicación de vacante]
  H --> I[Postulaciones]
  I --> J[Revisión documental]
  J --> K[Entrevistas y pruebas]
  K --> L[Examen médico ocupacional - SST]
  L --> M[Concepto y recomendaciones - SST]
  M --> N[Selección final - TH]
  N --> O[Contratación y validación documental]
  O --> P{¿Revisión jurídica?}
  P -- Sí --> Q[Revisión JR]
  P -- No --> R[Firma y formalización]
  Q --> R
  R --> S[Vinculación del trabajador]
  S --> T[Activación en TH, SST y NM]
  T --> U[Retiro / terminación]
```

Estados de la requisición: `draft → pending_approval → approved | rejected | returned → published → closed`.
Estados de la postulación: `received → screening → interview → tests → references → selected | rejected → hired`.
Estados del examen: `pending → scheduled → performed → pending_result → finished | follow_up`.

---

## 4. Modelo entidad-relación propuesto

```mermaid
erDiagram
  TENANTS ||--o{ SITES : tiene
  SITES ||--o{ AREAS : contiene
  TENANTS ||--o{ POSITIONS : define
  AREAS ||--o{ AREA_POSITION_NEEDS : requiere
  POSITIONS ||--o{ AREA_POSITION_NEEDS : cubre
  AREAS ||--o{ JOB_REQUISITIONS : solicita
  POSITIONS ||--o{ JOB_REQUISITIONS : pide
  JOB_REQUISITIONS ||--o{ REQUISITION_APPROVALS : registra
  JOB_REQUISITIONS ||--o{ VACANCIES : publica
  VACANCIES ||--o{ APPLICATIONS : recibe
  CANDIDATES ||--o{ APPLICATIONS : postula
  APPLICATIONS ||--o{ SELECTION_STAGES : avanza
  APPLICATIONS ||--o{ INTERVIEWS : agenda
  APPLICATIONS ||--o{ ASSESSMENTS : evalua
  APPLICATIONS ||--o{ OCCUPATIONAL_EXAM_REQUESTS : solicita
  OCCUPATIONAL_EXAM_REQUESTS ||--|| OCCUPATIONAL_EXAMS : realiza
  OCCUPATIONAL_EXAMS ||--|| OCCUPATIONAL_CONCEPTS : emite
  OCCUPATIONAL_CONCEPTS ||--o{ OCCUPATIONAL_RECOMMENDATIONS : genera
  EMPLOYEES ||--o{ CONTRACTS : firma
  EMPLOYEES ||--o{ EMPLOYMENT_HISTORY : registra
  EMPLOYEES ||--o{ PAYROLL_NOVELTIES : afecta
  EMPLOYEES ||--o{ LEGAL_CASES : involucra
  EMPLOYEES ||--o{ SHIFT_ASSIGNMENTS : opera
  PAYROLL_RUNS ||--o{ PAYROLL_ITEMS : liquida
```

### 4.1 Entidades nuevas mínimas

- `core.area_position_needs`: área, cargo, cantidad requerida, cantidad vinculada, turnos, estado.
- `hr.requisition_approvals`: requisición, nivel, decisión, usuario, fecha, observaciones.
- `hr.interviews`: postulación, entrevistador, fecha, resultado, observaciones.
- `hr.assessments`: postulación, tipo (técnica, psicométrica, DISC), resultado, documento, responsable.
- `sst.occupational_exam_requests`: postulación/candidato, cargo, tipo, estado, fecha.
- `sst.occupational_exams`: solicitud, prestador, fecha, resultado reservado.
- `sst.occupational_concepts`: examen, concepto, recomendaciones, restricciones.
- `sst.occupational_recommendations`: concepto, tipo, vigencia, seguimiento.
- `hr.employment_history`: empleado, evento (ingreso, cambio, retiro), fecha, motivo.
- `nm.shifts`, `nm.shift_assignments`, `nm.payroll_novelties`, `nm.payroll_runs`, `nm.payroll_items`.
- `jr.legal_cases`, `jr.legal_documents`, `jr.legal_reviews`, `jr.legal_deadlines`.

### 4.2 Cambios sobre tablas existentes

- `hr.job_requisitions`: agregar `area_id`, `positions_requested`, `need_type`, `requested_date`, `status` ampliado.
- `hr.vacancies`: agregar `area_id`, `position_id`, `public_url` si aplica.
- `hr.applications`: agregar `current_stage`, `score`.
- `hr.contracts`: única fuente de contratos. **Eliminar `hr.employment_contracts`** (vacía) y migrar su lógica.
- `hr.employees`: agregar `area_id`, `position_id` si no existen.
- `core.areas`: agregar `manager_employee_id`, `parent_area_id`.
- `core.positions`: agregar `code`, `area_id` opcional si el cargo es por área.

---

## 5. Matriz de responsabilidades y permisos

| Módulo | Superadmin | Company admin | HR manager | SST manager | Payroll manager | Legal manager | Site admin | Supervisor | Employee | Auditor |
|---|---|---|---|---|---|---|---|---|---|---|
| TH estructura | R/W | R/W | R/W | R | R | R | R/W sede | R | R propio | R |
| TH requisiciones | R/W | R/W/aprobar | R/W/aprobar | — | — | — | R/W sede | R crear | — | R |
| TH publicación | R/W | R/W | R/W | — | — | — | R/W sede | — | — | R |
| TH candidatos | R/W | R/W | R/W | R concepto | — | — | R sede | R | — | R |
| TH selección | R/W | R/W | R/W | R concepto | — | — | R sede | R evaluar | — | R |
| TH contratación | R/W | R/W | R/W | — | — | R revisar | R sede | — | — | R |
| TH vinculación | R/W | R/W | R/W | — | — | — | — | — | — | R |
| SST exámenes | R/W | R/W | R estado | R/W | — | — | R sede | — | — | R |
| SST conceptos | R/W | R/W | R solo concepto | R/W | — | — | — | — | — | R |
| SST recomendaciones | R/W | R/W | R aplicable | R/W | — | — | R sede | R aplicable | R propia | R |
| NM turnos | R/W | R/W | R | — | R/W | — | R/W sede | R | R propio | R |
| NM novedades | R/W | R/W | R/W | R restricción | R/W | — | R sede | R | R propia | R |
| NM nómina | R/W | R/W | R | — | R/W | — | — | — | R propio | R |
| JR casos | R/W | R/W | R remite | — | — | R/W | — | — | — | R |
| JR documentos | R/W | R/W | R remite | — | — | R/W | — | — | — | R |

**Regla de confidencialidad:** TH y Nómina solo ven concepto de aptitud y recomendaciones/restricciones laborales, nunca diagnósticos ni historia clínica. SST es el único con acceso completo a datos médicos.

**Permisos propuestos:** `sst.exam.*`, `sst.concept.*`, `sst.recommendation.*`, `nm.shift.*`, `nm.novelty.*`, `nm.payroll.*`, `jr.case.*`, `jr.document.*`, `th.requisition.*`, `th.approval.*`, `th.selection.*`, `th.hiring.*`.

---

## 6. Tablas existentes reutilizables y cambios necesarios

### 6.1 Reutilizar sin cambios

- `core.tenants`, `core.sites`, `core.roles`, `core.permissions`, `core.role_permissions`, `core.memberships`, `core.membership_roles`, `core.tenant_settings`.
- `hr.employees`, `hr.employee_sites`, `hr.job_profiles`, `hr.job_profile_requirements`, `hr.employee_documents`, `hr.employee_requests`, `hr.notifications`.
- `sst.tenant_profiles`, `sst.standards_catalog`, `sst.tenant_standards`.
- `audit.event_log`, `audit.login_events`.
- `billing.*`.

### 6.2 Reutilizar con extensión

- `core.areas`: agregar responsable y jerarquía.
- `core.positions`: agregar código y relación opcional con área.
- `hr.job_requisitions`: agregar área, cantidad, tipo de necesidad, fecha.
- `hr.vacancies`: agregar área, cargo.
- `hr.applications`: agregar etapa actual y puntaje.
- `hr.contracts`: usarla como única tabla de contratos.

### 6.3 Crear

- `core.area_position_needs`.
- `hr.requisition_approvals`, `hr.interviews`, `hr.assessments`, `hr.employment_history`.
- `sst.occupational_exam_requests`, `sst.occupational_exams`, `sst.occupational_concepts`, `sst.occupational_recommendations`.
- `nm.shifts`, `nm.shift_assignments`, `nm.payroll_novelties`, `nm.payroll_runs`, `nm.payroll_items`.
- `jr.legal_cases`, `jr.legal_documents`, `jr.legal_reviews`, `jr.legal_deadlines`.

### 6.4 Eliminar / consolidar

- `hr.employment_contracts`: eliminar y usar `hr.contracts`.
- `public.diag_child`: eliminar.
- No duplicar `employees`, `contracts`, `areas`, `positions`.

---

## 7. Plan de implementación por fases y pruebas de aceptación

### Fase 0 — Consolidación y fundamentos
- Unificar contratos en `hr.contracts`; eliminar `employment_contracts`.
- Crear esquema de módulos backend/frontend (`th`, `sst`, `nm`, `jr`, `shared`).
- Crear permisos nuevos y asignarlos a roles del sistema.
- Prueba: typecheck, build, tests existentes; contrato creado en `hr.contracts`.

### Fase 1 — Estructura organizacional (TH)
- CRUD de áreas, cargos y planta (`area_position_needs`).
- Comparativo requerido vs. vinculado y déficit.
- UI de estructura organizacional.
- Prueba: crear área, cargo, necesidad; ver déficit; RLS por sede.

### Fase 2 — Requisición y aprobaciones
- Extender `job_requisitions`; crear `requisition_approvals`.
- Flujo aprobar/rechazar/devolver con historial.
- UI de requisiciones y bandeja de aprobación.
- Prueba: requisición no avanza sin aprobación; historial completo.

### Fase 3 — Publicación y postulaciones
- Publicar/cerrar/pausar vacantes; portal público por empresa.
- Postulación con CV y validación de duplicados.
- Prueba: vacante visible solo para su empresa; postulación única.

### Fase 4 — Selección (TH)
- Entrevistas, pruebas, evaluaciones y decisión final.
- Etapas configurables por cargo.
- Prueba: cada etapa conserva responsable, fecha y resultado.

### Fase 5 — Exámenes ocupacionales (SST)
- Solicitud desde TH; gestión en SST; concepto y recomendaciones.
- Restricción de acceso a datos médicos.
- Prueba: TH no puede leer diagnóstico; SST sí; recomendación visible para TH.

### Fase 6 — Contratación y vinculación
- Validación documental, contrato en `hr.contracts`, revisión JR opcional.
- Vinculación sin duplicar trabajador.
- Prueba: no se vincula sin requisitos; no se duplica persona.

### Fase 7 — Nómina (NM)
- Turnos, novedades, horas extras, recargos, liquidación.
- Integración con TH (ingresos, retiros, cambios).
- Prueba: novedad aprobada afecta liquidación; trazabilidad.

### Fase 8 — Jurídica (JR)
- Casos, documentos, revisiones y vencimientos.
- Integración con contratación de TH.
- Prueba: documento versionado; vencimiento notificado.

### Fase 9 — Integración y endurecimiento
- RLS por módulo, auditoría de transiciones, pruebas E2E.
- Prueba: aislamiento entre empresas y módulos; matriz de permisos.

---

## 8. Decisiones confirmadas (2026-10-27)

1. **Aprobación de requisición:** la crea el coordinador del área (con PDF adjunto), la aprueba la jefatura de Talento Humano. Los analistas de selección publican la vacante.
2. **Roles:** se crean roles del sistema con permisos propios: `th_manager`, `th_analyst`, `area_coordinator`, `sst_manager`, `nm_manager`, `jr_manager`.
3. **Confidencialidad médica:** TH solo ve concepto de aptitud y recomendaciones/restricciones; nunca diagnósticos ni historia clínica.
4. **Nómina:** módulo prospectivo creado, sin configuración funcional en esta entrega.
5. **Pruebas DISC/psicométricas:** TH decide por punto si se registran manualmente o se integran con proveedor externo.

## 9. Estado de implementación

- **Fase 0 completada:** contratos consolidados en `hr.contracts`; `hr.employment_contracts` eliminada; roles y permisos TH/SST/NM/JR creados; `company_admin` con permisos de aprobación/publicación.
- **Fase 1 completada:** `core.area_position_needs`, columnas de jerarquía en áreas, módulo backend `th/organization`, API `/v1/tenant/th/*` y página `Estructura TH` con comparativo requerido vs. vinculado y déficit.
- Pendiente de validación por el usuario antes de la Fase 2 (requisición + aprobaciones + PDF).

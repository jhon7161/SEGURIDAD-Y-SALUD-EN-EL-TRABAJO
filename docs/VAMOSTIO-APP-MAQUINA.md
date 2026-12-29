# VAMOSTIO · inventario completo de la aplicación

> Archivo generado automáticamente el 2026-12-29T23:12:21.006Z por `frontend/scripts/export-app-machine.mjs`.
> No editar a mano: ejecuta `npm run export:app-machine` en `frontend` para regenerarlo.
> Inventario completo legible por máquina: [`VAMOSTIO-APP-MAQUINA.json`](VAMOSTIO-APP-MAQUINA.json).

Archivo generado automáticamente desde el código y las migraciones. No contiene secretos ni datos reales de empresas. No editar a mano: ejecutar `npm run export:app-machine` en frontend.

## Resumen

| Área | Cantidad |
| --- | --- |
| Rutas totales | 107 |
| Páginas | 40 |
| Redirecciones | 67 |
| Rutas con permisos | 55 |
| Grupos de navegación | 0 |
| Endpoints frontend (RTK Query) | 447 |
| Endpoints backend (Fastify) | 485 |
| Tablas de base de datos | 234 |
| Esquemas de base de datos | 8 |
| Migraciones SQL | 216 |
| Buckets de Storage | 6 |
| Roles del sistema/demo | 14 |
| Permisos identificados | 86 |
| Estándares SST (Res. 0312/2019) | 60 |
| Componentes SST | 10 |
| Indicadores SST | 44 (6 oficiales + 9 resultados complementarios) |
| Normas en el catálogo legal | 67 |
| Alertas normativas | 15 |
| Términos del glosario | 37 |
| Obligaciones Capítulo 6 | 21 |
| Fichas legales ampliadas | 5 |
| Temas de Talento Humano | 14 |
| Fichas de módulos de la app | 44 |
| Preguntas frecuentes | 30 |
| Documentos exigidos del SG-SST | 16 |
| Documentos en docs/ | 54 |
| Especificaciones E2E / pruebas E2E | 37 / 263 |
| Pruebas backend unitarias / integración | 280 / 143 |

## 1. Aplicación y arquitectura

- **Producto:** VAMOSTIO (OPTIMUS).
- **Descripción:** Plataforma multiempresa de gestión de Talento Humano, Seguridad y Salud en el Trabajo (SG-SST), nómina/turnos y cumplimiento jurídico para empresas colombianas.
- **Frontend:** React + TypeScript + Vite + Redux Toolkit + RTK Query + React Router + Supabase Auth.
- **Backend:** Fastify + TypeScript + Zod + PostgreSQL (Supabase) + RLS + Supabase Storage.
- **Fuente frontend:** 519 archivos TS/TSX/CSS; api, auth, compliance, platform, tenant, th.
- **Fuente backend:** 217 archivos TS.

### Reglas de arquitectura y acceso

- Aplicación multiempresa (multi-tenant): cada empresa tiene tenants, sedes, áreas, cargos, colaboradores y roles propios.
- Frontend SPA con Vite y RTK Query; el backend Fastify expone /v1 y valida JWT de Supabase Auth.
- PostgreSQL con esquemas separados: core (identidad, roles, sedes y configuración), hr (talento humano y selección), sst (SG-SST, salud ocupacional y cumplimiento), nm (turnos y nómina), billing (planes y suscripciones) y audit (bitácora); app y ops contienen funciones y objetos de soporte.
- El frontend usa Supabase solo para autenticación y acceso firmado a Storage; los datos de negocio pasan por la API.
- El Asistente SST funciona 100 % local en el frontend y reutiliza catálogos, hooks y datos agregados de la empresa.

### Seguridad y multiempresa

- La API aplica autenticación, contexto de empresa y permisos con guards (tenantGuard, tenantDbGuard, tenantDbAnyGuard y tenantSessionGuard).
- RLS refuerza el aislamiento por empresa y sede en PostgreSQL.
- read_only bloquea escrituras cuando la suscripción no está activa.
- Un colaborador (employee_id) accede a su propio espacio y a recursos propios; los permisos de detalle clínico están separados.
- Los auditores del Ministerio tienen permiso sst.audit y solo pueden evaluar estándares y dejar recomendaciones, sin modificar la operación de la empresa.

- **Buckets:** contracts (privado), employee-documents (privado), job-profiles (privado), platform-assets (público), sst-evidence (privado), tenant-assets (público).
- **Variables de entorno (solo nombres):** backend NODE_ENV, PORT, HOST, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET, DATABASE_URL_APP_BACKEND, SUPABASE_DB_PASSWORD, CORS_ORIGINS, APP_BASE_DOMAIN, APP_PUBLIC_URL, RATE_LIMIT_MAX, COMPLIANCE_EMAIL_ALERTS_ENABLED; frontend VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_URL, VITE_SALES_EMAIL.

### Roles

| Código | Nombre | Alcance | Solo lectura |
| --- | --- | --- | --- |
| area_coordinator | Coordinador de Área | site | No |
| auditor | Auditor | tenant | Sí |
| company_admin | Administrador de empresa | tenant | No |
| employee | Colaborador | site | No |
| hr_manager | Gestor de talento humano | tenant | No |
| jr_manager | Jefe Jurídico | tenant | No |
| national_hr_manager | Gerente nacional de talento humano | tenant | Sí |
| national_sst_coordinator | Coordinador nacional de SST | tenant | Sí |
| nm_manager | Jefe de Nómina | tenant | No |
| site_admin | Administrador de sede | site | No |
| sst_manager | Gestor de SST | tenant | No |
| supervisor | Supervisor | site | No |
| th_analyst | Analista de Selección | tenant | No |
| th_manager | Jefe de Talento Humano | tenant | No |

Permisos identificados: **86** (catálogo completo en `accessControl.permissions` del JSON).

## 2. Rutas de la aplicación

Total: **107** rutas (40 páginas, 67 redirecciones). Acceso: authenticated (2), public (6), tenant (99).

| Ruta | Tipo | Componente / destino | Acceso / permisos | Guía del asistente |
| --- | --- | --- | --- | --- |
| / | page | HomeRedirect | Pública | frontend/src/components/RequireAuth.tsx |
| /* | redirect | → / | Pública |  |
| /app | page | TenantHomePage | Empresa | frontend/src/features/tenant/TenantHomePage.tsx |
| /app/afiliaciones | page | AfiliacionesPage | Empresa · employee.read · Regla adicional | Afiliaciones y seguridad social |
| /app/colaboradores | page | ColaboradoresPage | Empresa · employee.read | Colaboradores y perfiles |
| /app/colaboradores/:id | redirect | → /app/colaboradores?colaborador=:id | Empresa · employee.read |  |
| /app/comites | page | ComitesConvivenciaPage | Empresa | Comités y elecciones (COPASST y Convivencia Laboral) |
| /app/configuracion | page | TenantSettingsPage | Empresa · settings.read | frontend/src/features/tenant/TenantSettingsPage.tsx |
| /app/convivencia | redirect | → /app/comites?seccion=convivencia | Empresa | Convivencia laboral y canal confidencial |
| /app/cumplimiento | page | CumplimientoPage | Empresa · compliance.read · Regla adicional | Cumplimiento anual |
| /app/cumplimiento/anual | redirect | → /app/cumplimiento | Empresa |  |
| /app/cumplimiento/calendario | redirect | → /app/cumplimiento?seccion=calendario | Empresa |  |
| /app/cumplimiento/calendario-anual | redirect | → /app/cumplimiento?seccion=calendario | Empresa |  |
| /app/cumplimiento/cierre | redirect | → /app/cumplimiento?seccion=cierre | Empresa |  |
| /app/cumplimiento/cierre-anual | redirect | → /app/cumplimiento?seccion=cierre | Empresa |  |
| /app/cumplimiento/obligaciones/:id | redirect | → /app/cumplimiento?obligacion=:id | Empresa |  |
| /app/cumplimiento/tablero | redirect | → /app/cumplimiento | Empresa |  |
| /app/emo | redirect | → /app/sst/salud?seccion=emo | Empresa |  |
| /app/equipo/historial | redirect | → /app/colaboradores?seccion=historial | Empresa · employee.read · Regla adicional |  |
| /app/estabilidad-laboral | redirect | → /app/colaboradores?seccion=estabilidad | Empresa · employee.read | Estabilidad laboral reforzada |
| /app/estructura | page | EstructuraPage | Empresa · site.read / job_profile.read / area.read | Sedes y áreas |
| /app/higiene | redirect | → /app/sst/riesgos?seccion=higiene | Empresa |  |
| /app/juridica | page | TenantLegalPage | Empresa · contract.read | Contratos y gestión jurídica |
| /app/mi-capacitacion | redirect | → /app/mi-perfil?seccion=capacitacion | Empresa · Regla adicional |  |
| /app/mi-induccion | redirect | → /app/mi-perfil?seccion=induccion | Empresa · Regla adicional |  |
| /app/mi-perfil | page | MiPerfilPage | Empresa · Regla adicional | Mi espacio del colaborador |
| /app/nomina | page | TenantPayrollPage | Empresa · nm.payroll.read / nm.payroll.manage | Nómina mensual |
| /app/novedades | page | EmployeeRequestsPage | Empresa · employee_request.read · Regla adicional | Novedades: incapacidades, licencias, SOAT y calamidad |
| /app/onboarding | page | TenantOnboardingPage | Empresa · employee.read | Vinculación del colaborador (onboarding) |
| /app/perfil-sociodemografico | redirect | → /app/sst/salud?seccion=sociodemografico | Empresa |  |
| /app/perfiles | redirect | → /app/estructura?seccion=perfiles | Empresa |  |
| /app/pesv | page | PesvPage | Empresa · sst.read / pesv.manage / sst.manage | PESV · Seguridad vial |
| /app/politica-sst | redirect | → /app/sst/direccion?seccion=politica | Empresa |  |
| /app/reclutamiento | page | ReclutamientoPage | Empresa · recruitment.read | frontend/src/features/tenant/ReclutamientoPage.tsx |
| /app/reclutamiento/entrevistas | redirect | → /app/reclutamiento?seccion=entrevistas | Empresa · recruitment.read |  |
| /app/reclutamiento/metricas | redirect | → /app/reclutamiento?seccion=metricas | Empresa · recruitment.read |  |
| /app/reubicaciones | redirect | → /app/sst/salud?seccion=reubicaciones | Empresa |  |
| /app/roles | page | TenantRolesPage | Empresa · role.read | Roles, usuarios y permisos |
| /app/sedes | redirect | → /app/estructura?seccion=sedes | Empresa | Sedes y áreas |
| /app/sst | page | SstHubPage | Empresa | Ciclo anual SG-SST: diseño, seguimiento y cierre |
| /app/sst/actividad-economica | redirect | → /app/sst/direccion?seccion=actividad-economica | Empresa |  |
| /app/sst/auditoria | redirect | → /app/sst?seccion=auditoria | Empresa |  |
| /app/sst/autoevaluacion | redirect | → /app/sst?seccion=mapa | Empresa |  |
| /app/sst/campana | page | SstRoutePage | Empresa · sst.read | frontend/src/features/tenant/sst/SstRoutePage.tsx |
| /app/sst/casos | page | TenantSstCasesPage | Empresa | frontend/src/features/tenant/sst/TenantSstCasesPage.tsx |
| /app/sst/casos/:id | redirect | → /app/sst/comunicacion?caso=:id | Empresa |  |
| /app/sst/casos/nuevo | redirect | → /app/sst/comunicacion | Empresa |  |
| /app/sst/comunicacion | page | SstCommunicationPage | Empresa · sst.read | Casos por áreas y comunicación |
| /app/sst/consolidado | redirect | → /app/sst?seccion=ciclo | Empresa · sst.read |  |
| /app/sst/cumplimiento/auditoria | redirect | → /app/sst?seccion=auditoria | Empresa · sst.read | Panel de auditoría del SG-SST |
| /app/sst/cumplimiento/autoevaluacion | redirect | → /app/sst?seccion=mapa | Empresa · sst.read |  |
| /app/sst/cumplimiento/condicionales | redirect | → /app/sst?seccion=condicionales | Empresa · sst.read | Requisitos condicionales del SG-SST |
| /app/sst/cumplimiento/estandares | redirect | → /app/sst?seccion=mapa | Empresa · sst.read |  |
| /app/sst/cumplimiento/estandares/:code | redirect | → /app/sst?seccion=estandares&estandar=:code | Empresa · sst.read | Trabajar un estándar: registro, guía, historial y auditoría |
| /app/sst/cumplimiento/mapa | redirect | → /app/sst?seccion=mapa | Empresa · sst.read | Mapa PHVA y autoevaluación 0312 |
| /app/sst/cumplimiento/mediciones | redirect | → /app/sst?seccion=mediciones | Empresa · sst.read | Mediciones e indicadores del SG-SST |
| /app/sst/direccion | page | SstDireccionPage | Empresa | Política del SG-SST y acuse de recibo |
| /app/sst/direccion/actividad-economica | redirect | → /app/sst/direccion?seccion=actividad-economica | Empresa · sst.read | Actividad económica, riesgo y plan aplicable |
| /app/sst/direccion/politica | redirect | → /app/sst/direccion?seccion=politica | Empresa | Política del SG-SST y acuse de recibo |
| /app/sst/direccion/rendicion | redirect | → /app/sst/direccion?seccion=rendicion | Empresa · sst.read |  |
| /app/sst/dominios/:domainId | redirect | → /app/sst?seccion=mapa | Empresa |  |
| /app/sst/emergencias | page | TenantEmergencyPage | Empresa · sst.read | Plan de emergencias, brigadas y simulacros |
| /app/sst/entorno-saludable | redirect | → /app/sst/salud?seccion=entorno | Empresa · sst.read | Entornos saludables y bienestar |
| /app/sst/entrega-epp | redirect | → /app/sst/operacion/epp | Empresa |  |
| /app/sst/epp | redirect | → /app/sst/operacion/epp | Empresa |  |
| /app/sst/estandares | redirect | → /app/sst?seccion=mapa | Empresa |  |
| /app/sst/estandares/:code | redirect | → /app/sst?seccion=estandares&estandar=:code | Empresa |  |
| /app/sst/eventos | page | SstAtelPage | Empresa · sst.read / sst.manage | AT / EL · Accidentes y enfermedades laborales |
| /app/sst/gestion | redirect | → /app/sst/mejora | Empresa |  |
| /app/sst/induccion | redirect | → /app/sst/personas/induccion | Empresa |  |
| /app/sst/inspecciones | page | SstInspectionsPage | Empresa · sst.read | Inspecciones del mes |
| /app/sst/matrices | redirect | → /app/sst/riesgos?seccion=matrices | Empresa |  |
| /app/sst/matrices/:id | redirect | → /app/sst/riesgos?seccion=matrices&matriz=:id | Empresa |  |
| /app/sst/mejora | page | TenantSstManagementPage | Empresa · sst.read | Planes, programas y mejora |
| /app/sst/operacion/entrega-epp | redirect | → /app/sst/operacion/epp | Empresa · sst.read | Entrega de EPP en 3 pasos |
| /app/sst/operacion/epp | page | TenantEppPage | Empresa · sst.read | EPP: inventario, matriz y entregas |
| /app/sst/personas/comites | redirect | → /app/comites?seccion=copasst | Empresa | Comités y elecciones (COPASST y Convivencia Laboral) |
| /app/sst/personas/induccion | page | TenantInductionPage | Empresa · sst.manage | Inducción, reinducción y capacitación |
| /app/sst/pesv | redirect | → /app/pesv | Empresa |  |
| /app/sst/profesiograma | redirect | → /app/sst/salud?seccion=profesiograma | Empresa |  |
| /app/sst/riesgos | page | RiesgosPage | Empresa · sst.read | Matriz de peligros y valoración del riesgo (GTC 45) |
| /app/sst/riesgos/higiene | redirect | → /app/sst/riesgos?seccion=higiene | Empresa · sst.read | Higiene ocupacional y mediciones ambientales |
| /app/sst/riesgos/matrices | redirect | → /app/sst/riesgos?seccion=matrices | Empresa · sst.read | Matrices flexibles |
| /app/sst/riesgos/matrices/:id | redirect | → /app/sst/riesgos?seccion=matrices&matriz=:id | Empresa · sst.read |  |
| /app/sst/ronda-mensual | page | SstRoutePage | Empresa · sst.read | frontend/src/features/tenant/sst/SstRoutePage.tsx |
| /app/sst/ruta | page | SstRoutePage | Empresa · sst.read | Ruta SST por fases |
| /app/sst/salud | page | SaludOcupacionalPage | Empresa · sst.read / sst.medical.read | EMO: exámenes médicos ocupacionales |
| /app/sst/salud/emo | redirect | → /app/sst/salud?seccion=emo | Empresa · sst.read | EMO: exámenes médicos ocupacionales |
| /app/sst/salud/profesiograma | redirect | → /app/sst/salud?seccion=profesiograma | Empresa · sst.read | Profesiograma y perfiles de cargo |
| /app/sst/salud/reubicaciones | redirect | → /app/sst/salud?seccion=reubicaciones | Empresa · sst.read / sst.medical.read | Reubicación laboral y recomendaciones |
| /app/sst/salud/sociodemografico | redirect | → /app/sst/salud?seccion=sociodemografico | Empresa · sst.medical.read | Perfil sociodemográfico |
| /app/sst/salud/sve | redirect | → /app/sst/salud?seccion=sve | Empresa · sst.read / sst.medical.read | Vigilancia epidemiológica (SVE) |
| /app/sst/sgsst | redirect | → /app/sst?seccion=mapa | Empresa · sst.read |  |
| /app/sst/sgsst/:componentCode | redirect | → /app/sst?componente=:componentCode | Empresa · sst.read |  |
| /app/sst/sgsst/configuracion | redirect | → /app/sst?seccion=mapa | Empresa · sst.read |  |
| /app/tallas | redirect | → /app/sst/operacion/epp | Empresa · sst.read / employee.read |  |
| /app/th/cargos/:id | redirect | → /app/estructura?cargo=:id | Empresa |  |
| /app/th/estructura | redirect | → /app/estructura?seccion=estructura | Empresa |  |
| /app/turnos | page | TenantShiftsPage | Empresa · nm.shift.manage | Cuadro de turnos y liquidación |
| /app/usuarios | page | TenantUsersPage | Empresa · membership.read | frontend/src/features/tenant/TenantUsersPage.tsx |
| /app/vencimientos | page | TenantCompliancePage | Empresa · Regla adicional | Documentos y vencimientos |
| /cambiar-contrasena | page | ChangePasswordPage | Autenticado | frontend/src/features/auth/ChangePasswordPage.tsx |
| /empresa/:slug | page | TenantPublicPage | Pública | frontend/src/features/tenant/TenantPublicPage.tsx |
| /empresa/:slug/login | page | LoginPage | Pública | frontend/src/features/auth/LoginPage.tsx |
| /empresa/:slug/vacantes | page | TenantPublicVacanciesPage | Pública | frontend/src/features/tenant/TenantPublicVacanciesPage.tsx |
| /login | page | LoginPage | Pública | frontend/src/features/auth/LoginPage.tsx |
| /plataforma | page | PlatformPage | Autenticado | Plantillas de cumplimiento anual (plataforma) |

## 3. Módulos funcionales de la app (fichas del Asistente SST)

| Módulo | Ruta | Grupo | Permisos | Estándares |
| --- | --- | --- | --- | --- |
| Ciclo anual SG-SST: diseño, seguimiento y cierre | /app/sst | Cumplimiento | sst.read para consultar; sst.manage para guardar el diseño, publicar y cerrar el ciclo. | — |
| Mapa PHVA y autoevaluación 0312 | /app/sst/cumplimiento/mapa | Cumplimiento | sst.read para consultar; sst.manage para editar, finalizar y ajustar la población adicional. | — |
| Trabajar un estándar: registro, conexiones, guía, historial y auditoría | /app/sst/cumplimiento/mapa | Cumplimiento | sst.read para ver; sst.manage para editar registros; sst.audit para evaluar como auditor. | — |
| Mediciones e indicadores del SG-SST | /app/sst/cumplimiento/mediciones | Cumplimiento | sst.read; sst.manage para editar metas, análisis y población adicional. | 3.3.1, 3.3.2, 3.3.3, 3.3.4, 3.3.5, 3.3.6, 6.1.1 |
| Ruta SST por fases | /app/sst/ruta | Cumplimiento | sst.read | — |
| Planes, programas y mejora | /app/sst/mejora | Mejora | sst.read; sst.manage para crear y editar. | 1.2.1, 1.2.2, 1.2.3, 2.4.1, 3.2.1, 3.2.2, 3.2.3, 7.1.1, 7.1.2, 7.1.3, 7.1.4 |
| Política del SG-SST y acuse de recibo | /app/sst/direccion/politica | Dirección | sst.read para leer; sst.manage para editar y publicar. | 2.1.1, 2.2.1 |
| Actividad económica, riesgo y plan aplicable | /app/sst/direccion/actividad-economica | Dirección | sst.read; sst.manage para modificar la configuración. | 1.1.4, 4.1.1, 4.2.6, 3.1.3 |
| Rendición de cuentas del SG-SST | /app/sst/direccion?seccion=rendicion | Dirección | sst.read; sst.manage para editar. | 2.6.1, 1.1.3 |
| Requisitos condicionales del SG-SST | /app/sst/cumplimiento/condicionales | Cumplimiento | sst.read; sst.manage para editar. | 2.4.1, 2.7.1, 6.1.1 |
| Panel de auditoría del SG-SST | /app/sst/cumplimiento/auditoria | Cumplimiento | sst.read para consultar; sst.audit para evaluar como auditor. | 6.1.2, 6.1.4 |
| Comités y elecciones (COPASST y Convivencia Laboral) | /app/sst/personas/comites | Personas | sst.read para consultar; sst.manage para gestionar el proceso. | 1.1.6, 1.1.7, 1.1.8 |
| Casos por áreas y comunicación | /app/sst/comunicacion | Personas | Los trabajadores pueden reportar; la gestión depende del permiso y del rol en SST. | — |
| Inducción, reinducción y capacitación | /app/sst/personas/induccion | Personas | sst.manage para crear cursos; los trabajadores acceden a su propio espacio. | 1.2.1, 1.2.2, 1.2.3 |
| EMO: exámenes médicos ocupacionales | /app/sst/salud/emo | Salud ocupacional | sst.medical.read para ver detalle clínico; sst.manage o permisos clínicos para crear y editar. Sin permiso clínico solo se ve el estado del examen. | 3.1.3, 3.1.4, 3.1.5, 3.1.6, 1.1.5 |
| Profesiograma y perfiles de cargo | /app/sst/salud/profesiograma | Salud ocupacional | sst.read; sst.manage para editar. | 3.1.3, 1.2.1, 4.2.6 |
| Perfil sociodemográfico | /app/sst/salud/sociodemografico | Salud ocupacional | Requiere sst.read y sst.medical.read para ver el detalle. | 3.1.1 |
| Vigilancia epidemiológica (SVE) | /app/sst/salud/sve | Salud ocupacional | sst.medical.read para el detalle; el registro agregado requiere sst.manage. | 3.1.1, 1.1.5, 3.1.4, 3.1.6 |
| Reubicación laboral y recomendaciones | /app/sst/salud/reubicaciones | Salud ocupacional | sst.medical.read y sst.manage según el rol. | 3.1.6, 3.3.2 |
| Matriz de peligros y valoración del riesgo (GTC 45) | /app/sst/riesgos | Riesgos | sst.read; sst.manage para crear y editar. | 4.1.1, 4.1.2, 4.1.3, 4.2.1 |
| Matrices flexibles | /app/sst/riesgos/matrices | Riesgos | sst.read; sst.manage para editar. | 2.7.1, 4.1.1 |
| Higiene ocupacional y mediciones ambientales | /app/sst/riesgos/higiene | Riesgos | sst.read; sst.manage para editar. | 4.1.4, 4.1.1, 3.1.4 |
| EPP: inventario, matriz y entregas | /app/sst/operacion/epp | Operación | sst.read; sst.manage para crear, editar y entregar. | 4.2.6, 4.2.4 |
| Entrega de EPP en 3 pasos | /app/sst/operacion/entrega-epp | Operación | sst.manage y empresa habilitada. | 4.2.6 |
| Plan de emergencias, brigadas y simulacros | /app/sst/emergencias | Emergencias | sst.read; sst.manage para crear y editar. | 5.1.1, 5.1.2 |
| Inspecciones del mes | /app/sst/inspecciones | Operación | sst.read; sst.manage para editar. | 3.1.8, 3.1.9, 4.2.4 |
| Entornos saludables y bienestar | /app/sst/entorno-saludable | Salud ocupacional | sst.read; sst.manage para editar. | 3.1.7, 2.4.1, 1.2.1 |
| Colaboradores y perfiles | /app/colaboradores | Talento humano | employee.read para consultar; permisos de gestión de empleados para crear y editar. | — |
| Vinculación del colaborador (onboarding) | /app/onboarding | Talento humano | employee.read y permisos de gestión de vinculación. | — |
| Afiliaciones y seguridad social | /app/afiliaciones | Talento humano | employee.read según rol; permisos de gestión de afiliaciones para editar. | 1.1.4 |
| Cuadro de turnos y liquidación | /app/turnos | Nómina | nm.shift.manage. | — |
| Nómina mensual | /app/nomina | Nómina | nm.payroll.read para consultar; nm.payroll.manage para crear, liquidar y ajustar. | — |
| Novedades: incapacidades, licencias, SOAT y calamidad | /app/novedades | Talento humano | Los colaboradores gestionan sus novedades; revisar requiere permiso de revisión (can_review_requests o permisos de nómina). | — |
| Contratos y gestión jurídica | /app/juridica | Talento humano | contract.read; permisos de gestión contractual para crear y editar. | — |
| Estabilidad laboral reforzada | /app/estabilidad-laboral | Talento humano | Permisos de talento humano; consulta con employee.read. | — |
| Documentos y vencimientos | /app/vencimientos | Talento humano | Depende del rol: el colaborador ve sus finanzas/documentos; la empresa gestiona todos. | — |
| Mi espacio del colaborador | /app/mi-perfil | Colaborador | — | — |
| Sedes y áreas | /app/sedes | Administración | site.read; administración de empresa para editar. | — |
| Roles, usuarios y permisos | /app/roles | Administración | role.read, membership.read, settings.read según el módulo. | — |
| Cumplimiento anual | /app/cumplimiento | Cumplimiento | compliance.read para consultar; compliance.manage para actualizar, asignar y crear tareas manuales; compliance.close para cerrar y radicar. | — |
| PESV · Seguridad vial | /app/pesv | Cumplimiento | pesv.manage o sst.manage para crear y editar; sst.read para consultar; el módulo además requiere estar habilitado por el superadministrador para la empresa. | 2.4.1, 2.7.1, 6.1.1 |
| AT / EL · Accidentes y enfermedades laborales | /app/sst/eventos | SGSST | sst.manage para crear o editar; sst.read para consultar. | 3.2.1, 3.2.2, 3.2.3 |
| Convivencia laboral y canal confidencial | /app/convivencia | Convivencia | Reuniones/actas: sst.manage. Casos confidenciales: convivencia.case.read más membresía activa del comité o liderazgo SST/TH. Reportes de acoso: compliance.close para consultarlos y gestionarlos. | — |
| Plantillas de cumplimiento anual (plataforma) | /plataforma | Plataforma | Solo superadministrador de plataforma (platform_admin). | — |

## 4. API

### Endpoints frontend (RTK Query)

Total: **447** endpoints definidos en los módulos de `tenantApi.ts` y en `platformApi.ts`. Por alcance: platform (15), public (4), tenant (428).

### Endpoints backend (Fastify)

Total: **485** endpoints registrados. Por alcance: auth (2), other (2), platform (17), public (7), tenant (457).

| Área | Endpoints |
| --- | --- |
| auth | 2 |
| health | 2 |
| platform | 17 |
| public | 7 |
| sst | 197 |
| tenant | 247 |
| th | 13 |

### Prefijos registrados en `backend/src/app.ts`

| Módulo | Prefijo | Archivo |
| --- | --- | --- |
| helmet | (sin prefijo) | backend/src/routes/helmet.ts |
| cors | (sin prefijo) | backend/src/routes/cors.ts |
| rateLimit | (sin prefijo) | backend/src/routes/rateLimit.ts |
| dbPlugin | (sin prefijo) | backend/src/plugins/db.ts |
| healthRoutes | (sin prefijo) | backend/src/routes/health.ts |
| authRoutes | (sin prefijo) | backend/src/routes/auth.ts |
| publicRoutes | /v1/public | backend/src/routes/public.ts |
| platformTenantRoutes | /v1/platform | backend/src/routes/platform/tenants.ts |
| platformPlanRoutes | /v1/platform | backend/src/routes/platform/plans.ts |
| platformComplianceRoutes | /v1/platform | backend/src/routes/platform/compliance.ts |
| tenantSettingsRoutes | /v1/tenant | backend/src/routes/tenant/settings.ts |
| tenantSiteRoutes | /v1/tenant | backend/src/routes/tenant/sites.ts |
| tenantRoleRoutes | /v1/tenant | backend/src/routes/tenant/roles.ts |
| tenantJobProfileRoutes | /v1/tenant | backend/src/routes/tenant/job-profiles.ts |
| tenantEmployeeRoutes | /v1/tenant | backend/src/routes/tenant/employees.ts |
| tenantOnboardingRoutes | /v1/tenant | backend/src/routes/tenant/onboarding.ts |
| tenantRecruitmentRoutes | /v1/tenant | backend/src/routes/tenant/recruitment.ts |
| tenantComplianceRoutes | /v1/tenant | backend/src/routes/tenant/compliance.ts |
| tenantPayrollRoutes | /v1/tenant | backend/src/routes/tenant/payroll.ts |
| tenantAffiliationRoutes | /v1/tenant | backend/src/routes/tenant/affiliations.ts |
| tenantEmoRoutes | /v1/tenant | backend/src/routes/tenant/emo.ts |
| tenantRelocationRoutes | /v1/tenant | backend/src/routes/tenant/relocations.ts |
| tenantHygieneRoutes | /v1/tenant | backend/src/routes/tenant/hygiene.ts |
| tenantRiskRoutes | /v1/tenant | backend/src/routes/tenant/risks.ts |
| tenantProfesiogramRoutes | /v1/tenant | backend/src/routes/tenant/profesiograms.ts |
| tenantEppRoutes | /v1/tenant | backend/src/routes/tenant/epp.ts |
| tenantSstRoutes | /v1/tenant | backend/src/routes/tenant/sst.ts |
| tenantSstActivitiesRoutes | /v1/tenant | backend/src/routes/tenant/sst-activities.ts |
| tenantSstEcosystemRoutes | /v1/tenant | backend/src/routes/tenant/sst-ecosystem.ts |
| tenantSstLegalEngineRoutes | /v1/tenant | backend/src/routes/tenant/sst-legal-engine.ts |
| tenantSstStandardsRoutes | /v1/tenant | backend/src/routes/tenant/sst-standards.ts |
| tenantSstCourseRoutes | /v1/tenant | backend/src/routes/tenant/sst-courses.ts |
| tenantSstCampaignRoutes | /v1/tenant | backend/src/routes/tenant/sst-campaign.ts |
| tenantSstManagementRoutes | /v1/tenant | backend/src/routes/tenant/sst-management.ts |
| tenantEconomicActivityRoutes | /v1/tenant | backend/src/routes/tenant/economic-activity.ts |
| tenantSstWorkspaceRoutes | /v1/tenant | backend/src/routes/tenant/sst-workspaces.ts |
| tenantSstCommunicationRoutes | /v1/tenant | backend/src/routes/tenant/sst-communication.ts |
| tenantSstEquipmentRoutes | /v1/tenant | backend/src/routes/tenant/sst-equipment.ts |
| tenantSstAuditRoutes | /v1/tenant | backend/src/routes/tenant/sst-audits.ts |
| tenantSstMatrixRoutes | /v1/tenant | backend/src/routes/tenant/sst-matrices.ts |
| tenantSstPolicyRoutes | /v1/tenant | backend/src/routes/tenant/sst-policies.ts |
| tenantSstIndicatorRoutes | /v1/tenant | backend/src/routes/tenant/sst-indicators.ts |
| tenantSstCaseRoutes | /v1/tenant | backend/src/routes/tenant/sst-cases.ts |
| tenantSgsstRoutes | /v1/tenant | backend/src/routes/tenant/sgsst.ts |
| tenantSstAccountabilityRoutes | /v1/tenant | backend/src/routes/tenant/sst-accountability.ts |
| tenantSociodemographicRoutes | /v1/tenant | backend/src/routes/tenant/sociodemographic.ts |
| tenantStabilityRoutes | /v1/tenant | backend/src/routes/tenant/stability.ts |
| tenantCommitteeRoutes | /v1/tenant | backend/src/routes/tenant/committees.ts |
| thOrganizationRoutes | /v1/tenant | backend/src/routes/tenant/th-organization.ts |
| tenantUserRoutes | /v1/tenant | backend/src/routes/tenant/users.ts |
| tenantEmployeeRequestRoutes | /v1/tenant | backend/src/routes/tenant/employee-requests.ts |
| tenantContractRoutes | /v1/tenant | backend/src/routes/tenant/contracts.ts |
| tenantEmergencyRoutes | /v1/tenant | backend/src/routes/tenant/emergency.ts |
| tenantStorageRoutes | /v1/tenant | backend/src/routes/tenant/storage.ts |
| tenantInductionRoutes | /v1/tenant | backend/src/routes/tenant/induction.ts |
| tenantComplianceAnnualRoutes | /v1/tenant | backend/src/routes/tenant/compliance-annual.ts |
| tenantPesvRoutes | /v1/tenant | backend/src/routes/tenant/pesv.ts |

> El detalle de cada endpoint (método, ruta, guards, tags, archivo y línea) está en `frontendApi.endpoints` y `backendApi.endpoints` del JSON.

## 5. Base de datos

Migraciones: **216** (`20261024000000_init.sql` a `20261230000200_sst_legal_versioning.sql`). Tablas: **234** en **8** esquemas con tablas. Esquemas declarados: app, audit, billing, compliance, core, hr, nm, ops, pesv, sst.

| Esquema | Tablas | Con RLS explícito |
| --- | --- | --- |
| audit | 2 | 2 |
| billing | 6 | 6 |
| compliance | 8 | 8 |
| core | 17 | 17 |
| hr | 31 | 30 |
| nm | 20 | 20 |
| pesv | 12 | 0 |
| sst | 138 | 106 |

| Bucket | Público | Límite | MIME permitidos |
| --- | --- | --- | --- |
| contracts | No | 10.00 MB | application/pdf, image/png, image/jpeg |
| employee-documents | No | 10.00 MB | application/pdf, image/png, image/jpeg, image/webp |
| job-profiles | No | 10.00 MB | application/pdf |
| platform-assets | Sí | 10.00 MB | image/png, image/jpeg, image/webp, image/gif |
| sst-evidence | No | 20.00 MB | application/pdf, image/png, image/jpeg, image/webp |
| tenant-assets | Sí | 5.00 MB | image/png, image/jpeg, image/webp, image/gif |

> Columnas, tipos y migraciones de origen de cada tabla están en `database.tables` del JSON.

## 6. SG-SST (Resolución 0312 de 2019 y Decreto 1072 de 2015)

### Estándares mínimos

| Código | Estándar | Fase / grupo | Peso | 7 | 21 | 60 |
| --- | --- | --- | --- | --- | --- | --- |
| 1.1.1 | Responsable del SG-SST | 1 · recursos | 0.5 | Sí | Sí | Sí |
| 1.1.2 | Responsabilidades en el SG-SST | 2 · recursos | 0.5 | — | — | Sí |
| 1.1.3 | Asignación de recursos para el SG-SST | 1 · recursos | 0.5 | — | Sí | Sí |
| 1.1.4 | Afiliación al Sistema General de Riesgos Laborales | 2 · recursos | 0.5 | Sí | Sí | Sí |
| 1.1.5 | Trabajadores de alto riesgo y pensión especial | 1 · recursos | 0.5 | — | — | Sí |
| 1.1.6 | Conformación COPASST | 2 · recursos | 0.5 | — | Sí | Sí |
| 1.1.7 | Capacitación COPASST | 3 · recursos | 0.5 | — | — | Sí |
| 1.1.8 | Conformación Comité de Convivencia Laboral | 2 · recursos | 0.5 | — | Sí | Sí |
| 1.2.1 | Programa de capacitación de promoción y prevención | 3 · capacitacion | 2 | Sí | Sí | Sí |
| 1.2.2 | Inducción y reinducción en SST | 2 · capacitacion | 2 | — | — | Sí |
| 1.2.3 | Responsables del SG-SST con curso de 50 horas | 3 · capacitacion | 2 | — | — | Sí |
| 2.1.1 | Política del SG-SST | 2 · gestion_integral | 1 | — | Sí | Sí |
| 2.2.1 | Objetivos del SG-SST | 3 · gestion_integral | 1 | — | — | Sí |
| 2.3.1 | Evaluación inicial del SG-SST | 3 · gestion_integral | 1 | — | — | Sí |
| 2.4.1 | Plan Anual de Trabajo | 3 · gestion_integral | 2 | Sí | Sí | Sí |
| 2.5.1 | Archivo y retención documental | 3 · gestion_integral | 2 | — | Sí | Sí |
| 2.6.1 | Rendición de cuentas | 3 · gestion_integral | 1 | — | — | Sí |
| 2.7.1 | Matriz legal | 3 · gestion_integral | 2 | — | — | Sí |
| 2.8.1 | Mecanismos de comunicación y auto reporte | 3 · gestion_integral | 1 | — | — | Sí |
| 2.9.1 | Identificación y evaluación para adquisición de bienes y servicios | 3 · gestion_integral | 1 | — | — | Sí |
| 2.10.1 | Evaluación y selección de proveedores y contratistas | 3 · gestion_integral | 2 | — | — | Sí |
| 2.11.1 | Gestión del cambio | 3 · gestion_integral | 1 | — | — | Sí |
| 3.1.1 | Descripción sociodemográfica y diagnóstico de condiciones de salud | 2 · salud | 1 | — | Sí | Sí |
| 3.1.2 | Actividades de medicina del trabajo y promoción de la salud | 2 · salud | 1 | — | Sí | Sí |
| 3.1.3 | Información al médico de los perfiles de cargo | 2 · salud | 1 | — | — | Sí |
| 3.1.4 | Evaluaciones médicas ocupacionales | 2 · salud | 1 | Sí | Sí | Sí |
| 3.1.5 | Custodia de historias clínicas | 2 · salud | 1 | — | — | Sí |
| 3.1.6 | Restricciones y recomendaciones médico-laborales | 2 · salud | 1 | — | Sí | Sí |
| 3.1.7 | Estilos de vida y entornos saludables | 3 · salud | 1 | — | — | Sí |
| 3.1.8 | Agua potable, servicios sanitarios y disposición de basuras | 3 · salud | 1 | — | — | Sí |
| 3.1.9 | Eliminación de residuos sólidos, líquidos o gaseosos | 3 · salud | 1 | — | — | Sí |
| 3.2.1 | Reporte de accidentes de trabajo y enfermedades laborales | 3 · salud | 2 | — | Sí | Sí |
| 3.2.2 | Investigación de incidentes, accidentes y enfermedades laborales | 3 · salud | 2 | — | Sí | Sí |
| 3.2.3 | Registro y análisis estadístico de AT/EL | 3 · salud | 1 | — | — | Sí |
| 3.3.1 | Medición de la frecuencia de accidentalidad | 3 · salud | 1 | — | — | Sí |
| 3.3.2 | Medición de la severidad de accidentalidad | 3 · salud | 1 | — | — | Sí |
| 3.3.3 | Medición de la mortalidad por accidentes de trabajo | 3 · salud | 1 | — | — | Sí |
| 3.3.4 | Medición de la prevalencia de enfermedad laboral | 3 · salud | 1 | — | — | Sí |
| 3.3.5 | Medición de la incidencia de enfermedad laboral | 3 · salud | 1 | — | — | Sí |
| 3.3.6 | Medición del ausentismo por causa médica | 3 · salud | 1 | — | — | Sí |
| 4.1.1 | Metodología de identificación de peligros y valoración de riesgos | 2 · peligros | 4 | — | — | Sí |
| 4.1.2 | Identificación de peligros con participación de todos los niveles | 2 · peligros | 4 | Sí | Sí | Sí |
| 4.1.3 | Identificación de sustancias carcinógenas o de toxicidad aguda | 4 · peligros | 3 | — | — | Sí |
| 4.1.4 | Mediciones ambientales, químicas, físicas y biológicas | 2 · peligros | 4 | — | — | Sí |
| 4.2.1 | Implementación de medidas de prevención y control | 2 · peligros | 2.5 | Sí | — | Sí |
| 4.2.2 | Verificación de medidas por parte de los trabajadores | 4 · peligros | 2.5 | — | — | Sí |
| 4.2.3 | Procedimientos, instructivos, fichas y protocolos | 3 · peligros | 2.5 | — | — | Sí |
| 4.2.4 | Inspecciones sistemáticas a instalaciones, maquinaria o equipos | 3 · peligros | 2.5 | — | — | Sí |
| 4.2.5 | Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas | 3 · peligros | 2.5 | — | Sí | Sí |
| 4.2.6 | Entrega de EPP y verificación con contratistas | 2 · peligros | 2.5 | — | Sí | Sí |
| 5.1.1 | Plan de prevención, preparación y respuesta ante emergencias | 3 · amenazas | 5 | — | Sí | Sí |
| 5.1.2 | Brigada de prevención, preparación y respuesta ante emergencias | 3 · amenazas | 5 | — | Sí | Sí |
| 6.1.1 | Definición de indicadores del SG-SST | 3 · verificacion | 1.25 | — | — | Sí |
| 6.1.2 | Auditoría anual del SG-SST | 3 · verificacion | 1.25 | — | — | Sí |
| 6.1.3 | Revisión por la alta dirección | 3 · verificacion | 1.25 | — | Sí | Sí |
| 6.1.4 | Planificación de auditorías con el COPASST | 3 · verificacion | 1.25 | — | — | Sí |
| 7.1.1 | Acciones preventivas y correctivas | 3 · mejoramiento | 2.5 | — | — | Sí |
| 7.1.2 | Acciones de mejora por revisión de la alta dirección | 3 · mejoramiento | 2.5 | — | — | Sí |
| 7.1.3 | Acciones de mejora por investigaciones de AT/EL | 3 · mejoramiento | 2.5 | — | — | Sí |
| 7.1.4 | Plan de mejoramiento | 3 · mejoramiento | 2.5 | — | — | Sí |

### Indicadores mínimos del artículo 30

| Código | Indicador | Fórmula | Meta | Periodicidad |
| --- | --- | --- | --- | --- |
| 3.3.1 | Frecuencia de accidentalidad | (N.º de AT / N.º de trabajadores) × 100 | 5 | Mensual |
| 3.3.2 | Severidad de accidentalidad | ((Días de incapacidad por AT + días cargados) / N.º de trabajadores) × 100 | 50 | Mensual |
| 3.3.3 | Mortalidad por accidente de trabajo | (AT mortales / N.º total de AT) × 100 | 0 | Anual |
| 3.3.4 | Prevalencia de enfermedad laboral | (Casos existentes de EL / promedio de trabajadores del periodo) × 100.000 | 2000 | Anual |
| 3.3.5 | Incidencia de enfermedad laboral | (Casos nuevos de EL / promedio de trabajadores del periodo) × 100.000 | 1000 | Anual |
| 3.3.6 | Ausentismo por causa médica | (Días de ausencia por incapacidad laboral o común / días programados) × 100 | 1 | Mensual |

Indicadores totales: **44** = 6 oficiales + 9 resultados complementarios + estructura + proceso. El catálogo completo con definición, interpretación, fuente y meta está en `sst.indicators.catalog`.

### Reglas de autoevaluación e indicadores

- El Plan Anual de Trabajo (2.4.1) se administra en su estándar con cronograma mensual, metas, responsables y evidencias.
- Planes y mejora (/app/sst/mejora) concentra registros de gestión: capacitaciones, planes, AT/EL, comités, auditorías, inspecciones, mantenimiento, emergencias, proveedores y acciones.
- Los eventos AT, EL e incidentes se registran como record_type=atel; el análisis estadístico 3.2.3 no cuenta como evento para indicadores.
- Cada empresa define su actividad económica y nivel de riesgo I a V, lo que determina el conjunto de estándares aplicable.
- Los indicadores 3.3.1 a 3.3.6 son los seis resultados mínimos obligatorios del artículo 30 de la Resolución 0312 de 2019.
- Prevalencia e incidencia se expresan por cada 100.000 trabajadores; el resto en porcentaje.
- La frecuencia y la severidad usan el número de trabajadores de la autoevaluación más la población adicional; si falta, el máximo de trabajadores del cuadro de turnos.
- Prevalencia e incidencia usan el promedio de trabajadores mensuales del cuadro de turnos más la población adicional.
- El ausentismo por causa médica suma días de incapacidad ARL y EPS sobre días programados del cuadro de turnos.
- La población adicional (independientes, cooperados, estudiantes, trabajadores en misión y contratistas) se registra por conteos en Mediciones sin crear usuarios ni colaboradores.
- Los resultados se calculan en vivo y se sincronizan con el estándar 6.1.1; los nueve resultados complementarios del artículo 2.2.4.6.22 se calculan con los datos de proceso, estructura y módulos fuente.
- Si no hay datos suficientes se muestra “Por consolidar” o “Sin datos”; nunca se inventa un resultado.

**Calificación:** Cumple y No aplica reciben el valor máximo del estándar; Parcial y No cumple reciben cero. El resultado es el puntaje ponderado sobre el peso aplicable.

- `< 60 %`: **crítico** — Plan de mejoramiento inmediato y reporte de avances a la ARL en máximo 3 meses.
- `60 % a 85 %`: **moderadamente aceptable** — Plan de mejoramiento y reporte de avances a la ARL en máximo 6 meses.
- `> 85 %`: **aceptable** — Mantener la calificación y las evidencias; incluir mejoras en el Plan Anual.

### Catálogo legal y control de vigencia

Catálogo revisado el **2026-12-21**: 67 normas, 15 alertas, 37 términos de glosario y 21 obligaciones del Capítulo 6.

**Novedades y alertas principales:**

- `2026-08-05` · Nuevas obligaciones frente a acoso, violencia y discriminación: Decreto 1040 de 2026 — Reglamenta medidas de protección del trabajo digno frente a acoso, violencia, violencia basada en género y discriminación; refuerza rutas de atención y obligaciones de empleadores.
- `2026-06-23` · RETIE vigente: Resolución 40284 de 2026 — Actualiza el Reglamento Técnico de Instalaciones Eléctricas (RETIE) y sus libros 1 a 4. Aplica a instalaciones, productos y evaluaciones de conformidad eléctrica.
- `2025-09-11` · Nuevo Comité de Convivencia Laboral: Resolución 3461 de 2025 — Deroga las Resoluciones 652 y 1356 de 2012. Cambia la conformación, el período de dos años, las funciones del presidente y del secretario, los tiempos de atención y excluye el acoso sexual del ámbito del comité.
- `2025-06-26` · Salud mental y consumo de SPA: Decreto 728 de 2025 — Adiciona el Capítulo 13 al Decreto 1072 de 2015 y exige acciones de promoción de la salud mental, prevención de trastornos mentales y del consumo de sustancias psicoactivas.
- `2025-06-25` · Reforma laboral con capítulo de violencia y acoso: Ley 2466 de 2025 — Incorpora medidas para eliminar la violencia, el acoso y la discriminación en el mundo del trabajo y obliga a revisar protocolos y rutas de atención.
- `2025-05-06` · Nuevas evaluaciones médicas ocupacionales: Resolución 1843 de 2025 — Publicada el 6/05/2025 y exigible desde el 7/11/2025. Deroga las Resoluciones 2346 de 2007, 1918 de 2009, 1075 de 1992 y 4050 de 1994. Actualiza los tipos de EMO, la historia clínica ocupacional, la custodia por 20 años y las prohibiciones sobre pruebas no autorizadas.
- `2024-06-20` · Acoso sexual: Ley 2365 de 2024 — Adopta medidas de prevención, protección y atención del acoso sexual en el ámbito laboral. El Comité de Convivencia no es competente para estos casos. El Decreto 405 de 2025 reglamenta la multa por despido de la víctima denunciante.
- `2022-08-08` · Trabajo en alturas: Resolución 4272 de 2021 — Establece los requisitos mínimos de seguridad para trabajo en alturas y deroga la Resolución 1409 de 2012 y otras normas.
- `2022-07-25` · Batería de riesgo psicosocial actualizada: Resolución 2764 de 2022 — Deroga la Resolución 2404 de 2019 y adopta los instrumentos, la guía técnica y los protocolos vigentes para la evaluación e intervención del riesgo psicosocial.
- `2021-12-30` · Normas conexas de movilidad, ambiente y mascotas: bicicleta, árboles y bienestar animal — La Ley 1811 de 2016 incentiva la bicicleta; la Ley 2173 de 2021 promueve la siembra de árboles; la Ley 2054 de 2020 regula el bienestar animal. No son normas SST específicas, pero pueden formar parte de las políticas de bienestar y sostenibilidad.
- `2020-08-24` · Espacios confinados: Resolución 0491 de 2020 — Establece requisitos mínimos para trabajos en espacios confinados. Fue modificada por la Resolución 2605 de 2020.
- `2019-02-19` · Estándares mínimos vigentes: Resolución 0312 de 2019 — Reemplazó la Resolución 1111 de 2017 y define los estándares mínimos, la autoevaluación y los indicadores del SG-SST.
- `2018-06-15` · Salas Amigas de la Familia Lactante: Ley 1823 de 2017 y Resolución 2423 de 2018 (revisar Res. 610 de 2026) — Las entidades públicas y las empresas obligadas deben adecuar un espacio digno para la extracción y conservación de la leche materna, con parámetros técnicos de higiene y dotación. Se ha reportado una Resolución 610 de 2026 que actualizaría la Resolución 2423 de 2018; aún no está cargada como vigente hasta confirmar su texto oficial.
- `2018-02-22` · Protección radiológica: Resolución 482 de 2018 — Reglamenta el uso de equipos generadores de radiación ionizante y los requisitos de protección radiológica, licencias, dosimetría y vigilancia médica.
- `2015-05-26` · Decreto Único del Sector Trabajo: Decreto 1072 de 2015 — Compila el Decreto 1443 de 2014 y otras normas del SG-SST. Es la base del sistema de gestión y de sus obligaciones.

**Reglas del catálogo:**

- Solo las normas vigentes, vigentes modificadas y guías técnicas entran al catálogo activo que alimenta la Matriz legal 2.7.1.
- Las normas derogadas o reemplazadas se excluyen del catálogo y se explican en la ficha histórica del asistente.
- Las novedades reportadas sin confirmación oficial quedan en la cola de verificación y no se presentan como vigentes.
- El catálogo revisado el 2026-12-21 contiene 67 normas; la Matriz legal guarda sus propias filas y el usuario agrega las normas desde el catálogo.
- Cada norma incluye artículo, requisito, aplicabilidad, responsable, evidencia, fuente oficial y notas de vigencia.

**Fichas legales ampliadas e históricas:**

- Reporte e investigación de accidentes de trabajo y enfermedades laborales — Marco vigente
- Circular 027 de 2026: autoevaluación 2025 y plan de mejoramiento en el SGRL — Vigente / verificar cumplimiento
- Normas derogadas o reemplazadas en SST: qué no debes usar — Derogadas o reemplazadas - no usar como vigentes
- Novedades reportadas 2025-2026 pendientes de verificación oficial — Reportadas / por verificar - no cargar como vigentes
- Novedades normativas SST y Talento Humano 2025-2026 — Novedades verificadas y pendientes de verificar

### Privacidad y salud ocupacional

- El detalle clínico del EMO requiere sst.medical.read; sst.medical.self permite al trabajador ver su propio expediente; sst.medical.status muestra estado sin concepto clínico.
- La historia clínica ocupacional es reservada y se custodia por 20 años conforme a la Resolución 1843 de 2025.
- El módulo SVE y la batería psicosocial registran resultados agregados, no respuestas individuales ni diagnósticos.
- El Asistente SST no envía datos a terceros ni incluye información clínica individual.

## 7. Talento Humano

Temas de la base de conocimiento: **14**.

| Tema | Base legal | Ruta en la app |
| --- | --- | --- |
| Contrato de trabajo, vinculación y período de prueba | Código Sustantivo del Trabajo; Ley 100 de 1993; Decreto Ley 1295 de 1994; Ley 1562 de 2012. | /app/onboarding |
| Seguridad social, ARL y afiliaciones | Ley 100 de 1993; Decreto Ley 1295 de 1994; Ley 1562 de 2012; Decreto 768 de 2022; Decreto 2642 de 2022. | /app/afiliaciones |
| Jornada laboral, horas extras y recargos | Código Sustantivo del Trabajo; Ley 2101 de 2021; Ley 2466 de 2025 (revisar transición). | /app/turnos |
| Maternidad, paternidad, licencia de lactancia y Salas Amigas | Código Sustantivo del Trabajo; Ley 1822 de 2017; Ley 2114 de 2021; Ley 1823 de 2017; Resolución 2423 de 2018 (revisar Res. 610 de 2026). | /app/novedades |
| Vacaciones, licencias y permisos | Código Sustantivo del Trabajo; Ley 1280 de 2009; reglamento interno y convención colectiva. | /app/novedades |
| Acoso laboral y Comité de Convivencia Laboral | Ley 1010 de 2006; Ley 2209 de 2022; Resolución 3461 de 2025; Ley 2466 de 2025. | /app/sst/personas/comites |
| Acoso sexual laboral y ruta de protección | Ley 2365 de 2024; Decreto 405 de 2025; Decreto 1040 de 2026; Ley 2466 de 2025. | /app/sst/cumplimiento/estandares/1.1.8?tab=registro |
| Teletrabajo, trabajo en casa, trabajo remoto y desconexión laboral | Ley 1221 de 2008; Ley 2088 de 2021; Ley 2121 de 2021; Ley 2191 de 2022; Decretos 884 de 2012, 649 de 2022, 555 de 2022 y 1227 de 2022. | /app/sst/riesgos |
| Riesgo psicosocial y salud mental | Resolución 2646 de 2008; Resolución 2764 de 2022; Decreto 728 de 2025; Ley 1616 de 2013. | /app/sst/salud/sve?program=psicosocial |
| Inclusión laboral, discapacidad y estabilidad laboral reforzada | Ley 361 de 1997; Ley 1618 de 2013; Ley 1751 de 2015; Código Sustantivo del Trabajo. | /app/estabilidad-laboral |
| Protección de datos, confidencialidad e historia clínica | Ley 1581 de 2012; Decreto 1377 de 2013; Ley 1751 de 2015; Ley 1090 de 2006; Resolución 1843 de 2025. | /app/sst/salud/emo |
| Terminación del contrato, indemnización y liquidación | Código Sustantivo del Trabajo; Ley 2466 de 2025 (revisar texto vigente). | /app/estabilidad-laboral |
| Nómina, prestaciones sociales y aportes | Código Sustantivo del Trabajo; Ley 100 de 1993; normas de nómina y seguridad social. | /app/nomina |
| Formación, curso de 50 horas y licencia del responsable SST | Resolución 0312 de 2019; Resolución 4927 de 2016; Decreto 1072 de 2015. | /app/sst/cumplimiento/estandares/1.2.3?tab=registro |

## 8. Asistente SST

- **Tipo:** Asistente interno local determinista (sin proveedor de IA externo).
- **Local:** Sí · **Requiere API externa:** No · **Requiere API key:** No.
- **UI:** Botón flotante en todas las pantallas /app, panel lateral accesible, sugerencias contextuales, enlaces internos, fuentes oficiales, copiar respuesta, nueva conversación y cierre con Esc.
- **Conocimiento:** 44 fichas de módulos, 30 preguntas frecuentes, 14 temas de Talento Humano, 5 fichas legales ampliadas/verificación, 60 estándares y 44 indicadores.
- **Privacidad:** Sin API key, sin llamadas de red del asistente, historial en sessionStorage por empresa/usuario, solo datos agregados; no reemplaza médico laboral, abogado ni asesor SST con licencia.
- **Documentación:** docs/SST-ASISTENTE-IA.md

**Capacidades:**

- Explicar normativa vigente de SST y Talento Humano con artículo, requisito, evidencia y fuente oficial.
- Explicar cómo se hace una tarea en la app: ruta, pasos, botones, permisos y errores frecuentes.
- Explicar fórmulas de indicadores y mostrar el resultado actual agregado de la empresa.
- Diagnosticar brechas con autoevaluación, plan anual, acciones, riesgos, controles, auditoría y documentos.
- Consultar glosario y advertir normas derogadas o pendientes de verificar.

**Fuentes de conocimiento:**

- sstLegalCatalog + legalKnowledge (normas, alertas, glosario, obligaciones, fichas históricas, novedades)
- standardDefinitions + standardGuidance + standardLegalBasis (60 estándares)
- indicatorCatalog (44 indicadores y fórmulas)
- appKnowledge (módulos/rutas/pasos/errores + FAQs)
- hrKnowledge (14 temas de Talento Humano)
- Contexto agregado de la empresa vía hooks existentes (autoevaluación, Dashboard, indicadores)

**Preguntas frecuentes documentadas:**

- ¿Cómo diseño el SG-SST del año?
- ¿Por qué el puntaje verificado es menor que el declarado?
- ¿Cómo cierro el ciclo anual del SG-SST?
- ¿Cómo registro una capacitación?
- ¿Cómo registro un accidente de trabajo o una enfermedad laboral?
- ¿Cómo creo una acción de mejora?
- ¿Cómo registro la población adicional para los indicadores?
- ¿Cómo exporto o imprimo el formato oficial 0312?
- ¿Cómo se interpreta el resultado de la autoevaluación?
- ¿Por qué un indicador aparece sin datos o «Por consolidar»?
- ¿Cómo adjunto evidencia a un estándar?
- ¿Cómo funciona la plataforma de entrega de EPP?
- ¿Cómo reporto un caso o una condición peligrosa?
- ¿Cómo registro un EMO?
- ¿Cómo acepto la política del SG-SST?
- ¿Cómo participo en los comités?
- ¿Dónde descargo reportes o CSV?
- ¿Cómo funciona el periodo mensual en Mediciones?
- ¿Qué puede hacer un colaborador en el módulo SST?
- ¿Qué permisos existen para SST?
- ¿Cuál es la diferencia entre el COPASST y el Comité de Convivencia Laboral?
- ¿Cómo reporto una incapacidad o una licencia?
- ¿Mi empresa está obligada a implementar el PESV?
- ¿Por qué no aparece el módulo PESV en mi empresa?
- ¿Cómo cambio el año de la autoevaluación o de los indicadores?
- ¿Cómo funciona el cumplimiento anual y cómo cierro la vigencia?
- ¿Cómo se reporta un caso de acoso sexual o de convivencia?
- ¿Qué permisos necesita Cumplimiento anual, PESV y Convivencia laboral?
- ¿Qué tareas sincroniza el calendario de cumplimiento y cómo creo una tarea propia?
- ¿Cómo cargo evidencias de una obligación de cumplimiento?

## 9. Documentación del repositorio

| Archivo | Título | Resumen | Líneas |
| --- | --- | --- | --- |
| README.md | OPTIMUS | Plataforma multiempresa de talento humano, seguridad y salud en el trabajo (SG-SST) y nómina. Este repositorio contiene el núcleo multiempresa, superadministrador, empresas, sedes, roles, licencias, facturación, páginas públicas y aislamiento estricto entre em | 155 |
| docs/AFILIACIONES-FILTROS.md | Afiliaciones y desafiliaciones: filtros por estado | La página `/app/afiliaciones` permite separar a los colaboradores según el | 80 |
| docs/archive/README.md | Documentos archivados | Esta carpeta conserva documentación histórica que ya no describe el código | 15 |
| docs/archive/ui-v2/button/BUTTON_GUIDE.md | Button Component Guide | The Button component is a flexible, accessible, and responsive interactive element used for user actions. It follows WCAG AA accessibility standards and supports multiple variants and sizes. | 589 |
| docs/archive/ui-v2/button/IMPLEMENTATION_SUMMARY.md | Button Component - Implementation Summary | **Status**: ✅ **COMPLETE** | 441 |
| docs/archive/ui-v2/button/README.md | Button Component | This Button component is a fully accessible, production-ready interactive element that meets WCAG AA accessibility standards. It's the foundation for user interactions throughout the VAMOSTIO platform. | 437 |
| docs/archive/ui-v2/COMPONENT_API.md | Component API Reference | Complete API documentation for VAMOSTIO's new component library. This document specifies the props, behaviors, accessibility features, and usage patterns for each component. | 1571 |
| docs/archive/ui-v2/MIGRATION_GUIDE.md | UI System Migration Guide | This guide helps developers migrate modules from the old UI system to the new design system in VAMOSTIO. The migration is **non-breaking** through the use of feature flags, allowing parallel development and gradual rollout. | 964 |
| docs/archive/ui-v2/TASK_4_3_COMPLETION.md | Task 4.3 Completion Report: Set up design system theme provider | ✅ **Task 4.3 COMPLETED** - All requirements met with comprehensive implementation, documentation, and zero TypeScript errors. | 448 |
| docs/archive/ui-v2/theme/INTEGRATION_EXAMPLES.md | Theme Context Integration Examples | This document provides practical examples of integrating the ThemeContext into various component types across the VAMOSTIO platform. | 707 |
| docs/archive/ui-v2/theme/README.md | Context Directory | This directory contains React Context providers for global application state management. | 152 |
| docs/archive/ui-v2/theme/THEME_CONTEXT_GUIDE.md | Theme Context System - Documentation Guide | The Theme Context provides a centralized, React-based theme management system that enables light/dark mode support, design token injection, and seamless theme persistence across the VAMOSTIO platform. | 522 |
| docs/archive/ui-v2/tokens/README.md | Design Tokens Documentation | This directory contains the centralized design token definitions for the VAMOSTIO platform's modernized UI system. Design tokens are the single source of truth for colors, typography, spacing, and other visual properties across all components and modules. | 280 |
| docs/archive/ui-v2/tokens/TASK_1_2_COMPLETION.md | Tarea 1.2: Define Typography System and Spacing Scale - Completada | **Fecha de completación:** 2024 | 207 |
| docs/archive/ui-v2/tokens/USAGE_EXAMPLES.md | Design Tokens - Usage Examples | Ejemplos prácticos de cómo usar los tokens de tipografía y espaciado en la aplicación. | 340 |
| docs/ARQUITECTURA-MODULAR-TH-SST-NM-JR.md | Arquitectura modular TH · SST · Nómina · Jurídica | Documento de diagnóstico, diseño y plan por fases. Basado en el estado real del repositorio y de la base de datos (Supabase `rsvxxzleljbnczsmplrw`) al 2026-10-27. | 352 |
| docs/AUDITORIA-LIMPIEZA-2026-12-29.md | Auditoría de código y limpieza del 29 de diciembre de 2026 | La revisión partió de `4eed6b9` en `main`. Se inventariaron 1.266 archivos | 77 |
| docs/CI-CD.md | CI/CD y automatización | El repositorio incluye tres workflows de GitHub Actions: | 129 |
| docs/CUMPLIMIENTO-ANUAL.md | Cumplimiento anual, PESV, AT/EL y Convivencia laboral | Este documento describe la implementación full-stack del **motor de cumplimiento anual** | 266 |
| docs/DISENO-INTERFAZ.md | Diseño de interfaz | Este documento describe el sistema visual de OPTIMUS y las reglas para mantener | 147 |
| docs/NOMINA.md | Nómina mensual | El módulo `nm.payroll` ejecuta la nómina mensual por empresa. Toma como insumos el contrato activo, los turnos y recargos liquidados, las novedades aprobadas y los ajustes manuales. Produce ítems por colaborador, líneas de concepto, aportes, provisiones, neto, | 170 |
| docs/PESV.md | PESV · Plan Estratégico de Seguridad Vial | Módulo especializado de VAMOSTIO para administrar el PESV por vigencia, articulado con el | 186 |
| docs/PRUEBAS-NO-FUNCIONALES.md | Pruebas no funcionales y de calidad | Este documento describe las suites que complementan las pruebas unitarias e | 629 |
| docs/SDD-BLOQUE-1.md | SDD — Bloque 1: Núcleo multi-tenant VAMOSTIO | **Estado:** Aprobado — **2026-10-24**. | 572 |
| docs/SST-412-MATRIZ-UNICA.md | 4.1.2 · Participación sin repetir la matriz GTC 45 | El estándar **4.1.2** no guarda ni muestra una copia de la matriz de riesgos. | 84 |
| docs/SST-ACTIVIDAD-ECONOMICA.md | SST por actividad económica | La app adapta el SG-SST a la actividad económica de la empresa y de cada sede. Usa la tabla oficial del Sistema General de Riesgos Laborales y perfiles sectoriales configurables. No inventa clases de riesgo ni obligaciones legales. | 199 |
| docs/SST-ARQUITECTURA-SGSST.md | Arquitectura profesional del SG-SST | La Resolución 0312 de 2019 es un **instrumento de evaluación**, no un modelo | 300 |
| docs/SST-ASISTENTE-IA.md | Asistente SST local (sin API externa) | El módulo SST incluye un **Asistente SST** flotante que responde preguntas sobre: | 99 |
| docs/SST-AUDITORIA-MINISTERIO.md | Auditoría del Ministerio del Trabajo | Este documento describe el perfil de auditor del Ministerio del Trabajo, sus | 144 |
| docs/SST-CAMPANA-MISIONES.md | Misiones SST y progreso de la Ruta SST | Las misiones de la campaña siguen siendo el motor de la fase **Hacer** de la | 145 |
| docs/SST-COMITES-ELECCIONES.md | Comités: conformación, elecciones y próxima renovación | Este documento explica cómo la plataforma presenta el proceso de conformación | 171 |
| docs/SST-COMPONENTES-ESTANDARES.md | Componentes dedicados de los 60 estándares SST | Este documento describe cómo OPTIMUS demuestra cada estándar mínimo de SST con | 385 |
| docs/SST-CONDICIONALES.md | Requisitos condicionales y cierre de brechas | Este documento describe los apoyos añadidos para obligaciones de la Resolución | 70 |
| docs/SST-CONSOLIDACION-ARQUITECTONICA.md | Consolidación arquitectónica SG-SST | Esta etapa conserva las rutas, componentes y contratos existentes, y fortalece | 80 |
| docs/SST-CONSOLIDADO-DIARIO.md | Consolidado SG-SST · Dashboard | El Consolidado es un **Dashboard SG-SST** para gestionar los 60 estándares | 175 |
| docs/SST-CONSOLIDADO.md | Consolidado SG-SST | El **Consolidado SG-SST** es un **Dashboard SG-SST** que permite gestionar los | 428 |
| docs/SST-CURSOS-RESPONSABLES.md | Cursos de responsables y comités (1.2.3) | El estándar **1.2.3 — Responsables del SG-SST con curso de 50 horas** ya no se | 124 |
| docs/SST-ECOSISTEMA-CICLO-ANUAL.md | Ecosistema SG-SST: ciclo anual, diseño guiado y estándares conectados | La ruta canónica del SG-SST sigue siendo **`/app/sst`**, ahora con el **Ciclo | 363 |
| docs/SST-EMO-COMPARACION.md | EMO y profesiograma: navegación, filtros y exportación | El módulo EMO es la pantalla operativa de exámenes, restricciones y | 149 |
| docs/SST-EPP-MOVIL.md | EPP desde el celular: app instalable y entregas | El terminal de entrega vive en: | 203 |
| docs/SST-EXPERIENCIA-COMPONENTES.md | Experiencia de los componentes SST | Este documento resume el rediseño de los componentes de los 60 estándares para | 649 |
| docs/SST-HIGIENE-TABLERO.md | Tablero de higiene ocupacional | La pantalla `/app/sst/riesgos/higiene` conserva las mediciones, la dosimetría y | 55 |
| docs/SST-INDICADORES-ARTICULO-30.md | Indicadores SST del artículo 30 | Este documento describe los componentes de medición de los estándares **3.3.1 a | 141 |
| docs/SST-INDICADORES-ESTRUCTURA.md | Indicadores de estructura (Decreto 1072, artículo 2.2.4.6.20) | La sección `#estructura` de `/app/sst/cumplimiento/mediciones` y la pestaña | 63 |
| docs/SST-INDICADORES.md | Indicadores del SG-SST | El catálogo de indicadores se alinea con el **Decreto 1072 de 2015** y la | 368 |
| docs/SST-MATRICES-FLEXIBLES.md | Matrices SST flexibles | La empresa puede construir sus propias matrices de SST con una hoja de cálculo | 162 |
| docs/SST-NORMA-COLOMBIANA.md | SG-SST y norma colombiana | Este documento resume cómo la aplicación traduce los requisitos colombianos de | 427 |
| docs/SST-OPERACION-EQUIPOS-COMITES.md | SST · Operación de equipos de emergencia y comités | Actualizado: 2026-12-07. | 69 |
| docs/SST-PRIVACIDAD-EXPEDIENTE-MEDICO.md | Privacidad del expediente médico ocupacional | El EMO tiene tres niveles de acceso. El nivel se resuelve en el backend, no en | 151 |
| docs/SST-RESPONSABLE-ESTANDAR.md | Responsable por estándar | Cada estándar conserva un responsable porque el auditor, el Ministerio o el | 45 |
| docs/SST-REVISION-ANUAL.md | Normas y prevención por vigencia | Abrir SG-SST → Normas y prevención en `/app/sst?seccion=revision&year=2027`. Guardar primero el diseño anual. El permiso sst.read permite consultar. Las altas requieren sst.manage y empresa habilitada para escritura. | 49 |
| docs/SST-REVISION-ESTANDARES.md | Revisión de estándares SG-SST: experiencia de registro y base normativa | Fecha de corte: 21 de diciembre de 2026. | 105 |
| docs/SST-RUTA-INICIO.md | Ruta SST (documento histórico) | La **Ruta SST** fue la guía del SG-SST por fases del Decreto 1072 de 2015 y | 228 |
| docs/SST-SVE.md | Vigilancia epidemiológica · SVE | La página `/app/sst/salud/sve` es el **gran componente de vigilancia | 171 |
| docs/TEMA-MANGA.md | Tema editorial manga | La interfaz usa una capa visual **tipo manga editorial**: papel cálido, tinta | 117 |

## 10. Pruebas

- **E2E frontend:** 37 especificaciones, 263 pruebas.
- **Backend unitarias:** 47 archivos, 280 pruebas.
- **Backend integración:** 23 archivos, 143 pruebas.

### Especificaciones E2E

| Archivo | Pruebas |
| --- | --- |
| frontend/e2e/affiliations.spec.ts | 1 |
| frontend/e2e/annual-plan.spec.ts | 2 |
| frontend/e2e/app.spec.ts | 26 |
| frontend/e2e/compliance-employee.spec.ts | 1 |
| frontend/e2e/compliance.spec.ts | 10 |
| frontend/e2e/emo-privacy.spec.ts | 2 |
| frontend/e2e/employee-communication.spec.ts | 1 |
| frontend/e2e/enterprise-ux.spec.ts | 12 |
| frontend/e2e/flexible-matrices.spec.ts | 2 |
| frontend/e2e/ministry-audit.spec.ts | 2 |
| frontend/e2e/optimus-navigation.spec.ts | 1 |
| frontend/e2e/profile-info.spec.ts | 1 |
| frontend/e2e/sgsst.spec.ts | 19 |
| frontend/e2e/sst-architecture-consolidation.spec.ts | 2 |
| frontend/e2e/sst-assistant.spec.ts | 4 |
| frontend/e2e/sst-campaign.spec.ts | 5 |
| frontend/e2e/sst-courses.spec.ts | 2 |
| frontend/e2e/sst-coverage-matrix.spec.ts | 1 |
| frontend/e2e/sst-ecosystem.spec.ts | 7 |
| frontend/e2e/sst-epp-acceptance.spec.ts | 7 |
| frontend/e2e/sst-legal-engine.spec.ts | 2 |
| frontend/e2e/sst-pinned-standards.spec.ts | 7 |
| frontend/e2e/sst-plan-activity-sync.spec.ts | 2 |
| frontend/e2e/sst-planning-chain.spec.ts | 2 |
| frontend/e2e/sst-profesiograma.spec.ts | 1 |
| frontend/e2e/sst-resource-budget.spec.ts | 12 |
| frontend/e2e/sst-responsibilities.spec.ts | 2 |
| frontend/e2e/sst-responsible-payload.spec.ts | 3 |
| frontend/e2e/sst-responsible.spec.ts | 10 |
| frontend/e2e/sst-route.spec.ts | 2 |
| frontend/e2e/sst-standard-controls.spec.ts | 1 |
| frontend/e2e/sst-standards-workspace.spec.ts | 11 |
| frontend/e2e/sst-sve.spec.ts | 2 |
| frontend/e2e/sst-ux-consistency.spec.ts | 3 |
| frontend/e2e/sst-worker-health.spec.ts | 1 |
| frontend/e2e/sst-workspaces-ux.spec.ts | 24 |
| frontend/e2e/standard-workspaces.spec.ts | 70 |

## 11. Límites y mantenimiento

- No es un dispositivo médico ni una historia clínica; no sustituye al médico laboral.
- La normativa es orientativa; antes de una decisión jurídica o visita de inspección se debe confirmar el texto oficial.
- Las novedades pendientes de verificación no se presentan como vigentes.
- El inventario se genera desde el código; si se agregan rutas, tablas o catálogos, se debe volver a ejecutar el exportador.

## 12. Regeneración

```bash
cd frontend
npm run export:app-machine
```

El generador usa `backend/node_modules/tsx` para importar los catálogos TypeScript del frontend y el compilador de TypeScript para analizar rutas, endpoints, navegación y pruebas. No se conecta a la base de datos ni lee datos reales de empresas.

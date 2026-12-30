# Consolidación OPTIMUS SST: paquetes ejecutados

Resumen de la ejecución por paquetes solicitada. Cada paquete se validó y se
publicó en `main` antes de continuar; las pruebas destructivas se limitaron a
empresas temporales o datos simulados y nunca a empresas reales.

## 01. Entorno seguro de pruebas

- El flujo de CI ya incluye PostgreSQL efímero para concurrencia de EPP y
  egresos, y los scripts `.github/scripts/check-sst-target.mjs` bloquean el uso
  de la empresa productiva para integración y E2E.
- Las pruebas de integración multiempresa rechazan el proyecto compartido y
  exigen una base aislada (`loadDbUrls`).
- **Pendiente de infraestructura:** crear el proyecto Supabase aislado y cargar
  sus secretos (`SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL_APP_BACKEND`,
  `SUPABASE_DB_PASSWORD`, `E2E_PASSWORD`, `E2E_AUDITOR_PASSWORD`) en GitHub.
  Sin esas credenciales los jobs de integración/E2E remotos no se ejecutan.

## 02. Integridad anual SG-SST

- Vigencia centralizada en backend (`resolveSstYear`, `colombiaYear`) y frontend
  (`readYear`, `availableYears`); el año por defecto prioriza el ciclo activo y
  usa la zona horaria de Colombia.
- Escrituras protegidas en ciclos en cierre o cerrados: autoevaluación,
  presupuestos, registros de estándares, responsables, acciones y evidencias de
  seguimiento. La lectura de ciclos cerrados ya no crea ni recalcula borradores.
- El cierre congela también las acciones del ciclo, además de estándares,
  cobertura, resumen y fases.
- `NotificationsPanel` conserva el año del egreso al navegar a EMO/EPP.

## 03. Corrección EPP

- Compras y presupuesto EPP por vigencia (`year`): presupuesto, compras y
  entregas usan el año seleccionado; la solicitud enlaza automáticamente el
  presupuesto del mismo año.
- El consecutivo `SOL-AAAA-####` se genera bajo bloqueo transaccional; la
  aplicación presupuestal ocurre una sola vez (`budget_applied_at`) y una
  solicitud en bodega ya no cambia de estado.
- Entregas filtradas y paginadas en SQL (`year`, `month`, `area_id`,
  `position_id`, `search`, `page`, `page_size`) con total y `has_more`.
- Migración aplicada: `20261231000100_epp_year_pagination.sql`.

## 04. Responsables y delegación

- Identidad única de responsables (`resolveResponsibilityIdentity`): si llegan
  ambos identificadores deben ser la misma persona; si falta uno se completa
  desde el colaborador o usuario vinculado, sin mezclar personas.
- Aplicado en designaciones 1.1.1, responsabilidades por estándar/comité y
  registros de estándares; el formulario de estándar deja de combinar
  identificadores de dos fuentes.

## 05. Planes escalables

- Límite de plan y capacitación ampliado a 5.000 actividades por vigencia en
  backend, tipos y UI, con validación del traslado de brechas al cerrar.
- La sincronización con `sst.activities` usa índices en memoria para evitar
  búsquedas cuadráticas y conserva responsable/facilitador de actividades ya
  ejecutadas.

## 06. Siniestralidad, GTC 45 e indicadores

- Restaurado el análisis estadístico AT/EL en Mediciones (`#analisis-atel`),
  accesible desde los enlaces de 1.2.2, 2.3.1, 3.2.1 y 3.2.3, con año y
  comparación anual.
- Los soportes FURAT/FUREL se deduplican por identificador de caso y clave de
  evento; adjuntar dos soportes al mismo caso no incrementa el total de eventos.
- Escrituras GTC 45 (valoraciones y controles) bloqueadas en vigencias cerradas
  y fechas por defecto en hora de Colombia.

## 07. Supabase y motor normativo

- Versión de migración de exámenes de egreso alineada con el historial real
  (`20261229172143_sst_unique_exit_exam_per_hire.sql`).
- Catálogo canónico SG-SST reconciliado: `03.externos.population_type`, estados
  de controles/seguimiento y eliminación de campos duplicados. Migración
  `20261231000200_sgsst_catalog_reconcile.sql` aplicada sin alterar registros
  ni historial.
- Verificado: 218 archivos de migración = 218 versiones registradas, sin
  duplicados de políticas RLS ni índices equivalentes.

## 08. Auditoría funcional integral

- Declarada `@electric-sql/pglite` 0.6.4 en `backend` y ejecutados los scripts
  aislados `annual-isolation.mjs` y `risk-ownership.mjs` (ambos PASS).
- Actualizada la prueba `enterprise-ux` a la portada actual con `SafetyScene`
  SVG (sin imagen WebP), verificando escena decorativa, accesibilidad, botones,
  márgenes y ausencia de desbordamiento horizontal.
- Validación final: backend 390 pruebas aprobadas (146 omitidas por integración
  aislada), `tsc`, ESLint y build correctos; frontend typecheck, build y
  cobertura de 60 estándares correctos, lint sin errores.
- E2E verdes en esta entrega: EPP (12), ecosistema/actividades (2), motor
  normativo (2), cobertura (1), arquitectura consolidada (2), análisis AT/EL
  simulado (1), responsables (10 escenarios aplicables) y portada (1).
- Quedan pendientes los escenarios E2E históricos cuyos selectores pertenecen a
  pantallas retiradas en la refactorización de interfaz previa (por ejemplo
  `.module-tab--active` en `sst-ecosystem.spec.ts`), así como las pruebas de
  integración multiempresa hasta contar con el proyecto Supabase aislado.

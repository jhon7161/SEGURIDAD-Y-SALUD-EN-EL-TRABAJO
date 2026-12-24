# Pruebas no funcionales y de calidad

> **Nota (29 de noviembre de 2026):** el catálogo **SG-SST integral** fue
> reemplazado por el **Consolidado SG-SST** (`/app/sst/consolidado`). Las
> referencias a “SG-SST integral” en este documento son históricas; la
> especificación vigente está en `docs/SST-CONSOLIDADO.md`.

Este documento describe las suites que complementan las pruebas unitarias e
integración de OPTIMUS, cómo ejecutarlas y los resultados obtenidos el
**14 de noviembre de 2026**.

## Resumen

| Suite | Herramienta | Comando | Resultado |
|---|---|---|---|
| End-to-end y accesibilidad | Playwright + Axe | `cd frontend; npx playwright test` | **94/94** (incluye SVE, indicadores del artículo 30, dominios SST con estándares y herramientas integradas, filtros por columna y carga controlada de ejemplos en matrices, tamizajes 3.1.7, verificación legal de proveedores 2.9.1, equipos e inspecciones 4.2.4/4.2.5, plan de mejoramiento unificado 7.1.x, aceptación de EPP en el teléfono de SST, canales de comunicación y auto reporte, filtros de EMO, alto riesgo, capacitación, mediciones, PON, mantenimiento, responsabilidades del colaborador, componentes, auditoría, matrices y regresión móvil de los espacios embebidos) |
| Componentes SST dedicados | Vitest + Playwright + Axe | ver sección de componentes SST | **60/60** cobertura, **60/60** guías |
| Auditoría del Ministerio | Vitest + Playwright + Axe | `npx playwright test e2e/ministry-audit.spec.ts` | **6/6** integración, **2/2** E2E |
| Contrato HTTP frontend/API | Playwright APIRequestContext | incluida en la suite E2E | **OK** |
| Carga | k6 | `tests/load/run.ps1 -Profile load` | **100 % checks, p95 1.25 s** |
| Estrés | k6 | `tests/load/run.ps1 -Profile stress` | **100 % checks, p95 1.50 s, 20 VUs** |
| DAST frontend | OWASP ZAP | `tests/security/zap-quick-scan.ps1` | **0 alto, 3 medio (CSP dev)** |
| DAST API | OWASP ZAP | `tests/security/zap-quick-scan.ps1 -Target http://localhost:3000/health -Name api` | **0 alto, 1 medio (HTTP local)** |
| Backup y restauración | Supabase CLI + SQL | `tests/backup/verify-backup.ps1` | **13/13 tablas, 0 fallos** |
| Monitoreo sintético | PowerShell | `tests/monitoring/synthetic-check.ps1` | **6/6 comprobaciones** |

La suite funcional completa del backend pasa a **124/124** y las unitarias a
**191/191**. La suite E2E completa pasa a **94/94**, incluidos los escenarios de
componentes dedicados, Mapa PHVA, dominios SST con estándares y herramientas
integradas, filtros de EMO, matrices alimentadas por datos
existentes, indicadores del artículo 30 (frecuencia, severidad, mortalidad,
prevalencia e incidencia), ausentismo desde el cuadro de turnos, mediciones de
los estándares, alto riesgo automático, programa EMO semestral, tablero de
capacitación, rendición de cuentas, SVE visual/cardiovascular/osteomuscular,
investigaciones AT/EL, metodología GTC 45, acciones de mejora, PON flexibles,
mantenimiento industrial, responsabilidades SST del colaborador, auditoría del
Ministerio, buscadores de integrantes, matrices flexibles, política SST,
comités, inducción, salud ocupacional y sus pruebas Axe. Los comandos están en
`README.md`.

## 1. End-to-end y accesibilidad

### Requisitos

- Frontend en `http://localhost:5173`.
- Backend en `http://localhost:3000`.
- Google Chrome instalado (la suite usa `channel: 'chrome'`, no descarga
  navegadores de Playwright).
- Dependencias de `frontend/package.json` instaladas.

### Auditoría del Ministerio del Trabajo

El perfil de auditor, las recomendaciones y el panel tienen pruebas propias:

```powershell
cd backend
$env:RUN_DB_INTEGRATION='1'
npx vitest run --config vitest.integration.config.ts test/integration/api-ministry-audits.test.ts
npm test -- --run test/ministry-audit.test.ts

cd ..\frontend
npx playwright test e2e/ministry-audit.spec.ts
```

Resultado focalizado: **6/6** integración, **3/3** unitarias y **2/2** E2E con
Axe. La documentación del perfil y la cuenta demo están en
`docs/SST-AUDITORIA-MINISTERIO.md`.

### Componentes dedicados de los 60 estándares SST

La cobertura 1:1, el workspace y el paquete Ministerio tienen pruebas propias:

```powershell
cd frontend
npm run test:standards

cd ..\backend
$env:RUN_DB_INTEGRATION='1'
npx vitest run --config vitest.integration.config.ts test/integration/api-standard-workspaces.test.ts

cd ..\frontend
npx playwright test e2e/standard-workspaces.spec.ts
```

La ejecución focalizada deja **60/60** componentes cubiertos, **5/5** pruebas de
integración y **63/63** escenarios E2E, incluidos el Mapa PHVA, el formato
oficial 0312, las redirecciones, la navegación coherente por grupos de
estándares y herramientas del dominio, las matrices alimentadas por comités,
profesiograma, GTC 45 e Higiene ocupacional, los cinco indicadores del artículo
30 con resultados calculados, el ausentismo por incapacidad común desde el
cuadro de turnos, la página de mediciones de los estándares, el alto riesgo
automático, el programa EMO semestral, el tablero de capacitación, las
investigaciones AT/EL en 3.2.1 y 3.2.2, la metodología 4.1.1 con GTC 45, las
acciones de mejora de 7.1.3, los PON flexibles de 4.2.3, el componente de
mantenimiento industrial de 4.2.5, las responsabilidades SST que ve el
colaborador en Mi perfil, el plan y las brigadas de Emergencias, el informe de
rendición de cuentas, la navegación anterior/siguiente, los buscadores por
nombre o cédula, la matriz de responsabilidades, ARL, comités, inducción,
política, salud ocupacional, FURAT/FUREL, trabajadores del cuadro de turnos,
actas de comité y la apertura de los 60 componentes sin errores. Incluye Axe en
1.1.2, 1.1.3 y 1.1.5 sin violaciones `serious` o `critical`. También se
revisaron con Axe los componentes 3.3.1 a 3.3.6 y la página de mediciones, sin
violaciones WCAG A/AA. El SVE tiene su
propia suite `e2e/sst-sve.spec.ts` (**1/1**). El paquete Ministerio y los flujos
de los tres componentes especiales se documentan en
`docs/SST-COMPONENTES-ESTANDARES.md`.

### Privacidad del expediente médico ocupacional

La segmentación del EMO por permisos tiene pruebas propias:

- `backend/test/emo.test.ts` (**6/6**): nivel full, self y status, redacción de
  columnas clínicas y bloqueo de filtros por concepto en status.
- `frontend/e2e/emo-privacy.spec.ts` (**2/2**): el jefe de talento humano solo
  ve estado; el trabajador ve su expediente y su PDF.
- Verificación de API: un PDF de EMO responde 403 para `sst.medical.status` y
  200 para `sst.medical.self` del propio trabajador.
- La bitácora `sst.medical_access_log` registra lista, detalle y descarga.

La especificación está en `docs/SST-PRIVACIDAD-EXPEDIENTE-MEDICO.md`.

### Matrices flexibles SST

La hoja de cálculo propia y la importación de datos existentes tienen pruebas
focalizadas:

```powershell
cd backend
$env:RUN_DB_INTEGRATION='1'
npx vitest run --config vitest.integration.config.ts test/integration/api-flexible-matrices.test.ts

cd ..\frontend
npx playwright test e2e/flexible-matrices.spec.ts
```

Resultado focalizado: **3/3** pruebas de integración y **2/2** escenarios E2E
que crean una matriz desde la GTC 45, agregan columnas de lista y fórmula,
guardan, recargan y eliminan. El diseño funcional está en
`docs/SST-MATRICES-FLEXIBLES.md`.

### Rediseño de componentes SST

Los componentes de recursos, comités, inducción, política, salud ocupacional y
reporte de accidentes tienen pruebas E2E propias dentro de
`e2e/standard-workspaces.spec.ts`:

```powershell
cd frontend
npx playwright test e2e/standard-workspaces.spec.ts
```

La suite cubre:

- 1.1.2: asignar y retirar responsabilidades con búsqueda de personas.
- 1.1.4: ARL y contratos tomados de afiliaciones, sin digitar la ARL.
- 1.1.5: trabajadores de alto riesgo detectados desde la actividad, el riesgo y
  la matriz GTC 45.
- 1.1.6/1.1.8: integrantes desde comités y matriz de actas mensuales.
- 1.2.1: tablero de capacitación por estados, con tema, fecha y PDF por fila.
- 1.2.2: cursos, cuestionarios, certificados y filtro de reinducción.
- 2.1.1: publicación y acuse de la política dentro de la app.
- 3.1.1: datos agregados sin listar trabajadores.
- 3.1.4/3.1.6: exámenes por mes con IPS y restricciones activas.
- 3.2.1: eventos AT/EL, investigaciones cargadas por el colaborador y filtro de
  soportes FURAT/FUREL.
- 3.2.2: investigación de AT/EL/incidente con causas, acciones, COPASST y
  cálculo de oportunidad frente a los 15 días de la Resolución 1401 de 2007.
- 3.3.1: número de trabajadores del cuadro de turnos, AT de 3.2.1 e
  investigaciones, con la fórmula `(AT / trabajadores) × 100` del artículo 30 de
  la Resolución 0312 de 2019.
- 4.1.1: resumen de la matriz GTC 45 y siembra de la metodología desde los
  peligros, niveles y controles reales.
- 7.1.3: acciones de mejora tomadas de las investigaciones AT/EL.
- 1.2.1, 2.4.1, 2.5.1, 3.1.3, 3.1.9: matriz flexible con ejemplo.
- 2.7.1: matriz legal con catálogo normativo, normas base y alertas de novedad.
- Cargas automáticas: las matrices alimentadas por otros módulos completan sus
  filas faltantes sin botones “Cargar desde…”. 3.1.3 importa los perfiles del
  profesiograma y 4.1.2 reutiliza la matriz GTC 45 en vivo.
- PDF por fila: carga real a `sst-evidence`, apertura y persistencia tras
  recargar.
- Tablero SST: navegación por dominios (Dirección, Riesgos, Personas, Salud,
  Operación, Emergencias, Cumplimiento y Mejora) y acceso a la capa 0312.
- Ruta única `/app/sst` con subnavegación interna y redirecciones desde las
  rutas antiguas.

El detalle de cada cambio y los límites actuales están en
`docs/SST-EXPERIENCIA-COMPONENTES.md`.

### Actividad económica SST

La adaptación por actividad económica tiene pruebas propias:

```powershell
cd backend
npx vitest run test/economic-activity.test.ts
$env:RUN_DB_INTEGRATION='1'; npx vitest run --config vitest.integration.config.ts test/integration/api-economic-activity.test.ts

cd ..\frontend
npx playwright test --reporter=list -g "actividad económica|guarda la actividad principal"
```

### Ejecución

```powershell
cd frontend
npx playwright test
# o
npm run test:e2e
```

Reporte HTML:

```powershell
npx playwright show-report
```

### Cobertura

- Login real contra Supabase y restauración de la sesión por pestaña.
- Panel principal de la empresa.
- Cuadro de turnos, programación mensual y liquidación.
- Módulo jurídico y contratos.
- Actualización automática de notificaciones al abrir el panel.
- Plan de emergencias, brigadas y simulacros.
- Contrato HTTP de `/health`, settings, turnos, contratos y emergencias.
- Formulario público de postulación con referencias laborales.
- Contrato indefinido sin fecha de terminación y término fijo con fecha exigida.
- Indicadores mensuales de TH: postulaciones, seleccionados, contratados,
  egresos, renuncias, fin de contrato y porcentaje de áreas con renuncia.
- Delegación de vencimientos por área responsable y autoservicio de documentos
  del colaborador.
- Cursos de inducción y reinducción con preguntas, porcentaje de aprobación,
  certificado y material en SST.
- Cuadro de turnos y nómina propia en el perfil del colaborador, con alcance
  configurable por el administrador (turnos propios, área del mes o área con
  selector de mes). El colaborador también puede subir o cambiar su foto de
  perfil, que se muestra en el avatar del encabezado.
- Secuencias de rotación continuas entre meses, regeneración al cambiar de
  grupo y publicación del cuadro individual o de la malla del área.
- Contrato vigente en el perfil, edición de salario, finalización e inicio de
  un nuevo contrato.
- Desglose de horas ordinarias, festivas y extras con horario, porcentaje y
  valor de cada recargo, y aceptación mensual de la liquidación por parte de
  nómina.
- Actividad económica y adaptación SST: catálogo oficial CIIU/SGRL, búsqueda por código y texto, configuración de actividad principal y por sede, riesgo efectivo con ajuste justificado, perfiles de peligros/EPP/EMO/actividades críticas y accesibilidad de la página.
- Bandeja de novedades con filtro por mes (por defecto el actual, con acceso
  rápido al anterior), estado y tipo, preset de incapacidades y licencias,
  días y porcentaje de pago.
- Nómina mensual con periodos, conceptos configurables, cálculo de IBC,
  aportes, parafiscales, provisiones, ajustes manuales, aprobación con
  snapshot, cierre, reapertura y permisos separados de consulta, gestión,
  aprobación y cierre.
- Historial mensual del equipo para coordinadores: filtros por colaborador y
  área, último mes y meses anteriores, con afiliaciones, desafiliaciones,
  contratos, novedades, documentos, turnos, EPP, EMO, inducción y nómina.
- Bloqueo de turnos por habilitación de cargo, afiliaciones y cursos vigentes.
- Accesibilidad WCAG 2 A/AA con Axe en panel, turnos, jurídica y emergencias.

La sesión de Supabase se guarda en `sessionStorage`, que `storageState` no
serializa. El fixture `frontend/e2e/fixtures.ts` restaura esa sesión antes de
que arranque React. El setup la escribe en `e2e/.auth/supabase-session.json`.

### Criterio de accesibilidad

Solo fallan las violaciones de impacto `serious` o `critical`. Los colores
secundarios se ajustaron a un contraste mínimo de 4.5:1 y se corrigieron los
`aria-controls` de la navegación y las etiquetas de los campos del cuadro de
turnos.

## 2. Carga y estrés con k6

### Requisitos

```powershell
winget install GrafanaLabs.k6
```

k6 se instala en `C:\Program Files\k6\k6.exe`. El script lo detecta también
con la variable `K6_BIN`.

### API de prueba con límite elevado

El API aplica un límite global de **600 peticiones por minuto por IP** (valor
por defecto). Para medir la aplicación y no el limitador, se levanta una
instancia de prueba en el puerto 3002:

```powershell
cd backend
$env:PORT = '3002'
$env:RATE_LIMIT_MAX = '100000'
npx tsx src/server.ts
```

En producción el valor por defecto es 600 y se puede ajustar con
`RATE_LIMIT_MAX`. La variable es opcional y
está documentada en `backend/.env.example`.

### Ejecución

```powershell
# Humo: 10 iteraciones
.\tests\load\run.ps1 -Profile smoke

# Carga: 5 VUs durante 40 segundos
.\tests\load\run.ps1 -Profile load

# Estrés: rampa hasta 20 VUs
.\tests\load\run.ps1 -Profile stress
```

Cada iteración consulta `/health` (20 % de las veces) y uno de los endpoints
autenticados críticos:

- `/v1/auth/context`
- `/v1/tenant/settings`
- `/v1/tenant/nm/shift-settings`
- `/v1/tenant/legal/contracts`
- `/v1/tenant/sst/emergency`
- `/v1/tenant/th/organization/overview`

El login se hace una sola vez en `setup()` contra Supabase Auth. Los umbrales
del perfil `load` son: errores < 1 %, p95 < 3 s, p99 < 5 s, checks > 99 %.
El perfil `stress` permite degradación controlada (p95 < 8 s) porque su
objetivo es encontrar el punto de quiebre.

### Resultados

- **Smoke:** 100 % checks, 10 iteraciones.
- **Carga:** 5 VUs, 138 peticiones, 0 % errores, p95 1.25 s, p99 1.67 s.
- **Estrés:** 20 VUs, 740 peticiones, 0 % errores, p95 1.31 s, p99 1.44 s.

Los resúmenes quedan en `tests/load/results/summary-<perfil>.json`. El cuello de
botella observado es la latencia de la base de datos remota (Supabase), no el
procesamiento del API.

## 3. Seguridad DAST con OWASP ZAP

### Requisitos

- Java 17 o superior (`winget install Microsoft.OpenJDK.21`).
- OWASP ZAP. El script busca `zap.bat` en `ZAP_HOME`, en
  `%LOCALAPPDATA%\Temp\opencode\zap\ZAP_2.17.0` y en las rutas habituales.
  Descarga: <https://www.zaproxy.org/download/>.

### Ejecución

```powershell
.\tests\security\zap-quick-scan.ps1 -Target http://localhost:5173 -Name frontend
.\tests\security\zap-quick-scan.ps1 -Target http://localhost:3000/health -Name api
```

El script ejecuta el *quick scan* de ZAP (spider + escaneo activo), guarda el
reporte JSON y falla con código 1 si encuentra alertas de riesgo **alto**.

### Resultados

- **Frontend:** 0 alto, 3 medio, 0 bajo.
  - CSP con `unsafe-inline` y `unsafe-eval`: necesario por el servidor de
    desarrollo de Vite (React Refresh y HMR). En producción debe sustituirse
    por una política estricta con nonces/hashes.
  - Se añadieron `X-Frame-Options`, `X-Content-Type-Options`,
    `Referrer-Policy`, `Permissions-Policy` y CSP al servidor de Vite y al
    `preview`.
- **API:** 0 alto, 1 medio (sitio HTTP local), 0 bajos.
  - El medio es esperado en local; en producción el API debe servirse solo
    por HTTPS.
  - Helmet ya aporta las cabeceras de seguridad del API.

Reportes: `tests/security/results/zap-*.json` y `zap-*-summary.json`.

## 4. Backup y recuperación

### Requisitos

- Docker Desktop iniciado (la CLI de Supabase usa un contenedor para
  `db dump`).
- Proyecto Supabase vinculado (`supabase link`).
- Acceso de lectura al proyecto mediante `npx supabase`.

### Ejecución

```powershell
.\tests\backup\verify-backup.ps1
```

El script:

1. Crea el esquema temporal `backup_verify` con copias de 13 tablas críticas.
2. Exporta esas tablas a un archivo SQL con `supabase db dump`.
3. Elimina el esquema y lo recrea vacío.
4. Restaura el archivo con `supabase db query`.
5. Compara filas y checksum MD5 entre el origen y la copia restaurada.
6. Elimina el esquema temporal siempre, incluso si falla.

Tablas verificadas: empresas, sedes, colaboradores, parámetros y plantillas de
turnos, asignaciones, grupos, integrantes de grupo, planes de emergencia,
brigadas, integrantes de brigada, simulacros y evidencias.

### Resultado

**13/13 tablas con filas y checksum idénticos, 0 fallos.** El backup generado
pesa ~75 KB y queda en `tests/backup/results/backup-<fecha>.sql`.

La restauración física/PITR del proyecto Supabase es administrada por la
plataforma. Este procedimiento valida el respaldo lógico y el runbook de
recuperación; para un simulacro de desastre completo se recomienda restaurar en
un proyecto Supabase de staging.

## 5. Monitoreo sintético

### Ejecución

```powershell
.\tests\monitoring\synthetic-check.ps1
```

Comprueba:

1. Frontend responde 200 y sirve la aplicación.
2. `/health` responde `status: ok`.
3. Login contra Supabase Auth.
4. `/v1/auth/context` devuelve `tenant_id`.
5. `/v1/tenant/sst/emergency` devuelve el resumen.
6. `/v1/tenant/settings` devuelve la empresa.

Cada ejecución escribe `tests/monitoring/results/synthetic-<fecha>.json` y
devuelve código 1 si alguna comprobación falla.

### Programación sugerida

En Windows Task Scheduler, cada 5 minutos:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass `
  -File C:\ruta\a\VAMOSTIO\tests\monitoring\synthetic-check.ps1
```

La alerta se dispara cuando el código de salida es distinto de 0. En un
entorno cloud puede ejecutarse desde un monitor externo (Better Stack,
Checkly, Grafana Synthetic Monitoring, etc.) apuntando a `/health` y al login.

## 6. Contrato frontend/API

La prueba `contrato HTTP: endpoints críticos mantienen su forma` vive en
`frontend/e2e/app.spec.ts`. Usa el token real de la sesión y valida:

- `/health` → `status: ok`.
- `/v1/tenant/settings` → `company` y `settings`.
- `/v1/tenant/nm/shift-settings` → parámetros numéricos y reglas de
  incapacidad.
- `/v1/tenant/legal/contracts` → `items` y `summary`.
- `/v1/tenant/sst/emergency` → planes, brigadas, integrantes y simulacros como
  arreglos.

Si el backend cambia la forma de una respuesta crítica, la suite E2E falla
antes de desplegar.

## 7. Limitaciones conocidas

- La sesión de Supabase vive en `sessionStorage` por diseño (varias cuentas en
  varias pestañas). Playwright la restaura con un fixture, no con
  `storageState`.
- El video de Playwright está desactivado porque el binario `ffmpeg` no está
  instalado; las trazas y capturas sí se conservan en fallos.
- ZAP quick scan no autentica la SPA. Para un DAST autenticado completo se
  recomienda configurar un contexto con script de login y ejecutarlo en un
  entorno de staging.
- El escaneo de carga se ejecuta contra una instancia local con el limitador
  elevado; no debe apuntarse a producción sin autorización.

## 8. Revisión de estabilidad y bugs corregidos

En la revisión final de la entrega se corrigieron los siguientes puntos:

- **Validación de sesión:** cuando no hay `SUPABASE_JWT_SECRET`, la API valida el
  token contra Supabase Auth en cada request. Se agregó una caché en memoria de
  30 segundos por token para evitar errores 503 intermitentes cuando la SPA
  dispara varias peticiones seguidas o la API de Auth limita la tasa. La
  validación local con JWT sigue siendo la opción recomendada en producción.
- **Eventos AT/EL:** los indicadores, la matriz de 3.2.1/3.2.2 y el panel de
  investigaciones excluyen registros de gestión que no representan un evento
  (por ejemplo, el análisis estadístico o el reporte general). Los incidentes
  siguen visibles, pero no suman en frecuencia, severidad ni mortalidad.
- **Selector mensual de 3.3.1:** queda restringido al año del estándar y se
  reinicia al cambiar de año; antes podía combinar turnos de un año con AT de
  otro.
- **Resultado anual de 3.3.1:** al recargarlo se conservan la meta y el PDF de la
  fila existente; antes se reemplazaba la fila completa.
- **Periodo mensual en Indicadores 3.3:** el tablero permite elegir un mes y
  recalcula frecuencia, severidad, mortalidad, prevalencia, incidencia y
  ausentismo; la tabla mensual y las tarjetas de SOAT, licencias y calamidad
  responden al mismo periodo. La prueba está en
  `e2e/sst-workspaces-ux.spec.ts -g "indicadores 3.3 filtran por mes"`.
- **Novedades SOAT y calamidad:** se agregaron como tipos de novedad. Afectan
  el cuadro de turnos como ausencias y alimentan el indicador mensual; el pago
  queda sin regla automática para que nómina lo defina. Prueba de API manual:
  aprobación con `payment_rule` nulo y conteo en
  `/v1/tenant/sst/indicators/monthly-hours`.
- **Límite de peticiones:** se elevó el valor por defecto de 100 a 600
  peticiones por minuto por IP. La SPA dispara varias solicitudes por página y
  varias personas pueden compartir una misma NAT; con 100 era fácil recibir 429
  durante la navegación normal. El valor sigue siendo configurable y las pruebas
  de carga usan un límite mucho mayor.
- **Fórmulas de matrices flexibles:** el evaluador usaba `Function(...)`, que la
  CSP de producción (`script-src 'self'`) bloquea. Se reemplazó por un parser
  aritmético recursivo sin `eval`, por lo que las columnas de fórmula funcionan
  igual en desarrollo y en el build de producción.
- **Filtros de EMO:** el bloque de filtros se movió justo encima del listado de
  exámenes para que el resultado se vea inmediatamente. **Estado** y
  **Concepto** se consolidaron en un único selector **Estado / resultado**, de
  modo que nunca se envían a la API dos criterios contradictorios (por ejemplo,
  pendiente y apto). La opción **Pendiente o programado** agrupa ambos estados,
  **Pendientes de examen** limpia el selector y **Limpiar filtros** restablece
  también la sede y la paginación. Si una combinación no tiene resultados, el
  listado muestra un mensaje y un botón para volver a ver todos los exámenes.
  La página se organiza como un tablero único con pestañas **Exámenes**,
  **Alto riesgo**, **Recomendaciones** y **Custodia**; las listas de alto riesgo
  y recomendaciones ya no ocupan bloques fijos dentro del listado.
- **EMO para candidatos:** el formulario **Nuevo EMO** ya no descarga la planta
  completa. Busca por nombre o documento (desde 2 caracteres, máximo 50
  resultados) e incluye colaboradores con o sin cuenta activa y candidatos con
  postulación vigente. Al contratar, el EMO de ingreso se vincula a la ficha del
  colaborador. Pruebas: `backend/test/integration/api-emo-people.test.ts` y
  `frontend/e2e/sgsst.spec.ts -g "candidato en selección"`.
- **Navegación de dominios SST:** el hero de cada dominio enlaza a los grupos de
  estándares que se muestran abajo (por ejemplo, 1.1 Recursos y
  responsabilidades, 2.1 Política, 2.6 Rendición de cuentas). Los grupos de
  estándares y las herramientas del dominio (Política SST, EMO, EPP, etc.)
  quedan colapsados y solo se despliegan al hacer clic. El submenú solo muestra
  **Estándares del dominio** y **Herramientas del dominio**; se eliminó
  **Tablero SST** de la navegación interna de Dirección. Cada componente incluye
  migas de pan y el botón **← Volver al tablero**. Los grupos abiertos y la barra
  de herramientas conservan su estado por dominio durante la sesión, de modo que
  al volver desde un componente se restauran en el mismo punto.
- **Espacio de dominio:** las tarjetas de estándar abren el componente dentro del
  mismo dominio, sin cambiar de ruta. Comités, Higiene/mediciones ambientales e
  Indicadores 3.3 también se abren como herramientas internas del dominio. En
  Dirección se retiraron los botones repetidos de Política, Responsable y
  Responsabilidades: esas materias se consultan desde sus estándares inline. El
  Mapa PHVA y las rutas directas de auditoría se conservan.
- **Desbordamiento móvil:** la cabecera y los espacios embebidos contienen las
  tablas anchas y envuelven sus acciones; se agregó una prueba de regresión a
  390 px para comités, higiene y el componente de estándar inline.
- **Matrices tipo Excel:** cada columna tiene su propio filtro (texto, selector,
  número, fecha o PDF) y el contador muestra las filas visibles. Las celdas se
  compactaron para eliminar separación y bordes redondeados, con una acción para
  limpiar todos los filtros.
- **Ejemplos de matrices:** el botón **Agregar ejemplo** incorpora un ejemplo
  del catálogo sin reemplazar ni borrar las filas existentes. Cada lote queda
  marcado como ejemplo y el usuario puede **quitar los ejemplos** cuando no los
  necesite. Las filas propias nunca se eliminan con estas acciones.
- **Tamizajes 3.1.7:** formulario por colaborador con peso, talla, tensión y
  glucometría; cálculo automático del IMC, historial editable y gráficos SVG de
  IMC, tensión arterial y glucometría con bandas de referencia.
- **Verificación legal de proveedores 2.9.1:** contratos y facturas con PDF y
  checklist legal (Cámara de Comercio, RUT, certificado SG-SST, ARL y otros).
  Para marcar un proveedor como verificado se exigen los tres soportes
  principales.
- **Equipos e inspecciones 4.2.4/4.2.5:** creación de equipos con sede, área,
  ficha técnica, riesgos de vibración, iluminación, radiación, temperatura,
  ruido, eléctrico, mecánico y otros; traslados, inspecciones, mantenimientos y
  baja. Las inspecciones y mantenimientos se agregan automáticamente a las
  matrices de los estándares y generan acciones preventivas/correctivas.
- **Plan de mejoramiento unificado 7.1.x:** un solo componente para 7.1.1,
  7.1.2, 7.1.3 y 7.1.4, con filtro por estándar, seguimiento, responsable,
  fechas, eficacia y evidencia. Incluye acciones de inspecciones y de
  investigaciones AT/EL e importa registros de matrices anteriores.
- **Evaluación inicial 2.3.1:** evaluación guiada por los ciclos PHVA, con rol
  del evaluador (SST, gerencia, ARL o consultor externo), resultado por estándar,
  observaciones y formato oficial 0312, en lugar de una matriz plana.
- **Ruta de planeación anual:** la política 2.1.1, los objetivos 2.2.1, la
  evaluación inicial 2.3.1 y el Plan Anual 2.4.1 comparten una cadena visible en
  el Mapa PHVA, en cada estándar y en el consolidado. La evaluación puede
  convertir sus brechas en actividades del plan, con objetivo y estándar de
  origen; la política no se publica sin los tres objetivos mínimos y el plan no
  se cierra completo sin objetivo vinculado y aprobador del empleador.
- **Aceptación de EPP en el teléfono de SST:** el terminal usa una sola ruta,
  `/app/sst/operacion/entrega-epp`, con un flujo de tres pasos y un layout
  enfocado. El trabajador confirma la entrega con su usuario y contraseña, sin
  iniciar sesión. El comprobante queda firmado con hash SHA-256 y registra el
  método de aceptación. La entrega exige motivo, selección expresa de cada EPP y
  cantidad; los EPP con serial exigen serial y se entregan de a una unidad. El
  historial reciente queda plegado y cada EPP de la matriz muestra su última
  entrega. En el mismo paso se prueba la **aceptación posterior**: SST registra
  la entrega, queda `pendiente_aceptacion` y el trabajador la acepta desde **Mi
  perfil**, donde se genera el comprobante con método `profile`. También se
  prueba la instalación como app (manifest y service worker), el regreso directo
  al terminal después del login, la devolución de uniformes y la emisión del paz
  y salvo SST desde **EPP → Devoluciones y paz y salvo**. Ver
  `e2e/sst-epp-acceptance.spec.ts`.
- **Comunicación y auto reporte 2.8.1:** SST o administración configura correo,
  WhatsApp, teléfono y otros canales; el colaborador los ve en Mi perfil y en Mi
  inducción. El canal interno **Canal SST · Reporta y protege** se crea por
  defecto, recibe reportes desde la app y permite a SST cambiar estado y dejar
  respuesta, visible para el colaborador.
- **Programa de capacitación 1.2.1:** las tarjetas del programa se muestran al
  colaborador al iniciar sesión, con fecha designada, público y responsable.
- **Certificados de inducción 1.2.2:** al aprobar la evaluación se registra el
  certificado y en el estándar aparecen nombre, documento, cargo, sede/área,
  resultado, número y fechas del certificado, con actualización manual.
- **EMO en estándares 3.1.4 y 3.1.6:** se retiraron los botones redundantes que
  llevaban al módulo EMO o entre estándares; cada componente conserva su lista
  integrada por mes o por trabajador.
- **Política 2.1.1:** el resumen y alcance ocupa una fila completa y los
  textareas tienen una altura contenida (190 px y 6 filas), evitando el
  formulario excesivamente alto que dejaba el campo de fecha estirado.
- **Ajuste manual auditado:** se mantiene como control excepcional para
  interpretaciones jurídicas documentadas. En la interfaz quedó en la pestaña
  **Auditoría**, dentro de **Opciones avanzadas**, y solo despliega el formulario
  al hacer clic. Solo los perfiles con `sst.manage` (administración y SST)
  pueden modificarlo; el auditor del Ministerio lo consulta en modo lectura.
- **Estados de eventos:** se muestran en español (Programado, En ejecución,
  Completado, Verificado, Cancelado) en el detalle de los indicadores.
- **Denominadores vacíos:** los desgloses mensuales o por año se ocultan cuando
  no hay número de trabajadores, en lugar de mostrar 0,00 % como si fuera un
  resultado válido.
- **Guías de los estándares 3.3.1 a 3.3.6:** se reemplazaron los textos genéricos
  de EMO por instrucciones específicas de cada indicador, su fórmula, fuentes,
  errores frecuentes y preguntas del auditor.

Validación de la revisión:

- Smoke test autenticado de **29 rutas** sin errores de consola, `pageerror`,
  respuestas 4xx/5xx ni alertas de error visibles.
- Axe sin violaciones WCAG A/AA en los componentes 3.3.1 a 3.3.6 y en la página
  de mediciones.
- Suite E2E completa, typecheck de frontend/backend, build y pruebas unitarias
  del backend ejecutadas después de los cambios.

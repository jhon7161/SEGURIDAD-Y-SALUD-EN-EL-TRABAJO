# Ecosistema SG-SST: ciclo anual, diseño guiado y estándares conectados

> **Estado:** implementado y aplicado en la base real (migración
> `supabase/migrations/20261223000100_sst_ecosystem.sql`).
>
> **Idea central:** el SG-SST se vive por **año**. El año es la unidad de
> diseño, operación, verificación, cierre y continuidad. Los estándares dejan de
> ser fichas aisladas: se alimentan de los registros reales de los módulos, se
> conectan entre sí y su estado es una ficha viva.

## 1. Qué cambió para el usuario

La ruta canónica del SG-SST sigue siendo **`/app/sst`**, ahora con el **Ciclo
anual** como pestaña por defecto. Todas las vistas son pestañas internas con
`?seccion=`; no se crearon rutas nuevas por componente ni por estándar.

| Pestaña (`?seccion=`) | Para qué sirve |
| --- | --- |
| `ciclo` (por defecto) | Centro del ciclo del año: puntaje verificado vs declarado, avance PHVA, diseño, siguientes pasos, estándares por verificar, cierre y botón **Alertas y vencimientos**. |
| `diseno` | Asistente guiado de 5 pasos para diseñar el SG-SST del año; en «Dirección y RACI» abre **Responsabilidades por perfil (Cap. 6)**. |
| `mapa` | **Espacio único de estándares**: Mapa PHVA + botonera fija de 10 componentes de gestión + estándar incrustado. Incluye **Documentos del SG-SST** y **Glosario SST**. |
| `mediciones` | Indicadores 3.3, población adicional y comparación con el año anterior. |
| `auditoria` | Panel Ministerio. |
| `condicionales` | Requisitos condicionales. |
| `estandares&estandar=<código>` | Mismo espacio que `mapa`, con el estándar abierto debajo de la botonera (compatibilidad de enlaces). |

El enlace lateral del grupo **SST · SG-SST** se llama **Ciclo SG-SST** y apunta
a `/app/sst`. Las rutas históricas siguen funcionando mediante redirecciones de
compatibilidad; el Asistente SST traduce las rutas canónicas a su conocimiento
(`legacyAssistantPath`) y normaliza los enlaces que muestra (`canonicalAppPath`).

### 1.0 Espacio único de estándares y botonera persistente

La pestaña **Mapa PHVA** (`?seccion=mapa`) y la vista de estándar
(`?seccion=estandares&estandar=<código>`) son el **mismo espacio**. La botonera
permanece fija (sticky) en la parte superior mientras se navega:

- **Fila 1:** `← Mapa PHVA` (cuando hay un estándar abierto), selector de año
  y chips de los **10 componentes de gestión** (`01`–`10`) con **nombre
  legible** siempre visible (Direccionamiento, Planificación legal,
  Capacitación, Participación, Salud y vigilancia, Peligros y riesgos,
  Accidentes y enfermedades, Emergencias, Contratistas y compras, Evaluación y
  mejora), punto de estado y porcentaje en el tooltip, más el chip **Todos**.
  En el mapa sin filtro, el **Foco sugerido** ya no vive en la botonera: es un
  botón en la cabecera del mapa (`Foco sugerido: NN · X%`) que filtra el
  componente más crítico.
- **Fila 2:** resumen del componente activo (nombre, estado, estándares
  aplicables y % de cumplimiento), botones **◀ / ▶** y **botones de todos los
  estándares del componente** con punto de estado; el estándar activo queda
  resaltado.
- Al pulsar **Abrir estándar** en el mapa, el estándar se incrusta en la misma
  página (sin cambiar de pestaña del hub) y se conserva la pestaña interna
  (`tab`). Al cambiar de estándar desde la botonera se conserva la pestaña
  interna activa y, si había cambios sin guardar, se pide confirmación.
- **← Mapa PHVA** devuelve el mapa con el año, filtros, búsqueda, componente y
  scroll anteriores (estado guardado en `sessionStorage`).
- En el mapa, la cabecera ofrece **Glosario SST** y **Documentos del SG-SST**
  (vistas a pantalla completa).
- `dominios/:domainId` redirige a `?seccion=mapa` y las páginas de dominios se
  retiraron. El antiguo Consolidado (`?seccion=dashboard`) ya no existe:
  - `?seccion=dashboard` → `?seccion=ciclo` (conservando `year`);
  - `?seccion=dashboard&componente=NN` → `?seccion=mapa&componente=NN`;
  - `/app/sst/consolidado` → `?seccion=ciclo`;
  - `/app/sst/sgsst` → `?seccion=mapa`; `/app/sst/sgsst/:componente` →
    `?seccion=mapa&componente=:componente`.
- Lo propio del Consolidado quedó reubicado: **Alertas y vencimientos** en
  Ciclo anual; **Documentos del SG-SST** y **Glosario SST** en Mapa PHVA;
  **Responsabilidades por perfil (Cap. 6)** en Diseño SG-SST, paso «Dirección y
  RACI». Los indicadores y su comparación viven en **Mediciones**.

El código de la botonera y del espacio está en `SstStandardsNavBar.tsx`,
`SstStandardsWorkspacePage.tsx`, `sstComponentProgress.ts` y
`styles/sst-standards-nav.css`.

#### Ficha del estándar concreta y matriz usable

- **Franja concreta arriba del Registro:** *Qué pide · Evidencia · Frecuencia ·
  Responsable* en una sola pasada, con botón **Agregar evidencia del estándar**
  (o **Ver evidencias del estándar** en solo lectura) que abre las evidencias
  específicas a pantalla completa para **todos los estándares**, y botón **Ver
  guía completa** que lleva a la pestaña Guía. Ya no hay paneles de evidencias
  incrustados al final de cada estándar. El texto extenso no ocupa el Registro:
  en las matrices queda plegado en «¿Qué pide este estándar?» y el texto completo
  y la **Base normativa y criterio de verificación** viven en **Guía**.
- **Datos del estándar arriba:** *Fecha compromiso* y *Resumen para el paquete
  Ministerio* pasan al inicio de la ficha (matriz y componentes dedicados), en
  una franja compacta que se guarda con el mismo botón del estándar. El
  **responsable del estándar ya no se pide ni se muestra**: es el encargado del
  SG-SST designado en 1.1.1 y se hereda automáticamente. Los componentes
  personalizados que muestran datos del estándar antes de su registro son 2.4.1,
  1.1.5, 2.1.1, 1.2.2, 3.1.4, 3.1.3, 3.1.1 y 3.1.6.
- **2.4.1 con matriz superior:** el Plan Anual de Trabajo abre con la **matriz
  del plan** arriba: botón **Agregar actividad** con formulario rápido plegable
  (actividad, responsable, objetivo 2.2.1, presupuesto, estado y meses),
  filtros, edición en línea de cada fila y clic en los meses para alternar
  planificado, ejecutado y no ejecutado. Los datos del plan, el contexto, la
  ruta de planeación, el cronograma mensual en tarjetas y la agenda quedan
  debajo; **Editar** abre la ficha completa para fechas, objetivo y PDF.
- **Matrices usables:** las matrices con 12 o más columnas muestran por defecto
  las **columnas esenciales** (primeras 6 + obligatorias + fórmula +
  responsable/estado/aprobación) y un botón **Ver todas (N)** / **Ver
  esenciales (M)**; las columnas ocultas no se renderizan, pero las fórmulas
  siguen resolviendo con todas. Filas compactas, celdas de texto con altura
  controlada, **ejemplos** en una franja discreta («Ejemplos · Agregar ejemplo
  · Quitar ejemplos») y **barra de guardado fija** bajo la botonera y las
  pestañas mientras se recorre la matriz.
- **1.1.1 sin bloque duplicado:** la evidencia específica del estándar ya no
  se muestra debajo del responsable; un solo botón en la cabecera («Cargar
  evidencia específica del estándar», o «Ver evidencias específicas del
  estándar» en solo lectura) abre a pantalla completa el formulario y la tabla
  de evidencias específicas. Los documentos del responsable (acto de
  designación, licencia SST y curso de 50 horas) siguen en «Editar
  documentación» y «Ver documentos».
- **1.1.2 con la matriz RACI del Excel:** la matriz sigue la hoja «Matriz
  Responsabilidades» (15 procesos × 8 roles: Alta dirección, Responsable SST,
  RR.HH., Jefes / supervisores, COPASST, CCL, Brigada y Trabajadores y
  contratistas, con R ejecuta, A responde y aprueba, C se consulta, I se
  informa). Los **15 procesos base se cargan automáticamente** porque aplican a
  todas las empresas; cada empresa ajusta las letras o agrega procesos propios
  con el botón **Asignar responsabilidad** al inicio de la matriz, y guarda con
  **Guardar avance** / **Guardar como completo** (barra fija bajo la botonera y
  las pestañas). Los procesos propios se marcan como «Propio» y se pueden
  retirar; la base queda marcada como «Base». La matriz es el único bloque de
  responsabilidades del Registro: los nombres detectados en comités y en 1.1.1
  se muestran en la cabecera de su rol (Alta dirección, Responsable SST, COPASST
  y CCL) y se sincronizan automáticamente. Las obligaciones del empleador, las
  responsabilidades de los trabajadores y las funciones de los comités están en
  la pestaña **Guía**. La evidencia específica del estándar se abre desde un
  solo botón superior, sin bloque inline.
- **1.1.3 concreto:** el botón **Agregar gasto** vive al inicio de la matriz de
  gastos y el formulario se abre solo al pulsarlo (o al elegir **Editar** en una
  fila); al guardar o cancelar se vuelve a cerrar. Se retiraron los campos
  opcionales **Responsable del presupuesto**, **Ruta o referencia del soporte** y
  **Notas del presupuesto** porque duplicaban metadatos/evidencia y no eran
  necesarios para el presupuesto simple. La evidencia específica se abre desde
  un solo botón superior.
- **1.1.4 concreto:** ya no muestra **Responsable del estándar**; el responsable
  es el encargado del SG-SST designado en 1.1.1 y se hereda automáticamente. La
  **Fecha compromiso** tampoco vive en la ficha del estándar: corresponde a las
  brechas y acciones del **Plan de mejora** (`/app/sst/mejora`), donde cada
  acción tiene su fecha límite, o al cronograma del Plan Anual. La evidencia
  específica se abre desde un solo botón superior y el resumen del paquete
  Ministerio queda plegado en una franja discreta.
- **1.2.3 con una sola matriz:** se retiró la matriz editable superior; queda
  una única matriz con el diseño de revisión de certificados (tarjetas de
  resumen + tabla legible) y la aprobación SST integrada: estado, revisado por,
  fecha de revisión, nota de revisión y acciones **Aprobar / Rechazar** cuando
  el certificado está en revisión. La lista se sigue llenando automáticamente
  desde 1.1.1, comités y responsabilidades; los colaboradores cargan su
  certificado desde **Mi capacitación**.
- **Móvil:** botonera, pestañas y barra de guardado se apilan sin taparse (el
  offset de la botonera se mide con `ResizeObserver`); la barra de guardado
  conserva solo **Guardar avance** y **Guardar como completo**, y los chips de
  componentes y estándares hacen scroll horizontal.
- Archivos: `StandardConcreteSummary.tsx`, `StandardRecordMeta.tsx`,
  `StandardExampleManager.tsx`, `StandardEvidencePanel.tsx`,
  `Standard111Responsible.tsx`, `Standard112Responsibilities.tsx`,
  `Standard113Resources.tsx`, `Standard114Affiliations.tsx`,
  `components/Standard123.tsx`, `matrices/FlexibleMatrixGrid.tsx`,
  `styles/sst-standard-compact.css` y `ecosystemCatalog.generated.ts` (RACI base
  del libro).

### 1.1 Ciclo anual (`?seccion=ciclo`)

- Selector de año (por defecto, el año en curso; en noviembre y diciembre propone
  el año siguiente).
- Tarjetas: **Puntaje verificado con evidencia** (oficial), **Puntaje
  declarado** (segunda métrica), estándares verificados, evidencias del ciclo
  (vigentes / por vencer / vencidas), acciones abiertas y avance del plan y la
  capacitación.
- Barras por ciclo PHVA (Planear, Hacer, Verificar, Actuar) con el peso
  verificado.
- Alertas del ciclo: ciclo faltante o en borrador, estándares declarados sin
  evidencia vigente, evidencias vencidas o por vencer, acciones vencidas.
- Lista de estándares por verificar (prioriza `declared_only`, luego
  `in_progress`, `pending` y `non_compliant`).
- Cierre y continuidad.

### 1.2 Diseño guiado (`?seccion=diseno`)

Asistente de 5 pasos con guardado de borrador y publicación:

1. **Contexto y alcance:** alcance, número de trabajadores, clase de riesgo, plan
   de estándares (7/21/60), responsable, sedes, procesos, notas y **paquetes
   sectoriales**.
2. **Dirección y RACI:** política, fecha, responsable, presupuesto, notas de
   recursos, objetivos medibles (indicador, meta, responsable, fecha) y
   **matriz RACI** (15 procesos × 8 roles: R/A/C/I/—).
3. **Plan de trabajo:** actividades con estándares conectados, responsables,
   recursos y meses. Permite cargar la plantilla sugerida (33 actividades) y
   marcar actividades como ejecutadas.
4. **Plan de capacitación:** temas, población, estándares, facilitador y meses
   (13 temas sugeridos).
5. **Revisar y publicar:** resumen del diseño, documentos clave, flujos
   conectados y acciones **Guardar borrador** / **Publicar ciclo**.

Reglas:
- Un ciclo cerrado es solo lectura.
- Publicar exige alcance (o sedes/procesos), trabajadores > 0, política, al
  menos un objetivo, plan y capacitación. Si falta algo, responde `422` con la
  lista de requisitos.
- Un ciclo publicado (`active`) se sigue editando; el estado solo cambia a
  `closed` al cerrar.

### 1.3 Ficha viva del estándar (`tab=conexiones`)

La pestaña **Conexiones** del estándar muestra:

- Estado verificado del estándar: estado declarado, puntaje verificado,
  evidencias vigentes/por vencer/vencidas, registro automático de la operación y
  acciones abiertas/vencidas.
- Qué exige el estándar: periodicidad, cada cuánto, cuándo, responsable,
  evidencia esperada, norma base y retención documental (metadatos del libro
  fuente).
- **Conexiones vivas:** «Se alimenta de» y «Alimenta a» con el estado verificado
  de cada estándar enlazado.
- **Flujos del ecosistema** en los que participa (disparador, cadena y
  resultado esperado).
- Evidencias con vigencia, acciones conectadas y diseño del ciclo conectado
  (actividades del plan, temas de capacitación y paquetes sectoriales).

### 1.4 Evidencias con vigencia

El formulario de «Registro y evidencias» agrega el campo **Vence el (opcional)**.
La lista muestra la columna **Vigencia** con estado `Vigente`, `Por vencer` o
`Vencida`:

- Sin `expires_at`: vigente.
- `expires_at` anterior a hoy: vencida.
- `expires_at` dentro de los próximos 30 días: por vencer (sigue contando).
- La retención documental es de **20 años** desde la firma (`retention_until`).

## 2. Puntaje oficial: verificado con evidencia

El puntaje que cuenta es el **verificado**. El **declarado** (autoevaluación
0312) se conserva como segunda métrica.

| Estado declarado | ¿Evidencia vigente o por vencer, o registro automático conforme? | Estado verificado | Puntaje verificado |
| --- | --- | --- | --- |
| `not_applicable` | n/a | `not_applicable` | Peso completo (Res. 0312) |
| `compliant` | Sí | `verified` | Peso completo |
| `compliant` | No | `declared_only` | 0 |
| `partial` | n/a | `in_progress` | 0 |
| `pending` (u otro) | Sí | `in_progress` | 0 |
| `pending` | No | `pending` | 0 |
| `non_compliant` | n/a | `non_compliant` | 0 |

- El **registro automático** cuenta solo si la regla automática de la operación
  devuelve `compliant`. Un registro automático `partial` o `non_compliant` no
  verifica por sí solo.
- Las **evidencias clínicas** de los códigos `3.1.1`, `3.1.4`, `3.1.5`, `3.1.6` y
  `3.1.7` quedan ocultas y no verifican si el usuario no tiene
  `sst.medical.read` (el backend responde `evidenceRestricted: true` y sin
  evidencias).
- Una evidencia vencida nunca suma.

Las funciones puras `resolveVerifiedStandard()` y
`missingDesignRequirements()` en `backend/src/modules/tenant/sst/ecosystem-service.ts`
concentran estas reglas y tienen pruebas unitarias en
`backend/test/sst-ecosystem.test.ts`.

## 3. Modelo de datos

Migración `supabase/migrations/20261223000100_sst_ecosystem.sql`:

- **`sst.cycles`** (única por `tenant_id, year`):
  `status` (`draft | active | closing | closed`), `standard_set`, `risk_level`,
  `worker_count`, `design jsonb`, `closure jsonb`, `published_at`, `closed_at`,
  `closed_by`, auditoría (`created_by`, `updated_by`, timestamps) y RLS por
  empresa con `sst.read` / `sst.manage`.
- **`sst.standard_evidence`** amplía columnas: `expires_at`, `year`,
  `retention_until`, `related_standard_codes text[]`, `source_type`, `source_id`
  e índices por año y vencimiento. El año de una evidencia es
  `COALESCE(year, año(signed_date o created_at))`; las evidencias con
  `year = 2027` alimentan el ciclo 2027 aunque se firmen en diciembre de 2026.

### 3.1 Catálogo generado desde el libro fuente

El libro `C:\Users\asus1\Downloads\Ecosistema_SGSST_Componentes.xlsx` se cargó
como **metadatos generados** (no como tablas subidas por el usuario ni como
rutas/pantallas por componente):

- `frontend/src/features/tenant/sst/ecosystemCatalog.generated.ts`
- `backend/src/modules/tenant/sst/ecosystem-catalog.generated.ts`

Contiene: 60 estándares con guía, periodicidad, responsable, evidencia,
retención y conexiones; 8 flujos; 9 paquetes sectoriales; 8 roles y 15 filas
RACI; 14 documentos clave; 7 reglas de modelo; 33 actividades de plan y 13 temas
de capacitación. Los generadores están en
`C:\Users\asus1\AppData\Local\Temp\opencode\generate-ecosystem-catalog.mjs` y el
libro intermedio en `workbook.json`.

## 4. API (`/v1/tenant/sst/ecosystem`)

Todos los endpoints usan `tenantDbGuard` (permisos efectivos contra la base):

| Método y ruta | Permiso | Descripción |
| --- | --- | --- |
| `GET /overview?year=` | `sst.read` | Ciclo, diseño, resumen, PHVA, alertas, siguientes pasos, años disponibles, info de cierre y paquetes sectoriales. |
| `GET /standards?year=` | `sst.read` | Resumen + lista completa de estándares aplicables con su estado verificado. |
| `GET /standards/:code?year=` | `sst.read` | Ficha viva: guía, evidencias, acciones, conexiones, flujos, menciones del diseño y siguiente paso. |
| `PUT /cycles/:year/design` | `sst.manage` | Guarda/actualiza el diseño (merge parcial; rechaza ciclos cerrados con `409`). |
| `POST /cycles/:year/publish` | `sst.manage` | Publica el ciclo (`active`); `422` con `missing` si faltan requisitos. |
| `POST /cycles/:year/close` | `sst.manage` | Cierra el ciclo, guarda el snapshot y crea el siguiente en borrador con las brechas como plan inicial. |

La respuesta de `overview` y de las mutaciones incluye `cycle` (con `design` y
`closure`), `design` en el nivel superior, `summary`, `designProgress`,
`phases`, `attention`, `alerts`, `nextSteps`, `availableYears`, `closureInfo`
y `sectorPackages`.

### 4.1 Cierre de ciclo

1. Exige ciclo existente y publicado (`active`); si es borrador o ya está
   cerrado responde `409`.
2. Guarda en `closure`: fecha, `summary`, `phases`, `gaps` (estándares no
   verificados) y `carryover`.
3. Si el año siguiente no tiene ciclo, lo crea en `draft` conservando contexto,
   dirección, RACI y paquetes, con `plan` = una actividad inicial por brecha
   («Cerrar brecha del estándar X: …», meses 1–2) y `training` vacío.
4. Bloquea el ciclo cerrado para nuevas ediciones.

## 5. Datos demo del ecosistema

Script idempotente: `backend/scripts/seed-demo-ecosystem.ts`
(`npx tsx scripts/seed-demo-ecosystem.ts` desde `backend/`). Crea/actualiza
para la empresa `demo-integral`:

- Evaluación 2027 y recálculo con los registros actuales de la empresa.
- Ciclo **2026 cerrado** con diseño completo y resumen de cierre real
  (verificado 78.25 % vs declarado 91.75 %).
- Ciclo **2027 activo** con diseño completo: alcance, política, 4 objetivos,
  33 actividades de plan (parcialmente ejecutadas), 13 temas de capacitación,
  RACI completo y 6 paquetes sectoriales.
- Evidencias 2027: **52 vigentes, 3 por vencer y 3 vencidas**; dos estándares
  (`4.1.2` y `4.2.2`) quedan declarados cumple sin evidencia vigente para
  demostrar la brecha entre puntaje declarado y verificado
  (**declarado 87.5 % vs verificado 81 %**).
- Cinco acciones 2027 conectadas a estándares (planificadas, en progreso,
  completada y una vencida).
- Las evidencias y acciones de la semilla se identifican con
  `source_type = 'ecosystem_demo'` / `metadata.source = 'ecosystem_demo'` y se
  recrean en cada ejecución.

## 6. Pruebas

- Unitarias backend: `backend/test/sst-ecosystem.test.ts` (reglas de puntaje
  verificado y requisitos de publicación; 13 casos).
- Integración HTTP: `backend/test/integration/api-sst-ecosystem.test.ts`
  (borrador → publicación → evidencias → privacidad clínica → cierre →
  aislamiento entre empresas y permisos `403`).
- E2E: `frontend/e2e/sst-ecosystem.spec.ts` (ciclo 2027, entrada por defecto,
  ciclo 2026 cerrado, diseño guiado, conexiones del 4.1.2, vigencia de
  evidencias, redirección histórica, axe y móvil) y
  `frontend/e2e/sst-standards-workspace.spec.ts` (botonera persistente con
  nombres legibles de los 10 componentes, foco sugerido en la cabecera del
  mapa, componente→estándar, estándar incrustado, retorno con filtros y scroll,
  redirecciones de Dashboard/dominios, reubicación de
  Alertas/Documentos/Glosario/Responsabilidades, franja concreta y datos del
  estándar arriba, base normativa en Guía, columnas esenciales con «Ver
  todas/Ver esenciales», ejemplos discretos, barra de guardado fija, evidencia
  específica de 1.1.1 y 1.1.2 desde un solo botón, matriz RACI de 1.1.2 con base
  automática y procesos propios, móvil sin solapamientos y axe).

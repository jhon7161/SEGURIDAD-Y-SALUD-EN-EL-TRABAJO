# Indicadores del SG-SST

## 1. Alcance normativo

El catálogo de indicadores se alinea con el **Decreto 1072 de 2015** y la
**Resolución 0312 de 2019**:

- **Decreto 1072, artículos 2.2.4.6.19 a 2.2.4.6.22:**
  - Cada indicador debe tener ficha técnica con definición, interpretación,
    límite o criterio, método de cálculo, fuente, periodicidad y personas que
    deben conocer el resultado.
  - **Estructura:** 11 aspectos del artículo 2.2.4.6.20 (política, objetivos,
    plan anual, responsabilidades, recursos, método de identificación de
    peligros y reporte de condiciones peligrosas, COPASST o Vigía, documentos,
    diagnóstico de condiciones de salud, plan de emergencias y plan de
    capacitación).
  - **Proceso:** 12 aspectos del artículo 2.2.4.6.21 (evaluación inicial,
    ejecución del plan anual, capacitación, intervención de riesgos,
    evaluación de condiciones de salud y trabajo, acciones preventivas,
    correctivas y de mejora, mediciones ambientales, vigilancia epidemiológica,
    reporte e investigación de incidentes/AT/EL, registro estadístico, plan de
    emergencias y conservación documental).
  - **Resultado:** 10 aspectos del artículo 2.2.4.6.22.
- **Resolución 0312, artículo 30:** seis indicadores mínimos obligatorios de
  resultado: frecuencia, severidad, mortalidad, prevalencia, incidencia y
  ausentismo. El estándar **6.1.1** concentra la ficha técnica de los
  indicadores.

## 2. Catálogo base sincronizado

El catálogo vive en `frontend/src/features/tenant/sst/indicatorCatalog.ts` y
contiene **44 indicadores base**:

| Familia | Filas base | Contenido |
| --- | ---: | --- |
| Estructura | 11 | Un indicador por cada aspecto del artículo 2.2.4.6.20. |
| Proceso | 18 | Los 12 aspectos del artículo 2.2.4.6.21, más indicadores de apoyo (presupuesto y participación del COPASST) y controles operativos. |
| Resultado | 15 | 6 indicadores mínimos de la Resolución 0312 (tipo `Norma`) y 9 resultados complementarios del artículo 2.2.4.6.22 (tipo `Resultado`). |

Todos los indicadores base tienen ficha técnica completa: definición,
interpretación, límite o criterio, fórmula, meta, periodicidad, fuente,
personas que deben conocer el resultado y responsable.

## 3. Sincronización sin botones de precarga

No existen botones para “cargar” indicadores, meses o resultados en el flujo
de indicadores. Las vistas leen la misma fuente en vivo:

- **6.1.1** (`/app/sst/cumplimiento/estandares/6.1.1?tab=registro`):
  - Las filas base aparecen automáticamente; no hay que sembrarlas ni
    guardarlas para verlas.
  - El hook `useSstIndicatorFamilies` combina el catálogo base con los ajustes
    guardados y las filas propias (`Propio`) usando `source_ref` estable.
  - Los resultados de estructura, proceso y de los seis indicadores mínimos se
    recalculan desde sus fuentes; nunca se reutilizan copias viejas.
  - Los nueve resultados complementarios del artículo 2.2.4.6.22 también se
    calculan en vivo: matriz legal 2.7.1, objetivos 2.2.1, plan anual 2.4.1,
    auditoría 6.1.2, acciones de mejora 7.1.3, SVE 3.1.4, restricciones y
    reubicaciones 3.1.6, controles de la GTC 45 4.1.2 y mediciones ambientales
    4.1.4. Si la fuente no tiene registros del periodo, se usa el puntaje del
    estándar fuente en la autoevaluación; si el estándar es «No aplica», la fila
    muestra «No aplica»; sin dato calculable se conserva el resultado registrado
    en 6.1.1 o «Por consolidar».
  - Se conservan las ediciones del usuario (metas, análisis, fichas) y los
    indicadores propios. Los ejemplos de matriz están desactivados.
  - La tabla muestra las columnas Tipo (`Estructura`, `Norma`, `Proceso`,
    `Resultado`, `Propio`) y Familia (`Estructura`, `Proceso`, `Resultado`).
- **Filas clicables a su estándar fuente:**
  - En el Dashboard, cada fila base de estructura o proceso y cada tarjeta o
    fila de resultado abre el estándar que alimenta el indicador con
    `from=consolidado&year=<año>&section=indicadores`. El parámetro
    `section=indicadores` identifica el origen del enlace y evita repetir el
    mismo enlace de los documentos del componente seleccionado.
  - En Mediciones, la columna **Estándar** de proceso y resultados
    complementarios enlaza el estándar fuente del indicador.
  - Las filas propias (`Propio`) no tienen enlace porque su registro vive en
    6.1.1.
- **3.3.1 a 3.3.6** (`/app/sst/cumplimiento/estandares/3.3.x?tab=registro`):
  - Las filas se calculan en vivo con `useSstIndicatorData`/`useGetSstYearHoursQuery`
    y se combinan con los ajustes guardados de meta y análisis.
  - Se eliminaron “Usar este mes en la matriz”, “Cargar meses del año”,
    “Cargar resultado anual” y los ejemplos de matriz.
  - Las columnas calculadas (periodo, trabajadores, accidentes, días,
    resultados) siempre provienen de la fuente; las metas y análisis editados
    por el usuario se conservan.
- **Dashboard** (`/app/sst/consolidado`) y **Mediciones**
  (`/app/sst/cumplimiento/mediciones`):
  - Usan el mismo hook `useSstIndicatorFamilies(year, { month })` para
    estructura, proceso y resultado (el Dashboard y Mediciones comparten el
    filtro mensual; la comparación entre años no lo aplica).
  - Un cambio guardado en 6.1.1 se refleja en el Dashboard y en Mediciones;
    un cambio en AT/EL, turnos o autoevaluación se refleja en las tres vistas.

### 3.1 Comparación de los dos últimos años

El **artículo 2.2.4.6.16 del Decreto 1072 de 2015** exige:

- **Numeral 8:** registrar y hacer seguimiento a los resultados de los
  indicadores definidos en el SG-SST del **año inmediatamente anterior**.
- **Parágrafo 1:** evaluar y analizar las estadísticas sobre enfermedad y
  accidentalidad ocurridas en los **dos (2) últimos años** para establecer la
  línea base y evaluar la mejora continua.

La comparación es anual, se reutilizan las mismas fuentes y cálculos y no se
crean tablas ni endpoints nuevos. Se presenta en un **componente de pantalla
completa** (`SstIndicatorComparisonView`, apoyado en `FullScreenView`):

- **Apertura:** desde el Dashboard, Mediciones, `6.1.1` y `2.3.1` el botón
  **Comparar con `<año anterior>`** (o **Comparar los 2 últimos años** en
  `2.3.1`) abre la comparación en pantalla completa.
- **Contenido:** pestañas de familia (Estructura, Proceso y Resultado), tabla
  con el resultado del año anterior, el año actual, la variación en puntos
  porcentuales (pp) o en casos por 100.000 para prevalencia e incidencia, y la
  lectura (Mejora, Desmejora, Sin cambio o Sin dato).
- **Navegación:** el encabezado de pantalla completa mantiene **Volver** para
  cerrar la comparación y volver a la pantalla anterior, y la barra superior
  incluye **Volver al Dashboard**, que regresa a
  `/app/sst/consolidado?year=<año>`.
- **Mediciones:** además del botón de comparación, permite seleccionar el año
  con `?year=` (por defecto el año actual).
- **2.3.1 Evaluación inicial:** conserva el botón **Comparar los 2 últimos años**
  para abrir la comparación de los indicadores de estructura, proceso y
  resultado en el mismo componente de pantalla completa. El análisis
  estadístico de AT/EL no se muestra dentro del estándar: se consulta en
  Mediciones (`#analisis-atel`).

En los indicadores oficiales de resultado de la Resolución 0312 (3.3.1 a
3.3.6) un valor menor es mejor; en estructura, proceso y resultados
complementarios un valor mayor es mejor. Cuando una fuente no tiene información
del año consultado se muestra **«Sin dato»**, nunca se reutiliza el valor del
otro año. Para el cálculo histórico se aplican cortes de periodo: controles GTC
45 evaluados/verificados hasta la fecha de corte, EMO vigente con corte al
periodo y simulacros/SVE del año consultado.

### 3.2 Filtro mensual de indicadores

El Dashboard y Mediciones comparten el selector **Mes / Periodo mensual** con
las opciones **Todo el año** y **Enero…Diciembre**, persistido en la URL como
`mes=01..12` o `mes=todo`:

- **Valor por defecto:** mes actual cuando el año es el actual; en años
  anteriores, **Todo el año** salvo que se haya elegido un mes. Al cambiar de
  año o de componente se conserva el `mes` explícito.
- **Indicadores que cambian con el mes (periodicidad Mensual):**
  - Proceso: Cumplimiento de inspecciones (registros `inspeccion` del mes por
    fecha de inicio o creación), Oportunidad en el reporte de AT/EL y
    Investigación de incidentes/AT/EL (eventos del mes por fecha del evento),
    Participación del COPASST (reuniones `held` del mes sobre 1 reunión mensual
    esperada; sin dato si no hay comité, es Vigía o el mes está fuera de su
    periodo) y Actualización del registro estadístico (la fuente es la
    autoevaluación anual: muestra el resultado anual del estándar 3.2.3 en el mes
    seleccionado).
  - Resultado: 3.3.1, 3.3.2 y 3.3.6 se calculan con la instantánea mensual
    (`buildIndicatorMonthSnapshot`): AT/EL del mes, trabajadores del cuadro de
    turnos del mes (o total anual si falta), días programados y días de
    incapacidad de origen laboral (ARL) y común (EPS) del mes. Las métricas sin
    datos del mes quedan como **Sin datos del mes**, no como 0 %.
- **Indicadores que no cambian:** estructura, periodicidad anual, semestral o
  trimestral (incluidos 3.3.3 Mortalidad, 3.3.4 Prevalencia y 3.3.5 Incidencia)
  conservan su resultado anual. Los indicadores propios con periodicidad mensual
  se marcan como **Sin apertura mensual** al elegir un mes, porque 6.1.1 guarda
  un único resultado por fila.
- **Todo el año** devuelve los resultados anuales acumulados de siempre.
- El enlace **Abrir módulo de indicadores** del Dashboard conserva el `mes`
  seleccionado. En Mediciones el selector reemplaza el campo `type="month"` y el
  botón «Ver año completo»; el cuadro de turnos se filtra al mes elegido y la
  vista «Todo el año» muestra todos los meses disponibles.
- La comparación de los dos últimos años sigue siendo anual.

Los módulos nuevos son `indicatorPeriods.ts` (meses, periodicidad, URL),
`indicatorMonthly.ts` (instantánea mensual de 3.3) e `IndicatorMonthSelect.tsx`
(selector accesible reutilizable). Los cálculos mensuales de proceso se añaden a
`useSstProcessIndicatorResults.ts` con los datos ya consultados, y
`useSstIndicatorFamilies.ts` acepta `{ month }` para aplicar los valores
mensuales; no se crean tablas ni endpoints.

## 4. Estructura

Los 11 indicadores de estructura se calculan con el estado ponderado de los
estándares de la autoevaluación que alimentan cada aspecto (`score / weight`):

| Indicador | Estándares fuente |
| --- | --- |
| Política de SST comunicada | 2.1.1 |
| Objetivos y metas de SST | 2.2.1 |
| Plan de trabajo anual y cronograma | 2.4.1 |
| Asignación de responsabilidades | 1.1.1, 1.1.2 |
| Asignación de recursos humanos, físicos y financieros | 1.1.3 |
| Método de identificación de peligros y reporte de condiciones peligrosas | 4.1.1, 4.1.2 |
| Conformación y funcionamiento del COPASST o Vigía | 1.1.6, 1.1.7 |
| Documentos de soporte del SG-SST | 2.5.1 |
| Procedimiento para el diagnóstico de condiciones de salud | 3.1.1 |
| Plan para la prevención y atención de emergencias | 5.1.1, 5.1.2 |
| Plan de capacitación en SST | 1.2.1, 1.2.2, 1.2.3 |

El avance se calcula como `cumplen / aplicables × 100`; los estados
`No aplica` se excluyen. La sección `#estructura` de Mediciones conserva la
tabla, el botón **Exportar estructura CSV**, responsables, fechas y evidencia.

## 5. Proceso y resultado

### 5.1 Proceso (18 indicadores calculados en vivo)

Los 18 indicadores de proceso se calculan con
`useSstProcessIndicatorResults(year, assessmentItems)` usando los módulos y
registros existentes (con opción `enabled` para no consultar hasta activar la
comparación). El resultado calculado prevalece sobre cualquier copia guardada
en 6.1.1; las ediciones propias de meta, definición y análisis se conservan.
Los indicadores propios se agregan con `+ Fila`, se clasifican con Tipo/Familia
y aparecen automáticamente en el Dashboard y en Mediciones.

Para el año anterior, los controles GTC 45 se filtran por fecha de evaluación y
verificación dentro del periodo; el EMO usa el último examen finalizado con
corte al cierre del periodo; los simulacros se filtran por fecha programada o
de ejecución del año; los registros SVE se filtran por año; y las fuentes
anuales (plan 2.4.1, cursos, comités, presupuesto, mediciones ambientales,
rendición de cuentas y autoevaluación) se consultan con el año seleccionado.

| Indicador | Fuente / cálculo | Estándar que abre |
| --- | --- | --- |
| Cumplimiento del Plan Anual de Trabajo | Filas de la matriz 2.4.1: actividades cumplidas / no canceladas | 2.4.1 |
| Cobertura de capacitación | Roster de cursos: trabajadores aprobados / programados | 1.2.1 |
| Intervención de riesgos prioritarios | Controles GTC 45 verificados sobre riesgos priorizados con control | 4.1.1 |
| Cobertura de EPP | Trabajadores con entrega de EPP completada en el año / trabajadores activos | 4.2.6 |
| Cobertura de EMO | Trabajadores con último EMO finalizado y vigente / trabajadores activos | 3.1.4 |
| Cumplimiento de inspecciones | Registros de gestión tipo inspección completados / total | 4.2.4 |
| Cumplimiento de mantenimiento | Registros de gestión tipo mantenimiento completados / total | 4.2.5 |
| Oportunidad en el reporte de AT/EL | Eventos AT/EL/incidente reportados dentro de 2 días hábiles (`report_date` o fecha de firma/creación) | 3.2.1 |
| Ejecución presupuestal SST | Presupuesto ejecutado / aprobado en la rendición de cuentas | 1.1.3 |
| Participación del COPASST | Reuniones realizadas / esperadas del comité COPASST | 1.1.6 |
| Actualización de la evaluación inicial (línea base) | Registros de gestión tipo evaluación inicial completados / total | 2.3.1 |
| Cierre de acciones preventivas, correctivas y de mejora | Acciones de mejora completadas / total | 7.1.3 |
| Ejecución de mediciones ambientales ocupacionales | Factores habilitados en Higiene ocupacional con al menos una medición en el año / habilitados | 4.1.4 |
| Desarrollo de programas de vigilancia epidemiológica | Registros SVE completados o verificados / total de registros SVE | 3.1.6 |
| Investigación de incidentes, AT y EL dentro de los plazos | Eventos con `investigation_date` dentro de `investigation_deadline` | 3.2.2 |
| Actualización del registro estadístico de AT, EL, incidentes y ausentismo | Puntaje ponderado del estándar 3.2.3 en la autoevaluación | 3.2.3 |
| Ejecución del plan de prevención y atención de emergencias | Simulacros ejecutados / simulacros programados | 5.1.1 |
| Conservación y retención documental | Actividades de archivo completadas / total; si no hay registros, avance del estándar 2.5.1 | 2.5.1 |

### 5.2 Resultado

- Los seis indicadores mínimos de la Resolución 0312 se calculan
  automáticamente con las fórmulas del artículo 30 y se muestran como tarjetas
  oficiales. La prevalencia y la incidencia se presentan como resultado legible
  (`28.571,43 por cada 100.000 trabajadores`) y su detalle como texto
  (`2 casos existentes · promedio de 7 trabajadores`), no como una operación. Los
  nueve resultados complementarios del Decreto 1072 aparecen en
  “Otros resultados del Decreto 1072” y en la sección `#resultado-decreto` de
  Mediciones; se calculan en vivo con sus fuentes y, si estas no tienen registros
  del periodo, con el puntaje del estándar fuente en la autoevaluación. Cuando
  el estándar es «No aplica» la fila muestra «No aplica»; sin dato calculable se
  conserva el resultado registrado manualmente en 6.1.1.

| Indicador complementario | Cálculo en vivo | Estándar fuente |
| --- | --- | --- |
| Cumplimiento de requisitos normativos aplicables | Filas «Cumple» / aplicables (excluye «No aplica») de la matriz legal | 2.7.1 |
| Cumplimiento de objetivos de SST | Objetivos alcanzados (resultado ≥ meta o estado cumplido) / definidos | 2.2.1 |
| Cumplimiento del Plan Anual de Trabajo (resultado) | Actividades cumplidas / no canceladas del Plan Anual | 2.4.1 |
| Cierre de no conformidades del plan anual | Hallazgos de auditoría en estado Cerrada / hallazgos detectados | 6.1.2 |
| Eficacia de acciones preventivas, correctivas y de mejora | Acciones de mejora cerradas con eficacia «Eficaz» / acciones cerradas del año | 7.1.3 |
| Cumplimiento de programas de vigilancia epidemiológica | Trabajadores con SVE completado / trabajadores incluidos en SVE del año | 3.1.4 |
| Resultados de programas de rehabilitación de la salud | Trabajadores con restricción activa y reubicación aplicada / trabajadores con restricción activa | 3.1.6 |
| Eficacia de medidas de control de riesgos priorizados | Controles GTC 45 verificados / controles implementados | 4.1.2 |
| Cumplimiento del cronograma de mediciones ambientales ocupacionales | Factores habilitados con medición en el año / factores habilitados | 4.1.4 |

Todos los cálculos se hacen en `useSstProcessIndicatorResults` y se comparten
con el Dashboard, Mediciones, 6.1.1 y la comparación entre años; no se crean
tablas ni endpoints nuevos.

Las metas del catálogo son valores base editables. La empresa debe ajustar su
línea base y su criterio en la ficha del indicador.

### 5.3 Análisis estadístico de AT/EL

El tablero **Análisis estadístico de AT/EL** (`AtelStatisticsPanel`) toma los
eventos de `sst.management_records` de 3.2.1 y 3.2.2 como única definición de
evento y calcula:

- Indicadores de eventos, AT, EL, incidentes, días perdidos, investigaciones y
  soportes por conciliar. Los soportes FURAT/FUREL no crean eventos por sí
  solos: solo acreditan una investigación cuando su vínculo coincide y los
  demás quedan pendientes de revisión.
- Evolución por **mes, trimestre o semestre**, con selección de meses y
  comparación entre años.
- Días perdidos por periodo, distribución por tipo de evento y por severidad.
- Tabla de detalle por periodo con AT, EL, incidentes, total y días perdidos.

El tablero vive en el módulo de indicadores, en
`/app/sst/cumplimiento/mediciones?year=<año>#analisis-atel`, con el año de la
página y el año anterior preseleccionados para comparar. Los estándares quedan
limpios de tableros: **2.3.1** conserva la evaluación inicial y la comparación
de indicadores; **3.2.1** conserva las investigaciones AT/EL y el listado de
soportes FURAT/FUREL para conciliación; **3.2.3** conserva su matriz. Los tres
enlazan al análisis en Mediciones.

## 6. Fuentes de datos

- Cuadro de turnos: número de trabajadores, horas de referencia, días
  programados, días de incapacidad de origen laboral (ARL) y común (EPS),
  novedades SOAT, licencias y calamidad.
- Investigaciones AT/EL de 3.2.1 y 3.2.2: accidentes, días de incapacidad, días
  cargados, AT mortales, casos existentes y nuevos de enfermedad laboral. Los
  registros de gestión AT/EL/incidente guardan `metadata.report_date`, capturado
  en el formulario del módulo y visible en el panel de investigaciones.
- Autoevaluación: número de trabajadores, estado y puntaje de los estándares.
- Rendición de cuentas (`GET /v1/tenant/sst/accountability`): presupuesto,
  registros de gestión por tipo (inspección, mantenimiento, evaluación
  inicial, archivo), acciones de mejora, trabajadores y fuentes consolidadas.
- Matriz legal 2.7.1, objetivos 2.2.1, Plan Anual de Trabajo 2.4.1, auditoría
  6.1.2, matriz de riesgos GTC 45, reubicaciones laborales, recomendaciones y
  restricciones médico-laborales, roster de cursos, entregas de EPP, EMO,
  comités, emergencias, configuración y mediciones de Higiene ocupacional y
  registros de gestión SVE.
- Estándar 6.1.1: ficha técnica, metas, análisis, ediciones propias,
  responsables, indicadores propios y resultado manual de respaldo de los
  resultados complementarios.

## 6.1 Datos demo

`backend/scripts/apply-demo-indicators.ts` es idempotente y completa en la
empresa demo lo que falte para medir todos los indicadores sin borrar datos:

- 6 reuniones mensuales del COPASST en estado `held` por cada mes faltante
  (hasta completar las 12 del año), simulacro anual en estado `executed`,
  `report_date` en eventos AT/EL/incidente.
- Registros SVE completados (meta demo: ~67 % del total) y mediciones de los
  factores habilitados en Higiene ocupacional que aún no tengan medición en el
  año.
- Datos de diciembre (mes de cierre para la vista por defecto del Dashboard):
  turnos clonados de noviembre con incapacidad común EPS de 2 días, evento AT
  `AT-2026-0225`, inspección de seguridad de diciembre y reunión del COPASST.
- Datos del año anterior para la comparación de los dos últimos años: evento AT
  de 2025, cinco registros de gestión cerrados de 2025 (inspección,
  mantenimiento, evaluación inicial, mejora y archivo), simulacro ejecutado de
  2025 y mediciones ambientales de 2025 para 6 factores habilitados.

`backend/scripts/seed-demo-company.ts` lo ejecuta automáticamente al terminar
la siembra (se puede omitir con `SKIP_DEMO_INDICATORS=1`). Para una demo ya
creada basta ejecutar `npx tsx scripts/apply-demo-indicators.ts` desde
`backend`.

## 7. Archivos y pruebas

- `frontend/src/features/tenant/sst/indicatorCatalog.ts`
- `frontend/src/features/tenant/sst/indicatorFamilies.ts`
- `frontend/src/features/tenant/sst/indicatorPeriods.ts`
- `frontend/src/features/tenant/sst/indicatorMonthly.ts`
- `frontend/src/features/tenant/sst/IndicatorMonthSelect.tsx`
- `frontend/src/features/tenant/sst/indicatorSync.ts`
- `frontend/src/features/tenant/sst/useSstIndicatorData.ts`
- `frontend/src/features/tenant/sst/useSstProcessIndicatorResults.ts`
- `frontend/src/features/tenant/sst/useSstIndicatorFamilies.ts`
- `frontend/src/features/tenant/sst/SstIndicatorComparisonTable.tsx`
- `frontend/src/features/tenant/sst/SstIndicatorComparisonView.tsx`
- `frontend/src/features/tenant/sst/components/InitialEvaluationTwoYearPanel.tsx`
- `frontend/src/features/tenant/sst/components/Standard611.tsx`
- `frontend/src/features/tenant/sst/components/AtelStatisticsPanel.tsx`
- `frontend/src/features/tenant/sst/components/Standard331Frequency.tsx`
- `frontend/src/features/tenant/sst/components/Standard332.tsx` a `Standard336.tsx`
- `frontend/src/features/tenant/sst/TenantSstMeasurementsPage.tsx`
- `backend/scripts/apply-demo-indicators.ts`

Pruebas relacionadas:

```powershell
cd frontend
npx playwright test e2e/sgsst.spec.ts
npx playwright test e2e/standard-workspaces.spec.ts -g "6.1.1 sincroniza|3.3.1 sincroniza|3.3.2 a 3.3.5|3.3.6 toma"
npx playwright test e2e/sst-workspaces-ux.spec.ts -g "estructura|indicadores 3.3"
```

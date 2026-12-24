# Indicadores SST del artículo 30

Este documento describe los componentes de medición de los estándares **3.3.1 a
3.3.6** de la Resolución 0312 de 2019, las fórmulas aplicadas, el origen de los
datos y los resultados de demostración.

## 1. Fórmulas legales

| Estándar | Indicador | Fórmula |
|---|---|---|
| 3.3.1 | Frecuencia de accidentalidad | `(N.º de AT / N.º de trabajadores) × 100` |
| 3.3.2 | Severidad de accidentalidad | `((N.º de días de incapacidad por AT + días cargados) / N.º de trabajadores) × 100` |
| 3.3.3 | Proporción de accidentes de trabajo mortales | `(N.º de AT mortales / total de AT) × 100` |
| 3.3.4 | Prevalencia de enfermedad laboral | `(N.º de casos existentes de EL / promedio de trabajadores del periodo) × 100.000` |
| 3.3.5 | Incidencia de enfermedad laboral | `(N.º de casos nuevos de EL / promedio de trabajadores del periodo) × 100.000` |
| 3.3.6 | Ausentismo por causa médica | `(N.º de días de ausencia por incapacidad laboral o común / N.º de días programados) × 100` |

Las fórmulas corresponden al artículo 30 de la Resolución 0312 de 2019. La
matriz de cada estándar conserva la fórmula en una columna de tipo `formula`, por
lo que el resultado se recalcula al editar las filas. La prevalencia y la
incidencia se expresan **por cada 100.000 trabajadores**, no en porcentaje, y se
muestran como «28.571,43 por cada 100.000» para que se lea el resultado y no una
operación; el detalle de casos y promedio se presenta como texto separado.

## 2. Origen de los datos

- **Eventos AT/EL:** `sst.management_records` con `record_type = 'atel'`. Se
  excluyen los registros cancelados y los documentos de análisis estadístico que
  no representan un evento. Los eventos se capturan desde 3.2.1 y 3.2.2.
- **Número de trabajadores (frecuencia y severidad):** `worker_count` de la
  autoevaluación del año más la **población adicional** registrada en
  `sst.self_assessments` (independientes, cooperados, estudiantes, trabajadores
  en misión y contratistas). Si no está diligenciado, se usa el máximo de
  trabajadores del cuadro de turnos. La UI muestra siempre cuál fuente se usó.
  La población adicional se registra por conteos en **Mediciones → Población
  adicional para indicadores**, sin crear usuarios ni colaboradores.
- **Promedio de trabajadores (prevalencia e incidencia):** promedio de los
  trabajadores mensuales del cuadro de turnos más la población adicional. Si no
  hay turnos, se usa el total de trabajadores de la autoevaluación. La UI
  muestra la fuente y el número de meses promediados.
- **Días de incapacidad y días cargados:** `metadata.lost_days` y
  `metadata.charged_days` de cada AT. Los días cargados corresponden a muerte,
  invalidez o incapacidad permanente parcial. Los incidentes no suman.
- **AT mortales:** eventos AT cuya `metadata.severity` contiene `mortal`,
  `fallec` o `muert`.
- **Prevalencia:** casos EL diagnosticados en el año o antes que siguen activos.
  Un caso con `metadata.closed_date` anterior al periodo o con
  `metadata.case_status = 'closed'` en un año anterior no se cuenta.
- **Incidencia:** solo casos EL con fecha dentro del año consultado.
- **Días programados y ausentismo:** cuadro de turnos (`nm.shift_assignments`) y
  novedades aprobadas, a través de
  `/v1/tenant/sst/indicators/monthly-hours`. El numerador del ausentismo suma
  las incapacidades de origen laboral (ARL) y común (EPS).

## 3. Comportamiento en la interfaz

Cada componente de 3.3.1 a 3.3.6 organiza el contenido en dos bloques:

**Proceso**

- fuente de datos, con enlaces a los módulos de origen (3.2.1, 3.2.2,
  autoevaluación o cuadro de turnos);
- responsable y frecuencia definidos en la guía del estándar;
- periodo;
- pasos para construir el indicador sin duplicar registros;
- evidencia mínima que debe existir.

**Resultado**

1. El resultado del periodo con la fórmula y la base legal.
2. El numerador, el denominador y la fuente del número de trabajadores.
3. El detalle de los eventos que alimentan el indicador.
4. Un desglose mensual o por año cuando aporta contexto.
5. La matriz sincronizada del estándar, con las filas calculadas en vivo
   desde sus fuentes; las columnas calculadas no se editan y solo se conservan
   metas y análisis propios.

No hay botones de precarga ni ejemplos en 3.3.1 a 3.3.6: las filas se
recalculan automáticamente desde el cuadro de turnos, las investigaciones AT/EL
y la autoevaluación, y se sincronizan con el Dashboard y Mediciones.

La página `/app/sst/cumplimiento/mediciones` muestra los seis resultados
oficiales (3.3.1 a 3.3.6), el promedio o número de trabajadores usado como
denominador, los datos de cada indicador y el detalle mensual del cuadro de
turnos. Permite seleccionar el año con `?year=` y el **Periodo mensual** con
`?mes=01..12` o `?mes=todo` (por defecto el mes actual en el año actual; **Todo
el año** en años anteriores). El mes aplica a los indicadores con periodicidad
mensual: 3.3.1, 3.3.2, 3.3.6 y las filas mensuales de proceso; 3.3.3, 3.3.4 y
3.3.5 son anuales y conservan su acumulado del año. Las métricas mensuales sin
datos se muestran como «Sin datos» y no como 0 %. El botón **Comparar con
`<año anterior>`** abre la comparación anual en pantalla completa, con
**Volver** y **Volver al Dashboard**, en línea con el artículo 2.2.4.6.16 del
Decreto 1072 de 2015.

## 4. Resultados de demostración

Con la empresa demo (`Clínica Demo Integral`), `worker_count = 22`, un promedio
de 7,0 trabajadores en los meses con turnos (octubre: 5; noviembre: 8;
diciembre: 8) y los eventos:

| Evento | Tipo | Fecha | Días de incapacidad | Días cargados |
|---|---|---|---|---|
| `AT-2026-0142` | AT leve | 2026-05-14 | 3 | 0 |
| `AT-2026-0201` | AT grave | 2026-08-20 | 5 | 0 |
| `AT-2026-0225` | AT leve | 2026-12-09 | 2 | 0 |
| `EL-2026-0087` | EL nuevo | 2026-03-10 | 15 | 0 |
| `EL-2025-0004` | EL existente | 2025-11-10 | 0 | 0 |
| `AT-2025-0048` | AT leve | 2025-09-18 | 2 | 0 |
| `INC-2026-0031` | Incidente | 2026-06-05 | 0 | 0 |

Resultados esperados para 2026:

| Indicador | Cálculo | Resultado |
|---|---|---|
| Frecuencia | `3 / 22 × 100` | **13,64 %** |
| Severidad | `(3 + 5 + 2 + 0 cargados) / 22 × 100` | **45,45 %** |
| Mortalidad | `0 / 3 × 100` | **0,00 %** |
| Prevalencia | `2 / 7,0 × 100.000` | **28.571,43 por cada 100.000** |
| Incidencia | `1 / 7,0 × 100.000` | **14.285,71 por cada 100.000** |
| Ausentismo anual | `(5 EPS + 0 ARL) / 140 días programados × 100` | **3,57 %** |

Para noviembre de 2026, el ausentismo es `3 / 48 × 100 = 6,25 %`. Para
diciembre de 2026, la frecuencia es `1 / 8 × 100 = 12,50 %`, la severidad
`2 / 8 × 100 = 25,00 %` y el ausentismo `2 / 41 × 100 = 4,88 %`.

`backend/scripts/apply-demo-indicators.ts` crea de forma idempotente estos datos
de diciembre (turnos clonados de noviembre, incapacidad común EPS de dos días,
evento AT, inspección y reuniones mensuales del COPASST) para que la vista por
defecto del Dashboard no quede con indicadores «Sin datos».

## 5. Pruebas

- E2E de los componentes y de la página de mediciones en
  `frontend/e2e/standard-workspaces.spec.ts`, `frontend/e2e/sgsst.spec.ts` y
  `frontend/e2e/sst-workspaces-ux.spec.ts`.
- Cobertura de los 60 componentes: `cd frontend; npm run test:standards`.
- Typecheck: `cd frontend; npm run typecheck` y `cd backend; npm run typecheck`.
- Datos demo reproducibles con `backend/scripts/apply-demo-standards.ts` y
  `backend/scripts/apply-demo-indicators.ts` (reuniones COPASST, simulacro
  ejecutado, `report_date`, SVE y mediciones ambientales).

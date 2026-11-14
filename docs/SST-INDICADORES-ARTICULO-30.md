# Indicadores SST del artículo 30

Este documento describe los componentes de medición de los estándares **3.3.1 a
3.3.6** de la Resolución 0312 de 2019, las fórmulas aplicadas, el origen de los
datos y los resultados de demostración.

## 1. Fórmulas legales

| Estándar | Indicador | Fórmula |
|---|---|---|
| 3.3.1 | Frecuencia de accidentalidad | `(N.º de AT / N.º de trabajadores) × 100` |
| 3.3.2 | Severidad de accidentalidad | `(N.º de días perdidos por AT / N.º de trabajadores) × 100` |
| 3.3.3 | Mortalidad por accidentes de trabajo | `(N.º de AT mortales / total de AT) × 100` |
| 3.3.4 | Prevalencia de enfermedad laboral | `(N.º de casos existentes de EL / N.º de trabajadores) × 100` |
| 3.3.5 | Incidencia de enfermedad laboral | `(N.º de casos nuevos de EL / N.º de trabajadores) × 100` |
| 3.3.6 | Ausentismo por causa médica | `(N.º de días de incapacidad común / N.º de días programados) × 100` |

Las fórmulas corresponden al artículo 30 de la Resolución 0312 de 2019. La
matriz de cada estándar conserva la fórmula en una columna de tipo `formula`, por
lo que el resultado se recalcula al editar las filas.

## 2. Origen de los datos

- **Eventos AT/EL:** `sst.management_records` con `record_type = 'atel'`. Se
  excluyen los registros cancelados y los documentos de análisis estadístico que
  no representan un evento. Los eventos se capturan desde 3.2.1 y 3.2.2.
- **Número de trabajadores:** `worker_count` de la autoevaluación del año. Si no
  está diligenciado, se usa el máximo de trabajadores del cuadro de turnos. La
  UI muestra siempre cuál fuente se usó.
- **Días perdidos:** `metadata.lost_days` de cada AT. Los incidentes no suman.
- **AT mortales:** eventos AT cuya `metadata.severity` contiene `mortal`,
  `fallec` o `muert`.
- **Prevalencia:** casos EL diagnosticados en el año o antes que siguen activos.
  Un caso con `metadata.closed_date` anterior al periodo o con
  `metadata.case_status = 'closed'` en un año anterior no se cuenta.
- **Incidencia:** solo casos EL con fecha dentro del año consultado.
- **Días programados y ausentismo:** cuadro de turnos (`nm.shift_assignments`) y
  novedades aprobadas, a través de
  `/v1/tenant/sst/indicators/monthly-hours`.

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
5. La matriz editable del estándar, con el resultado anual sembrado
   automáticamente cuando no hay filas guardadas.

El botón **Agregar ejemplo** mantiene las posibilidades completas del catálogo de
ejemplos y no reemplaza las filas existentes. En 3.3.1 también existe **Cargar resultado anual**, que agrega la fila
del año con el `worker_count` vigente y los AT del periodo.

La página `/app/sst/cumplimiento/mediciones` muestra los cinco resultados, el
número de trabajadores usado como denominador, los datos de cada indicador y el
detalle mensual del cuadro de turnos.

## 4. Resultados de demostración

Con la empresa demo (`Clínica Demo Integral`), `worker_count = 22` y los eventos:

| Evento | Tipo | Fecha | Días perdidos |
|---|---|---|---|
| `AT-2026-0142` | AT leve | 2026-05-14 | 3 |
| `AT-2026-0201` | AT grave | 2026-08-20 | 5 |
| `EL-2026-0087` | EL nuevo | 2026-03-10 | 15 |
| `EL-2025-0004` | EL existente | 2025-11-10 | 0 |
| `INC-2026-0031` | Incidente | 2026-06-05 | 0 |

Resultados esperados para 2026:

| Indicador | Cálculo | Resultado |
|---|---|---|
| Frecuencia | `2 / 22 × 100` | **9,09 %** |
| Severidad | `(3 + 5) / 22 × 100` | **36,36 %** |
| Mortalidad | `0 / 2 × 100` | **0,00 %** |
| Prevalencia | `2 / 22 × 100` | **9,09 %** |
| Incidencia | `1 / 22 × 100` | **4,55 %** |

## 5. Pruebas

- E2E de los cinco componentes y de la página de mediciones en
  `frontend/e2e/standard-workspaces.spec.ts`.
- Cobertura de los 60 componentes: `cd frontend; npm run test:standards`.
- Typecheck: `cd frontend; npm run typecheck` y `cd backend; npm run typecheck`.
- Datos demo reproducibles con `backend/scripts/apply-demo-standards.ts`.

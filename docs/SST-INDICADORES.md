# Indicadores del SG-SST

## 1. Ubicación

El catálogo vive en el estándar **6.1.1 · Definición de indicadores del
SG-SST**:

```text
/app/sst/cumplimiento/estandares/6.1.1?tab=registro
```

La matriz incluye los indicadores de norma y de proceso. Cada fila se puede
editar y se pueden agregar filas propias con **+ Fila** o **+ Agregar fila**. El
botón **Cargar desde los indicadores de la norma** restaura el catálogo base.

La página **Mediciones de los estándares**
(`/app/sst/cumplimiento/mediciones`) muestra el origen de cada indicador:
cuadro de turnos, reportes AT/EL, EMO, ARL o registro del SST. Allí también se
consulta el detalle mensual de días programados e incapacidades de origen común
y laboral.

## 2. Indicadores de norma

Los seis indicadores exigidos para accidentalidad y salud se desarrollan además
en los estándares 3.3.1 a 3.3.6. Las fórmulas de accidentalidad, severidad y
mortalidad corresponden al **artículo 30 de la Resolución 0312 de 2019**, que
calcula sobre el número de trabajadores (constante 100), no sobre horas hombre:

| Indicador | Fórmula | Meta | Periodo |
|---|---|---:|---|
| Frecuencia de accidentalidad | `(N.º de AT / N.º de trabajadores) × 100` | ≤ 5 | Mensual |
| Severidad de accidentalidad | `(Días perdidos por AT / N.º de trabajadores) × 100` | ≤ 50 | Mensual |
| Mortalidad por accidente de trabajo | `(AT mortales / N.º total de AT) × 100` | 0 | Anual |
| Prevalencia de enfermedad laboral | `(Casos existentes de EL / trabajadores) × 100` | ≤ 2% | Anual |
| Incidencia de enfermedad laboral | `(Casos nuevos de EL / trabajadores) × 100` | ≤ 1% | Anual |
| Ausentismo por causa médica | `(Días perdidos por causa médica / días programados) × 100` | ≤ 1% | Mensual |

## 3. Indicadores de proceso

| Indicador | Fórmula | Meta | Periodo |
|---|---|---:|---|
| Cumplimiento del Plan Anual de Trabajo | `(Actividades ejecutadas / programadas) × 100` | 100% | Trimestral |
| Cobertura de capacitación | `(Trabajadores capacitados / programados) × 100` | ≥ 90% | Anual |
| Intervención de riesgos prioritarios | `(Riesgos intervenidos / identificados) × 100` | ≥ 80% | Semestral |
| Cobertura de EPP | `(Trabajadores con EPP / trabajadores expuestos) × 100` | 100% | Semestral |
| Cobertura de EMO | `(Trabajadores con EMO vigente / trabajadores) × 100` | 100% | Anual |
| Cumplimiento de inspecciones | `(Inspecciones ejecutadas / programadas) × 100` | ≥ 90% | Mensual |
| Cumplimiento de mantenimiento | `(Mantenimientos ejecutados / programados) × 100` | ≥ 90% | Semestral |
| Oportunidad en el reporte de AT/EL | `(Eventos reportados dentro de 2 días hábiles / eventos) × 100` | 100% | Mensual |
| Ejecución presupuestal SST | `(Presupuesto ejecutado / aprobado) × 100` | ≥ 90% | Anual |
| Participación del COPASST | `(Reuniones realizadas / programadas) × 100` | 100% | Mensual |

## 4. Indicadores propios

La empresa puede agregar indicadores propios con la columna **Tipo = Propio**.
La matriz conserva la fórmula, la meta, el periodo, el resultado, el análisis y
el responsable. El registro se guarda en el workspace del estándar 6.1.1 y se
puede exportar a CSV o incluir en el paquete Ministerio.

## 5. Fuentes de datos

Los indicadores de accidentalidad y salud se alimentan de:

- cuadro de turnos para el número de trabajadores, horas de referencia, días
  programados y días de incapacidad de origen común (EPS);
- reportes FURAT/FUREL, eventos de 3.2.1 e investigaciones AT/EL de 3.2.2;
- EMO y recomendaciones médico-laborales;
- incapacidades de origen laboral (ARL), que se muestran aparte y no se suman al
  ausentismo por causa médica común;
- matriz GTC 45, EPP, inspecciones y mantenimiento.

El catálogo base está en
`frontend/src/features/tenant/sst/indicatorCatalog.ts`. La prueba
`frontend/e2e/standard-workspaces.spec.ts` valida la precarga, la edición y la
opción de agregar una fila adicional.

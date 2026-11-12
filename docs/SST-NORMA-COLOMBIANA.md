# SG-SST y norma colombiana

Este documento resume cómo la aplicación traduce los requisitos colombianos de
Seguridad y Salud en el Trabajo a los 60 estándares del Mapa PHVA. No sustituye
la asesoría jurídica de la empresa: sirve como trazabilidad funcional.

## 1. Normas de referencia

| Norma | Tema | Dónde se aplica |
|---|---|---|
| Decreto 1072 de 2015 | Decreto Único Reglamentario del Sector Trabajo; SG-SST | Mapa PHVA, política, plan anual, responsabilidades, auditoría y mejora |
| Resolución 0312 de 2019 | Estándares mínimos, autoevaluación, artículos 27, 28 y 30 | Mapa PHVA, formato 0312, autoevaluación e indicadores |
| Ley 1562 de 2012 | Definición de accidente de trabajo y enfermedad laboral; ARL | 3.2.1, 3.2.2, afiliaciones y EMO |
| Resolución 1401 de 2007 | Investigación de incidentes, accidentes y enfermedades laborales | 3.2.1, 3.2.2 y 7.1.3 |
| Resolución 2346 de 2007 | Evaluaciones médicas ocupacionales y custodia de historias clínicas | 3.1.4, 3.1.5, 3.1.6 y módulo EMO |
| GTC 45 de 2012 | Metodología de identificación de peligros y valoración de riesgos | 4.1.1, 4.1.2 y Matriz GTC 45 |
| Resolución 2013 de 1986 | COPASST | 1.1.6, 1.1.7 y 1.1.2 |
| Resolución 652 de 2012 | Comité de Convivencia Laboral | 1.1.8 y 1.1.2 |
| Decreto 472 de 2015 | Reporte de accidentes graves y mortales | 3.2.1 y 3.2.2 |

## 2. Puntos críticos implementados

### 2.1 Responsable del SG-SST (1.1.1 y 1.1.2)

- **1.1.1** registra la designación, el acto firmado, la licencia SST y el curso
  de 50 horas.
- **1.1.2** incorpora automáticamente al responsable SST, al gerente y a los
  integrantes del COPASST y del Comité de Convivencia, sin crear una lista
  paralela. El colaborador ve en **Mi perfil** sus responsabilidades personales y
  las que aplican a todos los trabajadores.

### 2.2 Trabajadores de alto riesgo y EMO (1.1.5)

- **1.1.5** detecta trabajadores con riesgos importantes o intolerables en la
  matriz GTC 45, según su cargo o área.
- El módulo **EMO** muestra el programa semestral de esos trabajadores y permite
  programar el examen periódico cada 6 meses.

### 2.3 Investigación de AT/EL (3.2.1, 3.2.2 y 7.1.3)

- La investigación se carga desde **Planes y mejora → AT/EL** con el trabajador
  afectado, el reporte a la ARL, las causas, las acciones y el COPASST.
- El mismo registro se consulta en **3.2.1** y **3.2.2**, alimenta sus matrices y
  conserva el informe firmado como PDF descargable.
- **3.2.2** calcula si la investigación se realizó dentro de los 15 días
  siguientes al evento, conforme a la Resolución 1401 de 2007.
- **7.1.3** toma las acciones de mejora de esas investigaciones y las lleva a la
  matriz de acciones, con causa, responsable, compromiso y eficacia.
- El formulario recuerda reportar el evento a la ARL dentro de los 2 días
  hábiles.

### 2.4 Indicadores (3.3.1 a 3.3.6 y 6.1.1)

- **3.3.1** usa `worker_count` de la autoevaluación y los AT de 3.2.1/3.2.2:
  `IF = (N.º de AT / N.º de trabajadores) × 100`. Si falta el dato de
  trabajadores, usa el máximo del cuadro de turnos.
- **3.3.2** usa `(días perdidos por AT / N.º de trabajadores) × 100`.
- **3.3.3** usa `(AT mortales / total de AT) × 100`.
- **3.3.4** usa `(casos existentes de EL / N.º de trabajadores) × 100`; incluye
  casos de años anteriores que siguen activos.
- **3.3.5** usa `(casos nuevos de EL / N.º de trabajadores) × 100`.
- **3.3.6** calcula el ausentismo con las incapacidades de origen común (EPS)
  reportadas en el cuadro de turnos y los días programados. Las incapacidades de
  origen laboral (ARL) se muestran aparte.
- Los cinco componentes de accidentalidad y enfermedad laboral muestran el
  resultado, la fórmula, el numerador, el denominador, la fuente del dato y el
  detalle de eventos. La matriz se siembra con el resultado anual cuando no hay
  filas guardadas.
- **6.1.1** precarga los 6 indicadores de norma y 10 de proceso, y permite
  editarlos o agregar indicadores propios.
- La página **Mediciones de los estándares** muestra los resultados calculados de
  3.3.1 a 3.3.6, las fórmulas y el detalle del cuadro de turnos.

### 2.5 Metodología GTC 45 (4.1.1 y 4.1.2)

- **4.1.1** muestra el resumen real de la matriz GTC 45: peligros evaluados,
  niveles, controles y trabajadores expuestos.
- Siembra los pasos de la metodología (identificar, valorar, controlar, revisar)
  con esos datos y enlaza a `/app/sst/riesgos`.
- **4.1.2** toma los peligros de la GTC 45 y la participación de los comités y
  del responsable SST.

### 2.6 Seguridad industrial, procedimientos y mantenimiento (4.2.3 y 4.2.5)

- **4.2.3** permite crear procedimientos operativos normalizados (PON) propios,
  con código, versión, proceso, objetivo, alcance, responsabilidades, pasos,
  registros, aprobación, PDF e impresión.
- **4.2.5** incorpora un componente de seguridad industrial para programar y
  controlar el mantenimiento preventivo, correctivo y predictivo de
  instalaciones, equipos, máquinas y herramientas, con proveedor, próxima fecha,
  hallazgos y evidencia.
- Ambos estándares se vinculan a **Planes y mejora** y a la autoevaluación.

## 3. Reglas de autoevaluación

La app aplica la Tabla de Valores del artículo 27 de la Resolución 0312:

- **Cumple** y **no aplica**: reciben el valor máximo del estándar.
- **Parcial** y **no cumple**: reciben cero.
- El resultado se interpreta con el artículo 28:
  - `< 60 %`: crítico.
  - `60 % a 85 %`: moderadamente aceptable.
  - `> 85 %`: aceptable.

El formato oficial 0312 imprimible conserva ciclos, grupos, pesos, puntajes,
calificación, firmas y el resultado del artículo 28.

## 4. Límites

- La aplicación no reemplaza la asesoría jurídica ni la revisión de la ARL.
- Las fórmulas de los indicadores son configurables: si la empresa usa otra
  metodología aprobada, puede editar la fórmula en la matriz.
- La firma digital de documentos no está implementada; los soportes firmados se
  cargan como PDF.

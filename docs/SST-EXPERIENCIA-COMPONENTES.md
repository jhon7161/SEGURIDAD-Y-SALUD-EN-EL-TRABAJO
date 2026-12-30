# Experiencia de los componentes SST

> **Actualización (navegación y ficha):** el **Mapa PHVA** vive en
> `/app/sst?seccion=mapa` con la botonera fija de 10 componentes y el estándar
> incrustado; el antiguo **Consolidado** se retiró y sus vistas propias se
> reubicaron (ver `docs/SST-ECOSISTEMA-CICLO-ANUAL.md`). La ficha del estándar
> abre con una **franja concreta** (qué pide, evidencia, frecuencia y
> responsable) con el botón **Agregar evidencia del estándar** para abrir las
> evidencias a pantalla completa, y los **Datos del estándar** (fecha compromiso
> y resumen para el paquete Ministerio) arriba; el responsable del estándar ya
> no se pide (es el encargado del SG-SST de 1.1.1). El texto extenso y la
> **Base normativa** viven en la pestaña **Guía**.

Este documento resume el rediseño de los componentes de los 60 estándares para
eliminar formularios genéricos, textos redundantes y listas completas de
trabajadores. La regla es: cada componente muestra la información que ya existe
en el sistema y solo pide lo que realmente falta.

La capa visual de tipografía ampliada y estética editorial manga está en
`docs/TEMA-MANGA.md`.

La organización por procesos y la navegación profesional del SG-SST están en
`docs/SST-ARQUITECTURA-SGSST.md`. La vista 0312 es la capa de cumplimiento y el
**Mapa PHVA** (`/app/sst/cumplimiento/mapa`) es el índice único: muestra los 60
estándares con código, ciclo PHVA y estado de cumplimiento, y cada uno abre su
componente. La vista por dominio (`/app/sst/dominios/:domainId`) se conserva
como ruta directa para enlaces antiguos, con el avance, los filtros y una tarjeta
por estándar, pero no es una segunda entrada de navegación.

## 1. Cambios transversales

### Densidad de trabajo

Los encabezados, métricas, pestañas y filtros de SST se compactaron para que la
actividad del componente quede cerca del inicio de la página:

- las métricas pasan a una franja de tarjetas bajas;
- las pestañas y los filtros reducen padding y altura;
- la auditoría de EMO se mueve al final, después de la lista;
- la comparación por diagnóstico se muestra después del listado principal;
- las evidencias 3.1.4, 3.1.6 e indicadores 3.3 se agrupan en un menú
  **Evidencias** para no ocupar una fila completa de botones;
- las reglas generales viven en `.sst-workspace` y `.emo-page` dentro de
  `frontend/src/index.css`.

El resultado esperado es que el listado o formulario principal aparezca en el
primer pantallazo en escritorio, sin bajar por bloques informativos.

### Evidencias específicas

`StandardEvidencePanel` ahora toma la guía del estándar y muestra los soportes
que el auditor espera. Por ejemplo:

- **1.1.1** muestra acto de designación, licencia SST, certificado de 50 horas e
  historial de designaciones. La evidencia específica adicional del estándar se
  abre desde un solo botón en la cabecera del responsable (a pantalla completa)
  para no duplicar el bloque debajo de la designación. No sugiere una política
  genérica.
- **1.1.4** muestra la ARL de la empresa con su contrato e historial, además de
  las afiliaciones, certificados de ARL y periodos de pago de los trabajadores.
  No muestra «Responsable del estándar» (es el encargado del SG-SST de 1.1.1) ni
  «Fecha compromiso» (se registra en las acciones del Plan de mejora); la
  evidencia específica se abre desde el botón superior y el resumen para el
  paquete queda plegado.
- **1.1.6/1.1.8** muestran actas y soportes de participación.
- **3.2.1** muestra FURAT y FUREL.

Cada ejemplo se puede usar como título de la evidencia con un clic.

### Responsable del estándar

El responsable no se pide en los estándares: es el encargado del SG-SST
designado en 1.1.1. El registro guarda automáticamente `responsible_user_id` o
`responsible_employee_id` para trazabilidad y el paso **Responsable definido**
queda marcado como automático; se quitó el selector del bloque **Datos del
estándar**. La designación y el historial del responsable siguen en el estándar
1.1.1.

### Navegación entre estándares

El Mapa PHVA (`/app/sst/cumplimiento/mapa`) es el índice único: agrupa los 60
estándares por ciclo y subgrupo, permite buscar por código o nombre y abre el
componente dedicado. El componente abre en **Registro y evidencias**, incluye
navegación **anterior/siguiente** para revisar estándares sin volver al mapa y
deja Guía, Historial, Auditoría y Paquete Ministerio como opciones. Al regresar,
el mapa conserva los filtros y la posición de lectura. Ya no repite una lista
lateral de estándares; esa lista se eliminó por redundante.

### Consolidado SG-SST

El antiguo catálogo de 22 componentes y 6 servicios se retiró. En su lugar está
**Consolidado SG-SST** (`/app/sst/consolidado`), una vista de solo lectura que
reutiliza la autoevaluación, la rendición de cuentas y los módulos existentes.

- Selector de año y alcance: **toda la empresa** o una **sede**.
- Resumen de cumplimiento, trabajadores, casos, acciones y EMO.
- Secciones: dirección y gobierno, personas y capacitación, riesgos y controles,
  salud ocupacional, emergencias, cumplimiento y auditoría, mejora, y todos los
  estándares con estado, compromiso, responsable y evidencia.
- Cada enlace abre el estándar o el módulo original. No hay formularios ni
  registros paralelos.
- Al abrir un estándar desde el Consolidado, el estándar muestra **Volver al
  Consolidado** y conserva año, sede y sección; el botón al Mapa PHVA sigue
  disponible.
- El **Mapa PHVA** sigue siendo la fuente de cumplimiento y autoevaluación.
- La **Ruta SST** está integrada en el Consolidado por fases del Decreto 1072
  de 2015: **Planear, Hacer, Verificar y Actuar**.
- `/app/sst/sgsst`, `/app/sst/sgsst/:componentCode` y
  `/app/sst/sgsst/configuracion` redirigen al consolidado.

La especificación completa está en `docs/SST-CONSOLIDADO.md`.

### Ruta SST

La **Ruta SST** es la única guía del SG-SST y vive integrada en el **Consolidado
SG-SST** (`/app/sst/consolidado?fase=planear|hacer|verificar|actuar`). No es
una pantalla independiente ni se entra con un enlace aparte. Sigue el artículo
2.2.4.6.4 y las obligaciones del Capítulo 6 del **Decreto 1072 de 2015**:

- **Planear:** política, organización, responsabilidades, capacitación,
  documentación, comunicación, peligros, evaluación inicial y planificación;
  incluye la puesta en marcha y los estándares del ciclo Planear.
- **Hacer:** aplicación del SG-SST, controles, emergencias, cambio, compras y
  contratación; incluye la ronda mensual con inspecciones y cierres con
  checklist.
- **Verificar:** indicadores, evaluación del desempeño, auditoría y revisión por
  la alta dirección; integra **Mi progreso** (XP, nivel, racha e insignias) como
  refuerzo visual sin mezclarlo con el cumplimiento legal.
- **Actuar:** investigación de AT/EL, acciones preventivas, correctivas y mejora
  continua.

Cada obligación muestra su artículo, estándares asociados, estado real de la
autoevaluación y acceso directo. Cada estándar se abre con `from=ruta` y
permite **volver a Ruta SST** conservando año, sede y fase. Las rutas antiguas
`/app/sst/ruta`, `/app/sst/campana` y `/app/sst/ronda-mensual` redirigen al
Consolidado. El menú lateral solo muestra **Mapa PHVA** y **Consolidado
SG-SST**; los demás módulos siguen accesibles desde las tarjetas del
Consolidado. La especificación está en `docs/SST-RUTA-INICIO.md`.

### Experiencia de registro común a los 60 estándares

- **Estado del registro:** cinco pasos visibles en la pestaña *Registro y evidencias* con barra visual de progreso (`0 %` a `100 %`) y salto directo al bloque pendiente: registro creado, responsable definido, PDF firmado cargado, plazo definido y marcado completo.
- **Responsable del estándar:** se hereda del responsable vigente del SG-SST (1.1.1) y ya no se muestra ni se pide en la ficha del estándar. El paso **Responsable definido** queda marcado como automático sin esperar a guardar. Ver `docs/SST-RESPONSABLE-ESTANDAR.md`.
- **Cursos de responsables y comités (1.2.3):** una sola matriz con el diseño de revisión de certificados y la aprobación SST integrada (estado, revisado por, fecha y nota de revisión, y acciones Aprobar/Rechazar). La lista se llena sola con el responsable SST, los integrantes activos de COPASST y Convivencia y las demás responsabilidades. Cada persona carga su certificado desde **Mi capacitación** y el responsable SST lo aprueba o rechaza en el estándar. Ver `docs/SST-CURSOS-RESPONSABLES.md`.
- **Evidencias específicas:** en todos los estándares se abren desde el botón **Agregar evidencia del estándar** (o **Ver evidencias del estándar**) de la franja concreta superior, en una vista a pantalla completa; ya no hay paneles de evidencias incrustados al final de cada componente.
- **Base normativa y criterio de verificación:** desplegable en la pestaña **Guía** con el criterio de verificación del estándar, las normas de referencia por tema y la periodicidad orientativa. Son referencias de orientación; los artículos, plazos y vigencia deben confirmarse con el asesor SST.
- **Historial y Paquete Ministerio:** los datos del registro se muestran como una ficha legible, no como JSON. Se ocultan los IDs internos (`employee_id`, `assignment_id`, rutas técnicas), el usuario se muestra con su nombre, las fechas se formatean y los soportes se abren con su nombre funcional (acta, licencia, curso). El historial de designaciones de 1.1.1 muestra además licencia, vigencia, curso y sus archivos.
- **Cambios sin guardar:** aviso visible al editar (las filas generadas o sincronizadas automáticamente no activan falsos positivos al abrir el estándar). Si se intenta cerrar o recargar la página con cambios pendientes, el navegador pide confirmación.
- **Ctrl + S en los 60 estándares:** guarda el avance en matrices, comités, formularios y componentes especiales, dando prioridad a la vista de pantalla completa abierta (`.full-screen-view`) cuando se está editando una actividad, un perfil, un PON o una acción de mejora.

La revisión normativa por estándar y la tabla completa de referencias están en `docs/SST-REVISION-ESTANDARES.md`.

## 2. Componentes rediseñados

| Estándar | Antes | Ahora |
| --- | --- | --- |
| 1.1.1 | Evidencia genérica con ejemplo de política | Evidencias propias del responsable: acto, licencia, curso e historial de designaciones con licencia, vigencia, curso y archivos |
| 1.1.2 | Dos textareas para niveles y responsabilidades | Una sola matriz RACI: 15 procesos base del libro cargados automáticamente + procesos propios por empresa, botón **Asignar responsabilidad** al inicio, guardado fijo y nombres detectados de comités y responsable SST en las cabeceras de rol. Sin bloques repetidos: obligaciones y funciones legales en la pestaña Guía. El colaborador ve sus responsabilidades en Mi perfil |
| 1.1.4 | Nombre de ARL digitado | ARL de la empresa con contrato, vigencia, PDF e historial, registrada desde Afiliaciones o desde el estándar; además, afiliaciones ARL de los trabajadores con contrato, estado y certificado. Sin bloque de responsable del estándar (se hereda del encargado del SG-SST en 1.1.1) ni fecha compromiso en la ficha (vive en el Plan de mejora); evidencia tras un botón superior y resumen plegado |
| 1.1.6 | Integrantes digitados y reuniones en texto | Conformación en tabla tipo GTC 45 (parte, integrante, documento, cargo, rol, tipo y origen) + ficha de conformación, elecciones y próxima renovación + matriz de actas mensuales, participación y capacitación |
| 1.1.8 | Integrantes digitados y reuniones en texto | Conformación del Comité de Convivencia en tabla tipo GTC 45 + ficha de conformación, elecciones y próxima renovación + **capacitación de los integrantes, funcionamiento (reuniones y actas) y evaluación del funcionamiento** desde el módulo de comités + matriz de actas, casos, capacitación y compromisos |
| 1.2.1 | Textareas y responsable repetido | Matriz de programa de capacitación con actividad, tema, público, fecha, responsable, estado y evidencia |
| 1.2.2 | Fecha, temas y evaluación en texto | Cursos con PDF, cuestionario, porcentaje mínimo, certificados y filtro inducción/reinducción |
| 2.1.1 | Política en texto sin divulgación | Edición de la política, publicación y acuse de recibo dentro de la app; panel de objetivos que desarrollan la política, checklist legal y bloqueo de publicación hasta completar los tres objetivos mínimos del Decreto 1072 |
| 2.2.1 | Matriz genérica de objetivos | Contexto de la política vigente, carga de los tres objetivos mínimos del artículo 2.2.4.6.7 cuando la matriz está vacía, checklist de mínimos legales y enlace a la evaluación y al plan |
| 2.3.1 | Autoevaluación sin conexión con el plan | Evaluación PHVA con línea base, conteo de brechas parciales/no conformes y conversión guiada de brechas en actividades del Plan Anual, con objetivo y estándar de origen |
| 2.4.1 | Textareas del plan | **Matriz superior editable** del Plan Anual de Trabajo: agregar actividad con formulario rápido, edición en línea de actividad, objetivo, responsable, cronograma de 12 meses, seguimiento y fecha, evidencia, presupuesto y estado; filtros, totales y exportación CSV. Debajo: datos del plan (año, responsable, aprobación, presupuesto), contexto de política/objetivos/evaluación inicial, ruta de planeación, cronograma mensual en tarjetas y checklist legal; ficha completa en pantalla con **Editar** para fechas, vínculo al objetivo 2.2.1 y PDF. Registra quién aprueba como empleador y exige al menos una actividad vinculada a un objetivo para cerrar el plan. Se guarda en el mismo registro del estándar y también se abre desde **Planes, programas y mejora** |
| 2.5.1 | Ubicación y retención en texto | **Documentos mínimos del SG-SST** (art. 2.2.4.6.12) con tarjetas de los 16 documentos: estado de la autoevaluación, estándares fuente enlazados, PDF firmados cargados con botón **Abrir PDF**, soporte descrito y resumen de cumplimiento; conservación mínima de 20 años. Debajo, matriz de archivo y retención con documento, tipo, caja, ubicación, retención, responsable, fecha y evidencia PDF |
| 2.7.1 | Requisitos legales en un textarea | **Normograma y matriz legal lado a lado**: catálogo normativo compacto a la izquierda con **una sola entrada por norma** (Decreto 1072 de 2015 con sus 23 requisitos desplegables), búsqueda, categoría, normas base, selección múltiple, enlaces oficiales y alertas de novedad; matriz editable a la derecha; el **Mapa de obligaciones del Capítulo 6** y las **Definiciones del Decreto 1072** viven en la pestaña **Guía** |
| 3.1.1 | Lista de trabajadores y formulario | Tablero agregado (sin listar nombres) con sexo, edad, discapacidad, **grupos de protección y estabilidad laboral** (embarazo, lactancia, pre-pensión / fuero de pensión, discapacidad, vulnerabilidad y estabilidad laboral reforzada), variables de la empresa y personal de salud. Cuestionario ampliado según la norma; el colaborador puede crear o actualizar su **reporte sociodemográfico** si no existe y sus respuestas de embarazo, lactancia, pre-pensión, discapacidad, vulnerabilidad o estabilidad laboral refuerzan su grupo y crean el caso en estabilidad laboral |
| 3.1.3 | Perfiles enviados en texto | Tabla profesional por cargo con tareas, medio, riesgos y EPP en chips de color, restricciones, médico/IPS, fecha de envío y evidencia PDF; estadísticas, búsqueda, filtros por EPP y envío, edición en pantalla completa, carga desde el profesiograma y columnas adicionales configurables por empresa |
| 3.1.4 | Año y conceptos en texto | Exámenes agrupados por mes, IPS, concepto, próximo examen, restricciones y PDF |
| 3.1.5 | Matriz genérica de documentos | Panel **IPS encargada, contrato y custodia** con IPS de exámenes ocupacionales, contrato o acuerdo de servicios y custodia (custodio, fecha, ubicación, retención de 20 años y política de acceso), enlace a EMO → Custodia y matriz de detalle documental |
| 3.1.6 | Acciones y conteos en texto | Lista de trabajadores con restricciones y recomendaciones activas desde EMO, con la restricción que ocasiona reubicación y el próximo examen con fecha y tiempo restante (días o meses) |
| 3.1.9 | Tipos de residuos en texto | Matriz de residuos con clasificación SGA, peligro, gestor, manifiesto y disposición |
| 3.2.1 | Datos del evento en texto | Matriz de eventos AT/EL/incidente + panel de investigaciones + filtro de PDF FURAT/FUREL por trabajador |
| 3.2.2 | Causas y acciones en texto | Matriz de investigaciones AT/EL alimentada desde Planes y mejora, con causas, acciones y COPASST |
| 3.3.1 | Fórmula y resultado digitados | Panel del artículo 30: frecuencia con `worker_count` de la autoevaluación, AT de 3.2.1, resultado anual, desglose mensual y matriz editable |
| 3.3.2 | Fórmula y días digitados | Panel de severidad con días de incapacidad y días cargados de los AT de 3.2.1/3.2.2, trabajadores de la autoevaluación y desglose mensual |
| 3.3.3 | Proporción digitada | Panel de mortalidad con AT mortales sobre el total de AT del periodo |
| 3.3.4 | Casos existentes digitados | Panel de prevalencia por cada 100.000 trabajadores con casos EL activos, incluidos los de años anteriores, y promedio de trabajadores |
| 3.3.5 | Casos nuevos digitados | Panel de incidencia con los casos EL diagnosticados en el periodo |
| 4.1.1 | Campos de metodología vacíos | Metodología, alcance, fecha de aprobación y responsable en el mismo estándar; la **matriz GTC 45 se muestra directamente integrada**, sin navegar a otra pantalla y sin una segunda matriz |
| 3.3.6 | Fórmula y días digitados | Ausentismo por causa médica alimentado con las incapacidades de origen laboral (ARL) y común (EPS) y los días programados del cuadro de turnos |
| 4.2.3 | Matriz fija de documentos | Componente flexible de PON: código, versión, proceso, objetivo, alcance, responsabilidades, pasos, registros, aprobación, PDF e impresión |
| 4.2.5 | Matriz de mantenimiento sin fuente | Componente de seguridad industrial con tablero de mantenimientos, tipos preventivo/correctivo/predictivo, vencimientos y registros desde Planes y mejora |

## 3. Integraciones con módulos existentes

- **Afiliaciones:** 1.1.4 lee la ARL de la empresa (contrato, vigencia y PDF) y
  las afiliaciones ARL de los trabajadores con su estado y certificado.
- **Comités y elecciones:** 1.1.6 y 1.1.8 leen integrantes, periodo, actas de
  conformación, votación y la ficha de próxima renovación. Ver
  `docs/SST-COMITES-ELECCIONES.md`.
- **Inducción:** 1.2.2 lee cursos, material, cuestionarios y certificados. Un
  intento fallido crea un documento de inducción pendiente y bloquea el cuadro
  de turno hasta que se apruebe.
- **EMO:** 3.1.4 y 3.1.6 leen exámenes, IPS, conceptos, próximos exámenes y
  recomendaciones/restricciones.
- **Política:** 2.1.1 publica la política y `/app/sst/direccion/politica` permite el acuse
  a cualquier usuario de la empresa.

## 4. Matrices por estándar

Los estándares convertidos a matriz usan `StandardMatrixRecord` y
`FlexibleMatrixGrid`. Cada uno trae columnas propias y un botón **Cargar
ejemplo** con filas de demostración editables. El registro se guarda en
`sst.standard_records.payload` como `matrix_columns` y `matrix_rows`.

Las matrices editables usan el mismo lenguaje visual de la GTC 45: encabezados
compactos, filas limpias, edición en línea y filtros por columna bajo el botón
**Filtrar**. La conformación de **1.1.6** y **1.1.8** también se muestra como
tabla tipo GTC 45: parte, integrante, documento, cargo, rol y tipo.

Hay **50 plantillas de matriz** que cubren los estándares tabulares y de
seguimiento. Los otros 10 componentes son especializados, usan tableros propios
o conservan el buscador de participantes: 1.1.1, 1.1.2, 1.1.3, 1.1.4, 1.1.5,
1.2.2, 2.1.1, 3.1.1, 3.1.4 y 3.1.6.

Además del ejemplo, las matrices se alimentan de la información que ya existe en
la aplicación, sin crear listas nuevas:

- **1.1.2** sigue la hoja «Matriz Responsabilidades» del libro base y concentra
  todo en **una sola matriz**: 15 procesos universales precargados
  automáticamente (se pueden ajustar sus letras R/A/C/I) y procesos propios por
  empresa con **Asignar responsabilidad** al inicio. Los integrantes del COPASST
  y del Comité de Convivencia, el gerente y el responsable SST con licencia y
  curso de 50 horas se sincronizan automáticamente y sus nombres aparecen en la
  cabecera de su rol; ya no hay una tabla aparte de personas o comités. Las
  obligaciones del empleador, las responsabilidades de los trabajadores y las
  funciones de los comités se consultan en **Guía**. El colaborador consulta sus
  responsabilidades personales y las generales de todos los trabajadores en
  **Mi perfil**.
- **2.6.1** consolida en un tablero la rendición de cuentas: cumplimiento
  PHVA, indicadores, AT/EL, incapacidades, ausentismo, capacitación, EPP,
  presupuesto, política y casos por áreas, con filtros por año y mes. La matriz
  conserva el acta con audiencia, resultados, decisiones y responsables.
- **3.1.3** toma los perfiles de cargo, el profesiograma, los riesgos y el EPP
  por cargo.
- **3.2.1** muestra las investigaciones AT/EL registradas desde el colaborador,
  con su informe firmado. Los soportes FURAT/FUREL se listan para conciliación
  con el caso vinculado y no crean eventos por sí solos.
- **3.2.2** toma las investigaciones AT/EL de `sst.management_records`, incluye
  causas, acciones y participación del COPASST, y calcula la oportunidad de la
  investigación frente a los 15 días de la Resolución 1401 de 2007.
- **3.3.1** toma el `worker_count` de la autoevaluación y los AT reportados en
  3.2.1/3.2.2, aplica la fórmula `IF = (AT / trabajadores) × 100` del artículo 30
  de la Resolución 0312 y permite cargar los meses del año o el resultado anual.
  Si falta el `worker_count`, usa el máximo de trabajadores del cuadro de turnos.
- **3.3.2** suma los días de incapacidad y los días cargados de los AT y
  calcula `((días de incapacidad + días cargados) / trabajadores) × 100`.
- **3.3.3** calcula `(AT mortales / total de AT) × 100`; la condición de
  mortalidad se toma de la severidad del evento.
- **3.3.4** cuenta los casos EL existentes en el periodo, incluidos los
  diagnosticados en años anteriores que siguen activos, y calcula
  `(casos existentes / promedio de trabajadores) × 100.000`.
- **3.3.5** cuenta solo los casos EL nuevos del periodo y calcula
  `(casos nuevos / promedio de trabajadores) × 100.000`.
- Los cinco componentes muestran el numerador, el denominador, la fuente del
  número de trabajadores, el detalle de eventos y siembran la fila del año en la
  matriz cuando no hay filas guardadas.
- Los seis componentes de 3.3.1 a 3.3.6 muestran una **matriz consolidada por
  mes** con trabajadores, AT, EL, incapacidades común (EPS) y laboral (ARL),
  días programados, frecuencia, severidad y ausentismo. El bloque **Proceso**
  (fuente, pasos, responsable y evidencia) y el desglose/eventos quedan
  plegables para reducir el ruido visual; el resultado principal permanece
  visible.
- **3.3.6** toma del cuadro de turnos los días de incapacidad de origen común
  (EPS) y laboral (ARL), y los días programados; ambos orígenes suman en el
  ausentismo. Los meses sin turnos se registran manualmente por el SST.
- **Mediciones de los estándares** (`/app/sst/cumplimiento/mediciones`) muestra
  los resultados calculados de 3.3.1 a 3.3.5, el denominador de trabajadores, los
  datos usados, las fórmulas y el detalle mensual del cuadro de turnos.
- **4.2.5** presenta el componente de seguridad industrial con mantenimientos
  preventivos, correctivos y predictivos, vencimientos y registros de Planes y
  mejora.
- **4.2.3** permite crear PON propios con versión, objetivo, alcance,
  responsabilidades, pasos, registros, aprobación, PDF e impresión.
- **4.1.1** integra directamente la matriz GTC 45 en modo embebido y registra
  metodología, alcance, fecha de aprobación y responsable; es una sola matriz,
  sin pasos duplicados ni navegación a otra pantalla.
- **4.1.2** no repite la matriz GTC 45: muestra los participantes detectados de
  comités y responsable SST, áreas cubiertas, fechas y hallazgos, con enlace a
  la vista completa de la matriz. El registro del estándar se sincroniza solo.
  Ver `docs/SST-412-MATRIZ-UNICA.md`.
- **4.1.3** incluye una matriz demo en `demo-integral` con cuatro sustancias
  carcinógenas o de toxicidad aguda para visualizar y completar el inventario.

Las matrices que se alimentan de otros módulos ya no tienen botón
**Cargar desde…**. Al abrir el estándar, las filas faltantes se agregan
automáticamente usando la referencia de origen; las filas existentes y los
ajustes manuales se conservan. Si el usuario elimina una fila, no se vuelve a
agregar en esa sesión. Solo revisa y guarda el avance.
- **4.1.4** toma las mediciones de Higiene ocupacional con su límite y resultado.
- **7.1.1 a 7.1.4** comparten un único componente de plan de mejoramiento. Al
  entrar a cada estándar se filtra lo registrado para ese estándar; el usuario
  puede cambiar el filtro para ver el plan completo. Incluye acciones de
  investigaciones AT/EL, de inspecciones y mantenimientos de equipos, seguimiento,
  responsable, fechas, eficacia, recursos administrativos y financieros, y
  evidencia. También importa los registros de las matrices anteriores. En
  **7.1.4** se registran la radicación de la autoevaluación y el plan a la ARL,
  el reporte de avances a la ARL (3 o 6 meses según el resultado) y el informe
  de avances de julio, cada uno con fecha, radicado, entidad y PDF.

Cada fila tiene una columna **PDF actividad** para subir el soporte de la
actividad realizada, abrirlo o reemplazarlo. El archivo queda en
`sst-evidence` y se conserva al guardar y recargar la matriz.

El botón **Agregar ejemplo** incorpora un ejemplo ampliado con las posibilidades
principales de cada estándar: actividades, temas, tipos de evento, estados,
controles, responsables, documentos, mantenimientos, amenazas, integrantes y
demás opciones aplicables. Los ejemplos se agregan sin reemplazar ni borrar las
filas existentes; se marcan con la etiqueta **Ejemplo** y el usuario puede
quitarlos todos con **Quitar ejemplos**. La empresa revisa,
ajusta y guarda; no es una lista cerrada. El catálogo está en
`standardExampleCatalog.ts`.

### Gestión del cambio 2.11.1

La matriz de **Gestión del cambio** usa listas desplegables editables para el
tipo de cambio, el origen, el nivel de impacto, el estado de aprobación y el
estado del cambio. El panel **Valoración del cambio** resume los cambios
registrados por impacto, estado y aprobación, y advierte cuando un cambio de
alto impacto no tiene acciones o aprobación. Los cambios se registran con
fecha, descripción, impacto en SST, acciones y controles, responsable,
aprobador y evidencia. Las columnas nuevas se agregan también a las matrices ya
guardadas sin perder los datos existentes.

### Actividades básicas de salud 3.1.2

**Actividades de medicina del trabajo y promoción de la salud** carga como punto
de partida las actividades básicas exigidas por la ley: exámenes médicos
ocupacionales, seguimiento a recomendaciones, vigilancia epidemiológica,
vacunación, promoción de la salud, pausas activas, salud mental, detección
temprana de hipertensión, diabetes, cáncer, salud visual y auditiva, prevención
del consumo de sustancias psicoactivas, reincorporación laboral, primeros
auxilios, salud sexual y reproductiva y lactancia materna. Cada actividad tiene
tipo, población objetivo, frecuencia, fecha, participantes, responsable, temas,
base legal, estado y evidencia. El usuario puede editar las actividades,
eliminarlas o agregar otras según el diagnóstico de salud y los riesgos de la
empresa. El panel **Valoración del programa de salud** resume ejecutadas,
programadas, actividades con base legal y el conteo por tipo.

### Gestión integral de residuos 3.1.9

**Eliminación de residuos sólidos, líquidos o gaseosos** registra cada residuo
con grupo (normal, especial o peligroso), clase (ordinario, aprovechable,
infeccioso, cortopunzante, anatomopatológico, químico, farmacéutico, radiactivo,
RAEE, especial u otro), estado físico (sólido, líquido, gaseoso o semisólido),
color de caneca o bolsa, área o proceso, clasificación SGA, peligro, manejo y
segregación, empresa recolectora, frecuencia, manifiesto o acta, última
recolección, cantidad, responsable interno, estado, evidencia y observaciones.
La matriz carga ejemplos de clínica y empresa general: residuos ordinarios,
aprovechables, orgánicos, biosanitarios, guantes y EPP usado, cortopunzantes,
restos anatómicos y partes del cuerpo humano, medicamentos vencidos, pilas y
baterías, RAEE, luminarias, solventes, radiactivos, aguas residuales, emisiones
y escombros.

El panel **Empresas responsables de la recolección** permite agregar, editar,
eliminar y cargar empresas de ejemplo: operador municipal de aseo, gestor de
residuos peligrosos, gestor anatomopatológico, reciclador autorizado, gestor de
RAEE y gestor de residuos especiales. Cada empresa tiene NIT, tipo de gestor,
grupos de residuos que recoge (normal, especial o peligroso), residuos que
recoge, contacto, teléfono, correo, contrato, licencia, vigencia, cobertura,
estado y observaciones. La lista alimenta la columna **Empresa recolectora** de
la matriz y se guarda en el mismo registro del estándar.

El panel **Resumen de residuos** muestra el total por grupo, las empresas
activas, los pendientes de recolección, los residuos sin empresa asignada, los
peligrosos o especiales sin manifiesto y la distribución por color de caneca.
La guía visual de colores es de apoyo; prevalece el código interno de la empresa
y la normativa aplicable.

### Tamizajes y gráficos 3.1.7

El componente **Estilos de vida y entornos saludables** conserva la matriz de
actividades y agrega un panel de tamizajes por colaborador con peso, talla,
tensión arterial y glucometría. El IMC se calcula automáticamente y los gráficos
SVG muestran el último tamizaje de cada persona para IMC, tensión y glucometría,
con bandas y líneas de referencia. El historial permite editar o eliminar cada
registro sin afectar los demás.

El panel **Filtrar tamizajes** permite buscar por colaborador, cédula, área,
cargo o nota y filtrar por riesgo (críticos, en riesgo o normales) y por
variable (IMC, tensión arterial o glucometría). Los indicadores, los gráficos y
el historial se recalculan con los filtros activos, y una alerta resume los
tamizajes con datos críticos para priorizar el seguimiento.

### Adquisición de bienes y servicios 2.9.1 y proveedores 2.10.1

Los dos estándares quedaron separados para evaluar lo que realmente exige cada
uno:

- **2.9.1** registra la necesidad de compra, el uso previsto, las
  especificaciones de SST del bien o servicio, las alternativas evaluadas, la
  evaluación técnica y la decisión de compra. El panel **Valoración de la
  adquisición** resume las adquisiciones aprobadas, con condiciones, rechazadas
  y pendientes, y advierte si falta la especificación de SST. Los contratos,
  facturas y la verificación del proveedor ya no se gestionan aquí.
- **2.10.1** evalúa y selecciona al proveedor o contratista: criterios de SST,
  fecha, resultado, estado, contrato y responsable. Además, conserva el panel de
  **contratos, facturas y verificación legal del proveedor**, con razón social,
  NIT, representante legal, estado, fecha y soportes de Cámara de Comercio, RUT,
  certificado SG-SST, ARL y otros. Los requisitos estándar se ajustan al tipo de
  tercero:
  - **Contratista:** Cámara de Comercio, RUT, SG-SST, ARL, afiliaciones de
    seguridad social y **plan de trabajo** con actividades, riesgos, controles,
    responsables y cronograma de lo que realizará dentro de la empresa.
  - **Proveedor:** Cámara de Comercio, RUT, SG-SST y verificación de que la
    empresa vendedora sea legal y que el producto esté debidamente registrado
    cuando aplique. Se registran número, entidad y vigencia del registro
    sanitario, permiso o certificado, además de la ficha técnica.
  Para marcar un tercero como **Verificado** el sistema exige los soportes que
  correspondan a su tipo; si falta alguno, muestra **Requisitos incompletos** y
  no permite la verificación hasta completarlos.

La migración de datos movió los documentos y la verificación legal que estaban
en 2.9.1 hacia 2.10.1, sin perder los archivos ni los registros existentes.

### Equipos, inspecciones y mantenimiento 4.2.4 y 4.2.5

El panel compartido de equipos permite crear un equipo o instalación, asignarlo
a una sede y área, registrar marca, modelo, serial, ficha técnica y riesgos
(vibración, iluminación, radiación, temperatura, ruido, eléctrico, mecánico,
químico, biológico, ergonómico y otros). Desde el mismo panel se registran
inspecciones, mantenimientos, traslados y bajas. Las inspecciones y
mantenimientos se agregan automáticamente a las matrices de 4.2.4 y 4.2.5 y, si
tienen hallazgos, crean acciones preventivas o correctivas en el plan de
mejoramiento. La matriz **4.2.4 Inspecciones sistemáticas** incluye un acceso
directo para **abrir el programa de seguridad industrial (4.2.5)** y registrar
mantenimientos desde el mismo flujo.

### AT/EL, estadística y GTC 45: 3.2.1, 3.2.3, 4.1.2, 4.2.1 y 4.2.2

**3.2.1 Reporte de accidentes de trabajo y enfermedades laborales** dejó de
depender de una lista desplegable con todos los colaboradores. El formulario de
investigación usa un **buscador por nombre o cédula**, limita los resultados a
los colaboradores activos y muestra el trabajador seleccionado con su cargo y
área. Al crear un AT/EL se diligencian automáticamente la fecha de inicio, la
fecha de investigación y el usuario que registra, y el registro se vincula
directamente con 3.2.1 y 3.2.2 sin mostrar el selector “Estándares que
justifica”.

El panel **Análisis estadístico de AT/EL** toma las investigaciones y los
soportes FURAT/FUREL y genera:

- Indicadores de eventos, AT, EL, incidentes, días perdidos, investigaciones y
  soportes.
- Gráfico de evolución por **mes, trimestre o semestre**, con selección de
  meses y comparación entre años.
- Gráfico de días perdidos por periodo.
- Distribución por tipo de evento y por severidad.
- Tabla de detalle por periodo con AT, EL, incidentes, total, días perdidos y
  año de comparación.

El tablero se consulta en el módulo de indicadores, en
`/app/sst/cumplimiento/mediciones?year=<año>#analisis-atel`, con el año y el año
anterior preseleccionados. **3.2.1** conserva el registro de investigaciones y
los soportes FURAT/FUREL; **3.2.3** conserva la matriz de registro y análisis; y
**2.3.1** conserva la evaluación inicial con la comparación de indicadores. Los
estándares quedan limpios de tableros y enlazan al análisis estadístico en
Mediciones.

La **GTC 45** tiene un botón **Volver al estándar 4.1.2** y permite cambiar
el estado de cada control desde la tabla de controles por jerarquía: pendiente,
en ejecución, verificado o cerrado. El cambio se guarda en la base
de datos y actualiza la fecha de verificación cuando corresponde.

El estándar **4.1.1** muestra la GTC 45 directamente en modo embebido, con un
formulario de metodología, alcance, fecha de aprobación y responsable. Es una
sola matriz operativa, sin copias ni botones de recarga. El estándar **4.1.2**
no repite la matriz: presenta la participación de comités y responsable SST,
las áreas cubiertas, las fechas de evaluación/revisión y los hallazgos, y
mantiene el registro sincronizado desde el backend.

**4.2.1 Implementación de medidas de prevención y control** y **4.2.2
Verificación de medidas por parte de los trabajadores** toman automáticamente
todos los controles de la GTC 45. 4.2.1 permite registrar la implementación,
responsable, vencimiento y evidencia de cada control; 4.2.2 agrega la
verificación con los trabajadores, hallazgos, acciones y evidencia.

### Procedimientos, instructivos, fichas y protocolos 4.2.3

El formulario de PON ahora permite elegir el **tipo de documento**:
procedimiento, instructivo, ficha o protocolo. Los pasos se organizan en tres
fases: **Antes, Durante y Después**, cada una con descripción, responsable y
registro. El botón **Cargar plantilla sugerida** propone pasos iniciales según
el tipo de documento para que el usuario los ajuste. La tarjeta del PON muestra
el tipo, y la impresión incluye la fase de cada paso.

### Evaluación inicial 2.3.1

La evaluación inicial se presenta como un recorrido guiado por los ciclos
Planear, Hacer, Verificar y Actuar, con el mismo enfoque del formato oficial del
Ministerio. Permite registrar el rol de quien evalúa (SST, gerencia, ARL o
consultor externo), el nombre y la fecha, evaluar cada estándar con Cumple,
Parcial, No cumple o No aplica, dejar observaciones y consultar el formato 0312.

### Plan de mejoramiento unificado 7.1.1 a 7.1.4

Los cuatro estándares de mejoramiento comparten un solo componente. Al entrar a
cada estándar el filtro queda en ese código y muestra lo que se ha hecho para
él; el usuario puede cambiarlo para ver todo el plan. Incluye acciones de
investigaciones AT/EL, de inspecciones y mantenimientos de equipos, seguimiento,
responsable, fechas, eficacia, recursos administrativos y financieros, evidencia
e importación de registros anteriores. En **7.1.4** incluye el panel de reportes
a la ARL y el informe de avances de julio del artículo 28.

### Aceptación de EPP en el teléfono de SST

La entrega de EPP usa una sola ruta, `/app/sst/operacion/entrega-epp`, con un
flujo de tres pasos. En el último paso el trabajador confirma la recepción en el
teléfono con su usuario y contraseña, sin iniciar sesión. El backend valida las
credenciales contra Supabase Auth, registra el método de aceptación y genera el
comprobante con hash SHA-256. La contraseña no se almacena en el comprobante.

En el mismo paso se puede elegir la **aceptación posterior**: SST registra la
entrega, queda en estado `pendiente_aceptacion`, descuenta inventario y no genera
comprobante. El trabajador entra a **Mi perfil**, revisa sus EPP pendientes y
acepta; en ese momento se genera el comprobante con método `profile`. Si el
colaborador no tiene usuario, el terminal avisa y ofrece la firma inmediata.

El terminal se puede instalar como app (PWA) y al abrirlo lleva directo a la
entrega; si no hay sesión, el login devuelve al terminal. Ver
`docs/SST-EPP-MOVIL.md`.

Las plantillas incluyen, entre otras:

- recursos y comités: 1.1.6, 1.1.7, 1.1.8, 1.2.1, 1.2.3;
- planificación: 2.2.1, 2.3.1, 2.4.1, 2.5.1, 2.6.1, 2.7.1, 2.8.1, 2.9.1,
  2.10.1, 2.11.1;
- salud: 3.1.2, 3.1.3, 3.1.5, 3.1.7, 3.1.8, 3.1.9, 3.2.1, 3.2.2, 3.2.3;
- indicadores: 3.3.1 a 3.3.6, 6.1.1;
- peligros y controles: 4.1.1, 4.1.3, 4.1.4, 4.2.1 a 4.2.6;
- emergencias: 5.1.1 y 5.1.2;
- auditoría y mejora: 6.1.2, 6.1.3, 6.1.4, 7.1.1 a 7.1.4.

## 5. Responsable, recursos, alto riesgo, EMO y capacitación

- **1.1.1** exige el acto de designación, la licencia SST y el certificado de
  50 horas en PDF, con vigencias válidas. El backend rechaza soportes faltantes
  o vencidos y la autoevaluación solo marca el estándar como conforme cuando los
  tres soportes están vigentes.
- **2.1.1** conserva un historial de cada publicación de la política (versión,
  fecha, responsable y resumen). Al publicar se genera una notificación interna
  y, durante los primeros 7 días, los trabajadores ven un aviso destacado en la
  vista de la política hasta registrar el acuse de la nueva versión.
- **2.6.1** es un tablero consolidado de rendición de cuentas, no solo una
  matriz. Reúne el cumplimiento PHVA, los seis indicadores de la Resolución
  0312, AT/EL, incapacidades, ausentismo, capacitación, EPP, EMO, higiene,
  emergencias, comités, planes y mejora, presupuesto, política, acuses y casos
  por áreas. Permite filtrar por año y mes, exportar el detalle mensual a CSV y
  conserva la matriz como acta formal con audiencia, resultados, decisiones y
  responsables.
- **2.8.1** incorpora el **canal de casos por áreas** tipo GLPI. Cualquier
  usuario puede reportar una situación con foto o PDF y elegir el área inicial:
  SST, TIC, Mantenimiento, Activos fijos o Compras. Cada caso tiene número,
  prioridad, categoría, activo, historial de comentarios y remisiones entre
  áreas con motivo y notas. Ejemplo: una silla dañada reportada a SST se remite
  a Mantenimiento para evaluar la reparación; si no es reparable pasa a Activos
  fijos para verificar inventario y, si no hay disponible, a Compras. Cada
  movimiento genera notificación interna y conserva la trazabilidad. La
  bandeja, la creación del caso y el detalle son **páginas independientes**, no
  ventanas emergentes, para que la información completa se vea incluso en
  pantallas pequeñas.
- **1.1.3** registra el presupuesto total aprobado y una lista simple de gastos
  ejecutados (EPP, dotación, extintores, botiquines y otros). El botón
  **Agregar gasto** está al inicio de la matriz de gastos y el formulario se
  abre solo al pulsarlo o al elegir **Editar** en una fila. Se retiraron los
  campos opcionales de responsable, soporte y notas del presupuesto porque no
  eran necesarios para el cálculo ni para la evidencia (que se carga desde el
  botón superior). El sistema suma lo gastado, muestra el saldo y calcula el
  presupuesto sugerido del próximo año con base en lo aprobado, lo ejecutado o
  la proyección de EPP. La proyección de EPP desde la matriz se mantiene como
  referencia.
- **1.1.5** incorpora automáticamente los trabajadores de alto riesgo que
  resultan de la actividad económica, el nivel de riesgo y la matriz GTC 45. Los
  trabajadores se muestran en una **matriz de alto riesgo** con una fila por
  persona (cargo, área, actividad crítica, riesgo, exposición, pensión especial,
  mediciones, dosimetría y alertas de higiene) y acciones para registrar la
  medición, editar, cerrar o reabrir la exposición. El detalle con las tablas de
  mediciones, alertas y formularios por trabajador se abre desde **Ver detalle
  por trabajador**. El botón **Agregar automáticamente desde riesgos** sigue
  disponible para sincronizar cambios. Si el registro aún no tiene trabajadores
  en su payload, la vista carga la proyección de `sst.high_risk_workers` y sus
  mediciones especiales. La dosimetría registrada en Higiene se muestra en la
  misma ficha y cuenta para el estado del estándar: un trabajador expuesto a
  radiaciones sin dosimetría del año impide guardar como completo. Al
  desvincular un colaborador se cierra automáticamente su exposición (renuncia,
  cambio de área o terminación) y el registro se conserva en el histórico de
  exposiciones cerradas, con motivo, fecha, mediciones y soportes.
- **EMO** muestra el **Programa semestral de trabajadores de alto riesgo**. Cada
  trabajador aparece con su actividad crítica, riesgo, último EMO, próximo EMO y
  estado. El botón **Programar pendientes** crea el EMO periódico programado a 6
  meses y el botón por fila permite programarlo individualmente.
- **1.2.1** usa la **matriz del programa de capacitación** como registro
  principal y único. Cada fila conserva actividad, tema, público, fecha,
  responsable, estado, evidencia y PDF de la actividad. El tablero de tarjetas
  por estado se retiró para evitar duplicar la información.
- Las matrices usan letra más grande, encabezados resaltados y colores de estado
  para identificar rápidamente los componentes.
- Toda la app usa `FullScreenView` para formularios, detalles y confirmaciones.
  El componente ocupa el viewport, tiene encabezado fijo con **Volver** y cuerpo
  desplazable. No se usan modales centrados, backdrops ni ventanas emergentes.
  Las confirmaciones destructivas, avisos y solicitudes de datos usan
  `confirmAction`, `notifyAction` y `promptAction`, que abren la misma vista de
  pantalla completa en lugar de `window.confirm`, `window.alert` o
  `window.prompt`.

## 6. Límites actuales

- **3.3.1** toma el número de trabajadores del cuadro de turnos y excluye las
  novedades registradas como ausencia. Las horas programadas se muestran como
  referencia, pero la fórmula del artículo 30 de la Resolución 0312 calcula sobre
  trabajadores. No reemplaza la liquidación de nómina ni calcula horas extra no
  reflejadas en el cuadro.
- **1.1.6/1.1.8** permiten imprimir el acta mensual desde la fila de la matriz y
  cargar el PDF firmado en evidencias. La impresión usa el navegador; no firma
  digitalmente el documento.
- **1.2.2** usa el módulo de inducción existente para cursos y certificados. Las
  listas físicas firmadas se cargan en evidencias.
- **2.1.1** registra el acuse de usuarios con cuenta. Los trabajadores sin
  cuenta no pueden firmar dentro de la app.
- **2.6.1** calcula el ausentismo común con los días programados del cuadro de
  turnos. Si la empresa no usa turnos, muestra el dato como no disponible y
  mantiene visibles los días de incapacidad. Los indicadores de AT/EL se toman
  de las investigaciones de 3.2.1 y 3.2.2; no se digitan dos veces.
- **2.8.1** mantiene la trazabilidad de los casos dentro de la app. Los canales
  de correo, WhatsApp o teléfono siguen siendo medios de contacto, pero la
  historia, las remisiones y los cierres se registran en la bandeja interna.
  No reemplaza una mesa de ayuda externa ni envía correos automáticos.
- La evidencia firmada sigue siendo un PDF por estándar; no se convierte en un
  expediente documental ilimitado.

## 7. Pruebas

La suite E2E de `e2e/standard-workspaces.spec.ts` cubre los componentes
rediseñados. La integración de matrices está en
`test/integration/api-flexible-matrices.test.ts` y la de inducción en
`test/integration/api-induction.test.ts`.

Resultados de la última ejecución:

- unitarias backend: **192/192**;
- integración backend: **125/125**;
- E2E + Axe: **94/94** en la última corrida completa. Los flujos nuevos de
  rendición de cuentas 2.6.1 y casos por áreas se validaron con Playwright y
  revisión visual, incluida la carga de foto y la remisión entre áreas.

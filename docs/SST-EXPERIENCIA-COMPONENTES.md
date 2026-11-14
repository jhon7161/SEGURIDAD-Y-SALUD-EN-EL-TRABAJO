# Experiencia de los componentes SST

Este documento resume el rediseño de los componentes de los 60 estándares para
eliminar formularios genéricos, textos redundantes y listas completas de
trabajadores. La regla es: cada componente muestra la información que ya existe
en el sistema y solo pide lo que realmente falta.

La organización por procesos y la navegación profesional del SG-SST están en
`docs/SST-ARQUITECTURA-SGSST.md`. La vista 0312 es la capa de cumplimiento; el
trabajo diario se organiza por dominios dentro de la ruta única **`/app/sst`**.
Cada dominio muestra la lista completa de sus estándares, con código, ciclo PHVA
y estado de cumplimiento; los 60 estándares aparecen una sola vez. Al abrir un
dominio se muestra una vista de pantalla completa con el avance, los filtros por
estado y ciclo, y una tarjeta por estándar con acceso directo a su componente.

## 1. Cambios transversales

### Evidencias específicas

`StandardEvidencePanel` ahora toma la guía del estándar y muestra los soportes
que el auditor espera. Por ejemplo:

- **1.1.1** muestra acto de designación, licencia SST, certificado de 50 horas e
  historial de designaciones. No sugiere una política genérica.
- **1.1.4** muestra afiliaciones, certificados de ARL y periodos de pago.
- **1.1.6/1.1.8** muestran actas y soportes de participación.
- **3.2.1** muestra FURAT y FUREL.

Cada ejemplo se puede usar como título de la evidencia con un clic.

### Responsable del estándar

El campo de texto libre se reemplazó por `StandardResponsiblePicker`, que busca
usuarios del sistema y colaboradores por nombre, correo o cédula. El registro
guarda `responsible_user_id` o `responsible_employee_id`, no solo un nombre.

### Navegación entre estándares

El Mapa PHVA (`/app/sst/cumplimiento/mapa`) es el índice único: agrupa los 60
estándares por ciclo y subgrupo, permite buscar por código o nombre y abre el
componente dedicado. El componente abre en **Registro y evidencias**, incluye
navegación **anterior/siguiente** para revisar estándares sin volver al mapa y
deja Guía, Historial, Auditoría y Paquete Ministerio como opciones. Al regresar,
el mapa conserva los filtros y la posición de lectura. Ya no repite una lista
lateral de estándares; esa lista se eliminó por redundante.

## 2. Componentes rediseñados

| Estándar | Antes | Ahora |
| --- | --- | --- |
| 1.1.1 | Evidencia genérica con ejemplo de política | Evidencias propias del responsable: acto, licencia, curso e historial |
| 1.1.2 | Dos textareas para niveles y responsabilidades | Matriz de responsabilidades con gerente, alta dirección, SST, trabajadores, ARL, COPASST, convivencia y contratistas; búsqueda de personas y actas. El colaborador ve sus responsabilidades en Mi perfil |
| 1.1.4 | Nombre de ARL digitado | ARL, contrato, estado, vigencia y certificado tomados de Afiliaciones; historial de cambios de ARL |
| 1.1.6 | Integrantes digitados y reuniones en texto | Integrantes tomados del módulo de comités + matriz de actas mensuales, participación y capacitación |
| 1.1.8 | Integrantes digitados y reuniones en texto | Integrantes del Comité de Convivencia + matriz de actas, casos, capacitación y compromisos |
| 1.2.1 | Textareas y responsable repetido | Matriz de programa de capacitación con actividad, tema, público, fecha, responsable, estado y evidencia |
| 1.2.2 | Fecha, temas y evaluación en texto | Cursos con PDF, cuestionario, porcentaje mínimo, certificados y filtro inducción/reinducción |
| 2.1.1 | Política en texto sin divulgación | Edición de la política, publicación y acuse de recibo dentro de la app |
| 2.4.1 | Textareas del plan | Matriz de plan anual con objetivo, responsable, fechas, presupuesto, estado y evidencia |
| 2.5.1 | Ubicación y retención en texto | Matriz de archivo con documento, caja, ubicación, retención, responsable y evidencia PDF |
| 2.7.1 | Requisitos legales en un textarea | Matriz legal editable con normas generales de ejemplo y opción de agregar o quitar |
| 3.1.1 | Lista de trabajadores y formulario | Tablero agregado: sexo, edad, discapacidad, variables de la empresa y personal de salud |
| 3.1.3 | Perfiles enviados en texto | Matriz de cargo, tareas, medio, riesgos, EPP, restricciones y médico/IPS |
| 3.1.4 | Año y conceptos en texto | Exámenes agrupados por mes, IPS, concepto, próximo examen, restricciones y PDF |
| 3.1.6 | Acciones y conteos en texto | Lista de trabajadores con restricciones y recomendaciones activas desde EMO |
| 3.1.9 | Tipos de residuos en texto | Matriz de residuos con clasificación SGA, peligro, gestor, manifiesto y disposición |
| 3.2.1 | Datos del evento en texto | Matriz de eventos AT/EL/incidente + panel de investigaciones + filtro de PDF FURAT/FUREL por trabajador |
| 3.2.2 | Causas y acciones en texto | Matriz de investigaciones AT/EL alimentada desde Planes y mejora, con causas, acciones y COPASST |
| 3.3.1 | Fórmula y resultado digitados | Panel del artículo 30: frecuencia con `worker_count` de la autoevaluación, AT de 3.2.1, resultado anual, desglose mensual y matriz editable |
| 3.3.2 | Fórmula y días digitados | Panel de severidad con los días perdidos de los AT de 3.2.1/3.2.2, trabajadores de la autoevaluación y desglose mensual |
| 3.3.3 | Proporción digitada | Panel de mortalidad con AT mortales sobre el total de AT del periodo |
| 3.3.4 | Casos existentes digitados | Panel de prevalencia con casos EL activos, incluidos los de años anteriores, y trabajadores |
| 3.3.5 | Casos nuevos digitados | Panel de incidencia con los casos EL diagnosticados en el periodo |
| 4.1.1 | Campos de metodología vacíos | Resumen de la matriz GTC 45, niveles, controles, exposiciones de trabajadores y pasos sembrados desde los peligros reales |
| 3.3.6 | Fórmula y días digitados | Ausentismo por causa médica alimentado con las incapacidades de origen común (EPS) y los días programados del cuadro de turnos |
| 4.2.3 | Matriz fija de documentos | Componente flexible de PON: código, versión, proceso, objetivo, alcance, responsabilidades, pasos, registros, aprobación, PDF e impresión |
| 4.2.5 | Matriz de mantenimiento sin fuente | Componente de seguridad industrial con tablero de mantenimientos, tipos preventivo/correctivo/predictivo, vencimientos y registros desde Planes y mejora |

## 3. Integraciones con módulos existentes

- **Afiliaciones:** 1.1.4 lee ARL, contrato, estado, vigencia y certificado.
- **Comités y elecciones:** 1.1.6 y 1.1.8 leen integrantes, periodo y actas de
  conformación.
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

Hay **50 plantillas de matriz** que cubren los estándares tabulares y de
seguimiento. Los otros 10 componentes son especializados, usan tableros propios
o conservan el buscador de participantes: 1.1.1, 1.1.2, 1.1.3, 1.1.4, 1.1.5,
1.2.2, 2.1.1, 3.1.1, 3.1.4 y 3.1.6.

Además del ejemplo, las matrices se alimentan de la información que ya existe en
la aplicación, sin crear listas nuevas:

- **1.1.2** incorpora automáticamente a los integrantes del COPASST y del Comité
  de Convivencia, al gerente y al responsable SST con licencia y curso de 50
  horas. El colaborador consulta sus responsabilidades personales y las
  generales de todos los trabajadores en **Mi perfil**.
- **2.6.1** genera el informe de rendición de cuentas con el cumplimiento del
  PHVA, los indicadores, los comités y las decisiones pendientes.
- **3.1.3** toma los perfiles de cargo, el profesiograma, los riesgos y el EPP
  por cargo.
- **3.2.1** convierte los soportes FURAT/FUREL cargados en eventos de la matriz y
  muestra las investigaciones AT/EL registradas desde el colaborador, con su
  informe firmado.
- **3.2.2** toma las investigaciones AT/EL de `sst.management_records`, incluye
  causas, acciones y participación del COPASST, y calcula la oportunidad de la
  investigación frente a los 15 días de la Resolución 1401 de 2007.
- **3.3.1** toma el `worker_count` de la autoevaluación y los AT reportados en
  3.2.1/3.2.2, aplica la fórmula `IF = (AT / trabajadores) × 100` del artículo 30
  de la Resolución 0312 y permite cargar los meses del año o el resultado anual.
  Si falta el `worker_count`, usa el máximo de trabajadores del cuadro de turnos.
- **3.3.2** suma los días perdidos de los AT y calcula
  `(días perdidos / trabajadores) × 100`.
- **3.3.3** calcula `(AT mortales / total de AT) × 100`; la condición de
  mortalidad se toma de la severidad del evento.
- **3.3.4** cuenta los casos EL existentes en el periodo, incluidos los
  diagnosticados en años anteriores que siguen activos, y calcula
  `(casos existentes / trabajadores) × 100`.
- **3.3.5** cuenta solo los casos EL nuevos del periodo y calcula
  `(casos nuevos / trabajadores) × 100`.
- Los cinco componentes muestran el numerador, el denominador, la fuente del
  número de trabajadores, el detalle de eventos y siembran la fila del año en la
  matriz cuando no hay filas guardadas.
- Los seis componentes de 3.3.1 a 3.3.6 separan la pantalla en un bloque
  **Proceso** (fuente de datos, responsable, frecuencia, periodo, pasos y
  evidencia mínima) y un bloque **Resultado** (fórmula, numerador, denominador,
  resultado, desglose y eventos).
- **3.3.6** toma del cuadro de turnos los días de incapacidad de origen común
  (EPS) y los días programados. Las incapacidades de origen laboral (ARL) se
  muestran aparte y no se suman al ausentismo común. Los meses sin turnos se
  registran manualmente por el SST.
- **Mediciones de los estándares** (`/app/sst/cumplimiento/mediciones`) muestra
  los resultados calculados de 3.3.1 a 3.3.5, el denominador de trabajadores, los
  datos usados, las fórmulas y el detalle mensual del cuadro de turnos.
- **4.2.5** presenta el componente de seguridad industrial con mantenimientos
  preventivos, correctivos y predictivos, vencimientos y registros de Planes y
  mejora.
- **4.2.3** permite crear PON propios con versión, objetivo, alcance,
  responsabilidades, pasos, registros, aprobación, PDF e impresión.
- **4.1.1** muestra el resumen real de la matriz GTC 45 (peligros, niveles,
  controles y exposiciones de trabajadores) y siembra los pasos de la metodología
  con esos datos.
- **4.1.2** toma los peligros de la matriz GTC 45 y la participación de los
  comités y del responsable SST.
- **4.1.4** toma las mediciones de Higiene ocupacional con su límite y resultado.
- **7.1.1 a 7.1.4** comparten un único componente de plan de mejoramiento. Al
  entrar a cada estándar se filtra lo registrado para ese estándar; el usuario
  puede cambiar el filtro para ver el plan completo. Incluye acciones de
  investigaciones AT/EL, de inspecciones y mantenimientos de equipos, seguimiento,
  responsable, fechas, eficacia y evidencia. También importa los registros de
  las matrices anteriores.

Cada fila tiene una columna **PDF actividad** para subir el soporte de la
actividad realizada, abrirlo o reemplazarlo. El archivo queda en
`sst-evidence` y se conserva al guardar y recargar la matriz.

El botón **Agregar ejemplo** incorpora un ejemplo ampliado con las posibilidades
principales de cada estándar: actividades, temas, tipos de evento, estados,
controles, responsables, documentos, mantenimientos, amenazas, integrantes y
demás opciones aplicables. Los ejemplos se agregan sin reemplazar ni borrar las
filas existentes; se marcan con la etiqueta **Ejemplo** y el usuario puede
quitarlos todos o fijar el que le sirva y quitar los demás. La empresa revisa,
ajusta y guarda; no es una lista cerrada. El catálogo está en
`standardExampleCatalog.ts`.

### Tamizajes y gráficos 3.1.7

El componente **Estilos de vida y entornos saludables** conserva la matriz de
actividades y agrega un panel de tamizajes por colaborador con peso, talla,
tensión arterial y glucometría. El IMC se calcula automáticamente y los gráficos
SVG muestran el último tamizaje de cada persona para IMC, tensión y glucometría,
con bandas y líneas de referencia. El historial permite editar o eliminar cada
registro sin afectar los demás.

### Contratos, facturas y verificación de proveedores 2.9.1

Además de la matriz de criterios SST, el estándar permite adjuntar contratos y
facturas con su PDF. Cada documento incluye la verificación legal del proveedor:
razón social, NIT, representante legal, estado, fecha y soportes de Cámara de
Comercio, RUT, certificado SG-SST, ARL y otros. Para marcar un proveedor como
**Verificado** se exigen Cámara de Comercio, RUT y certificado SG-SST.

### Equipos, inspecciones y mantenimiento 4.2.4 y 4.2.5

El panel compartido de equipos permite crear un equipo o instalación, asignarlo
a una sede y área, registrar marca, modelo, serial, ficha técnica y riesgos
(vibración, iluminación, radiación, temperatura, ruido, eléctrico, mecánico,
químico, biológico, ergonómico y otros). Desde el mismo panel se registran
inspecciones, mantenimientos, traslados y bajas. Las inspecciones y
mantenimientos se agregan automáticamente a las matrices de 4.2.4 y 4.2.5 y, si
tienen hallazgos, crean acciones preventivas o correctivas en el plan de
mejoramiento.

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
responsable, fechas, eficacia, evidencia e importación de registros anteriores.

### Aceptación de EPP en el teléfono de SST

En la entrega de EPP el trabajador confirma la recepción en el teléfono de SST,
sin iniciar sesión, con su usuario y contraseña o con huella. El backend valida
las credenciales contra Supabase Auth, registra el método de aceptación y genera
el comprobante con hash SHA-256. La contraseña no se almacena en el comprobante.

Las plantillas incluyen, entre otras:

- recursos y comités: 1.1.6, 1.1.7, 1.1.8, 1.2.1, 1.2.3;
- planificación: 2.2.1, 2.3.1, 2.4.1, 2.5.1, 2.6.1, 2.7.1, 2.8.1, 2.9.1,
  2.10.1, 2.11.1;
- salud: 3.1.2, 3.1.3, 3.1.5, 3.1.7, 3.1.8, 3.1.9, 3.2.1, 3.2.2, 3.2.3;
- indicadores: 3.3.1 a 3.3.6, 6.1.1;
- peligros y controles: 4.1.1, 4.1.3, 4.1.4, 4.2.1 a 4.2.6;
- emergencias: 5.1.1 y 5.1.2;
- auditoría y mejora: 6.1.2, 6.1.3, 6.1.4, 7.1.1 a 7.1.4.

## 5. Alto riesgo, EMO y capacitación

- **1.1.5** incorpora automáticamente los trabajadores de alto riesgo que
  resultan de la actividad económica, el nivel de riesgo y la matriz GTC 45. El
  botón **Agregar automáticamente desde riesgos** sigue disponible para
  sincronizar cambios.
- **EMO** muestra el **Programa semestral de trabajadores de alto riesgo**. Cada
  trabajador aparece con su actividad crítica, riesgo, último EMO, próximo EMO y
  estado. El botón **Programar pendientes** crea el EMO periódico programado a 6
  meses y el botón por fila permite programarlo individualmente.
- **1.2.1** muestra un **tablero de capacitación** con columnas por estado
  (Programada, Ejecutada, Reprogramada y Cancelada). Cada tarjeta muestra tema,
  fecha, público, responsable y el PDF de la fila; el tablero se actualiza al
  editar la matriz.
- Las matrices usan letra más grande, encabezados resaltados y colores de estado
  para identificar rápidamente los componentes.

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
- La evidencia firmada sigue siendo un PDF por estándar; no se convierte en un
  expediente documental ilimitado.

## 7. Pruebas

La suite E2E de `e2e/standard-workspaces.spec.ts` cubre los componentes
rediseñados. La integración de matrices está en
`test/integration/api-flexible-matrices.test.ts` y la de inducción en
`test/integration/api-induction.test.ts`.

Resultados de la última ejecución:

- unitarias backend: **127/127**;
- integración backend: **124/124**;
- E2E + Axe: **94/94**.

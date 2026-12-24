# Componentes dedicados de los 60 estándares SST

Este documento describe cómo OPTIMUS demuestra cada estándar mínimo de SST con
un componente propio, evidencia firmada, trazabilidad y un paquete imprimible
para auditoría del Ministerio del Trabajo.

## 1. Regla de diseño

Cada código del catálogo oficial (`sst.standards_catalog`) tiene un componente
dedicado. No existe un selector genérico de resultado ni un formulario único que
sustituya la evidencia específica.

Cada componente abre en la pestaña **Registro y evidencias**, la vista principal
para diligenciar el estándar. La **guía práctica** (propósito, criterio, pasos,
evidencia mínima, responsable, frecuencia, errores frecuentes y preguntas del
auditor) queda como opción, junto con el historial, la auditoría del Ministerio y
el paquete. La guía de los 60 estándares se valida en la prueba de cobertura. El
perfil de auditor se documenta en `docs/SST-AUDITORIA-MINISTERIO.md`. El
componente también puede abrirse embebido desde el espacio del dominio y desde
el **Consolidado SG-SST** (`/app/sst/consolidado`), sin cambiar de ruta ni
duplicar botones; conserva las mismas pestañas, permisos, registro y
trazabilidad. El consolidado agrupa la lectura por proceso/sede y enlaza al
mismo registro: no existe una copia paralela.

Los campos de **integrantes** y **participantes**, el responsable de 1.1.1, los
trabajadores de alto riesgo de 1.1.5 y el formulario **Asignar responsabilidad
SST** usan búsqueda por nombre, cédula, correo, cargo o área. Solo se muestran
coincidencias (máximo 8) y la persona se agrega desde el resultado; nunca se
descarga ni se muestra el directorio completo. En responsabilidades, colaborador
y usuario del sistema son excluyentes.

- **57 componentes de registro** (`workspace_type = 'record'`): formulario con
  los campos propios del criterio, evidencia firmada, historial, ajuste manual y
  paquete Ministerio.
- **1.1.1 Responsable del SG-SST** (`responsible`): designación vigente,
  historial de designaciones, acto firmado, licencia SST y curso de 50 horas. La
  evidencia específica adicional del estándar se abre desde un solo botón en la
  cabecera del responsable (formulario y tabla a pantalla completa).
- **1.1.2 Responsabilidades en el SG-SST:** una sola matriz RACI del libro base
  (15 procesos × 8 roles) precargada automáticamente; cada empresa ajusta las
  letras R/A/C/I y agrega procesos propios con **Asignar responsabilidad** al
  inicio de la matriz. Los nombres detectados de comités y responsable SST se
  muestran en las cabeceras de rol. La evidencia específica se abre desde un
  solo botón superior y las obligaciones y funciones legales viven en la pestaña
  Guía.
- **1.1.3 Asignación de recursos** (`resources`): presupuesto aprobado, gastos
  ejecutados con **Agregar gasto** arriba de la matriz, proyección del próximo
  año y proyección de EPP desde la matriz por cargo y trabajadores activos; la
  evidencia se carga desde un botón superior y sin campos opcionales duplicados.
- **1.1.5 Trabajadores de alto riesgo** (`high_risk`): búsqueda de trabajadores
  activos para marcarlos como alto riesgo, **matriz de trabajadores de alto
  riesgo** con una fila por trabajador (cargo, área, actividad crítica, riesgo,
  exposición, pensión especial, mediciones, dosimetría y alertas de higiene),
  registro de pensión especial y mediciones periódicas con alertas de
  vencimiento; el detalle por trabajador con sus tablas y formularios se abre
  desde **Ver detalle por trabajador**.

La definición de los 60 componentes vive en
`sst.standard_workspace_definitions`. El frontend la replica en
`frontend/src/features/tenant/sst/standardDefinitions.generated.ts` para evitar
un viaje adicional al servidor.

## 2. Fuente de datos

### Registro estructurado

`sst.standard_records` guarda un registro por empresa y estándar:

- estado (`draft`, `in_progress`, `complete`, `verified`);
- `payload` JSONB con los campos propios del componente;
- responsable, fecha compromiso y resumen;
- ajuste manual auditado con motivo, usuario y fecha.

Cada guardado crea una fila en `sst.standard_record_history`, que conserva el
estado, el payload, el resumen y el usuario. Esta es la trazabilidad que se
imprime en el paquete Ministerio.

### Evidencia firmada

Los PDF se cargan con la ruta firmada del bucket `sst-evidence` y se registran
en `sst.standard_evidence`. Cada evidencia tiene título, entidad, fecha de
firma, notas, archivo y usuario que la cargó.

### Estado derivado

El estado efectivo del componente se resuelve en este orden:

1. ajuste manual vigente sobre el registro;
2. estado del registro (`complete`/`verified` = cumple, `in_progress` = parcial);
3. regla automática del catálogo (`auto_evidence`);
4. pendiente.

El ajuste manual exige una justificación de al menos 10 caracteres, permiso
`sst.manage` y queda incluido en el paquete Ministerio. Si el estado ajustado es
**No aplica**, la justificación debe tener al menos 30 caracteres y explicar por
qué el estándar no le corresponde a la empresa; no sustituye la evidencia ni
sirve para ocultar estándares exigibles. Guardar nueva evidencia
en el registro revoca el ajuste manual anterior. No es necesario para el uso
normal: en la interfaz vive en la pestaña **Auditoría**, dentro de **Opciones
avanzadas**, y el formulario solo se despliega con **Configurar ajuste**. Solo
los perfiles con `sst.manage` (administración y SST) pueden modificarlo; el
auditor del Ministerio lo consulta en modo lectura. Si hay un ajuste vigente, su
alerta se muestra siempre.

## 3. Rutas

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| GET | `/v1/tenant/sst/standards/:code/workspace?year=2026` | `sst.read` | Componente, registro, evidencias, historial y estado |
| PUT | `/v1/tenant/sst/standards/:code/record?year=2026` | `sst.manage` | Guardar avance o completar |
| POST | `/v1/tenant/sst/standards/:code/override` | `sst.manage` | Ajuste manual justificado o revocación |
| GET | `/v1/tenant/sst/standards/:code/ministry-package?year=2026` | `sst.read` | Paquete estructurado |
| GET | `/v1/tenant/sst/standard-evidence?standard_code=1.1.1` | `sst.read` | Evidencias firmadas |
| POST | `/v1/tenant/sst/standard-evidence` | `sst.manage` | Registrar PDF firmado |
| DELETE | `/v1/tenant/sst/standard-evidence/:id` | `sst.manage` | Retirar evidencia |

Frontend:

- `/app/sst/cumplimiento/mapa`: **única ruta** de estándares y autoevaluación.
  Agrupa los ciclos PHVA y muestra estado, puntaje, método, plan aplicable,
  riesgo, trabajadores, actividad económica, perfil y cumplimiento por ciclo.
  Permite filtrar por estado, ciclo y fuente, cambiar de año, finalizar,
  exportar CSV y abrir el formato oficial 0312 con el artículo 28. La
  autoevaluación se recalcula automáticamente al consultarla (no hay botón
  manual de recálculo).
  Cada fila abre el componente dedicado; no hay modal de resultado genérico.
- `/app/sst/cumplimiento/estandares/:code`: componente dedicado del estándar.
  No repite la lista lateral de los 60 códigos.
- `/app/sst/cumplimiento/autoevaluacion` y `/app/sst/cumplimiento/estandares`
  redirigen al Mapa PHVA.

Las matrices de 1.1.2, 2.6.1, 3.1.3, 3.2.1, 3.2.2, 3.3.1, 3.3.2, 3.3.3, 3.3.4,
3.3.5, 4.1.4 y 4.2.1 a 4.2.6 se alimentan de datos existentes (comités, licencia,
profesiograma, EPP, FURAT/FUREL, investigaciones AT/EL, cuadro de turnos, matriz
GTC 45 y mediciones de Higiene ocupacional). Las filas faltantes se agregan
automáticamente al abrir el estándar; **no hay botones “Cargar desde…”**. El
usuario revisa, ajusta y guarda; no necesita crear la matriz desde cero.

**4.1.1** integra directamente la matriz GTC 45 en modo embebido: no hay que
navegar a otra pantalla ni existe una segunda matriz; el formulario de
metodología, alcance, fecha de aprobación y responsable se guarda en el mismo
estándar. **4.1.2 va más allá:** no repite la matriz; muestra la participación
de comités y responsable SST, las áreas cubiertas, las fechas y los hallazgos,
mientras el registro se sincroniza solo con conteos y participantes. Ver
`docs/SST-412-MATRIZ-UNICA.md`.

Los indicadores 3.3.1 a 3.3.5 aplican las
fórmulas del artículo 30 de la Resolución 0312 de 2019 y usan el `worker_count`
de la autoevaluación como denominador principal, con el cuadro de turnos como
respaldo. El detalle está en `docs/SST-INDICADORES-ARTICULO-30.md`.

## 4. Paquete Ministerio

El paquete incluye:

- código, título, grupo, ciclo, peso y criterio de verificación;
- estado efectivo y estado del registro;
- responsable del estándar;
- fecha compromiso y última actualización;
- evidencias firmadas con entidad, fecha y archivo;
- historial de cambios con fecha, estado y resumen;
- evaluaciones del auditor del Ministerio con resultado, severidad, hallazgos,
  recomendación y fecha compromiso;
- advertencias por evidencia faltante, campos obligatorios pendientes, ajuste
  manual vigente o autoevaluación finalizada;
- datos del registro como **ficha legible**: nombre, documento, cargo, fechas,
  licencia, curso y archivos, sin IDs internos ni JSON crudo.

La vista se imprime desde el navegador y se puede guardar como PDF. El endpoint
`ministry-package` devuelve la misma información en JSON para integraciones o
entregas electrónicas futuras; ese JSON técnico no es lo que ve el usuario.

## 5. Fases

| Fase | Estándares | Enfoque |
|---|---|---|
| 1 | 1.1.1, 1.1.3, 1.1.5 | Módulos especializados con lógica propia |
| 2 | 17 estándares | Evidencia de módulos existentes: afiliaciones, comités, EMO, riesgos, EPP |
| 3 | 38 estándares | Formularios específicos de gestión, accidentalidad, indicadores y mejora |
| 4 | 4.1.3, 4.2.2 | Inventario de sustancias y verificación de controles por trabajadores |

Los 60 códigos están registrados en `standardComponents.generated.tsx` con carga
diferida. La prueba de cobertura falla si falta un código, si existe un
componente sin estándar o si un especial no coincide con su definición.

## 6. Validación

```powershell
# Cobertura 1:1 de los 60 componentes
cd frontend
npm run test:standards

# Typecheck y build
npm run typecheck
npm run build

# Pruebas unitarias del backend
cd ..\backend
npm test

# Integración focalizada de los componentes
$env:RUN_DB_INTEGRATION='1'
npx vitest run --config vitest.integration.config.ts test/integration/api-standard-workspaces.test.ts

# E2E y accesibilidad de los componentes
cd ..\frontend
npx playwright test e2e/standard-workspaces.spec.ts
```

Resultados de la última ejecución focalizada:

- cobertura: **60/60** estándares, **60/60** componentes y **60/60** guías;
- unitarias backend: **127/127**;
- integración backend completa: **124/124**, incluidas las suites de componentes
  y auditoría del Ministerio;
- E2E completa: **94/94**, incluidos los escenarios de componentes, Mapa PHVA,
  matrices alimentadas por datos existentes, indicadores de la norma, ausentismo
  desde el cuadro de turnos, mediciones de los estándares, alto riesgo, EMO
  semestral, tablero de capacitación, investigaciones AT/EL, GTC 45, acciones de
  mejora, PON flexibles, mantenimiento industrial, rendición de cuentas, SVE,
  auditoría, buscadores de personas y usuarios, y Axe sin violaciones `serious` o
  `critical`;
- typecheck y build de backend y frontend correctos.

## 7. Decisión sobre tablas especializadas

La migración `20261106000500_sst_standard_workspaces.sql` crea tablas
especializadas para responsables, recursos, proyección EPP, alto riesgo y
mediciones. En esta entrega la fuente principal de los componentes es
`sst.standard_records.payload`, porque permite conservar el formulario exacto de
cada uno de los 57 estándares sin duplicar 57 esquemas relacionales.

Las tablas especializadas quedan disponibles para reportes normalizados y para
una futura migración de los flujos de 1.1.3 y 1.1.5. Mientras tanto, el
responsable 1.1.1 se sigue registrando en `sst.responsibility_assignments`, que
es la fuente que ya consume la regla automática `responsibility_sst`.

## 8. Matrices flexibles

Además de la matriz GTC 45 formal, la empresa puede crear matrices propias en
`/app/sst/riesgos/matrices`. La hoja reutilizable `FlexibleMatrixGrid` permite agregar,
editar, mover y eliminar columnas y filas, elegir el tipo de dato de cada
columna y exportar a CSV.

Fuentes disponibles para importar filas y columnas iniciales:

- riesgos de la Matriz GTC 45;
- colaboradores activos;
- EPP asignado por cargo;
- estándares SST con estado de autoevaluación.

Cada columna puede ser texto, texto largo, número, moneda, porcentaje, fecha,
lista de opciones, sí/no o fórmula. Las fórmulas usan referencias como
`{probabilidad} * {consecuencia}` y se calculan en el navegador con una
validación que solo admite números y operaciones aritméticas.

Cada fila incluye una columna **PDF actividad** para cargar el soporte de la
actividad realizada. El PDF se guarda en `sst-evidence` y se referencia en la
fila como `attachment`, por lo que se conserva al guardar y recargar.

Los datos se guardan en `sst.custom_matrices` como columnas y filas JSONB, con
RLS por empresa, borrado lógico y auditoría de cambios. La Matriz GTC 45
conserva su estructura regulatoria y ofrece el botón **Crear matriz flexible**
para abrir el creador con los riesgos preseleccionados. El diseño funcional y
los endpoints están en `docs/SST-MATRICES-FLEXIBLES.md`.

## 9. Rediseño de la experiencia

Los componentes dejaron de ser formularios genéricos. Las evidencias se toman
de la guía de cada estándar, el responsable se busca en usuarios o colaboradores,
y los estándares con estructura tabular usan `StandardMatrixRecord`.

Para empresas nuevas, la **Ruta SST** integrada en el Consolidado
(`/app/sst/consolidado?fase=planear`) muestra el conjunto aplicable (7, 21 o
60), la preparación pendiente, las obligaciones de Planear y el siguiente
estándar por completar. El Mapa PHVA conserva el índice completo y enlaza a la
Ruta en el Consolidado. Ver `docs/SST-RUTA-INICIO.md`.

Cambios principales:

- 1.1.1: evidencias propias del responsable, sin ejemplo de política genérica.
- 1.1.2: una sola matriz RACI (15 procesos × 8 roles) precargada
  automáticamente, con procesos propios por empresa, nombres detectados en las
  cabeceras de rol y las obligaciones legales en Guía; evidencia específica
  tras un botón superior.
- 1.1.4: ARL de la empresa con contrato, PDF e historial, más las afiliaciones
  ARL y certificados de los trabajadores tomados de Afiliaciones. La ficha es
  concreta: sin bloque de responsable del estándar (se hereda del encargado del
  SG-SST), sin fecha compromiso (vive en el Plan de mejora), evidencia tras un
  botón superior y resumen plegado.
- 1.1.6/1.1.8: integrantes desde comités, conformación en tabla tipo GTC 45, ficha de elecciones con próxima renovación y matriz de actas mensuales. En **1.1.8** se muestra además el **funcionamiento, la capacitación y la evaluación** del Comité de Convivencia Laboral desde el módulo de comités: reuniones y actas, registro de capacitaciones con soporte PDF, inspecciones y cumplimiento de requisitos (reuniones, actas, capacitación, inspecciones y conformación). La ficha y sus reglas están en `docs/SST-COMITES-ELECCIONES.md`.
- 1.2.3: una sola matriz con el diseño de revisión de certificados y la
  aprobación SST integrada (estado, revisado por, fecha y nota de revisión,
  acciones Aprobar/Rechazar); sin segunda matriz editable. La evidencia del
  estándar se abre desde el botón superior.
- 1.2.2: cursos, cuestionarios y certificados del módulo de inducción.
- 2.1.1: publicación de la política y acuse de recibo en `/app/sst/direccion/politica`. Muestra los objetivos de 2.2.1, el checklist legal y bloquea la publicación hasta que existan los tres objetivos mínimos completos.
- 2.2.1: objetivos del SG-SST con contexto de la política vigente. Si la matriz está vacía, carga los tres objetivos mínimos del artículo 2.2.4.6.7 del Decreto 1072 y permite agregar los faltantes sin duplicarlos.
- 3.1.1: tablero agregado sin listar trabajadores, con **grupos de protección y
  estabilidad laboral** (embarazo, lactancia, pre-pensión / fuero de pensión,
  discapacidad, grupos de vulnerabilidad y estabilidad laboral reforzada),
  cuestionario sociodemográfico ampliado con variables de protección y
  autoreporte del colaborador: si no existe su reporte puede crearlo y sus
  respuestas lo ubican en el grupo correspondiente (sincronizado con
  estabilidad laboral reforzada).
- 3.1.4/3.1.6: exámenes por mes con IPS y restricciones desde EMO.
- 3.1.5: panel **IPS encargada, contrato y custodia** para registrar la IPS de
  exámenes ocupacionales, el contrato o acuerdo de servicios y la custodia de
  historias clínicas (custodio, fecha del acuerdo, ubicación, retención de 20
  años y política de acceso), con enlace a EMO → Custodia; conserva la matriz
  de detalle documental y permite marcar completo con los datos del panel.
- Las evidencias de 3.1.1, 3.1.4, 3.1.5, 3.1.6 y 3.1.7 solo se listan y
  descargan con `sst.medical.read`; el resto de roles ve el estado del estándar.
- 3.2.1/3.2.2: investigaciones AT/EL cargadas por el colaborador, con panel,
  causas, acciones, COPASST y PDF descargable.
- 3.1.6: lista de trabajadores con restricciones y recomendaciones activas,
  restricción que ocasiona reubicación y próximo examen con fecha y tiempo
  restante (días o meses), alimentada desde EMO.
- 3.3.1 a 3.3.5: panel de resultado con fórmula del artículo 30, numerador,
  denominador, fuente del número de trabajadores, **matriz consolidada por mes**
  con AT, EL, incapacidades común/laboral, frecuencia, severidad y ausentismo, y
  detalle de eventos y desglose plegables. Calculan frecuencia, severidad (días
  de incapacidad + días cargados), mortalidad, prevalencia e incidencia; estas
  dos últimas se expresan por cada 100.000 trabajadores con el promedio de
  trabajadores del periodo.
- 3.3.6: ausentismo por causa médica alimentado con las incapacidades de origen
  laboral (ARL) y común (EPS) y los días programados del cuadro de turnos, con la
  misma matriz consolidada por mes.
- 4.2.3: componente flexible de PON con versión, pasos, responsables, registros,
  aprobación, PDF e impresión.
- 4.2.5: componente de seguridad industrial con tablero de mantenimiento,
  vencimientos y registros de Planes y mejora.
- 4.1.1: integra la **matriz GTC 45 directamente** en el estándar (sin navegar a
  otra pantalla y sin matrices paralelas) y registra metodología, alcance, fecha
  de aprobación y responsable.
- 4.1.3: matriz de sustancias carcinógenas o de toxicidad aguda con datos demo
  precargados en `demo-integral` para visualizar y completar el inventario.
- 7.1.3: acciones de mejora tomadas de las investigaciones AT/EL.
- 2.3.1: evaluación inicial PHVA con puente al plan. Resume la línea base,
  cuenta las brechas parciales/no conformes y permite convertirlas en
  actividades de 2.4.1, vinculadas al objetivo del SG-SST y al estándar de
  origen.
- 2.4.1: **matriz superior editable** para manejar el Plan Anual de Trabajo
  directamente: botón **Agregar actividad** con formulario rápido plegable,
  edición en línea de actividad, objetivo, responsable, cronograma de 12 meses
  (clic para alternar planificado, ejecutado y no ejecutado), seguimiento y
  fecha, evidencia, presupuesto y estado; filtros, totales, guardado del plan y
  ficha completa en pantalla con **Editar** para fechas, vínculo al objetivo
  2.2.1 y PDF. Debajo quedan los datos del plan, el contexto de política,
  objetivos y evaluación inicial, la ruta de planeación, la agenda mensual y el
  checklist legal. Exige al menos una actividad vinculada a un objetivo para
  cerrar el plan. Se guarda en el mismo registro del estándar y también se abre
  desde **Planes, programas y mejora**.
- 2.5.1: **Documentos mínimos del SG-SST** con las 16 tarjetas del artículo
  2.2.4.6.12 abiertas por defecto: estado en la autoevaluación, estándares
  fuente enlazados, PDF firmados cargados con su botón **Abrir PDF** y soporte
  descrito; resumen de cumplimiento y conservación de 20 años. Debajo, la
  matriz de archivo y retención documental con ubicación, caja, responsable y
  evidencia PDF. Se guarda en el mismo registro del estándar y también se abre
  desde **Planes, programas y mejora**.
- 3.1.3: tabla profesional de perfiles de cargo con tareas, medio, riesgos y
  EPP en chips de color, restricciones, médico/IPS, fecha de envío y evidencia
  PDF; estadísticas, búsqueda, filtros, edición en pantalla completa y columnas
  adicionales configurables por empresa.
- Matrices genéricas: todas las matrices de la app conservan la edición por
  celdas, las filas y columnas configurables, los filtros por columna y los PDF
  por fila; ahora incluyen tarjetas de resumen, búsqueda global y un estilo de
  tabla más limpio y espacioso.
- 1.2.1, 2.5.1 y 3.1.9: matrices con ejemplo editable. En 3.3.1 a 3.3.6 la
  matriz se sincroniza automáticamente con las fuentes, sin botones de
  precarga.
- 2.7.1: la **matriz legal** y el **normograma** van lado a lado: el catálogo
  de normas (una sola entrada por norma, búsqueda, normas base, enlaces
  oficiales y alertas compactas) queda a la izquierda y la matriz editable a la
  derecha. El **Mapa de obligaciones del Capítulo 6** y las **Definiciones del
  Decreto 1072** pasan a la pestaña **Guía** como material de referencia.
  Reemplaza el botón de ejemplos genéricos. Ver `docs/SST-NORMA-COLOMBIANA.md`,
  sección 2.7.
- Los demás estándares de seguimiento también tienen plantilla de matriz con
  ejemplo (`standardMatrixTemplatesExtra.ts`); en total son 49 plantillas.

El detalle funcional, las integraciones y los límites están en
`docs/SST-EXPERIENCIA-COMPONENTES.md`. La arquitectura por procesos, el tablero
SST y la reorganización del menú están en `docs/SST-ARQUITECTURA-SGSST.md`.

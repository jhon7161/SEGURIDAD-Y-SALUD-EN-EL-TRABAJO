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
componente también puede abrirse embebido desde el espacio del dominio, sin
cambiar de ruta ni duplicar botones; conserva las mismas pestañas, permisos y
trazabilidad.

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
  historial de designaciones, acto firmado, licencia SST y curso de 50 horas.
- **1.1.3 Asignación de recursos** (`resources`): rubros aprobados, ejecutados y
  comprometidos, proyección de EPP desde la matriz por cargo y trabajadores
  activos.
- **1.1.5 Trabajadores de alto riesgo** (`high_risk`): búsqueda de trabajadores
  activos para marcarlos como alto riesgo, registrar pensión especial y cargar
  mediciones periódicas con alertas de vencimiento.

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
`sst.manage` y queda incluido en el paquete Ministerio. Guardar nueva evidencia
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
  Permite filtrar por estado, ciclo y fuente, cambiar de año, recalcular,
  finalizar, exportar CSV y abrir el formato oficial 0312 con el artículo 28.
  Cada fila abre el componente dedicado; no hay modal de resultado genérico.
- `/app/sst/cumplimiento/estandares/:code`: componente dedicado del estándar.
  No repite la lista lateral de los 60 códigos.
- `/app/sst/cumplimiento/autoevaluacion` y `/app/sst/cumplimiento/estandares`
  redirigen al Mapa PHVA.

Las matrices de 1.1.2, 2.6.1, 3.1.3, 3.2.1, 3.2.2, 3.3.1, 3.3.2, 3.3.3, 3.3.4,
3.3.5, 4.1.1, 4.1.2 y 4.1.4 se alimentan de datos existentes (comités, licencia,
profesiograma, EPP, FURAT/FUREL, investigaciones AT/EL, cuadro de turnos, matriz
GTC 45 y mediciones de Higiene ocupacional). El usuario revisa, ajusta y guarda;
no necesita crear la matriz desde cero. Los indicadores 3.3.1 a 3.3.5 aplican las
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
- datos completos del registro.

La vista se imprime desde el navegador y se puede guardar como PDF. El endpoint
`ministry-package` devuelve la misma información en JSON para integraciones o
entregas electrónicas futuras.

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
- E2E completa: **84/84**, incluidos los escenarios de componentes, Mapa PHVA,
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

Cambios principales:

- 1.1.1: evidencias propias del responsable, sin ejemplo de política genérica.
- 1.1.2: matriz de responsabilidades por actor, con búsqueda de personas.
- 1.1.4: ARL, contrato y certificados tomados de Afiliaciones.
- 1.1.6/1.1.8: integrantes desde comités y matriz de actas mensuales.
- 1.2.2: cursos, cuestionarios y certificados del módulo de inducción.
- 2.1.1: publicación de la política y acuse de recibo en `/app/sst/direccion/politica`.
- 3.1.1: tablero agregado sin listar trabajadores.
- 3.1.4/3.1.6: exámenes por mes con IPS y restricciones desde EMO.
- 3.2.1/3.2.2: investigaciones AT/EL cargadas por el colaborador, con panel,
  causas, acciones, COPASST y PDF descargable.
- 3.3.1 a 3.3.5: panel de resultado con fórmula del artículo 30, numerador,
  denominador, fuente del número de trabajadores, detalle de eventos y matriz
  editable. Calculan frecuencia, severidad, mortalidad, prevalencia e incidencia
  con los AT/EL de 3.2.1 y 3.2.2.
- 3.3.6: ausentismo por causa médica alimentado con las incapacidades de origen
  común y los días programados del cuadro de turnos.
- 4.2.3: componente flexible de PON con versión, pasos, responsables, registros,
  aprobación, PDF e impresión.
- 4.2.5: componente de seguridad industrial con tablero de mantenimiento,
  vencimientos y registros de Planes y mejora.
- 4.1.1: metodología alimentada por la matriz GTC 45 real, con resumen de
  peligros, niveles, controles y exposiciones de trabajadores.
- 7.1.3: acciones de mejora tomadas de las investigaciones AT/EL.
- 1.2.1, 2.4.1, 2.5.1, 2.7.1, 3.1.3, 3.1.9 y 3.3.1: matrices con ejemplo
  editable. En 3.3.1 el botón **Cargar resultado anual** agrega la fila del año
  con el número de trabajadores y los AT del periodo.
- Los demás estándares de seguimiento también tienen plantilla de matriz con
  ejemplo (`standardMatrixTemplatesExtra.ts`); en total son 49 plantillas.

El detalle funcional, las integraciones y los límites están en
`docs/SST-EXPERIENCIA-COMPONENTES.md`. La arquitectura por procesos, el tablero
SST y la reorganización del menú están en `docs/SST-ARQUITECTURA-SGSST.md`.

# Matrices SST flexibles

## 1. Objetivo

La empresa puede construir sus propias matrices de SST con una hoja de cálculo
en pantalla, sin depender de un formulario fijo. Cada matriz puede iniciarse
desde datos que ya existen en OPTIMUS y luego ampliarse con columnas y filas
propias.

La función está disponible en **SST → Operación → Matrices flexibles**
(`/app/sst/riesgos/matrices`). La Matriz GTC 45 conserva su estructura regulatoria y
agrega el botón **Crear matriz flexible**, que abre el creador con los riesgos
preseleccionados.

## 2. Flujo de creación

1. **Información:** elegir una fuente existente o una matriz vacía.
2. **Columnas:** seleccionar los campos que se quieren importar, filtrar los
   registros y escribir el nombre de la matriz.
3. **Vista previa:** revisar el total de filas, las primeras cinco filas y
   crear la matriz.

Después de crearla, la matriz se edita como una hoja de cálculo:

- doble uso directo sobre cada celda;
- **+ Fila** y **+ Columna**;
- editar el nombre, tipo, ancho, opciones o fórmula de una columna;
- mover columnas a la izquierda o a la derecha;
- subir **un PDF por fila** con el soporte de la actividad realizada, abrirlo o
  quitarlo desde la columna **PDF actividad**;
- eliminar filas o columnas con confirmación;
- exportar a CSV compatible con Excel;
- guardar los cambios de forma explícita.

El PDF de la fila se sube al bucket `sst-evidence` y se guarda en la fila como
`attachment: { path, name, uploaded_at }`. No reemplaza la evidencia firmada del
estándar; es el soporte puntual de esa actividad o registro.

Los cambios no guardados muestran la etiqueta **Sin guardar** y la aplicación
advierte antes de cerrar la pestaña.

## 3. Fuentes de datos

| Fuente | Clave | Campos principales |
| --- | --- | --- |
| Matriz GTC 45 | `risks` | proceso, tarea, peligro, factor, probabilidad, consecuencia, nivel, controles, área, cargo, sede, fechas |
| Colaboradores | `employees` | nombre, cédula, cargo, área, sede, estado laboral, fecha de ingreso |
| EPP por cargo | `epp` | cargo, área, código y nombre del EPP, categoría, cantidad, reposición, notas |
| Estándares SST | `standards` | código, estándar, grupo, ciclo, peso, estado, responsable, vencimiento, evidencia, notas |

La vista previa trae hasta **500 filas** por fuente y avisa cuando hay más. El
filtro de búsqueda se aplica en el servidor sobre los campos relevantes de cada
fuente. La matriz guardada admite hasta **2.000 filas** y **40 columnas**.

## 4. Tipos de columna

| Tipo | Uso | Editor |
| --- | --- | --- |
| `text` | nombres, códigos y descripciones cortas | input de texto |
| `textarea` | observaciones y controles | textarea |
| `number` | cantidades y valores numéricos | input numérico |
| `currency` | valores en pesos | input numérico y formato COP |
| `percent` | porcentajes | input numérico con sufijo `%` |
| `date` | fechas | selector de fecha |
| `select` | estados y categorías | lista de opciones |
| `checkbox` | sí/no, cumple/no cumple | casilla |
| `formula` | cálculos entre columnas | solo lectura calculada |

### Fórmulas

Las fórmulas usan el nombre de la columna entre llaves:

```text
{probabilidad} * {consecuencia}
```

También admiten sumas, restas, divisiones y paréntesis. El calculador solo
acepta números y operadores aritméticos; cualquier otro contenido produce un
error visible en la celda. Las referencias a columnas inexistentes se rechazan
al configurar la columna.

## 5. Persistencia

Migración: `supabase/migrations/20261108000100_sst_custom_matrices.sql`.

Tabla `sst.custom_matrices`:

- `id`, `tenant_id`, `name`, `description`;
- `source_key`, `source_label`;
- `columns` JSONB y `rows` JSONB;
- `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at`.

La tabla tiene RLS por empresa, permiso de lectura `sst.read`, permiso de
escritura `sst.manage`, borrado lógico, trigger de `updated_at` y auditoría de
cambios con `app.audit_row_change()`.

## 6. API

Todas las rutas viven bajo `/v1/tenant/sst/matrices`.

| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| GET | `/sources` | `sst.read` | fuentes, campos y conteos |
| POST | `/preview` | `sst.read` | vista previa de filas y columnas |
| GET | `/` | `sst.read` | lista de matrices |
| POST | `/` | `sst.manage` | crear matriz |
| GET | `/:id` | `sst.read` | detalle con columnas y filas |
| PATCH | `/:id` | `sst.manage` | actualizar nombre, columnas o filas |
| DELETE | `/:id` | `sst.manage` | borrado lógico |

Ejemplo de vista previa:

```json
{
  "source_key": "risks",
  "fields": ["task", "hazard", "probability", "consequence"],
  "search": "sismo",
  "limit": 100
}
```

## 7. Componentes frontend

- `FlexibleMatrixGrid.tsx`: hoja editable reutilizable.
- `StandardMatrixRecord.tsx`: matriz embebida en un componente de estándar, con
  guardado en `payload.matrix_columns` y `payload.matrix_rows`.
- `standardMatrixTemplates.ts`: plantillas base de los estándares con matriz.
- `standardMatrixTemplatesExtra.ts`: plantillas de los demás estándares; en total
  hay **49 plantillas** con ejemplos editables.
- `MatrixColumnDialog.tsx`: configuración de columna y tipo de dato.
- `NewMatrixDialog.tsx`: asistente de importación y creación.
- `matrixUtils.ts`: fórmulas, formatos, anchos y exportación CSV.
- `TenantSstMatricesPage.tsx`: lista y punto de entrada.
- `TenantSstMatrixEditorPage.tsx`: edición, guardado y eliminación.

## 8. Pruebas

```powershell
# Integración focalizada
cd backend
$env:RUN_DB_INTEGRATION='1'
npx vitest run --config vitest.integration.config.ts test/integration/api-flexible-matrices.test.ts

# E2E focalizada
cd ..\frontend
npx playwright test e2e/flexible-matrices.spec.ts
```

Las pruebas cubren fuentes y conteos, vista previa, columnas propias, columnas
de lista y fórmula, persistencia tras recargar, aislamiento entre empresas,
borrado lógico y el acceso desde la Matriz GTC 45.

## 9. Límites actuales

- La matriz flexible es una copia editable de los datos importados; no
  sincroniza cambios de vuelta a la matriz GTC 45 ni al módulo de origen.
- La vista previa limita la importación a 500 filas para mantener la respuesta
  ágil. Se pueden crear varias matrices con filtros distintos o agregar filas
  manualmente.
- Las fórmulas se calculan en el navegador y no se ejecutan en el servidor.
- La edición es por guardado explícito; no hay colaboración en tiempo real.

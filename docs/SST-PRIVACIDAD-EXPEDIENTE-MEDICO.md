# Privacidad del expediente médico ocupacional

> Vigente desde el **29 de noviembre de 2026**. Migración:
> `supabase/migrations/20261129000100_sst_medical_privacy.sql`.

## Regla de negocio

El EMO tiene tres niveles de acceso. El nivel se resuelve en el backend, no en
la interfaz, y se aplica tanto a la lista como a la descarga de PDF.

| Permiso | Quién lo recibe por defecto | Qué puede ver |
|---|---|---|
| `sst.medical.read` | `company_admin`, `sst_manager` | Detalle clínico de toda la empresa: concepto, resumen, restricciones y PDF. |
| `sst.medical.self` | `employee` | Solo su propio expediente: concepto, resumen, restricciones y PDF. |
| `sst.medical.status` | Demás roles con `sst.read` | Trabajador, sede, fechas, tipo, estado y próximo examen. Sin concepto, resumen, restricciones ni PDF. |

Un usuario sin ninguno de los tres permisos recibe **403** al consultar EMO.

### Por qué `company_admin` conserva el detalle

En una pyme el administrador suele ser la misma persona que responde por el
SG-SST. Por eso el rol de sistema `company_admin` recibe `sst.medical.read`.
Los roles del sistema no se editan desde la empresa. Si la gerencia debe quedar
separada del área SST, la empresa puede crear un rol administrador propio sin
`sst.medical.read` y asignar `sst_manager` solo a la persona responsable del
SG-SST. El administrador de sistema conserva el acceso por ser el propietario
de la cuenta.

## Qué cambia en la interfaz

### Tablero EMO

- Con `sst.medical.read` se mantiene el tablero completo: exámenes, alto riesgo,
  recomendaciones, custodia y acciones de gestión.
- Con `sst.medical.status` se muestra una sola pestaña de exámenes, sin las
  columnas **Concepto**, **Restricciones**, **Documentos** ni **Acciones**.
  Los filtros por concepto y el botón **Con restricciones** desaparecen.
- Con `sst.medical.self` el trabajador ve únicamente sus exámenes y sus PDF.
- El aviso **Acceso limitado al estado del examen** explica el alcance.

### Mi perfil del trabajador

La sección **Mis exámenes médicos** aparece en `/app/mi-perfil` cuando el
usuario tiene `sst.medical.self` y está vinculado a un colaborador. Muestra
fecha, concepto, próximo examen y los botones **Ver informe** y
**Ver recomendaciones**. El backend fuerza el filtro por `employee_id`.

### Módulos clínicos restringidos

Estas rutas exigen `sst.medical.read` además de `sst.read`:

- `/app/sst/salud/sve`
- `/app/sst/salud/reubicaciones`
- `/app/sst/salud/sociodemografico`

El enlace **SVE** y el estándar **3.1.6 Restricciones** se ocultan en el
Consolidado cuando el usuario no tiene el permiso.

## Descarga de PDF

`POST /v1/tenant/storage/download-url` ya no autoriza un PDF de EMO con
`sst.read` ni con `sst.manage`. La regla es:

```text
sst.medical.read
OR (sst.medical.self AND examen.employee_id = colaborador del usuario)
```

Si la ruta pertenece a un EMO y el usuario no cumple la regla, la respuesta es
**403** y no se genera una URL firmada. La URL firmada dura 15 minutos por
defecto.

La misma regla se aplica a:

- Evidencias de los estándares clínicos **3.1.1, 3.1.4, 3.1.5, 3.1.6 y 3.1.7**
  en `sst-evidence`.
- PDF de dosimetría.
- Documentos de estabilidad laboral.
- Documentos de cumplimiento de tipo `occupational_exam`, `recommendation`,
  `restriction` o `vaccine`.

Las evidencias clínicas se listan con `sst.medical.read`; para el resto de
roles se excluyen de la lista y del detalle del estándar.

## Auditoría de acceso

La tabla `sst.medical_access_log` registra:

- `list`: consulta de la lista con detalle clínico.
- `exam_detail`: consulta de recomendaciones o detalle asociado.
- `document`: descarga de un PDF de EMO.

Guarda empresa, usuario, membership, colaborador, examen, tipo de documento,
request id, metadatos mínimos y fecha. **No guarda el contenido clínico.**

La bitácora se escribe en la misma transacción que autorizó el acceso. Solo la
puede leer `sst.medical.read`; el trabajador no ve quién consultó su
expediente. En el tablero EMO aparece la sección desplegable **Auditoría de
acceso al detalle clínico** con los últimos 25 registros.

Endpoint:

```text
GET /v1/tenant/sst/medical-access-log?limit=100
```

## Endpoints afectados

| Endpoint | Regla |
|---|---|
| `GET /sst/occupational-exams` | Requiere `sst.read`; el servicio aplica full/self/status. |
| `GET /sst/occupational-recommendations` | Devuelve vacío para `status`; filtra al propio colaborador para `self`. |
| `POST/PATCH /sst/occupational-recommendations` | Requiere `sst.medical.read`. |
| `POST/PATCH /sst/occupational-exams` | `sst.manage` para programar; el detalle clínico exige `sst.medical.read`. |
| `GET /sst/medical-access-log` | Requiere `sst.medical.read`. |
| `POST /storage/download-url` | Regla de PDF descrita arriba. |

## Cómo ajustar los permisos

1. Entra a **Administración → Roles**.
2. Los roles del sistema se muestran como referencia y no se editan. Crea un
   rol personalizado si necesitas una combinación distinta.
3. En un rol editable, activa `sst.medical.read` solo para quien responde por el
   SG-SST.
4. Deja `sst.medical.status` en los roles de gerencia o talento humano que solo
   deben ver estado.
5. El rol de sistema `employee` conserva `sst.medical.self`.

Los cambios se reflejan sin cerrar sesión porque `/v1/auth/context` recalcula
los permisos desde la base de datos.

## Pruebas

- `backend/test/emo.test.ts`: redacción por nivel, filtros clínicos bloqueados y
  alcance self.
- `frontend/e2e/emo-privacy.spec.ts`: jefe de talento humano solo ve estado;
  trabajador ve su expediente y su PDF.
- Verificación manual: `POST /storage/download-url` con un PDF de EMO responde
  403 para `sst.medical.status` y 200 para `sst.medical.self` del propio
  trabajador.

## Límites conocidos

- La bitácora crece con cada consulta; falta una política de retención y
  exportación para auditoría externa.
- Los PDF se sirven con URL firmada temporal; no hay marca de agua por usuario.
- La descarga directa a tablas está revocada para `anon` y `authenticated`; el
  acceso pasa por la API.
- Falta una pantalla de administración específica para la bitácora; por ahora
  se consulta desde el tablero EMO y la API.

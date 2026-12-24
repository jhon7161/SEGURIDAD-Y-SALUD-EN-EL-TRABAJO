# Cursos de responsables y comités (1.2.3)

El estándar **1.2.3 — Responsables del SG-SST con curso de 50 horas** ya no se
diligencia desde una matriz vacía. La lista de personas se calcula con los datos
que la empresa ya tiene y cada persona carga su propio certificado.

## 1. Quién aparece en la lista

La lista se llena automáticamente con personas **activas** que cumplen alguno de
estos roles:

| Origen | Fuente |
| --- | --- |
| Responsable SST | Designación vigente del estándar **1.1.1** (`sst.responsibility_assignments`, audiencia `sst_responsible`). |
| COPASST | Integrantes activos del comité del año o del periodo vigente. |
| Comité de Convivencia | Integrantes activos del comité del año o del periodo vigente. |
| Gerencia | Responsabilidades activas con audiencia `manager`. |
| Responsable de estándar | Responsabilidades activas con audiencia `standard`. |
| Otra responsabilidad | Responsabilidades activas con audiencia `other`. |

La lista se deduplica por colaborador: una persona que está en COPASST, en
Convivencia y además es responsable de un estándar aparece **una sola vez** con
todos sus orígenes.

Los colaboradores retirados o inactivos no se piden. Si un comité conserva un
integrante retirado, ese registro sigue visible en el módulo de comités, pero no
se le exige un curso nuevo.

## 2. Quién carga y quién aprueba

1. La persona entra a **Mi capacitación** (`/app/mi-capacitacion`) desde su
   usuario de colaborador.
2. Carga el PDF del curso con fecha, vigencia, horas y número de certificado.
3. El certificado queda en estado **En revisión**.
4. El responsable SST lo revisa en el estándar **1.2.3** y pulsa **Aprobar** o
   **Rechazar**.
5. Si lo rechaza, puede escribir una nota. La persona ve el motivo y puede
   cargar un certificado corregido.
6. Al aprobarlo, el certificado queda como evidencia y la matriz se actualiza.

El responsable SST también puede cargar el certificado de otra persona desde su
perfil o desde el flujo de soportes, pero la vía normal es que cada persona suba
el suyo.

## 3. Estados

| Estado | Significado |
| --- | --- |
| Pendiente | La persona está en la lista y aún no ha cargado el certificado. |
| En revisión | La persona cargó el PDF y espera la revisión del SST. |
| Aprobado | El SST validó el certificado. |
| Rechazado | El SST devolvió el certificado con una nota para corregir. |

El certificado del responsable SST registrado en **1.1.1** se muestra como
**Aprobado** con origen “Registro 1.1.1”. No se duplica ni se inventa una
aprobación: es el mismo soporte que ya exige la designación.

## 4. Matriz del estándar

El estándar 1.2.3 tiene **una sola matriz**, con el diseño de revisión de
certificados y la aprobación SST integrada. La lista se llena automáticamente
con el responsable SST (1.1.1), los integrantes de COPASST y del Comité de
Convivencia y las demás responsabilidades. La tabla muestra:

- persona (nombre, documento y cargo) y origen;
- curso: fecha, horas, certificado y vigencia;
- certificado PDF en la columna **Certificado**;
- **Aprobación SST**: estado (Pendiente, En revisión, Aprobado, Rechazado);
- **Revisión SST**: revisado por, fecha de revisión, nota de revisión y, cuando
  el certificado está en revisión, las acciones **Aprobar / Rechazar**.

La matriz no guarda una copia separada de la lista: se alimenta de
`sst.course_evidences` y se actualiza al aprobar o rechazar. Ya no existe una
segunda matriz editable arriba.

## 5. Seguridad y privacidad

- `sst.course_evidences` guarda solo el certificado y su revisión.
- El colaborador puede leer y cargar únicamente su propio certificado.
- El responsable SST con `sst.read` o `sst.manage` puede ver la lista completa y
  aprobar o rechazar.
- El PDF se guarda en el bucket privado `sst-evidence`, bajo
  `<tenant>/courses/<employee_id>/`.
- La descarga del certificado se autoriza para la propia persona o para quien
  tenga permiso SST.

## 6. Endpoints

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/v1/tenant/sst/courses?year=2026` | Lista completa para SST. |
| GET | `/v1/tenant/sst/courses/mine?year=2026` | Cursos de la persona autenticada. |
| POST | `/v1/tenant/sst/courses/mine/evidence` | Registra el certificado propio. |
| POST | `/v1/tenant/sst/courses/evidence` | Registra el certificado de otra persona (SST). |
| POST | `/v1/tenant/sst/courses/:id/review` | Aprueba o rechaza un certificado. |

La carga del PDF usa `POST /v1/tenant/storage/upload-url` con el propósito
`course_evidence`.

## 7. Archivos

- `supabase/migrations/20261201000100_sst_course_evidences.sql`
- `backend/src/modules/tenant/sst/course-service.ts`
- `backend/src/modules/tenant/sst/course-schemas.ts`
- `backend/src/routes/tenant/sst-courses.ts`
- `frontend/src/features/tenant/sst/components/Standard123.tsx`
- `frontend/src/features/tenant/TenantMyCoursesPage.tsx`
- `frontend/src/features/tenant/sst/StandardRecordStatus.tsx`

## 8. Pruebas

```powershell
cd frontend
npx playwright test e2e/sst-courses.spec.ts --reporter=list
```

La prueba verifica que:

- la lista de 1.2.3 se llena con el responsable SST, los comités y las
  responsabilidades;
- el paso **Responsable definido** aparece como automático y completado;
- la revisión de certificados está disponible;
- el colaborador ve su curso en **Mi capacitación**.

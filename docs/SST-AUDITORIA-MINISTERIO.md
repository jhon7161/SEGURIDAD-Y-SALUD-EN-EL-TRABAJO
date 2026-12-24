# Auditoría del Ministerio del Trabajo

Este documento describe el perfil de auditor del Ministerio del Trabajo, sus
permisos, el flujo de evaluación por estándar y la guía de implementación que se
muestra en cada componente.

## 1. Perfil y permisos

El perfil usa el rol de sistema `auditor`, ahora llamado **Auditor del Ministerio
del Trabajo**. Es un rol de alcance de empresa y solo lo puede asignar el
superadministrador de la plataforma.

| Permiso | Para qué sirve |
|---|---|
| `sst.read` | Consultar el workspace, la evidencia firmada, la autoevaluación y el paquete Ministerio. |
| `sst.audit` | Registrar, actualizar y cerrar sus propias evaluaciones y recomendaciones. |
| `audit.read` | Consultar la bitácora de auditoría. |

El perfil **no** tiene `sst.manage`, por lo que no puede guardar registros,
cambiar evidencias, modificar responsables ni alterar la autoevaluación de la
empresa. La empresa tampoco puede modificar las evaluaciones del auditor: solo
las lee.

Las evaluaciones viven en `sst.standard_audits` con empresa, estándar, año,
auditor, entidad, fecha, resultado, severidad, hallazgos, recomendación, fecha
compromiso y estado (`issued` o `closed`). La tabla tiene RLS y bitácora de
cambios.

## 2. Cómo crear un auditor

### Desde la plataforma

1. Entrar como superadministrador.
2. Abrir **Empresas** y elegir la empresa que será auditada.
3. Abrir **Admins** y bajar a **Auditores del Ministerio del Trabajo**.
4. Crear la cuenta con nombre, correo y contraseña inicial.
5. Entregar las credenciales al funcionario del Ministerio.

La empresa no puede crear ni asignarse este rol desde **Usuarios**.

### Cuenta demo

La empresa `demo-integral` tiene una cuenta de auditor creada:

- Correo: `auditor.ministerio@demo-integral.com`
- Contraseña: ver `backend/.local/demo-auditor-password.txt`
- Rol: **Auditor del Ministerio del Trabajo**

## 3. Flujo de auditoría

1. El auditor inicia sesión y ve una navegación enfocada en **Auditoría
   Ministerio**.
2. Entra a `/app/sst/cumplimiento/auditoria` y revisa el resumen: estándares evaluados,
   conformes, no conformes y recomendaciones abiertas.
3. Abre un estándar en `/app/sst/cumplimiento/estandares/:code?tab=auditoria`.
4. Revisa la guía, el criterio, la evidencia firmada y el historial.
5. Registra resultado, severidad, hallazgos, recomendación y fecha compromiso.
6. La empresa consulta la evaluación en el panel y en el componente; no puede
   editarla.
7. El auditor puede cerrar su recomendación cuando la empresa demuestre el
   cierre. La evaluación original permanece en el historial.
8. El paquete Ministerio incluye las evaluaciones y recomendaciones.

## 4. Guía clara por estándar

Cada componente abre en la pestaña **Registro y evidencias**; la pestaña
**Guía** contiene:

- propósito del estándar;
- criterio de verificación;
- ruta de implementación paso a paso;
- evidencia mínima que debe existir;
- responsable sugerido y frecuencia;
- campos obligatorios del componente;
- errores frecuentes;
- preguntas que hará el auditor.

La guía se genera para los 60 estándares en
`frontend/src/features/tenant/sst/standardGuidance.generated.ts` y se valida en
la prueba de cobertura. Es una guía práctica: debe adaptarse a la actividad
económica, el riesgo, el tamaño de la empresa y la normativa vigente.

En **1.1.6** y **1.1.8**, la pestaña **Registro y evidencias** muestra la ficha
de **conformación y elecciones** del comité: periodo, estado, fecha de la
próxima elección, ruta de postulación/votación/escrutinio, origen de cada
integrante y actas. La ficha está pensada para que el auditor entienda cómo se
conformó el comité sin reconstruir el proceso. Ver
`docs/SST-COMITES-ELECCIONES.md`.

La ruta general del SG-SST que se muestra en el panel de auditoría es:

1. Compromiso y responsable.
2. Diagnóstico y plan.
3. Implementación.
4. Verificación.
5. Mejora.

## 5. Pestañas del componente

Cada estándar quedó organizado para evitar información amontonada:

| Pestaña | Contenido |
|---|---|
| Registro y evidencias | Formulario específico, evidencia firmada y ajuste manual. En 1.1.5 se listan los trabajadores activos para marcar alto riesgo, pensión especial y mediciones. |
| Guía | Propósito, pasos, evidencia, responsable, errores y preguntas de auditoría. |
| Historial | Trazabilidad de cambios del registro. |
| Auditoría | Evaluaciones del Ministerio, hallazgos y recomendaciones. |
| Paquete Ministerio | Vista imprimible con criterio, responsable, evidencias, fechas, auditorías y trazabilidad. |

## 6. API

| Método | Ruta | Permiso |
|---|---|---|
| GET | `/v1/tenant/sst/audits/overview?year=2026` | `sst.read` |
| GET | `/v1/tenant/sst/audits?year=2026&standard_code=1.1.2` | `sst.read` |
| POST | `/v1/tenant/sst/audits` | `sst.audit` |
| PATCH | `/v1/tenant/sst/audits/:id` | `sst.audit` |
| GET | `/v1/tenant/sst/standards/:code/workspace?year=2026` | `sst.read` |
| GET | `/v1/tenant/sst/standards/:code/ministry-package?year=2026` | `sst.read` |
| POST | `/v1/platform/tenants/:id/auditors` | superadministrador |
| GET | `/v1/platform/tenants/:id/auditors` | superadministrador |

## 7. Pruebas

```powershell
cd backend
npm test
$env:RUN_DB_INTEGRATION='1'
npm run test:integration

cd ..\frontend
npm run test:standards
npx playwright test e2e/ministry-audit.spec.ts
npx playwright test
```

Resultados de la última ejecución:

- unitarias backend: **127/127**;
- integración backend: **124/124**;
- E2E completa + Axe: **94/94**;
- cobertura de guías y componentes: **60/60**;
- typecheck y build correctos.

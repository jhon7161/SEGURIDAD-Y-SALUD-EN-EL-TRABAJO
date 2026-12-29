# EPP desde el celular: app instalable y entregas

## Una sola ruta de entrega

El terminal de entrega vive en:

```text
/app/sst/operacion/entrega-epp
```

Es la única ruta del flujo. El botón **Entregar EPP** del consolidado y del
módulo EPP abre directamente esta pantalla. Ya no existen los enlaces
`?mode=remote` ni los botones separados **Terminal de entrega** y **Entrega para
aceptación**; si llega un enlace antiguo con `?mode=remote`, la URL se limpia y
se muestra el mismo terminal.

La pantalla usa un layout enfocado: oculta la barra lateral y los estándares
fijados para que en el celular se vea solo el terminal. El encabezado conserva
**Historial** (que abre la pestaña de entregas del módulo EPP) y **Volver**.

## App instalable (PWA)

El terminal se puede instalar como aplicación desde Chrome/Edge en Android,
Windows o macOS, y desde Safari en iPhone con **Compartir → Agregar a pantalla
de inicio**.

- `public/manifest.webmanifest` define el nombre **Entregar EPP**, el
  `start_url` en `/app/sst/operacion/entrega-epp` y los iconos de 192 y 512 px.
- `public/sw.js` es un service worker mínimo para que el navegador permita la
  instalación. No cachea respuestas: así nunca sirve una versión vieja de la
  SPA ni interfiere con las actualizaciones.
- `src/components/InstallAppButton.tsx` muestra **Instalar app** cuando el
  navegador dispara `beforeinstallprompt`.
- Al abrir la app instalada sin sesión, el guard de autenticación lleva al
  login y, después de entrar, vuelve directamente al terminal de EPP.

El ícono y el manifest están enlazados desde `index.html`.

## Flujo de entrega en tres pasos

1. **Trabajador:** búsqueda por nombre o documento. Al seleccionarlo se cargan
   EMO, restricciones, profesiograma y matriz de EPP del cargo.
2. **EPP y capacitación:** motivo, selección de EPP, cantidades o seriales,
   checklist de capacitación y autorización expresa de SST si el EMO no está
   vigente. El historial reciente queda plegado para no alargar la pantalla.
3. **Confirmar:** resumen de la entrega y elección de la firma:
   - **Firmar ahora en este teléfono:** el trabajador ingresa su correo o
     documento y su contraseña. El backend valida las credenciales y genera el
     comprobante con hash SHA-256.
   - **Aceptará desde su perfil:** la entrega queda `pendiente_aceptacion`,
     descuenta inventario y no genera comprobante hasta que el trabajador la
     acepte en **Mi perfil**.

La contraseña solo se usa para validar la firma; no inicia sesión ni queda en el
comprobante. La huella real requiere el SDK de un lector y una app nativa, por
eso el terminal web no muestra un botón de huella simulada.

## Datos obligatorios de la entrega

Antes de registrar, el terminal exige:

1. **Trabajador identificado** y con contexto SST cargado.
2. **Motivo de la entrega:** ingreso o vinculación, dotación periódica,
   reposición por desgaste, cambio por daño o pérdida, vencimiento u otro.
3. **Al menos un EPP seleccionado.** No se entrega automáticamente toda la
   matriz del cargo.
4. **Cantidad por EPP:** se propone la cantidad de la matriz y SST puede
   ajustarla sin superar el stock. Los EPP con serial se entregan de a una
   unidad y exigen seleccionar el serial.
5. **Checklist de capacitación:** uso, mantenimiento, limitaciones,
   almacenamiento y disposición final.
6. **EMO:** si no está vigente, se exige la autorización expresa de SST.

El motivo, las cantidades y el dispositivo quedan en la entrega, en el
comprobante y en el historial visible para SST y para el trabajador.

## Historial y EPP requerido por el cargo

El paso 2 muestra el historial reciente plegado y, en cada EPP de la matriz, la
última fecha de entrega. Así SST evita duplicar una entrega o pasar por alto un
elemento obligatorio del cargo.

El historial completo, con filtros por mes, año, área y cargo, sigue en
`/app/sst/operacion/epp?tab=deliveries`.

## Uniformes, devoluciones y paz y salvo SST

Los elementos del catálogo se pueden marcar como **Uniforme o dotación
retornable**. Esos EPP se controlan por cantidad entregada, devuelta y
pendiente.

En `/app/sst/operacion/epp?tab=returns`:

- se busca al colaborador, incluidos los ya desvinculados;
- se ven los uniformes entregados que aún no se han devuelto;
- se registra la devolución con fecha, cantidad, condición y observaciones;
- se consulta el historial de devoluciones;
- se genera el **paz y salvo SST** únicamente cuando el colaborador está
  desvinculado y no tiene uniformes pendientes.

El certificado queda guardado con número `PYS-AAAA-00001`, hash SHA-256 y HTML
imprimible. La ficha de egreso advierte si el colaborador tiene uniformes
pendientes para que el área de SST no omita la devolución.

Tablas: `sst.epp_returns`, `sst.epp_return_items` y `sst.sst_clearances`.
Migración: `supabase/migrations/20261206000600_sst_epp_returns_clearance.sql`.

## Rutas y permisos

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/v1/tenant/sst/epp/my-deliveries` | Entregas propias del trabajador autenticado |
| `POST` | `/v1/tenant/sst/epp/deliveries/:id/accept` | Aceptación desde el perfil; valida que la entrega sea del trabajador |

Ambas rutas usan `tenantSessionGuard()` y obtienen el colaborador desde
`actor.employeeId`. La base de datos refuerza la regla con las políticas
`epp_deliveries_self_accept`, `epp_receipts_self_insert` y las políticas de
lectura propias.

### Migraciones

- `20261206000200_sst_epp_async_acceptance.sql`: agrega
  `pendiente_aceptacion`, políticas de aceptación propia y la lectura de
  entregas/comprobantes del trabajador.
- `20261206000300_sst_epp_deliveries_updated_at.sql`: agrega `updated_at` a
  `sst.epp_deliveries` para los triggers de auditoría.

## Lista de tallas y dotación

La lista operativa de tallas quedó dentro de EPP, en
`/app/sst/operacion/epp?tab=sizes`, con pestaña **Lista de tallas y dotación**.
La ruta anterior `/app/tallas` redirige a esa pestaña y ya no aparece en el menú.
Permite buscar por nombre o documento y filtrar por sede, área, cargo y sexo;
también exporta el CSV para solicitudes de dotación, compras de EPP o uniformes.

El **Perfil sociodemográfico** conserva la captura de tallas del colaborador,
pero ya no muestra el acceso a la lista operativa: esa consulta vive en EPP.

## Entregas y filtros

El módulo `/app/sst/operacion/epp` tiene una pestaña **Entregas** con:

- búsqueda por trabajador, documento o comprobante;
- filtro por mes;
- filtro por año;
- filtro por área;
- filtro por cargo;
- filtro global por sede;
- 20 entregas visibles por defecto y **Ver todas** para mostrar el resto de la
  lista filtrada (la consulta trae hasta 200 entregas recientes);
- **Limpiar filtros**.

La tabla muestra comprobante, trabajador, área/cargo, fecha, ítems, forma de
aceptación y dispositivo. Al pulsar el nombre del trabajador se abre su perfil
en la sección **Historial de EPP**, filtrada para ese colaborador. Las entregas
remotas aparecen como **Pendiente de aceptación** y, una vez aceptadas, como
**Aceptada en perfil**.

El **Historial de EPP** del perfil lista, para cada comprobante, los EPP
entregados con su cantidad y serial, además de la fecha, el motivo, la forma de
aceptación y el estado.

## Inspecciones

La pestaña **EPP especiales** concentra las inspecciones y las evidencias del
EPP. Al pulsar **Inspección a EPP** —o el nombre del EPP en la tabla— se abre el
historial de inspecciones filtrado únicamente por ese serial, con sus datos,
evidencias y el formulario para registrar una nueva inspección. El formulario
también funciona en pantalla completa desde el celular.

## Archivos

- `frontend/src/features/tenant/TenantEppDeliveryPage.tsx`
- `frontend/src/features/tenant/TenantEppPage.tsx`
- `frontend/src/features/tenant/EmployeeSizesList.tsx`
- `frontend/src/App.tsx` redirige `/app/tallas` a `/app/sst/operacion/epp?tab=sizes`.
- `frontend/src/components/InstallAppButton.tsx`
- `frontend/public/manifest.webmanifest`
- `frontend/public/sw.js`
- `frontend/public/icons/`
- `frontend/src/features/tenant/EmployeeEppAcceptanceSection.tsx`
- `frontend/src/features/tenant/EmployeeProfileView.tsx`
- `frontend/src/features/tenant/sst/components/Standard425.tsx`
- `frontend/src/features/tenant/sst/components/Standard426.tsx`
- `backend/src/modules/tenant/epp/service.ts`
- `backend/src/routes/tenant/epp.ts`

## Prueba

```powershell
cd frontend
npx playwright test e2e/sst-epp-acceptance.spec.ts
```

La prueba de integración de base de datos cubre el ciclo remoto completo y la
devolución de uniformes con paz y salvo:

```powershell
cd backend
$env:RUN_DB_INTEGRATION='1'
npx vitest run test/integration/sst-flow.test.ts test/integration/api-epp-returns.test.ts --testTimeout=60000
```

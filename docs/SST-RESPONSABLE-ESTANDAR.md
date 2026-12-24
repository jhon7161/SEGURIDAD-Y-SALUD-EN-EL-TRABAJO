# Responsable por estándar

Cada estándar conserva un responsable porque el auditor, el Ministerio o el
propio equipo necesita saber **quién responde por ese estándar en concreto**. No
todos los estándares tienen el mismo dueño: política, EMO, EPP, mantenimiento,
contratistas o comités pueden tener responsables diferentes.

Para evitar que el coordinador SST tenga que seleccionarse a sí mismo en los 60
estándares, la plataforma aplica un **responsable por defecto** tomado de la
designación vigente del SG-SST (estándar **1.1.1**).

## Comportamiento

1. Si el estándar no tiene responsable propio y existe un responsable vigente
   del SG-SST, el formulario lo muestra automáticamente.
2. El campo indica: **“Asignado por defecto desde el responsable vigente del
   SG-SST (1.1.1)”**.
3. El valor por defecto **no marca cambios pendientes** ni activa la barra de
   “cambios sin guardar”.
4. Al guardar cualquier avance, el responsable por defecto queda persistido en
   el registro del estándar junto con su nombre.
5. El usuario puede pulsar **Cambiar** y seleccionar otra persona o área.
6. Si el usuario limpia o cambia el responsable, la plataforma respeta esa
   decisión y no vuelve a aplicar el valor por defecto sobre ese formulario.
7. Si el responsable global cambia en 1.1.1, los estándares que aún no tienen
   un responsable propio toman el nuevo valor. Los estándares con un responsable
   explícito conservan el suyo.
8. La barra de cinco pasos del estándar marca **Responsable definido** como
   completado en cuanto existe la designación vigente de 1.1.1, sin esperar a
   que el usuario guarde el estándar. El paso se identifica como
   **“Responsable definido · automático”**.

## Por qué se sigue mostrando

- **Trazabilidad:** el acta, el paquete Ministerio y el historial deben indicar
  quién era el responsable de cada estándar.
- **Delegación:** el coordinador SST puede delegar un estándar en Talento
  Humano, Mantenimiento, COPASST o un jefe de área.
- **Auditoría:** el auditor puede preguntar por el dueño de un estándar y no
  solo por el responsable global del sistema.
- **Continuidad:** si cambia el coordinador, los estándares con dueño explícito
  no cambian silenciosamente.

## Implementación

- `frontend/src/features/tenant/sst/useStandardRecordForm.ts`: consulta el
  responsable vigente, aplica el valor por defecto, calcula si es “por defecto”
  y lo persiste al guardar sin marcar el formulario como sucio.
- `frontend/src/features/tenant/sst/StandardRecordMeta.tsx`: muestra el nombre y
  la nota de origen.
- `frontend/src/features/tenant/sst/StandardResponsiblePicker.tsx`: presenta el
  responsable seleccionado y la acción **Cambiar**.

## Pruebas

```powershell
cd frontend
npx playwright test e2e/sst-route.spec.ts -g "responsable del SG-SST"
```

La prueba verifica que un estándar sin responsable propio muestre el responsable
vigente, que explique el origen por defecto, que ofrezca **Cambiar** y que no
aparezca como cambio sin guardar.

# Responsable por estándar

Cada estándar conserva un responsable porque el auditor, el Ministerio o el
propio equipo necesita saber **quién responde por ese estándar en concreto**. No
todos los estándares tienen el mismo dueño: política, EMO, EPP, mantenimiento,
contratistas o comités pueden tener responsables diferentes.

Para evitar que el coordinador SST tenga que seleccionarse a sí mismo en los 60
estándares, la plataforma aplica un **responsable por defecto** tomado de la
designación vigente del SG-SST (estándar **1.1.1**).

## Cómo se asigna

1. Registra la designación vigente en **1.1.1**. El formulario compartido
   consulta las designaciones de SST y toma la primera activa.
2. Cuando el registro carece de responsable, el formulario usa esa designación
   al guardar. Si coinciden los identificadores y falta el nombre en el
   registro, también lo completa.
3. En **Datos del estándar** se editan el resumen y la fecha de compromiso,
   según el componente. La designación se gestiona en 1.1.1. Esta sección
   no ofrece un selector individual.

## Trazabilidad

El guardado conserva los identificadores ya presentes salvo que reciba
valores explícitos. Si un registro trae solo el usuario o solo el empleado,
`useStandardRecordForm.ts` puede completar el otro dato con la designación
vigente. Antes de cambiar esa lógica hay que probar que ambos identificadores
corresponden a la misma persona.

## Código y prueba de interfaz

- `frontend/src/features/tenant/sst/components/Standard111Responsible.tsx` gestiona la designación.
- `frontend/src/features/tenant/sst/useStandardRecordForm.ts` prepara el guardado.
- `frontend/src/features/tenant/sst/StandardRecordMeta.tsx` presenta los datos comunes.
- `frontend/e2e/sst-route.spec.ts` comprueba que 2.9.1 muestra el resumen y la
  fecha sin solicitar otra designación ni indicar cambios pendientes al abrir.

En el entorno de pruebas configurado para Playwright se puede ejecutar

```powershell
cd frontend
npx playwright test e2e/sst-route.spec.ts -g "responsable del SG-SST"
```

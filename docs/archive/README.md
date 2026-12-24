# Documentos archivados

Esta carpeta conserva documentación histórica que ya no describe el código
vigente. No se debe usar como guía de implementación.

## `ui-v2/`

Documentación del intento de design system UI V2: componentes `Input`, `Select`,
`Card`, `Breadcrumb`, `Layout`, `FeatureFlagToggle`, tokens de tipografía,
espaciado y efectos, y el feature flag `UI_V2_*`.

Ese código se retiró el **2026-11-21** porque no estaba importado por ninguna
pantalla, rompía el build de producción y duplicaba estilos ya existentes. Se
conservaron únicamente `Button` y `Modal`, que sí se usan en la aplicación.

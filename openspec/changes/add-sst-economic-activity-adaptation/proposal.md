# Proposal

## Why

La SST actual solo conoce el nivel de riesgo I–V y el número de trabajadores. No sabe a qué se dedica la empresa, así que no puede explicar por qué aplican ciertos estándares, peligros, EPP, exámenes médicos o actividades críticas. El riesgo se digita a mano y la autoevaluación no se adapta a una empresa de salud, construcción, transporte, manufactura o servicios.

Colombia ya tiene una tabla oficial para esto: el **Decreto 768 de 2022** adopta la clasificación de actividades económicas del SGRL con **1.104 actividades**, código CIIU Rev. 4 A.C. de 7 dígitos y clase de riesgo I–V. La app debe usar esa tabla como fuente, no inventar reglas.

## What Changes

- **Catálogo oficial de actividades económicas.** Cargar las 21 secciones, 88 divisiones, 246 grupos, 503 clases CIIU y las 1.104 actividades del SGRL con su clase de riesgo, código de 7 dígitos, descripción y fuente normativa. Búsqueda por código o texto.
- **Actividad principal y secundarias por empresa.** Configurar la actividad principal (la del RUT), actividades secundarias y actividad por sede. La empresa puede tener clases de riesgo distintas por centro de trabajo.
- **Riesgo efectivo resuelto desde la actividad.** El riesgo de la empresa se deriva de la actividad principal; el de cada sede, de su actividad. Se permite ajuste manual con justificación y auditoría cuando la ARL o la empresa difieran.
- **Perfiles sectoriales configurables.** Cada sección o división CIIU tiene un perfil editable con peligros prioritarios, EPP sugerido, exámenes médicos, actividades críticas y estándares prioritarios. Los perfiles son sugerencias configurables, no obligaciones legales inventadas.
- **Set de estándares adaptado.** El set de 7, 21 o 60 estándares se recalcula con el riesgo efectivo, los trabajadores activos y las actividades críticas. La regla de forzar el set completo por actividad crítica es configurable y explica su motivo.
- **Resumen de adaptación SST.** Una vista muestra la actividad, el riesgo, el set aplicable, los peligros, EPP, EMO, actividades críticas y estándares prioritarios, con enlaces a los módulos existentes.
- **Conservación de la autoevaluación.** Los estándares, pesos, ciclos y evidencias existentes no se reinician. Al cambiar la actividad se refresca el perfil y se conservan los ítems históricos.
- **Pruebas de adaptación.** Empresas de salud, construcción, manufactura, transporte y servicios de oficina deben resolver riesgos, sets y sugerencias distintos sin duplicar lógica.

**Fuera de alcance:** afirmar que un perfil sectorial es una obligación legal; reemplazar la tabla oficial por una lista propia; integrar la API del Ministerio; calcular la cotización ARL (solo se expone la clase de riesgo para que nómina la use).

## Capabilities

### New Capabilities
- `sst/economic-activity-catalog`: catálogo oficial CIIU/SGRL, búsqueda, vigencia y resolución de clase de riesgo.
- `sst/activity-adaptation-profile`: perfiles sectoriales configurables con peligros, EPP, EMO, actividades críticas y estándares prioritarios.
- `sst/tenant-activity-settings`: actividad principal/secondary y por sede, riesgo efectivo, ajuste justificado y recálculo del set SST.

### Modified Capabilities
- Ninguna. El proyecto aún no tiene specs principales registradas.

## Impact

- **Base de datos:** nuevas tablas de catálogo CIIU/SGRL, perfiles sectoriales, configuración de actividad por empresa/sede y actividades críticas; funciones de resolución de riesgo y recálculo del perfil SST. Sin borrar tablas existentes.
- **Backend:** módulo `sst/economic-activity` con servicios, esquemas y rutas; extensión de `app.refresh_tenant_standards` y del trigger de perfil SST para usar el riesgo efectivo.
- **Frontend:** página `/app/sst/actividad-economica`, buscador de actividades, configuración por sede y resumen de adaptación; enlace desde la navegación SST y desde la autoevaluación.
- **Integraciones internas:** nómina usa el riesgo efectivo para ARL; autoevaluación usa el set recalculado; riesgos, EPP, EMO y higiene reciben perfiles sugeridos.
- **Datos:** seed idempotente del catálogo oficial y de perfiles base; backfill conservador para empresas existentes sin actividad (no se inventa una actividad).
- **Pruebas:** unitarias de resolución de riesgo/perfil; integración de actividad, aislamiento y recálculo; E2E de la página y accesibilidad.
- **Documentación:** README, `docs/SST-ACTIVIDAD-ECONOMICA.md` y actualización de pruebas no funcionales.

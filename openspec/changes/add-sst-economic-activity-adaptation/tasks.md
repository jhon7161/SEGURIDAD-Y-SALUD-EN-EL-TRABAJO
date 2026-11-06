# Tasks

## 1. Catálogo oficial y migración

- [x] 1.1 Generar el SQL del catálogo desde el Anexo I del Decreto 768 de 2022 y la estructura CIIU DANE 2022; verificar que el archivo generado contiene 1.104 actividades y que cada código de 7 dígitos es único.
- [x] 1.2 Crear la migración aditiva con `sst.ciiu_sections`, `sst.ciiu_divisions`, `sst.ciiu_classes` y `sst.sgrl_activities`, con llaves, checks e índices de búsqueda; verificar que aplica sin errores en la base de integración.
- [x] 1.3 Insertar secciones, divisiones, grupos y clases CIIU; verificar que las actividades referencian una clase existente y que la clase de riesgo coincide con el primer dígito del código.
- [x] 1.4 Insertar las 1.104 actividades con descripción, clase de riesgo, nivel I–V, sección, división y fuente; verificar conteos y una muestra de códigos de salud, construcción y manufactura.
- [x] 1.5 Agregar RLS de lectura para usuarios autenticados y escritura solo para administrador de plataforma; verificar que una empresa no puede modificar el catálogo.
- [x] 1.6 Agregar pruebas de integración del catálogo (búsqueda por código, por texto, filtro por riesgo, código inexistente y recarga idempotente); verificar que pasan.

## 2. Perfiles sectoriales y actividades críticas

- [x] 2.1 Crear `sst.critical_activity_catalog` y sembrar actividades críticas base (alturas, espacios confinados, radiaciones ionizantes, químicos, ruido, vibración, calor, biológico, eléctrico, conducción, minería subterránea y buceo); verificar códigos únicos y frecuencias configuradas.
- [x] 2.2 Crear `sst.activity_profiles`, `sst.activity_profile_rules`, `sst.activity_profile_hazards`, `sst.activity_profile_epp`, `sst.activity_profile_exams`, `sst.activity_profile_critical_activities` y `sst.activity_profile_standards`; verificar llaves foráneas y restricciones de unicidad.
- [x] 2.3 Sembrar 21 perfiles de sección con peligros, EPP, EMO, actividades críticas y estándares prioritarios usando los códigos existentes; verificar que cada referencia existe en su catálogo.
- [x] 2.4 Sembrar reglas de división para salud (86), construcción (41–43), minería (05–09), químicos (20), transporte (49), educación (85), alimentos (56), agricultura (01–03) y tecnología (62); verificar que la regla más específica gana.
- [x] 2.5 Implementar la función de resolución de perfil por actividad, clase, división y sección; verificar con una actividad de salud, una de construcción y una sin perfil específico.
- [x] 2.6 Agregar RLS y auditoría a perfiles y actividades críticas; verificar que solo plataforma edita perfiles y que la empresa solo registra sus actividades críticas.
- [x] 2.7 Agregar pruebas de integración de perfiles y del catálogo crítico; verificar que una referencia inválida se rechaza y que una sugerencia no crea entregas ni EMO.

## 3. Configuración por empresa y sede

- [x] 3.1 Crear `sst.tenant_activity_settings`, `sst.tenant_secondary_activities` y `sst.site_activity_settings`; verificar una actividad principal única, secundarias sin duplicados y una configuración por sede.
- [x] 3.2 Crear la tabla `sst.tenant_critical_activities` con vigencia, fuente, evidencia y borrado lógico; verificar que una actividad crítica activa no se duplica por empresa/sede.
- [x] 3.3 Implementar `app.resolve_tenant_effective_risk` con prioridad ajuste manual → actividad → riesgo heredado; verificar los tres casos con pruebas SQL.
- [x] 3.4 Implementar `app.recompute_tenant_profile` con set base, forzar 60 por actividad crítica y por sede IV–V, y justificación legible; verificar empresas de 5, 30 y 60 trabajadores con riesgos II, III y V.
- [x] 3.5 Reemplazar `app.on_tenant_profile_change` para usar el riesgo efectivo y proteger la recursión con `app.recomputing_profile`; verificar que cambiar trabajadores o riesgo no entra en bucle.
- [x] 3.6 Sincronizar `core.tenants.risk_level` con el riesgo efectivo usando `app.system_update`; verificar que plan y nómina ven el riesgo actualizado y que el cambio queda auditado.
- [x] 3.7 Backfill de empresas existentes: crear configuración sin actividad y `use_activity_risk = false`, sin cambiar su riesgo; verificar que las empresas actuales conservan su set.
- [x] 3.8 Agregar pruebas de integración de configuración, aislamiento por empresa, ajuste sin motivo, cambio de set y conservación de la autoevaluación; verificar que pasan.

## 4. Backend y API

- [x] 4.1 Crear el módulo `backend/src/modules/tenant/economic-activity/` con tipos, esquemas y servicio de catálogo, configuración y perfil resuelto; verificar typecheck.
- [x] 4.2 Implementar búsqueda paginada de actividades y detalle por código con filtros; verificar contrato HTTP y rendimiento con 1.104 filas.
- [x] 4.3 Implementar `GET/PUT /v1/tenant/sst/economic-activity` para actividad principal, secundarias, indicador de riesgo y ajuste; verificar códigos 200, 400, 403, 404 y 409.
- [x] 4.4 Implementar `PUT /v1/tenant/sst/economic-activity/sites/:siteId` y la validación de sede de la empresa; verificar aislamiento entre dos empresas.
- [x] 4.5 Implementar `GET /v1/tenant/sst/economic-activity/preview/:code` y `GET/POST/DELETE /v1/tenant/sst/critical-activities`; verificar contrato y permisos.
- [x] 4.6 Conectar el riesgo efectivo con el perfil SST y exponer en la respuesta actividad, riesgo, set, perfil, peligros, EPP, EMO, actividades críticas y estándares prioritarios; verificar una empresa de salud y una de oficina.
- [x] 4.7 Manejar el error de techo de plan al subir de riesgo o set; verificar que responde con conflicto y mensaje de actualización de plan, sin dejar datos parciales.
- [x] 4.8 Agregar pruebas unitarias de resolución de perfil/riesgo y de la respuesta de adaptación; verificar casos límite y referencias faltantes.
- [x] 4.9 Agregar pruebas de integración HTTP del módulo; verificar permisos, aislamiento y recálculo del set.

## 5. Frontend y autoevaluación

- [x] 5.1 Crear la página `/app/sst/actividad-economica` con buscador, filtros, actividad principal, secundarias y sedes; verificar typecheck y carga sin errores.
- [x] 5.2 Mostrar el resumen de adaptación con fuente oficial, riesgo efectivo, set, perfil, peligros, EPP, EMO, actividades críticas y estándares prioritarios; verificar que las sugerencias se distinguen de los datos oficiales.
- [x] 5.3 Agregar acciones para guardar actividad, ajustar riesgo con motivo, activar/desactivar el set completo por actividad crítica y registrar actividades críticas; verificar flujo completo en E2E.
- [x] 5.4 Agregar la tarjeta de contexto de actividad en `/app/sst/autoevaluacion` y el enlace a la configuración; verificar que el set y el riesgo mostrados coinciden con la API.
- [x] 5.5 Agregar tipos y hooks de API para catálogo, configuración, preview y actividades críticas; verificar typecheck del frontend.
- [x] 5.6 Agregar la navegación y la ruta protegida por `sst.read`/`sst.manage`; verificar que un usuario sin permiso no ve la página.
- [x] 5.7 Agregar pruebas E2E de una empresa de salud y una de oficina, incluida la búsqueda por código y el cambio de actividad; verificar que el set cambia y la autoevaluación conserva evidencias.
- [x] 5.8 Verificar accesibilidad WCAG AA de la página con Axe y corregir etiquetas, foco y contraste.

## 6. Demo, documentación e integración

- [x] 6.1 Sembrar en `demo-integral` la actividad 8610, el ajuste demo de riesgo V y las actividades críticas de una clínica; verificar que el perfil de salud y el set de 60 se muestran.
- [x] 6.2 Verificar que el seed demo es idempotente y no toca otras empresas; ejecutarlo dos veces y comprobar que no duplica configuración.
- [x] 6.3 Crear `docs/SST-ACTIVIDAD-ECONOMICA.md` con fuente oficial, modelo, resolución de riesgo, perfiles, API y ejemplos; verificar que los comandos y rutas documentados existen.
- [x] 6.4 Actualizar `README.md` y `docs/PRUEBAS-NO-FUNCIONALES.md` con la página, permisos, fuente y pruebas; verificar que las instrucciones funcionan.
- [x] 6.5 Ejecutar la suite unitaria, integración, E2E, typecheck y build; verificar que todo pasa y registrar los conteos.
- [x] 6.6 Revisar que ninguna empresa existente cambió de riesgo o set por el backfill y que `demo-integral` conserva su autoevaluación y evidencias.

## Workflow follow-up

- Archivar el change después de la revisión del responsable SST y de la ARL.
- Verificar que las specs principales quedaron actualizadas y que el catálogo puede recargarse con una nueva versión oficial.

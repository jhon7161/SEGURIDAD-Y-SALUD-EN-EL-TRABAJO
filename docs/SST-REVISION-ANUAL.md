# Normas y prevención por vigencia

Abrir SG-SST → Normas y prevención en `/app/sst?seccion=revision&year=2027`. Guardar primero el diseño anual. El permiso sst.read permite consultar. Las altas requieren sst.manage y empresa habilitada para escritura.

## Operación

1. En Matriz legal registrar una obligación por ficha. Identificar norma, artículo, enlace HTTPS, fechas de vigencia, cambio, procesos afectados, aplicabilidad justificada, códigos de estándares separados por coma, responsable, acción y plazo. Revisar fuentes oficiales y registrar decisiones con soporte. Un fin en blanco indica que no se ha registrado la fecha de fin. Para una derogatoria registrar el último día aplicable.
2. Si una norma cambia durante el año, registrar la revisión del requisito anterior y abrir una ficha para la obligación sucesora cuando corresponda. El historial conserva lo registrado, su autor y fecha. La última versión es la que aparece en el listado. Las referencias de consulta son orientativas. No hay rastreo automático del Diario Oficial ni cambios automáticos de puntaje. Los cambios en fórmulas, estándares o reglas de aplicabilidad requieren evaluación técnica y pruebas.
3. En Peligro propio registrar una exposición que no figure en el catálogo. Aparece en la matriz de esa empresa para todos los años. En Amenazas documentar la sede, vulnerabilidades de personas, recursos y procesos, respuesta y acciones. Es una valoración interna P × C en escala 1–5, complementaria al plan de emergencias.
4. En Riesgo residual seleccionar un control de una valoración existente. Registrar la nueva probabilidad y consecuencia. El servidor calcula el resultado, consulta las bandas de la empresa y conserva el riesgo inicial. Para verificar, exigir soporte y estado verificado o cerrado del control. La reducción de puntaje por sí sola no acredita eficacia. Usar referencias documentales sin información clínica.
5. En el cierre se protege la fila del ciclo, se preservan resultados por estándar y se trasladan brechas al plan siguiente, incluso cuando ya existe. Si el plan resultante supera 150 actividades o el siguiente año está cerrado, la transacción se revierte. Se trasladan obligaciones vigentes no derogadas, amenazas y riesgos residuales sin verificar. Reprogramar cada registro trasladado y validar su pertinencia. No se heredan verificaciones ni soportes de la ficha. Los controles y la matriz operativa siguen siendo registros vivos. Los cierres anteriores a la migración carecen de la nueva captura por estándar.

## Despliegue

Aplicar primero en una copia de pruebas las migraciones del repositorio, en orden, incluidas 20261223000100_sst_ecosystem.sql, 20261224000100_sst_peligros.sql y 20261224164301_sst_revision_anual.sql. Desplegar la API antes del frontend. Antes de aplicar la migración de revisión, comprobar si la versión `20261224164301` ya figura en el historial de Supabase. Si existe, omitirla. Antes de producción validar políticas RLS reales, accesos por sede, cierre simultáneo, conservación de registros y restauración desde copia de seguridad. No borrar la tabla de revisiones para revertir el frontend.

## Comprobaciones

- Desde backend, ejecutar `npx vitest run test/annual-reviews.test.ts test/sst-ecosystem.test.ts` y `npm run typecheck`. Desde frontend, ejecutar `npm run build`.
- Prueba aislada opcional desde la raíz en un entorno desechable con Node 24. Instalar `npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4` y ejecutar `node backend/test/annual-isolation.mjs`. Utiliza tablas mínimas y funciones de permisos simuladas. No accede a Supabase.
- Con dos empresas de prueba, agregar un peligro propio y una ficha en A. Comprobar que B no los ve. Probar dos editores sobre la misma revisión y confirmar conflicto HTTP 409 en el segundo. Cerrar con un plan siguiente ya preparado. Comprobar conservación de actividades manuales y traslado sin verificación. Verificar que ninguna modificación del catálogo altere el resultado anual cerrado.

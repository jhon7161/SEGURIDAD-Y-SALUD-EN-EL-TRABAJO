# Normas y prevención por vigencia

Abrir SG-SST → Normas y prevención en `/app/sst?seccion=revision&year=2027`. Guardar primero el diseño anual. El permiso sst.read permite consultar. Las altas requieren sst.manage y empresa habilitada para escritura.

## Operación

1. En Matriz legal registrar una obligación por ficha. Identificar norma, artículo, enlace HTTPS, fechas de vigencia, cambio, procesos afectados, aplicabilidad justificada, estándares del perfil elegidos en el selector, responsable, acción y plazo. Revisar fuentes oficiales y registrar decisiones con soporte. Un fin en blanco indica que no se ha registrado la fecha de fin. Para una derogatoria registrar el último día aplicable.
2. Si una norma cambia durante el año, registrar la revisión del requisito anterior y abrir una ficha para la obligación sucesora cuando corresponda. El historial conserva lo registrado, su autor y fecha. La última versión es la que aparece en el listado. Las referencias de consulta son orientativas. No hay rastreo automático del Diario Oficial ni cambios automáticos de puntaje. Los cambios en fórmulas, estándares o reglas de aplicabilidad requieren evaluación técnica y pruebas.
3. En Peligro propio registrar una exposición que no figure en el catálogo. Aparece en la matriz de esa empresa para todos los años. En Amenazas documentar la sede, vulnerabilidades de personas, recursos y procesos, respuesta y acciones. Es una valoración interna P × C en escala 1–5, complementaria al plan de emergencias.
4. En Riesgo residual seleccionar un control de una valoración existente. Registrar la nueva probabilidad y consecuencia. El servidor calcula el resultado, consulta las bandas de la empresa y conserva el riesgo inicial. Para verificar, exigir soporte, estado verificado o cerrado y fecha de verificación del control a más tardar al final del año elegido. La reducción de puntaje por sí sola no acredita eficacia. Usar referencias documentales sin información clínica.
5. En el cierre se protege la fila del ciclo, se preservan resultados por estándar y se trasladan brechas al plan siguiente, incluso cuando ya existe. Si el plan resultante supera 150 actividades o el siguiente año está cerrado, la transacción se revierte. Se trasladan obligaciones vigentes no derogadas, amenazas y riesgos residuales sin verificar. Reprogramar cada registro trasladado y validar su pertinencia. No se heredan verificaciones ni soportes de la ficha. Los controles y la matriz operativa siguen siendo registros vivos. Los cierres anteriores a la migración carecen de la nueva captura por estándar.

## Conexiones entre el ciclo y las obligaciones

En **Normas y prevención → Matriz legal**, usar **Crear desde el catálogo** para buscar por norma, asunto o artículo. Confirmar la fuente, las fechas, el responsable y el impacto. El catálogo de referencia se comparte con el registro 2.7.1. Las revisiones anuales tienen su propio historial. Iniciar una revisión desde el catálogo no cambia las filas del registro 2.7.1 ni la autoevaluación.

Usar **Estándares → Conexiones** para consultar el módulo operativo y las obligaciones vinculadas. Una obligación vinculada a varios códigos aparece en cada ficha y cuenta una sola vez en las alertas anuales. El estándar 2.7.1 muestra todas las obligaciones, 5.1.1 incluye amenazas y 4.2.1 y 4.2.2 incluyen riesgo residual. Desde el ciclo, abrir **Revisar pendientes** para filtrar las fichas sin verificar. Una ficha trasladada sin plazo queda pendiente hasta reprogramarla.

La API valida los códigos con el conjunto de 7, 21 o 60 definido en el ciclo. Al cambiar de perfil se conserva el historial y se identifican los códigos anteriores fuera del perfil. Para agregar un código nuevo, revisar el catálogo, la regla de aplicabilidad y el destino en `backend/src/modules/tenant/sst/standard-trace.ts`. Un destino orienta la navegación. Algunos módulos muestran datos operativos actuales aunque el enlace incluya el año.

## Atribución al año

- En Planes y mejora prevalece el año explícito del registro. En su ausencia se usa la fecha objetivo, luego la de inicio y finalmente la de creación en Colombia. Un soporte en blanco no acredita la actividad.
- Las entregas de EPP se asignan por la fecha de entrega en Colombia. Los peligros se agrupan según la fecha de evaluación. La cobertura automática requiere un control verificado en el año por cada valoración activa o revisada. La ejecución en curso solo indica avance.
- El cierre de un control conserva su fecha de verificación previa. Reabrirlo elimina esa fecha. Los controles históricos sin fecha necesitan revisión antes de poder usarse como verificados. La actualización no asigna fechas retroactivas.

## Despliegue

Aplicar primero en una copia de pruebas las migraciones del repositorio, en orden, incluidas 20261223000100_sst_ecosystem.sql, 20261224000100_sst_peligros.sql y 20261224164301_sst_revision_anual.sql. Desplegar la API antes del frontend. Antes de aplicar la migración de revisión, comprobar si la versión `20261224164301` ya figura en el historial de Supabase. Si existe, omitirla. Antes de producción validar políticas RLS reales, accesos por sede, cierre simultáneo, conservación de registros y restauración desde copia de seguridad. No borrar la tabla de revisiones para revertir el frontend.

## Comprobaciones

- Desde backend, ejecutar `npx vitest run test/annual-reviews.test.ts test/sst-ecosystem.test.ts test/standard-trace.test.ts` y `npm run typecheck`. Desde frontend, ejecutar `npm run build`.
- Prueba aislada opcional desde la raíz en un entorno desechable con Node 24. Instalar `npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4` y ejecutar `node backend/test/annual-isolation.mjs`. Utiliza tablas mínimas y funciones de permisos simuladas. No accede a Supabase.
- Con dos empresas de prueba, agregar un peligro propio y una ficha en A. Comprobar que B no los ve. Probar dos editores sobre la misma revisión y confirmar conflicto HTTP 409 en el segundo. Cerrar con un plan siguiente ya preparado. Comprobar conservación de actividades manuales y traslado sin verificación. Verificar que ninguna modificación del catálogo altere el resultado anual cerrado.

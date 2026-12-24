# Tasks

> Estado 2026-11-21: 59/60 tareas completadas. La única pendiente (7.2) es
> ampliar el seed demo a seis trabajadores por actividad crítica; no afecta la
> funcionalidad del SG-SST.

## 1. Base de datos y definiciones de estándar

- [x] 1.1 Crear migración aditiva para `sst.standard_workspace_definitions`, columnas de ajuste manual en `sst.self_assessment_items`, vigencia y documentos en `sst.responsibility_assignments`, tablas de recursos, proyección EPP, alto riesgo y mediciones especiales; verificar que la migración aplica sin errores en la base de integración.
- [x] 1.2 Sembrar las 60 definiciones de espacio de trabajo con código, `component_key`, tipo de evidencia, ruta, regla automática, campos obligatorios y fase; verificar que el conteo coincide con `sst.standards_catalog` y que cada código tiene un `component_key` único.
- [x] 1.3 Agregar índices, restricciones y políticas RLS para las tablas nuevas, incluido el índice único de un responsable vigente por empresa; verificar aislamiento entre dos empresas en pruebas.
- [x] 1.4 Agregar triggers de auditoría para cambios de responsable, ajustes manuales y aprobación de proyección EPP; verificar que cada cambio deja registro con usuario y fecha.
- [x] 1.5 Backfill de la designación 1.1.1 vigente y de los registros legados 1.1.3; verificar que no se pierde evidencia y que solo queda un responsable activo por empresa.

## 2. Responsable del SG-SST (1.1.1)

- [x] 2.1 Implementar el servicio de responsable vigente, cambio con causa e historial; verificar creación, cambio por renuncia, cambio por terminación y consulta de historial con pruebas de integración.
- [x] 2.2 Implementar esquemas y rutas `GET/POST/PATCH /v1/tenant/sst/responsible` y `GET /v1/tenant/sst/responsible/history`; verificar respuestas 200, 201, 400 y 409.
- [x] 2.3 Validar PDF del acto de designación, licencia SST y certificado de 50 horas, incluidas fechas de vencimiento; verificar rechazo cuando falta un soporte y alerta cuando está vencido.
- [x] 2.4 Actualizar la regla automática `responsibility_sst` para derivar `compliant`, `partial` o `non_compliant` desde la designación y sus documentos; verificar los tres estados con datos de prueba.
- [x] 2.5 Documentar el flujo de cambio y el historial en README y docs; verificar que los pasos documentados coinciden con las rutas y permisos implementados.

## 3. Asignación de recursos y proyección de EPP (1.1.3)

- [x] 3.1 Implementar el CRUD manual de rubros con categoría, aprobado, ejecutado, comprometido, responsable, fechas y evidencia; verificar creación, edición, saldo y rechazo de valores negativos.
- [x] 3.2 Implementar la proyección de EPP desde trabajadores activos, matriz por cargo/área, frecuencia de reposición, costo unitario e inflación; verificar el desglose y el total con un fixture de dos cargos.
- [x] 3.3 Implementar la aprobación de la proyección y la creación o actualización del rubro EPP en `resource_allocations`; verificar que no se duplica el rubro al aprobar dos veces.
- [x] 3.4 Implementar esquemas y rutas de recursos y proyección EPP; verificar el contrato HTTP y los permisos `sst.read`/`sst.manage`.
- [x] 3.5 Actualizar la regla automática 1.1.3 para exigir presupuesto aprobado y evidencia vigente; verificar `compliant`, `partial` y `non_compliant`.
- [x] 3.6 Documentar categorías, registro manual, proyección y aprobación; verificar que la documentación incluye un ejemplo numérico reproducible.

## 4. Trabajadores de alto riesgo y mediciones (1.1.5)

- [x] 4.1 Implementar el catálogo configurable de actividades críticas con tipo de medición, frecuencia, límite y unidad; verificar alta, edición y desactivación.
- [x] 4.2 Implementar la sincronización de candidatos desde riesgos IV–V y la inclusión manual de actividades críticas, con vigencia e historial; verificar que un trabajador no se duplica y que el fin de exposición conserva el registro.
- [x] 4.3 Implementar filtros por riesgo, actividad, área, cargo, sede y estado; verificar combinaciones y conteos con datos de prueba.
- [x] 4.4 Implementar mediciones especiales con fecha, próxima fecha, proveedor, resultado, concepto y soporte; verificar dosimetría mensual y una medición no radiológica.
- [x] 4.5 Unificar dosimetría existente y mediciones especiales en la vista de estado; verificar que una medición vencida o fuera de límite genera alerta y afecta el estado.
- [x] 4.6 Implementar el registro de pensión especial y su soporte; verificar que el trabajador aparece con la marca y el documento.
- [x] 4.7 Implementar esquemas, rutas, permisos y documentación del módulo; verificar contrato HTTP y aislamiento por empresa.

## 5. Marco de autoevaluación y paquete Ministerio

- [x] 5.1 Extender la respuesta de autoevaluación con estado derivado, resumen de evidencia, ajuste manual y acción del módulo; verificar que la UI no depende de un selector genérico.
- [x] 5.2 Implementar el endpoint de ajuste manual con justificación, permiso y auditoría; verificar rechazo sin justificación y conservación en el recálculo.
- [x] 5.3 Implementar el paquete de evidencia por estándar en JSON y vista HTML imprimible; verificar que incluye código, criterio, responsable, evidencias, fechas y advertencias.
- [x] 5.4 Conectar las reglas automáticas y el `component_key` al registro maestro de espacios de trabajo y cubrir los 60 códigos; verificar que ningún estándar queda sin definición, sin componente ni sin estado.
- [x] 5.5 Documentar el flujo de autoevaluación, ajuste manual y paquete Ministerio; verificar que la documentación refleja el comportamiento implementado.

## 6. Frontend de módulos y autoevaluación

- [x] 6.1 Rediseñar `/app/sst/autoevaluacion` para renderizar el componente dedicado de cada código, sin el selector genérico de resultado; verificar con E2E y Axe.
- [x] 6.2 Crear el componente `Standard111Responsible` con tarjeta vigente, PDFs, cambio con causa e historial; verificar flujo completo en E2E.
- [x] 6.3 Crear el componente `Standard113Resources` con registro manual, ejecución, alertas y proyección EPP; verificar flujo completo en E2E.
- [x] 6.4 Crear el componente `Standard115HighRisk` con filtros, lista, mediciones, vencimientos y pensión especial; verificar flujo completo en E2E.
- [x] 6.5 Crear el registro `standardComponents` con las 3 entradas de fase 1 y el resolvedor por `component_key`, con carga diferida y sin fallback editable; verificar que un código faltante bloquea la evaluación.
- [x] 6.6 Crear los 17 componentes dedicados de fase 2 para 1.1.2, 1.1.4, 1.1.6, 1.1.8, 1.2.2, 2.1.1, 3.1.1, 3.1.2, 3.1.3, 3.1.4, 3.1.5, 3.1.6, 4.1.1, 4.1.2, 4.1.4, 4.2.1 y 4.2.6; verificar que cada código renderiza su propio componente.
- [x] 6.7 Crear los 38 componentes dedicados de fase 3 para 1.1.7, 1.2.1, 1.2.3, 2.2.1, 2.3.1, 2.4.1, 2.5.1, 2.6.1, 2.7.1, 2.8.1, 2.9.1, 2.10.1, 2.11.1, 3.1.7, 3.1.8, 3.1.9, 3.2.1, 3.2.2, 3.2.3, 3.3.1, 3.3.2, 3.3.3, 3.3.4, 3.3.5, 3.3.6, 4.2.3, 4.2.4, 4.2.5, 5.1.1, 5.1.2, 6.1.1, 6.1.2, 6.1.3, 6.1.4, 7.1.1, 7.1.2, 7.1.3 y 7.1.4; verificar que cada código renderiza su propio componente.
- [x] 6.8 Crear los 2 componentes dedicados de fase 4 para 4.1.3 y 4.2.2; verificar que cada código renderiza su propio componente.
- [x] 6.9 Crear la vista de paquete Ministerio compartida, sin convertirla en formulario genérico, y enlazarla desde cada componente; verificar impresión y advertencias por evidencia faltante.
- [x] 6.10 Agregar tipos y hooks de API para los nuevos módulos y verificar typecheck del frontend.
- [x] 6.11 Verificar accesibilidad WCAG AA de las nuevas vistas con Axe y corregir etiquetas, foco y contraste.
- [x] 6.12 Agregar la prueba de cobertura 1:1 entre los 60 códigos y `standardComponents`; verificar que falla si falta un componente o si existe un fallback genérico.

## 7. Datos demo

- [x] 7.1 Sembrar en `demo-integral` actividades críticas de radiaciones ionizantes, alturas, espacios confinados, químicos y ruido; verificar que aparecen en el catálogo.
- [ ] 7.2 Sembrar al menos seis trabajadores de alto riesgo por riesgo IV–V y por actividad crítica; verificar los filtros y los conteos en la lista demo.
- [x] 7.3 Sembrar tres meses de dosimetría mensual, una medición no radiológica, un responsable con historial y un presupuesto con proyección EPP; verificar que la liquidación del estándar 1.1.5 y el paquete Ministerio muestran los datos.
- [x] 7.4 Verificar que el seed es idempotente y está aislado por slug; ejecutarlo dos veces y comprobar que no duplica registros en otras empresas.

## 8. Integración y cierre

- [x] 8.1 Ejecutar la suite de integración del backend y verificar que los módulos nuevos, el aislamiento por empresa y la autoevaluación pasan completos.
- [x] 8.2 Ejecutar las pruebas unitarias de proyección EPP, derivación de estado y validaciones documentales; verificar que cubren los casos límite.
- [x] 8.3 Ejecutar la suite E2E completa y Axe; verificar los flujos de responsable, recursos, alto riesgo, autoevaluación y paquete Ministerio.
- [x] 8.4 Ejecutar typecheck y build de backend y frontend; verificar que no hay errores.
- [x] 8.5 Actualizar README y `docs/PRUEBAS-NO-FUNCIONALES.md` con rutas, permisos, datos demo y mapa de fases; verificar que los comandos documentados funcionan.
- [x] 8.6 Revisar que 1.1.1, 1.1.3 y 1.1.5 tengan componentes independientes, que los 60 estándares tengan un componente dedicado y que no quede un selector o formulario genérico como evaluación principal.

## 9. Auditoría del Ministerio y guías

- [x] 9.1 Crear el permiso `sst.audit` y la tabla `sst.standard_audits` con RLS, índices y bitácora; verificar que la empresa lee y solo el auditor escribe.
- [x] 9.2 Implementar el perfil `auditor` como “Auditor del Ministerio del Trabajo”, asignable solo por el superadministrador desde la plataforma.
- [x] 9.3 Implementar el panel `/app/sst/auditoria` con resumen, filtros, evaluaciones y recomendaciones.
- [x] 9.4 Implementar la evaluación por estándar con resultado, severidad, hallazgos, recomendación, fecha compromiso y cierre.
- [x] 9.5 Incluir las evaluaciones del auditor en el workspace y en el paquete Ministerio.
- [x] 9.6 Generar la guía de implementación de los 60 estándares con propósito, pasos, evidencia, responsable, frecuencia, errores y preguntas de auditoría.
- [x] 9.7 Reorganizar el componente en pestañas Guía, Registro y evidencias, Historial, Auditoría y Paquete Ministerio.
- [x] 9.8 Crear la cuenta demo del auditor y documentar credenciales y flujo en `docs/SST-AUDITORIA-MINISTERIO.md`.
- [x] 9.9 Ejecutar unitarias, integración, E2E y Axe del perfil de auditor y de las guías.
- [x] 9.10 Reemplazar el texto libre de integrantes y participantes por un buscador de colaboradores activos con agregado automático, selector de cargo/documento y opción de texto externo.

## Workflow follow-up

- Archivar el change después de la revisión y aprobación del responsable SST.
- Verificar el resultado archivado y que las specs principales quedaron actualizadas.

# Consolidación OPTIMUS SST: paquetes ejecutados

Resumen de la ejecución por paquetes solicitada. Cada paquete se validó y se
publicó en `main` antes de continuar; las pruebas destructivas se limitaron a
empresas temporales o datos simulados y nunca a empresas reales.

## 01. Entorno seguro de pruebas

- El flujo de CI ya incluye PostgreSQL efímero para concurrencia de EPP y
  egresos, y los scripts `.github/scripts/check-sst-target.mjs` bloquean el uso
  de la empresa productiva para integración y E2E.
- Las pruebas de integración multiempresa rechazan el proyecto compartido y
  exigen una base aislada (`loadDbUrls`).
- **Pendiente de infraestructura:** crear el proyecto Supabase aislado y cargar
  sus secretos (`SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL_APP_BACKEND`,
  `SUPABASE_DB_PASSWORD`, `E2E_PASSWORD`, `E2E_AUDITOR_PASSWORD`) en GitHub.
  Sin esas credenciales los jobs de integración/E2E remotos no se ejecutan.

## 02. Integridad anual SG-SST

- Vigencia centralizada en backend (`resolveSstYear`, `colombiaYear`) y frontend
  (`readYear`, `availableYears`); el año por defecto prioriza el ciclo activo y
  usa la zona horaria de Colombia.
- Escrituras protegidas en ciclos en cierre o cerrados: autoevaluación,
  presupuestos, registros de estándares, responsables, acciones y evidencias de
  seguimiento. La lectura de ciclos cerrados ya no crea ni recalcula borradores.
- El cierre congela también las acciones del ciclo, además de estándares,
  cobertura, resumen y fases.
- `NotificationsPanel` conserva el año del egreso al navegar a EMO/EPP.

## 03. Corrección EPP

- Compras y presupuesto EPP por vigencia (`year`): presupuesto, compras y
  entregas usan el año seleccionado; la solicitud enlaza automáticamente el
  presupuesto del mismo año.
- El consecutivo `SOL-AAAA-####` se genera bajo bloqueo transaccional; la
  aplicación presupuestal ocurre una sola vez (`budget_applied_at`) y una
  solicitud en bodega ya no cambia de estado.
- Entregas filtradas y paginadas en SQL (`year`, `month`, `area_id`,
  `position_id`, `search`, `page`, `page_size`) con total y `has_more`.
- Migración aplicada: `20261231000100_epp_year_pagination.sql`.

## 04. Responsables y delegación

- Identidad única de responsables (`resolveResponsibilityIdentity`): si llegan
  ambos identificadores deben ser la misma persona; si falta uno se completa
  desde el colaborador o usuario vinculado, sin mezclar personas.
- Aplicado en designaciones 1.1.1, responsabilidades por estándar/comité y
  registros de estándares; el formulario de estándar deja de combinar
  identificadores de dos fuentes.

## 05. Planes escalables

- Límite de plan y capacitación ampliado a 5.000 actividades por vigencia en
  backend, tipos y UI, con validación del traslado de brechas al cerrar.
- La sincronización con `sst.activities` usa índices en memoria para evitar
  búsquedas cuadráticas y conserva responsable/facilitador de actividades ya
  ejecutadas.

## 06. Siniestralidad, GTC 45 e indicadores

- Restaurado el análisis estadístico AT/EL en Mediciones (`#analisis-atel`),
  accesible desde los enlaces de 1.2.2, 2.3.1, 3.2.1 y 3.2.3, con año y
  comparación anual.
- Los eventos AT/EL se definen únicamente por `sst.management_records`; los
  soportes FURAT/FUREL vinculados no crean eventos y los no vinculados quedan
  en la cola de conciliación. Dos eventos distintos con la misma persona, fecha
  y tipo se conservan separados.
- Escrituras GTC 45 (valoraciones y controles) bloqueadas en vigencias cerradas
  y fechas por defecto en hora de Colombia.

## 07. Supabase y motor normativo

- Versión de migración de exámenes de egreso alineada con el historial real
  (`20261229172143_sst_unique_exit_exam_per_hire.sql`).
- Catálogo canónico SG-SST reconciliado: `03.externos.population_type`, estados
  de controles/seguimiento y eliminación de campos duplicados. Migración
  `20261231000200_sgsst_catalog_reconcile.sql` aplicada sin alterar registros
  ni historial.
- Verificado al cierre: 220 archivos de migración = 220 versiones registradas,
  sin duplicados de políticas RLS ni índices equivalentes.

## 08. Auditoría funcional integral

- Declarada `@electric-sql/pglite` 0.6.4 en `backend` y ejecutados los scripts
  aislados `annual-isolation.mjs` y `risk-ownership.mjs` (ambos PASS).
- Actualizada la prueba `enterprise-ux` a la portada actual con `SafetyScene`
  SVG (sin imagen WebP), verificando escena decorativa, accesibilidad, botones,
  márgenes y ausencia de desbordamiento horizontal.
- Validación final: backend 390 pruebas aprobadas (146 omitidas por integración
  aislada), `tsc`, ESLint y build correctos; frontend typecheck, build y
  cobertura de 60 estándares correctos, lint sin errores.
- E2E verdes en esta entrega: EPP (12), ecosistema/actividades (2), motor
  normativo (2), cobertura (1), arquitectura consolidada (2), análisis AT/EL
  simulado (1), responsables (10 escenarios aplicables) y portada (1).
- Quedan pendientes los escenarios E2E históricos cuyos selectores pertenecen a
  pantallas retiradas en la refactorización de interfaz previa (por ejemplo
  `.module-tab--active` en `sst-ecosystem.spec.ts`), así como las pruebas de
  integración multiempresa hasta contar con el proyecto Supabase aislado.

## 09. Correcciones del dictamen técnico

- EPP: vigencias cerradas bloquean presupuesto, compras y transiciones;
  recibir en bodega exige presupuesto EPP vigente y aplica el gasto antes del
  inventario, una sola vez e idempotentemente. Entregas y comprobantes usan el
  área y el cargo históricos del empleado cuando la entrega no los copió.
- Migración `20261231000300_epp_budget_reconciliation.sql`: concilió
  recepciones históricas con una comparación que podía dar falsos positivos. En la demo
  `SOL-2026-0001` quedó marcada con `budget_applied_at` y el presupuesto 2026
  conserva `1.120.000` ejecutado.
- EPP en UI: la URL es la fuente única de la vigencia en entregas, compras,
  presupuesto y cobertura; el formulario de presupuesto ya no cambia de año
  por fuera de la vigencia seleccionada.
- Cierres históricos: los cierres sin foto completa de estándares y acciones
  exponen `missingStandards`/`missingActions`, conservan solo el resumen y las
  brechas guardados y no consultan catálogos, evidencias ni acciones vivas. La
  API rechaza la matriz o el detalle de estándar no conservados y la UI muestra
  un aviso con enlace al resumen del ciclo. Las fichas de estándares de años
  cerrados leen la versión histórica anterior al `closed_at`, filtran
  evidencias del año y del corte, y no recalculan reglas automáticas.
- Planes de 5.000 actividades: guardado parcial por actividad
  (`plan_changes`/`training_changes`) con `expected_revision`, conservando
  orden, bajas y filas intactas en una sola transacción; el frontend envía solo
  deltas y la ruta de diseño admite el payload inicial completo de 5.000
  actividades. La prueba de prevención verifica que una edición sobre 5.000
  actividades reduzca el cuerpo a menos de la décima parte.
- AT/EL: los `sst.management_records` son la única definición de evento. El
  panel y los indicadores comparten `classifyAtelEvidence`; los soportes
  FURAT/FUREL vinculados no crean eventos y los no vinculados quedan pendientes
  de conciliación. En 3.2.1 la matriz se siembra solo con investigaciones y la
  tabla de soportes muestra su estado de conciliación; dos eventos distintos
  con la misma persona, fecha y tipo se conservan separados.
- Responsables sin cuenta: las tareas y vencimientos asignados a
  colaboradores sin usuario activo se delegan al rol con permiso `sst.manage`
  (también en el plan y la capacitación sin `notify_user_id`), sin completar
  identidades ni usuarios inexistentes. Las fichas de estándar avisan cuando
  el responsable no tiene cuenta y los formularios explican la delegación.
- Higiene Supabase: migración `20261231000400_sst_supabase_hygiene.sql`
  completó los nombres de tres migraciones históricas y retiró la tabla
  residual `public.diag_child`; quedan 220 archivos y 220 versiones
  registradas sin duplicados ni nombres nulos.
- Validación local de este cierre: backend 405 pruebas aprobadas (146 omitidas
  por integración aislada), typecheck, ESLint y build correctos; frontend
  typecheck, build, estándares (60/60), prevención (peligros, AT/EL y edición
  parcial de 5.000) y lint sin errores; PGlite de aislamiento anual y propiedad
  de riesgos PASS; `sst-check` 12/12 en escritorio y móvil. E2E verdes:
  análisis AT/EL (4 escenarios), matriz de cobertura y cierre incompleto,
  ciclo 2026 cerrado y vigencia EPP.
- Bloqueos externos mantenidos: proyecto Supabase aislado y secretos de CI,
  protección de contraseñas filtradas en Supabase Auth y advertencias del
  asesor de rendimiento. Los E2E históricos de `standard-workspaces` siguen
  apuntando a 2026 cerrado/finalizado y a selectores de pantallas retiradas.

## Control posterior de las recepciones históricas

La marca de la migración 20261231000300 no demuestra por sí sola la imputación.
Compras y presupuesto compara por empresa y vigencia todas las recepciones con
costo contra el ejecutado EPP, sin descontar de nuevo las ya marcadas. Una
diferencia positiva significa que el recibido supera el ejecutado. Una negativa
requiere comprobar si existen otros gastos. Con diferencia cero también se
revisan marcas ausentes y referencias a otro presupuesto.

Para conciliar, contrastar pedidos y comprobantes con el registro de gasto.
No repetir la recepción, ni inferir cuál pedido ajustar por la mera igualdad de
importes. El control es de lectura y no modifica cierres, saldos ni existencias.

## Fichas por vigencia

La migración `20261230122644_sst_annual_standard_records.sql` se instala antes
de actualizar la API. Las fichas anuales se identifican por empresa, código y
año. Cada revisión apunta a la ficha de su misma empresa, código y año. Una
vigencia en cierre o cerrada no admite cambios. Las consultas de auditoría y
rendición de cuentas distinguen las fichas de cada periodo.

Se conservan las fuentes compartidas de 1.1.1 (designación), 1.1.3 (recursos
con desglose por año), 1.1.5 (exposiciones), 2.1.1 (política) y 4.1.2 (GTC 45).
El listado vive en `standard-scope.ts`. Un cambio de responsable o de política
requiere la revisión del historial de esa fuente.

Los datos anteriores sin una vigencia comprobada se pueden consultar en
«Ficha anterior sin vigencia asignada». Para una vigencia abierta, validar sus
soportes antes de registrar los datos que correspondan. La referencia no se
incluye en el paquete anual ni sustituye una ficha nueva. Los cierres antiguos
mantienen el mecanismo de consulta con fecha de corte. Las calificaciones ya
guardadas en autoevaluaciones anteriores no se modifican automáticamente.

La prueba `backend/test/annual-standard-records.test.ts` ejecuta la migración
en una base temporal y comprueba el aislamiento de las revisiones, el ajuste
manual, la lectura entre empresas y el bloqueo tras el cierre.

### Vigencia y revisión de soportes del SG-SST

La ficha envía el año seleccionado incluso si la firma pertenece a otro año. Para solicitudes antiguas sin año se utiliza el año de firma y, en su ausencia, la vigencia resuelta para la empresa. El cierre impide registrar, retirar o revisar soportes de esa vigencia.

En el ciclo abierto el tablero separa el total registrado de los soportes admisibles. Excluye rutas vacías, firmas futuras y archivos vencidos según la fecha de Bogotá. Los soportes directos sin revisión siguen admitidos. Al iniciar control documental se exige aprobación. Una versión pendiente o devuelta conserva la anterior aprobada. Una aprobación posterior con firma vigente la sustituye dentro de la misma empresa, estándar, código y año. Si la nueva versión vence, la anterior no se reactiva. La numeración continúa entre años y una revisión pendiente solo bloquea otra de su vigencia.

El conteo usa los metadatos registrados. La existencia física del archivo, su contenido y la suficiencia técnica deben verificarse por separado. La calificación declarada se conserva separada del cumplimiento verificado.

### Consulta de disponibilidad en Storage

En la ficha, «Verificar archivo» consulta los metadatos de un soporte de la empresa en el bucket privado sst-evidence. El servidor comprueba de nuevo la disponibilidad al aprobar una versión. No permite aprobar si la consulta falla, la ruta no corresponde a la carpeta de estándares de la empresa, el objeto falta, su tamaño es cero o su tipo declarado no es PDF. La devolución permanece disponible para corregir el soporte.

La consulta no descarga ni inspecciona el contenido. Su resultado es puntual y no modifica la calificación histórica ni recalcula automáticamente los soportes sin revisión.

### Puntaje verificado de cuatro estándares con registros asociados

En ciclos abiertos, una declaración de cumplimiento en los siguientes estándares necesita una validación automática positiva para recibir puntaje verificado. El documento puede seguir figurando como vigente cuando falta otro requisito. La declaración y los cierres históricos se conservan.

| Estándar | Comprobación de la aplicación |
| --- | --- |
| 1.1.1 | Asignación activa, ruta de designación, licencia y curso con sus soportes y vencimientos vigentes. |
| 1.1.2 | Asignaciones activas para responsable SST, gerencia y trabajadores, junto con un soporte admisible del año con fecha de firma. Una asignación por estándar no sustituye a un grupo. |
| 2.1.1 | Última publicación del año de Bogotá con firmante registrado y fecha de política igual a la fecha de firma de un soporte admisible del año. |
| 3.1.5 | Soporte admisible del año con fecha de firma y entidad de custodia identificada. Se mantienen los permisos clínicos. |

La coincidencia de fechas es un criterio interno de vinculación. No demuestra que el documento corresponda a una versión específica si hay varias del mismo día. Los nombres y fechas registrados no autentican firmas ni sustituyen la revisión del contenido.

### Recursos y cobertura del personal en ciclos abiertos

Para 1.1.4, 1.1.5, 1.1.6 y 1.1.8, un PDF por sí solo no concede puntaje verificado. Se evalúa la operación al día de Bogotá o al 31 de diciembre del año seleccionado si ya terminó. Los cortes futuros no anticipan cobertura. Los cierres guardados no se recalculan.

- En 1.1.3 la aprobación del presupuesto detallado y su revalidación requieren un soporte admisible del mismo año y fecha de firma igual a la fecha de aprobación. Se conserva la modalidad simple.
- En 1.1.4 se comprueban las tres afiliaciones activas de cada empleado con contrato activo. La falta de población no genera cumplimiento automático.
- En 1.1.5 se exige por registro activo una medición durante la exposición sin próxima fecha vencida, régimen pensional registrado y dosimetría del año si hay radiación ionizante.
- En 1.1.6 y 1.1.8 el comité debe estar conformado y vigente al corte, con acta de conformación de la empresa fechada a más tardar ese día. La fecha de vencimiento mostrada corresponde a un comité que satisface los mismos criterios.

Las consultas de vigencias abiertas utilizan estados activos del sistema. No reconstruyen la nómina histórica ni certifican pagos, firmas o contenido de las actas.

### Capacitación y certificados en ciclos abiertos

El motor reemplaza la regla genérica de gestión para cuatro estándares. El puntaje verificado exige la regla específica aunque haya un PDF vigente. Los criterios siguientes son controles de la aplicación y requieren revisión del responsable.

| Estándar | Criterio para la verificación automática |
| --- | --- |
| 1.1.7 | Al menos una capacitación de COPASST del año y del periodo del comité conformado, fecha al corte, duración positiva, cantidad de participantes positiva y ruta de soporte. La cantidad no identifica asistentes individuales. |
| 1.2.1 | Al menos una fila no cancelada del programa anual y todas las filas con tema o actividad no canceladas ejecutadas, con fecha programada válida del año hasta hoy, responsable, público y referencia de evidencia. Además se exige un soporte anual admisible. La fecha programada no prueba la fecha real de ejecución. |
| 1.2.2 | Cada empleado activo con contrato vigente debe tener un certificado de inducción o reinducción emitido en el año, vigente al corte, asociado a su intento aprobado del mismo curso y con igual puntaje. Se cuenta una vez por persona. No acredita oportunidad frente a la fecha de ingreso. |
| 1.2.3 | Cada asignación activa de responsable SST requiere certificado de 50 horas o más aprobado, con archivo, expedición y vencimiento vigentes. Si no hay registro individual del curso se acepta el soporte de curso de la designación con fechas vigentes. Una revisión pendiente o rechazada tiene prioridad sobre el soporte anterior. Los demás miembros del listado de capacitación no amplían el denominador. |

La ficha de inducción conserva el resumen completo de certificados emitidos en el año, aun al buscar o filtrar por tipo. El conteo de certificados emitidos incluye históricos de ese año. La cobertura verificada solo considera personas activas y certificados válidos. No se recalculan cierres anuales.

### Planificación y gestión anual

Los seis controles requieren una ficha completa o verificada de la misma empresa y año. Un adjunto genérico no sustituye el registro. Las comprobaciones reflejan criterios internos del producto. No certifican firmas, contenido documental ni cumplimiento jurídico.

| Estándar | Datos que se contrastan |
| --- | --- |
| 2.2.1 | Las tres referencias de objetivos de la plantilla, identificadores distintos y filas con objetivo, indicador, meta numérica, periodo y responsable. Una meta de cero es válida. |
| 2.3.1 | Evaluador, rol, fecha del año no futura y resultado para todos los demás ítems aplicables. El propio 2.3.1 se excluye para evitar dependencia circular. Evaluar un ítem no significa que cumpla. |
| 2.4.1 | Año del plan, responsable, aprobador y fecha de aprobación. Actividades con nombre, responsable, objetivo y fechas ordenadas de la vigencia. Al menos un vínculo a un objetivo medible del mismo año, sin referencias rotas y con soporte anual admisible. Se comprueba la planificación, no la ejecución. |
| 2.5.1 | Documento, tipo, ubicación o caja, fecha de archivo no futura, retención y responsable. La vista de soportes filtra por año y admisibilidad. |
| 2.6.1 | Informes con fecha del periodo hasta hoy, audiencia, resultados, decisiones, responsable, referencia de evidencia y soporte anual admisible. |
| 2.7.1 | Norma, requisito, responsable, resultado y evidencia por fila. Las últimas revisiones legales registradas para el año deben estar verificadas y sin alcance pendiente. Un resultado negativo documentado puede acreditar la evaluación de la matriz y sigue siendo un incumplimiento de la norma correspondiente. |

### Comunicación, adquisición, terceros y cambios

En ciclos abiertos, 2.8.1 a 2.11.1 requieren ficha completa, responsable y soporte por fila. Se admite una ruta adjunta en la fila o una referencia escrita acompañada de evidencia anual admisible. Una acción de mejora vencida y abierta del mismo estándar, empresa y año deja la verificación pendiente. La valoración declarada se conserva. Es un criterio interno de la aplicación.

- **2.8.1.** Registrar propósito, frecuencia y opción de autorreporte. Al menos una fila con «Sí» debe coincidir por nombre con un canal activo con destino configurado.
- **2.9.1.** Documentar fecha, bien o servicio, uso, necesidad, especificaciones SST, alternativas, evaluación y decisión. Una compra rechazada documenta una decisión y no equivale a una autorización.
- **2.10.1.** Una aprobación requiere coincidencia única de razón social y número del contrato u orden con el expediente verificado. Se revisan NIT, fechas y rutas de soportes. Para contratistas se añaden ARL, plan de trabajo y seguridad social. Si el producto requiere registro, se contrasta el número, entidad, soporte y vencimiento informado. Los rechazos requieren cierre.
- **2.11.1.** Registrar fecha, cambio, tipo, origen, impacto, controles y aprobador. Un cierre requiere aprobación. El rechazo corresponde a cancelación.

Desde cada ficha se puede consultar GTC 45 y las conexiones del año, o abrir el formulario de mejora con el estándar de origen y 7.1.4. Solo se crea la acción al guardar. El acceso a GTC 45 es de consulta y no vincula automáticamente una fila a un peligro. Estos controles no comprueban el contenido de los archivos ni certifican el estado jurídico de un tercero.

### Medicina preventiva y vigilancia

- 3.1.1 cruza perfiles del personal con contrato activo, campos obligatorios configurados y diagnóstico consolidado de la vigencia. Las diferencias entre la población del formulario y la contractual requieren revisión.
- 3.1.2 revisa las filas declaradas ejecutadas, sus fechas, población, participantes, responsable y soporte. Una referencia de archivo no certifica su contenido. Las actividades programadas quedan fuera de este conteo.
- 3.1.4 distingue evaluaciones realizadas durante el año de cobertura al corte. Esta última usa el examen finalizado más reciente, incluso si es anterior al año. El criterio automático exige concepto apto con o sin restricciones, ruta de soporte y próxima fecha vigente. Un egreso posterior impide recuperar la aptitud previa.
- 3.1.6 cuenta recomendaciones y restricciones activas. El cruce automático solo reconoce reubicaciones aplicadas que incluyen la restricción concreta. Para otros ajustes se conserva la revisión por evidencia documental. Los resúmenes nuevos no atribuyen implementación por estado activo.
- El tablero de vigilancia comparte con 1.1.5 el corte de Bogotá y la validación temporal de mediciones. Los conteos por programa pueden incluir a una misma persona varias veces.
- Los cálculos de vigencias abiertas usan la plantilla activa actual y los estados disponibles. No reconstruyen contratos ni recomendaciones históricas. Las reglas de verificación son controles de datos de la aplicación.

### Candidatos de exposición y profesiograma

- La sugerencia usa valoraciones importantes o intolerables activas o revisadas hasta hoy, según Bogotá. Deben coincidir la empresa y todos los criterios definidos de sede, área y cargo. Se conserva la valoración de mayor puntaje por persona y actividad, con desempate por fecha e identificador.
- 1.1.5 y vigilancia comparten el filtro de clase IV o V del cargo o, si falta, de la sede. Se excluyen pares de persona y actividad ya activos al corte. El responsable confirma la exposición real. La sugerencia usa la asignación actual y no reconstruye vigencias pasadas.
- El profesiograma compara identificadores de cargo. Las valoraciones sin cargo específico quedan disponibles para que SST confirme su pertinencia según área y tarea. El guardado valida el conjunto completo dentro de la transacción antes de aceptar la versión.

### Agenda de exámenes periódicos

La vista de alto riesgo agrupa las actividades sugeridas por la matriz por trabajador. Usa la fecha registrada en el último examen finalizado al día de Bogotá, salvo egreso. En ausencia de fecha propone el intervalo del examen periódico obligatorio del profesiograma vigente del cargo. La propuesta se calcula al consultar, sin atribuir cobertura.

La programación para hoy requiere una fecha alcanzada y ausencia de examen periódico abierto. Los casos sin fecha, con egreso o con cita abierta requieren revisión individual. Las altas de exámenes conservan la próxima fecha explícita y dejan el campo vacío si no se informa. Las fechas guardadas por versiones anteriores no se modifican.

### Vigilancia epidemiológica por vigencia y asignación

- En el listado anual se usa la vigencia SVE del registro y, para registros antiguos sin ella, el año de inicio. El seguimiento transversal conserva los pendientes abiertos de años anteriores.
- Los riesgos del profesiograma requieren coincidencia de todos los identificadores definidos de sede, área y cargo. Los paraclínicos del profesiograma vigente siguen siendo criterios del cargo. Las recomendaciones deben estar vigentes y corresponder a la plantilla disponible.
- La inscripción automática se pausa al consultar otra vigencia o un trabajador individual. Las sugerencias se basan en la asignación actual y requieren revisión para otra vigencia. El tablero debe indicar que la vigencia es editable para habilitar cambios desde esta pantalla.
- No se reclasifican inscripciones históricas. Los vencimientos de medidas futuras o inactivas se excluyen de las alertas actuales sin ocultar su detalle en seguimiento.

### Eventos AT/EL, novedades y turnos

- Cuando se parte de una novedad, el vínculo exige la misma empresa y persona, aprobación, origen ARL para incapacidades o tipo SOAT y disponibilidad de la novedad. Una asociación fallida interrumpe la transacción. La cancelación desvincula la novedad original sin eliminarla ni retirar sus turnos.
- Los eventos con incapacidad generada por SST conservan el flujo de reversión al cancelar. El formulario y el servidor rechazan incidentes con días de incapacidad o días cargados.
- En los indicadores de turnos se atribuye origen EPS o ARL solo si la solicitud aprobada corresponde al trabajador, empresa, tipo y fecha. Las ausencias sin coincidencia permanecen en el total sin clasificar. Los agregados de solicitudes de rendición de cuentas tienen una fuente distinta.
- Los indicadores y la rendición reconocen etiquetas explícitas de mortalidad y usan la fecha de cierre de EL para reconstruir los años anteriores. Las descripciones libres de gravedad fuera del catálogo requieren revisión. No se modifican eventos históricos ni se deducen vínculos causales a partir de los turnos.

### Investigación AT/EL y acción correctiva

- Desde Eventos, en Prevención, el enlace «Acciones correctivas · 7.1.3» abre el plan de mejoramiento filtrado por investigación. Se conservan los accesos al plan anual y a capacitación.
- Las propuestas se muestran por separado de los indicadores del plan. Para convertir una propuesta en acción vinculada se requiere causa, valoración GTC 45 confirmada en el evento, responsable y fechas. Cada par de investigación y valoración admite una acción sin cancelar.
- Al abrir la acción se toma como referencia la última revisión de la vigencia. Para cerrarla o verificarla se exige una revisión residual posterior con controles, confirmación explícita de la revisión, seguimiento, evidencia y eficacia. Si falta la valoración inicial, primero debe registrarse en GTC 45.
- El servidor valida el origen en la transacción de guardado. El plan conserva la revisión y el nivel de riesgo al cierre. Las propuestas históricas no se convierten automáticamente en acciones y el trabajador afectado no se asigna por defecto como responsable.

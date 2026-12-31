# OPTIMUS

Plataforma multiempresa de talento humano, seguridad y salud en el trabajo (SG-SST) y nómina. Este repositorio contiene el núcleo multiempresa, superadministrador, empresas, sedes, roles, licencias, facturación, páginas públicas y aislamiento estricto entre empresas.

## Stack

- **Base de datos/Auth**: Supabase (PostgreSQL, RLS, Auth, Storage, triggers y funciones)
- **API de negocio**: Fastify + TypeScript + Zod
- **Frontend**: React + Redux Toolkit + RTK Query + React Router
- **Lenguaje**: TypeScript en backend y frontend

## Estructura

```text
backend/      API Fastify, pruebas y documentación de Supabase
frontend/     Aplicación React (login, panel de plataforma, cambio de contraseña)
supabase/     Migraciones y configuración del proyecto
tests/        Carga k6, DAST ZAP, backup/restauración y monitoreo sintético
docs/         SDD del Bloque 1 y runbook de pruebas no funcionales
openspec/     Configuración de OpenSpec
```

## Inicio rápido

Requisitos: Node.js 20.19+.

```powershell
# Terminal 1 · API
cd backend
npm install
npm run dev
# http://localhost:3000

# Terminal 2 · Frontend
cd frontend
npm install
npm run dev
# http://localhost:5173/login
```

Las variables locales ya están en `backend/.env.local` y `frontend/.env.local`. Ambos archivos están excluidos por `.gitignore`. El frontend solo usa la clave `anon`; nunca `service_role` ni secretos de base de datos.

## Acceso local

El superadministrador real es `jho_nn@hotmail.com`. La cuenta se creó confirmada por la Admin API, **sin enviar correo**. Para el acceso local se generó una contraseña temporal en:

```text
backend/.local/superadmin-password.txt
```

1. Abrir `http://localhost:5173/login`.
2. Entrar con el correo y la contraseña temporal (la línea debajo de `Contraseña temporal:`).
3. Ir a **Cambiar contraseña** y definir la contraseña definitiva.
4. Eliminar `backend/.local/superadmin-password.txt`.

La recuperación de contraseña está disponible en `/login` → **¿Olvidaste tu contraseña?** y redirige a `/restablecer-contrasena`. Para enviar correos hay que configurar SMTP y las Redirect URLs en Supabase Auth; el procedimiento completo de producción está en [`docs/PRODUCCION.md`](docs/PRODUCCION.md). Los usuarios también pueden crearse desde el panel de administración con una contraseña temporal.

## Módulos de talento humano y SST

- **Onboarding post-contratación** (`/app/onboarding`): checklist por colaborador con contrato, afiliaciones, documentos de vinculación, perfil sociodemográfico, tallas, EMO, EPP, estabilidad laboral y comités. Cada pendiente enlaza al módulo donde se gestiona. La cuenta del colaborador se puede crear sin exigir primero los documentos de vinculación: una vez creada, el colaborador carga los suyos desde Mis documentos. En **Mi perfil** también puede subir o cambiar su foto (PNG, JPG o WebP, máximo 5 MB), que se usa como avatar en el encabezado de la aplicación.
- **Afiliaciones de seguridad social** (`/app/afiliaciones`): EPS, ARL, pensión y caja con fecha de afiliación y certificado PDF. Las afiliaciones activas no llevan fecha de fin; esa fecha solo se registra al terminar el contrato o desafiliar. Si falta la fecha de inicio o el certificado, la afiliación se marca en rojo como pendiente; las completas conservan su estado en verde/gris. También se advierte cuáles colaboradores aún no tienen cuenta para crearles el acceso y habilitar su autoservicio de documentos. Si una afiliación activa tiene fecha de inicio futura, se muestra como **Programada** y no habilita turnos hasta esa fecha. La misma página permite registrar la **ARL de la empresa** con número de contrato, fecha de inicio, PDF e historial de cambios; esa ARL alimenta el estándar 1.1.4 y se usa como referencia al asignar la ARL de un trabajador.
- **EPP, uniformes y paz y salvo SST** (`/app/sst/operacion/epp`): catálogo, matriz por cargo, inventario, entregas con identidad, motivo y cantidad, historial del trabajador y EPP requerido por el cargo. Los uniformes o dotación retornable se devuelven desde **Devoluciones y paz y salvo**; el paz y salvo SST se emite cuando el colaborador está desvinculado y no tiene uniformes pendientes.
- **Inducción y reinducción** (`/app/sst/induccion` y `/app/mi-induccion`): SST crea cursos, sube el material en PDF y configura preguntas de cuatro opciones con porcentaje mínimo. El colaborador presenta la prueba y, si aprueba, el sistema genera un certificado con su nota y vigencia, lo guarda en su perfil y actualiza el documento de inducción para el cronómetro y la habilitación de turnos.
- **Vencimientos y cronómetros** (`/app/vencimientos`): el administrador ve todos los documentos pendientes y puede delegarlos por área responsable (TH, SST, NM o Jurídica). Cada coordinador ve solo los de su área. El colaborador entra a **Mis documentos** y solo puede ver y subir sus documentos personales y el certificado de inducción; las afiliaciones y documentos contractuales son de solo lectura porque los gestiona la empresa.
- **Métricas de selección y TH** (`/app/reclutamiento/metricas`): tiempo de contratación, conversión por etapa, desempeño por cargo, entrevistas e indicadores mensuales de postulaciones, seleccionados, contratados, egresados, renuncias, fin de contrato y porcentaje de áreas con renuncia.
- **Selección por etapas y prueba DISC** (`/app/reclutamiento`): el proceso avanza únicamente cuando la etapa actual está aprobada: filtro, entrevista, pruebas, referencias y propuesta. La prueba DISC de 20 preguntas genera resultados por dimensión, perfil y gráfica radar; un usuario con permiso de selección registra la lectura psicológica, que queda como evidencia y habilita o bloquea el avance. Al contratar, los resultados DISC quedan vinculados al colaborador y visibles en su perfil. El formulario público solicita referencias laborales y TH las ve precargadas al verificar esa etapa. La contratación de un seleccionado se realiza desde Jurídica o por el administrador de empresa, siempre con el contrato firmado; luego siguen afiliaciones e inducción. Un colaborador contratado no puede programarse en turnos hasta que SST valide cargo y perfil, ARL/EPS/pensión activas y los cursos o diplomas del perfil estén vigentes (vigencia configurada por perfil y fecha tomada de cada documento).
- **Historial mensual del equipo** (`/app/equipo/historial`): los coordinadores de área, SST, TH y revisores pueden filtrar a sus colaboradores y consultar el último mes con opción de agregar meses anteriores. Consolida afiliaciones y desafiliaciones (ARL, EPS, pensión, caja), contratos, novedades, documentos, turnos, EPP, EMO, inducción y aceptación de nómina; cada sección respeta los permisos y el alcance del usuario.
- **Mapa operativo** (`/app/th/estructura`): responsables de área, colaboradores, cargos, riesgos, controles y EMO vigente por sede y área.
- **Ficha 360 del cargo** (`/app/th/cargos/:id`): perfil, peligros, controles, EPP, profesiograma/EMO y estándares relacionados.
- **Nómina mensual** (`/app/nomina`): periodos de nómina con flujo borrador, calculado, revisado, aprobado, pagado y cerrado. Calcula devengos, deducciones, IBC, salud, pensión, ARL, SENA, ICBF, caja, provisiones de prima, cesantías, intereses y vacaciones, y costo total del empleador. Toma turnos, recargos y novedades aprobadas como insumos, permite ajustes manuales justificados y conserva un snapshot inmutable al aprobar. Incluye conceptos configurables, parámetros anuales, permisos separados de consulta, gestión, aprobación y cierre, y la documentación detallada en `docs/NOMINA.md`.
- **Turnos y liquidación** (`/app/turnos`): plantillas M/T/N/L, jornada administrativa fija, jornadas de 6, 8 y 12 horas, liquidación con recargos, auxilio de transporte y reglas de incapacidad por periodo (empleador, EPS, fondo de pensiones y ARL). El cuadro mensual se filtra por área, permite programar secuencias completas por colaborador en cuatro grupos de rotación, marca automáticamente incapacidades y licencias aprobadas y muestra ambos turnos cuando un colaborador tiene turno normal y adicional el mismo día. Cada colaborador tiene una **liquidación individual** con el detalle de horas ordinarias diurnas/nocturnas, horas festivas/dominicales, horas extras diurnas/nocturnas, recargos, auxilio, novedades y total estimado. El usuario de nómina puede **aceptar la liquidación mensual**, dejando registro de quién la aprobó y la fecha; si cambian turnos o salario, la aceptación se invalida y debe volver a aprobarse. Los porcentajes de liquidación son parámetros de toda la empresa. La secuencia de cada grupo es configurable (M, T, N, L) y avanza desde una fecha de inicio por colaborador, de modo que la malla del mes siguiente continúa la rotación anterior. Al cambiar de grupo o secuencia, el mes se puede regenerar reemplazando solo los turnos generados automáticamente y conservando turnos manuales y novedades. El administrador puede **publicar el cuadro individual** o **publicar la malla del área** para el mes; la publicación no bloquea la edición y se puede volver a publicar. En **Mi perfil**, el colaborador ve su cuadro de turnos y su nómina estimada del mes. El administrador elige en **Configuración** si el colaborador ve solo sus turnos del mes, todo el cuadro de su área para el mes actual o todo el cuadro del área con selector de mes; la nómina siempre corresponde únicamente al propio colaborador.
- **Aprobación de novedades:** el coordinador o revisor puede aprobar incapacidades, licencias, vacaciones y permisos; el cuadro de turnos y la liquidación se actualizan aunque el revisor no tenga permiso general para programar turnos. La bandeja permite filtrar por mes (por defecto el actual, con acceso rápido al anterior), por estado y por tipo, con un preset de **incapacidades y licencias** y el porcentaje de pago visible.
- **Jurídica · Contratos** (`/app/juridica`): gestión de contratos laborales, OPS y empresas tercerizadas, con tipos de contrato configurables. Cada contrato tiene cronómetro de vencimiento, días de alerta y días de corrección. Los contratos a término indefinido no llevan fecha de terminación; los de término fijo sí la exigen. El tablero muestra vigentes, próximos a vencer, vencidos en corrección y bloqueados. Si la corrección se agota o el plazo vence, el colaborador queda bloqueado para nuevos turnos hasta que Jurídica renueve o corrija el contrato. En el perfil del colaborador se muestra el contrato vigente y su documento; desde allí se puede editar el salario base, finalizar el contrato e iniciar uno nuevo.
- **Actividad económica y adaptación SST** (`/app/sst/actividad-economica`): carga la tabla oficial del Decreto 768 de 2022 con 1.104 actividades CIIU de 7 dígitos y clase de riesgo I–V. Permite configurar actividad principal, secundarias y por sede, resolver el riesgo efectivo con ajuste manual justificado, y adaptar el set de 7/21/60 estándares. Muestra perfiles sectoriales configurables de peligros, EPP, EMO, actividades críticas y estándares prioritarios. La documentación está en `docs/SST-ACTIVIDAD-ECONOMICA.md`.
- **Ecosistema SG-SST por año** (`/app/sst`): el **Ciclo anual** es la entrada por defecto del SG-SST. El año es la unidad de diseño, operación, verificación y cierre: puntaje **verificado con evidencia** (oficial) frente al declarado, avance PHVA, evidencias con vigencia (vigente / por vencer / vencida), diseño guiado de 5 pasos (contexto y paquetes sectoriales, política y objetivos con RACI, plan de trabajo, plan de capacitación y publicación), conexiones vivas de cada estándar (se alimenta de / alimenta a, flujos, evidencias y acciones) y cierre con continuidad que crea el ciclo siguiente en borrador con las brechas abiertas. La documentación está en `docs/SST-ECOSISTEMA-CICLO-ANUAL.md`.
- **Espacio único de estándares y botonera** (`/app/sst?seccion=mapa`): el **Mapa PHVA** y la ficha del estándar son la misma página. Una botonera fija (sticky) muestra el año, los **10 componentes de gestión** (`01`–`10`) con nombre legible y su estado, y los botones de los estándares del componente activo; el **Foco sugerido** aparece como botón en la cabecera del mapa. Al pulsar **Abrir estándar** el estándar se incrusta debajo de la botonera y **← Mapa PHVA** devuelve el mapa con filtros, componente y scroll anteriores. La ficha abre con una **franja concreta** (qué pide, evidencia, frecuencia y responsable) y los **datos del estándar** (responsable, fecha compromiso y resumen para el paquete Ministerio) arriba, antes del registro; el texto extenso y la base normativa viven en **Guía**. Las matrices con 12 o más columnas muestran **columnas esenciales** con «Ver todas (N)» / «Ver esenciales (M)», filas compactas, ejemplos en una franja discreta y una **barra de guardado fija** bajo la botonera y las pestañas. El antiguo Consolidado/Dashboard se retiró: `?seccion=dashboard` redirige al Ciclo anual (o al componente en `?seccion=mapa&componente=NN`) y `/app/sst/dominios/:id` redirige al mapa. Lo propio del Dashboard se reubicó: **Alertas y vencimientos** en Ciclo anual; **Documentos del SG-SST** y **Glosario SST** en Mapa PHVA; **Responsabilidades por perfil (Cap. 6)** en Diseño SG-SST. La documentación está en `docs/SST-ECOSISTEMA-CICLO-ANUAL.md`. En 1.1.2 todo se gestiona en una sola matriz RACI: 15 procesos base precargados automáticamente, procesos propios por empresa y nombres detectados de comités y responsable SST en las cabeceras de rol; las obligaciones legales están en Guía. En 1.1.3 el botón **Agregar gasto** está arriba de la matriz de gastos y se retiraron los campos opcionales de responsable, soporte y notas del presupuesto. En 1.1.4 no se muestra responsable del estándar ni fecha compromiso en la ficha (el responsable es el encargado del SG-SST y la fecha vive en el Plan de mejora), la evidencia se abre desde un botón superior y el resumen queda plegado. En **todos los estándares** el responsable del estándar ya no se pide (se hereda del encargado del SG-SST de 1.1.1) y la evidencia específica se abre desde el botón **Agregar evidencia del estándar** de la franja superior. En 1.2.3 quedó una sola matriz con el diseño de revisión y la aprobación SST integrada.
- **Estándares SST dedicados** (`/app/sst/cumplimiento/estandares/:code`): los 60 estándares mínimos tienen un componente propio, sin selector genérico de resultado. Cada componente abre con una **guía práctica por estándar** (propósito, pasos, evidencia mínima, responsable, frecuencia, errores y preguntas del auditor), y separa el registro, las evidencias, el historial, la auditoría y el paquete Ministerio en pestañas. Los campos de integrantes y participantes usan un buscador de colaboradores activos y agregan nombre, cargo y documento automáticamente. 1.1.1, 1.1.3 y 1.1.5 tienen módulos especializados para responsable, presupuesto/proyección EPP y trabajadores de alto riesgo. 3.2.1 y 3.2.2 integran las investigaciones AT/EL cargadas por el colaborador y 4.1.1 toma la matriz GTC 45 existente. El colaborador consulta sus responsabilidades SST en **Mi perfil**. La documentación está en `docs/SST-COMPONENTES-ESTANDARES.md`.
- **Investigaciones AT/EL** (`/app/sst/mejora?type=atel`): registro del trabajador afectado, reporte a la ARL, causas, acciones, COPASST, severidad y días perdidos, con informe PDF. El mismo registro se consulta en 3.2.1/3.2.2, alimenta los indicadores y genera las acciones de mejora de 7.1.3. La trazabilidad normativa está en `docs/SST-NORMA-COLOMBIANA.md`.
- **Mediciones de los estándares** (`/app/sst/cumplimiento/mediciones`): muestra los resultados calculados de frecuencia, severidad, mortalidad, prevalencia e incidencia con las fórmulas del artículo 30 de la Resolución 0312, el `worker_count` de la autoevaluación, los AT/EL de 3.2.1/3.2.2 y el ausentismo por incapacidad de origen común (EPS) de 3.3.6. Incluye el detalle mensual del cuadro de turnos y el acceso a cada estándar 3.3.x. La documentación está en `docs/SST-INDICADORES-ARTICULO-30.md`.
- **PON y mantenimiento industrial** (4.2.3 y 4.2.5): 4.2.3 permite crear procedimientos operativos normalizados flexibles con versión, pasos, responsables, registros, aprobación, PDF e impresión; 4.2.5 incorpora un tablero de mantenimiento preventivo, correctivo y predictivo de instalaciones, equipos, máquinas y herramientas.
- **Auditoría del Ministerio del Trabajo** (`/app/sst/auditoria`): perfil `auditor` con permiso `sst.audit` para consultar la evidencia y dejar evaluaciones, hallazgos y recomendaciones sin modificar la operación de la empresa. La empresa lee las recomendaciones y el paquete Ministerio las incluye. El superadministrador crea las cuentas desde **Empresas → Admins → Auditores del Ministerio**. La documentación y la cuenta demo están en `docs/SST-AUDITORIA-MINISTERIO.md`.
- **Plan de emergencias y brigadas** (`/app/sst/emergencias`): planes por sede, brigadas de evacuación, primeros auxilios, contra incendios, comunicaciones, rescate o mixtas; conformación jerárquica con jefe, subjefe, coordinador, brigadistas y suplentes. Permite cargar actas de conformación, certificados de cursos con vencimiento y evidencias de simulacros o emergencias reales.
- **Turno administrativo:** jornada fija de lunes a viernes, 08:00–17:00 con 60 minutos de pausa, sin recargos, sin horas extra, sin turnos adicionales y sin programación en domingos o festivos. Se agenda por mes con un clic y descuenta los días de incapacidad, licencia o permiso.
- **Festivos de Colombia:** el sistema calcula automáticamente los festivos fijos, los trasladados al lunes (Ley Emiliani) y los móviles de Semana Santa para aplicar recargos y bloquear el turno administrativo.
- **Licencias y permisos:** pueden aprobarse como remunerados (100 %) o no remunerados (0 %). Los días de cualquier novedad no generan auxilio de transporte.
- **Incapacidad común:** días 1–2 empleador 66,67%; 3–90 EPS 66,67%; 91–180 EPS 50%; 181–540 fondo de pensiones 50%; 541+ EPS 50%, sin piso de salario mínimo sobre el porcentaje de incapacidad y con SMMLV de referencia configurable.
- **Recargos:** nocturno 35%, extra diurna 25%, extra nocturna 75%, dominical/festivo diurno 90%, dominical/festivo nocturno 125%, extra dominical diurna 115% y extra dominical nocturna 165%.
- **Turno administrativo adicional:** además de la jornada fija de lunes a viernes, se puede programar y pagar un turno administrativo adicional los sábados, domingos o festivos. El sábado se liquida como día extra (25%), y el domingo o festivo con recargo dominical/festivo (90% diurno o 125% nocturno). No genera horas extra adicionales.
- **Marco legal aplicado (2026):** jornada máxima de 42 horas semanales y 210 horas mensuales (Ley 2101 de 2021), noche desde las 19:00 hasta las 06:00 (Ley 2466 de 2025), máximo 2 horas extra diarias (CST art. 167A), recargos del CST arts. 168 y siguientes, festivos de Colombia y reglas de auxilio de transporte. Los parámetros quedan editables para futuras reformas. El turno de 12 horas se conserva para la noche 19:00–07:00; la rotación de cuatro grupos promedia 42 horas semanales y su encuadre en el artículo 165 del CST debe validarse jurídicamente según la actividad de la empresa.

## Identidad visual

- **Nombre:** OPTIMUS
- **Fondo:** `#F7F8FA`
- **Cobalt Blue:** `#0047AB` para acciones principales y navegación activa.
- **Jay Blue:** `#4A85BE` para degradados, acentos y módulos SST/NM.
- **Poppy Red:** `#D92121` y **American Crimson:** `#B11226` para la franja superior, marca y acciones críticas.
- **Light Gray:** `#D3D3D3` y **Metallic Silver:** `#A8A9AD` para bordes, separadores y texto secundario.
- Los estados de cumplimiento conservan verde, ámbar y rojo para mantener la lectura semántica.

## Comandos

```powershell
# Backend
cd backend
npm run dev
npm run typecheck
npm run lint
npm test

# Frontend
cd frontend
npm run dev
npm run build
npm run lint
npm run test:standards
npm run test:e2e
```

## Pruebas

- `backend`: unitarias con Vitest e integración HTTP contra Supabase con
  `npm test` y `npm run test:integration`.
- `frontend/e2e`: Playwright con flujo real, contrato HTTP y accesibilidad
  WCAG AA con Axe.
- `tests/load`: carga y estrés con k6.
- `tests/security`: DAST con OWASP ZAP.
- `tests/backup`: backup y restauración lógica de tablas críticas.
- `tests/monitoring`: monitoreo sintético de frontend, API y login.

El runbook completo, requisitos y resultados están en
`docs/PRUEBAS-NO-FUNCIONALES.md`. La automatización con GitHub Actions y los
secretos necesarios están en `docs/CI-CD.md`.

## Documentación

- `docs/SDD-BLOQUE-1.md`: alcance, arquitectura, fases y criterios de aceptación.
- `docs/CUMPLIMIENTO-ANUAL.md`: motor de cumplimiento anual, calendario, cierre, alertas, PESV, AT/EL, Convivencia y canal confidencial de acoso sexual.
- `docs/PRUEBAS-NO-FUNCIONALES.md`: E2E, accesibilidad, carga, DAST, backup y monitoreo sintético.
- `docs/DISENO-INTERFAZ.md`: sistema visual, paleta, tipografía, componentes y reglas de accesibilidad.
- `docs/SST-NORMA-COLOMBIANA.md`: trazabilidad del SG-SST con el Decreto 1072 de 2015, la Resolución 0312 de 2019, la Resolución 1401 de 2007, la Resolución 2346 de 2007 y la GTC 45.
- `docs/CI-CD.md`: workflows de GitHub Actions, secretos y protección de ramas.
- `backend/docs/SUPABASE.md`: esquema, RLS, API, estados y pendientes.
- `docs/PRODUCCION.md`: variables, migraciones, Auth, despliegue, monitoreo y checklist de producción.
- `backend/docs/BOOTSTRAP.md`: bootstrap del superadministrador, Auth Hook y acceso local.
- `frontend/README.md`: configuración, rutas y flujo de autenticación.

## Seguridad

- La plataforma no ve colaboradores, contratos, nómina, membresías, perfiles SST ni settings de empresa.
- `app_backend` se conecta sin `SUPERUSER` ni `BYPASSRLS`; los datos de negocio pasan por RLS.
- `service_role` solo se usa para tareas administrativas de Auth y nunca llega al frontend.
- No se pegan claves `service_role`, `sb_secret_...`, contraseñas de base de datos ni PAT en el chat.

# SEGURIDAD-Y-SALUD-EN-EL-TRABAJO

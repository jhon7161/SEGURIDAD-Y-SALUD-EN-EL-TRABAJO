# Misiones SST y progreso de la Ruta SST

Las misiones de la campaña siguen siendo el motor de la fase **Hacer** de la
Ruta SST. No crean formularios paralelos ni duplican datos: cada misión abre el
módulo donde ya se registra la información. La puesta en marcha se muestra en
**Planear**, las obligaciones del mes en **Hacer** y la gamificación dentro de
**Verificar · Mi progreso**. Toda la Ruta vive integrada en el Consolidado
SG-SST (`/app/sst/consolidado`).

## Qué incluye

- **Acto 0 · Puesta en marcha:** perfil de empresa, primer colaborador,
  responsable SST, afiliaciones, política, comités, matriz GTC 45, EMO y EPP.
- **Acto 3 · Inspecciones:** botiquines, extintores, gabinetes e hidrantes, y
  áreas de trabajo.
- **Obligaciones mensuales:** afiliaciones, EMO, EPP, vencimientos, comités,
  capacitación, indicadores, acciones de mejora y entorno saludable.
- **Progreso:** XP, niveles, racha de rondas mensuales completas e insignias,
  visibles dentro de la fase **Verificar · Mi progreso**. No definen el
  cumplimiento legal.

## Reglas de juego serio

- Se premia registrar, cerrar, capacitar y evidenciar; no se premia “cero
  accidentes”.
- No hay rankings entre empresas ni entre trabajadores.
- No se exponen diagnósticos ni datos clínicos. Las misiones de EMO solo
  enlazan al módulo y verifican que exista el registro.
- Las misiones automáticas no se pueden completar a mano. Se cierran cuando el
  dato existe en su módulo.
- “No aplica” solo se permite en inspecciones sin elementos registrados y exige
  un motivo. No otorga XP.
- Las misiones manuales exigen una nota de cierre o una evidencia.

## Datos y persistencia

Migración: `supabase/migrations/20261202000100_sst_campaign_missions.sql`.

| Tabla | Uso |
| --- | --- |
| `sst.mission_templates` | Catálogo de misiones, XP, ruta y estándares asociados. |
| `sst.missions` | Misión por empresa y periodo, estado, contadores y evidencia. |
| `sst.mission_progress` | XP, nivel, racha e insignias por empresa. |

La generación es idempotente: `ensureMissions()` crea las misiones del periodo
actual y las de puesta en marcha una sola vez por empresa. La restricción única
es `(tenant_id, template_code, period_year, period_month)`.

## Cálculo automático

- **Equipos:** cuenta equipos activos cuya categoría o nombre coincide con el
  patrón de la misión (`botiquín`, `extintor`, `gabinete`, `hidrante`,
  `manguera`) y verifica inspecciones del mes en `sst.equipment_events`
  (`kind='inspection'`).
- **Áreas:** cuenta áreas activas y verifica `last_inspection_at` dentro del mes
  en `sst.area_characterizations`.
- **Afiliaciones de puesta en marcha:** empleados activos con afiliación activa y
  sin novedades pendientes.
- **Indicadores simples:** perfil, empleados, responsable, política, comités,
  riesgos, EMO y EPP.

El cálculo se hace en una sola consulta agregada y luego se actualizan las
misiones en bloque para evitar decenas de viajes a la base de datos.

## API

| Método | Ruta | Permiso |
| --- | --- | --- |
| GET | `/v1/tenant/sst/campaign?year=&month=` | `sst.read` |
| POST | `/v1/tenant/sst/campaign/missions/:id/complete` | `sst.manage` |
| POST | `/v1/tenant/sst/campaign/missions/:id/skip` | `sst.manage` |

Las actividades mensuales manuales exigen un checklist de al menos tres puntos,
todos marcados, y una nota de cierre o evidencia. El checklist queda guardado en
`metadata.checklist` de la misión.

## Interfaz

La Ruta SST está integrada en el Consolidado y se organiza por las fases del
Decreto 1072 de 2015:

- `/app/sst/consolidado?fase=planear`: obligaciones de Planear, puesta en
  marcha de la empresa, checks y estándares del ciclo Planear.
- `/app/sst/consolidado?fase=hacer`: obligaciones de Hacer y hub completo del
  mes. Incluye inspecciones y las actividades mensuales (comités, EPP, EMO,
  capacitación, indicadores, afiliaciones, vencimientos y mejora) con checklist
  de cierre.
- `/app/sst/consolidado?fase=verificar`: obligaciones de Verificar, accesos a
  indicadores y auditoría, y **Mi progreso** (XP, nivel, racha e insignias).
- `/app/sst/consolidado?fase=actuar`: obligaciones de Actuar, acciones de
  mejora e investigación AT/EL.
- `/app/sst/inspecciones`: hub específico de inspecciones. Reutiliza
  `SstEquipmentPanel` para equipos y agrega el checklist de áreas.
- `/app`: tarjeta de Ruta SST con avance del mes y siguiente paso, enlazada al
  Consolidado con la fase correspondiente.

Las rutas antiguas `/app/sst/ruta`, `/app/sst/campana` y
`/app/sst/ronda-mensual` redirigen al Consolidado conservando el contexto. El
menú SST conserva solo **Mapa PHVA** y **Consolidado SG-SST**.

## Actividades mensuales

La ronda mensual no es solo de inspecciones. También cierra:

| Actividad | Checklist de cierre |
| --- | --- |
| Comités | Reunión, asistencia, acta y compromisos. |
| EPP | Entregas, reposiciones, EPP especial y stock. |
| EMO | Vencimientos, pendientes, recomendaciones y privacidad. |
| Capacitación | Ejecución, asistencia, evaluación y evidencia. |
| Indicadores | Accidentalidad, enfermedad laboral, ausentismo y guardado. |
| Afiliaciones | Ingresos, retiros, pendientes y soportes. |
| Vencimientos | Contratos, licencias, certificados y archivo. |
| Mejora | Acciones abiertas, vencidas y cierres con evidencia. |
| Entorno saludable | Agua potable, residuos y actividad de bienestar. |

El cierre se registra en la misión de campaña; el dato operativo sigue viviendo
en su módulo. No se crean formularios paralelos.

## Inspección de áreas

El checklist cubre orden y aseo, iluminación, instalaciones eléctricas, rutas y
señalización, químicos, residuos, guardas y ergonomía. Al guardar:

1. Se crea un registro `inspeccion` en `sst.management_records` con checklist,
   resultado, evidencia y próxima fecha.
2. Se actualiza `last_inspection_at` del área.
3. Si hay hallazgos con acción correctiva, se crea un registro `mejora` con
   fecha de vencimiento.

## Pruebas

- `frontend/e2e/sst-campaign.spec.ts` cubre la Ruta integrada por fases del
  Decreto 1072, la ronda mensual, el hub de inspecciones, las redirecciones y la
  tarjeta de inicio.
- Verificación manual de API: crear equipos, inspeccionar uno y comprobar el
  avance de la misión; inspeccionar un área y comprobar el avance de la ronda.

## Fuera de alcance

- Inspecciones a trabajadores.
- Rankings públicos.
- Ampliar automáticamente el set legal 7/21/60.
- Sustituir los módulos existentes por formularios de misión.

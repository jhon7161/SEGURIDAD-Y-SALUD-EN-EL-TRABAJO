# Ruta SST (documento histórico)

> **Ciclo anual (vigente):** la entrada `/app/sst` abre el **Ciclo anual**
> (`?seccion=ciclo`), con el **Mapa PHVA** en `?seccion=mapa` como espacio único
> de estándares (botonera fija de 10 componentes + estándar incrustado) y el
> diseño guiado en `?seccion=diseno`. El antiguo **Consolidado/Dashboard** se
> retiró: `?seccion=dashboard` y `/app/sst/consolidado` redirigen al Ciclo
> anual o al componente solicitado (`?seccion=mapa&componente=NN`); las rutas
> antiguas (`/app/sst/ruta`, `/app/sst/ronda-mensual`, `/app/sst/campana`)
> redirigen al Ciclo anual. Ver `docs/SST-ECOSISTEMA-CICLO-ANUAL.md`.
>
> **Referencia histórica:** la Ruta SST por fases y etapas ya no se renderiza;
> este documento conserva la especificación funcional de la Ruta retirada.

La **Ruta SST** fue la guía del SG-SST por fases del Decreto 1072 de 2015 y
compartía año, mes, sede, consultas y estados con el Consolidado.

La guía sigue el **Decreto 1072 de 2015**, en especial el artículo
**2.2.4.6.4** (SG-SST como proceso lógico y por etapas) y las obligaciones del
**Capítulo 6** (artículos 2.2.4.6.1 a 2.2.4.6.42).

## 1. Navegación

El menú lateral **SST · SG-SST** conserva únicamente:

- **Mapa PHVA**
- **Consolidado SG-SST**

La Ruta se abre dentro del Consolidado con la fase y la etapa activas en la URL:

```text
/app/sst/consolidado?fase=planear&etapa=politica
/app/sst/consolidado?fase=planear&etapa=soporte
/app/sst/consolidado?fase=hacer&etapa=mes
/app/sst/consolidado?fase=verificar&etapa=auditoria
/app/sst/consolidado?fase=actuar&etapa=requisitos
```

Los parámetros `year`, `month` y `site` se conservan al cambiar de fase, etapa
o al entrar y volver de un estándar. Si no se indica `etapa`, el sistema abre la
primera etapa pendiente de la fase (o la primera etapa en Hacer, Verificar y
Actuar).

Las rutas antiguas siguen funcionando como alias y redirigen al Consolidado:

| Ruta antigua | Destino |
|---|---|
| `/app/sst/ruta` | `/app/sst/consolidado` |
| `/app/sst/ruta?vista=preparacion` | `/app/sst/consolidado?fase=planear` |
| `/app/sst/ruta?vista=mes` | `/app/sst/consolidado?fase=hacer` |
| `/app/sst/ruta?vista=progreso` | `/app/sst/consolidado?fase=verificar` |
| `/app/sst/ronda-mensual` | `/app/sst/consolidado?fase=hacer` |
| `/app/sst/campana` | `/app/sst/consolidado` |

El **Consolidado SG-SST** no tiene una barra de secciones aparte: muestra solo
la **Ruta SST** y el acceso **Mapa PHVA** en el encabezado. Cada módulo conserva
una sola entrada canónica y aparece dentro de la etapa que le corresponde:

- **Inspecciones:** se abre desde la etapa **Actividades del mes** de **Hacer**;
  es la pantalla donde se ejecutan los checklist y se actualizan equipos, áreas
  y misiones.
- **Comunicación y casos:** una sola página
  (`/app/sst/comunicacion`) con canales, reportes y bandeja de casos.
  `/app/sst/casos` redirige allí; `/casos/nuevo` y `/casos/:id` siguen para
  crear y detallar.
- **Entorno saludable:** la pestaña de Medicina laboral
  (`/app/sst/salud?seccion=entorno`) y `/app/sst/entorno-saludable` cargan en
  línea los estándares **3.1.8** (agua y saneamiento), **3.1.9** (residuos) y
  **3.1.7** (estilos de vida) sobre el mismo registro, sin duplicar capturas ni
  redirigir al mapa PHVA.
- **Rendición de cuentas:** es el estándar **2.6.1**, cargado en línea dentro de
  Dirección en `/app/sst/direccion?seccion=rendicion`. La acción de **Gestión y
  presupuesto** abre el estándar 2.6.1 y `/app/sst/direccion/rendicion` redirige
  a la pestaña de Dirección conservando el año.
- **Mapa PHVA:** entrada propia del menú y enlace en el encabezado del
  Consolidado.

## 2. Fases de la Ruta

| Fase | Contenido | Artículos del Decreto 1072 |
|---|---|---|
| **Planear** | Alcance, política, objetivos, responsabilidades del empleador, ARL y trabajadores, capacitación, documentación, comunicación, identificación de peligros, evaluación inicial y planificación anual | 2.2.4.6.1 a 2.2.4.6.18 |
| **Hacer** | Aplicación del SG-SST: controles, plan de emergencias, gestión del cambio, adquisiciones, contratación y actividades mensuales | 2.2.4.6.23 a 2.2.4.6.28 |
| **Verificar** | Indicadores, evaluación del desempeño, autoevaluación, auditoría anual y revisión por la alta dirección | 2.2.4.6.19 a 2.2.4.6.22 y 2.2.4.6.29 a 2.2.4.6.31 |
| **Actuar** | Investigación de incidentes, accidentes y enfermedades laborales; acciones preventivas, correctivas y mejora continua | 2.2.4.6.32 a 2.2.4.6.34 |

Cada fase funciona como un **sistema por etapas**: se muestra una lista de
etapas ordenadas y solo se abre el contenido de la etapa activa. Los pendientes
de la fase aparecen como avisos compactos dentro de la misma fase, no como una
sección separada de “Atención de hoy”.

| Fase | Etapas |
|---|---|
| **Planear** | 1. Política y objetivos · 2. Evaluación inicial y GTC 45 · 3. Plan Anual · 4. Capacitación · 5. Soporte y configuración |
| **Hacer** | 1. Actividades del mes · 2. Módulos operativos · 3. Requisitos de Hacer |
| **Verificar** | 1. Indicadores y AT/EL · 2. Mi progreso · 3. Auditoría 7/21/60 · 4. Requisitos de Verificar |
| **Actuar** | 1. Acciones y AT/EL · 2. Requisitos de Actuar |

Cada etapa muestra:

1. Las **obligaciones del Capítulo 6** cuando es una etapa de requisitos, tomadas
   de `SST_LEGAL_OBLIGATIONS` y `SST_LEGAL_OBLIGATION_PHASES`.
2. El **estado real** de los estándares asociados según la autoevaluación.
3. Enlaces directos a cada estándar y a los módulos de la etapa.
4. La vista operativa existente cuando aplica.

### Planear

La Ruta muestra primero la **Ruta de planeación anual** con el orden legal:

1. **Política y objetivos del SG-SST** (`2.1.1 + 2.2.1`): la política incluye
   los objetivos mínimos y estos se documentan con indicador, meta, periodo y
   responsable.
2. **Evaluación inicial y GTC 45** (`2.3.1 + 4.1.1 + 4.1.2`): peligros, riesgos
   valorados y brechas que alimentan el plan y la capacitación.
3. **Plan Anual de Trabajo** (`2.4.1`): alineado con los objetivos y construido
   con las brechas de la evaluación inicial.
4. **Plan de Capacitación** (`1.2.1 + 1.2.2 + 1.2.3`): enfocado en identificar
   los peligros y controlar los riesgos de la empresa; documentado, con personal
   idóneo, todos los niveles y poblaciones, inducción previa al inicio y
   revisión anual con el COPASST o Vigía y la alta dirección.

La interfaz de Planear muestra las cuatro primeras etapas como un sistema
ordenado: al seleccionar una etapa se muestra su paso correspondiente con
estado, resumen, botón principal y **Ver detalle**. La etapa **Soporte y
configuración** reúne los módulos de soporte (Afiliaciones, Comités, Inducción y
capacitación, Comunicación y casos, Gestión y presupuesto), la Configuración y
planeación anual, las obligaciones del Decreto 1072 y Puesta en marcha y
estándares de Planear. Arriba se muestra un solo **Siguiente paso de Planear**.

Además incluye `SstImplementationRoutePage` dentro de la sección plegable de
soporte: explica si aplican **7, 21 o 60 estándares**, verifica trabajadores,
actividad económica, sedes, responsable, política y comités, y muestra solo los
estándares del ciclo **Planear**.

### Hacer

- **Actividades del mes:** incluye `SstMonthlyRoundPage` con actividades
  mensuales, inspecciones, vencimientos y cierres con checklist. El dato
  operativo sigue viviendo en su módulo; el cierre queda en la campaña.
- **Módulos operativos:** EPP, Vigilancia epidemiológica, Emergencias y
  recursos, Riesgos e higiene, Entorno saludable y Compras, proveedores y
  gestión del cambio.
- **Requisitos de Hacer:** obligaciones del Decreto 1072 de la fase.

### Verificar

- **Indicadores y AT/EL:** tarjeta del módulo de accidentalidad e indicadores.
- **Mi progreso:** integra `SstRouteProgressView` como refuerzo visual. El
  cumplimiento legal se calcula con la autoevaluación y las obligaciones, no con
  XP ni insignias.
- **Auditoría 7/21/60:** Modo auditoría con búsqueda, filtro y tabla de los 60
  estándares.
- **Requisitos de Verificar:** obligaciones de la fase.

### Actuar

- **Acciones y AT/EL:** accesos a mejora e investigación de AT/EL.
- **Requisitos de Actuar:** obligaciones de la fase, visibles como contenido
  principal.

## 3. Datos y sincronización

El **Consolidado SG-SST** es dueño del contexto de la página:

- año (`year`) y mes (`month`);
- sede (`site`);
- responsable, actividad económica, cuestionarios y demás consultas.

La Ruta recibe `year`, `month` y `siteId` y reutiliza la misma caché de
consultas. Al cambiar el año o la sede en la barra del Consolidado, la Ruta y
sus estándares se recalculan con ese contexto. Al cerrar una actividad o
actualizar un estándar, las consultas compartidas se refrescan.

La sede se conserva en la URL y en el regreso desde un estándar. Los datos que
son de empresa (por ejemplo, la autoevaluación) siguen siendo de empresa.

Reglas de cumplimiento:

- La ruta no crea tablas, formularios ni registros paralelos.
- El estado de cada obligación sale de `sst.self_assessment_items`.
- La gamificación (XP, nivel, racha e insignias) es solo refuerzo y no marca
  obligaciones como cumplidas.
- No se exponen datos clínicos individuales.

## 4. Implementación

- `frontend/src/features/tenant/sst/SstConsolidatedPage.tsx`: contenedor único;
  renderiza la Ruta integrada y sincroniza año, mes y sede.
- `frontend/src/features/tenant/sst/SstRoutePage.tsx`: conmutador de fases,
  obligaciones del Decreto 1072, Ruta de planeación anual (política y
  objetivos, evaluación inicial y GTC 45, plan anual y plan de capacitación) y
  redirección de rutas antiguas.
- `frontend/src/features/tenant/sst/SstImplementationRoutePage.tsx`: contenido
  de Planear y estándares del ciclo Planear.
- `frontend/src/features/tenant/sst/SstMonthlyRoundPage.tsx`: contenido de
  Hacer y ronda mensual.
- `frontend/src/features/tenant/sst/SstRouteProgressView.tsx`: Mi progreso
  dentro de Verificar.
- `frontend/src/features/tenant/sst/sstLegalCatalog.ts`: obligaciones y mapa de
  fases del Capítulo 6.
- `frontend/src/features/tenant/TenantLayout.tsx`: menú SST con dos entradas.
- `frontend/src/App.tsx`: Consolidado y alias de redirección.
- `frontend/src/features/tenant/sst/StandardWorkspacePage.tsx`: regreso al
  Consolidado conservando fase, año y sede.

## 5. Pruebas

```powershell
cd frontend
npm run typecheck
npm run lint
npm run build
npm run test:standards
npx playwright test e2e/sst-route.spec.ts e2e/sst-campaign.spec.ts
npx playwright test e2e/sgsst.spec.ts
```

Las pruebas verifican:

- que el menú SST solo muestre **Mapa PHVA** y **Consolidado SG-SST**;
- que la Ruta se renderice dentro del Consolidado sin enlaces a
  `/app/sst/ruta`;
- que las cuatro fases del Decreto 1072 cambien sin salir del Consolidado;
- que las rutas antiguas redirijan conservando parámetros;
- que los estándares abiertos desde la Ruta vuelvan a la fase correcta;
- que el Consolidado no desborde en móvil ni genere errores de consola.

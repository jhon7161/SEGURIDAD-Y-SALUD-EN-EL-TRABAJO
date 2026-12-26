# Consolidado SG-SST

> **Documento histórico (Consolidado retirado).** El Dashboard por componentes
> ya no existe como pantalla. `/app/sst` abre el **Ciclo anual**; el trabajo con
> estándares y componentes vive en **Mapa PHVA** (`?seccion=mapa`) con una
> botonera fija de 10 componentes y el estándar incrustado en la misma página.
> `?seccion=dashboard` redirige al Ciclo anual o al componente solicitado
> (`?seccion=mapa&componente=NN`) y `/app/sst/consolidado` redirige a
> `?seccion=ciclo`. Lo propio del Dashboard se reubicó: **Alertas y
> vencimientos** en Ciclo anual, **Documentos del SG-SST** y **Glosario SST**
> en Mapa PHVA y **Responsabilidades por perfil** en Diseño SG-SST (paso
> Dirección y RACI). Ver `docs/SST-ECOSISTEMA-CICLO-ANUAL.md`.

## 1. Objetivo

El **Consolidado SG-SST** es un **Dashboard SG-SST** que permite gestionar los
60 estándares oficiales agrupados en 10 componentes de gestión. No crea
formularios, registros ni tablas nuevas: lee la autoevaluación, los registros
de los estándares y los módulos existentes.

- Ruta: `/app/sst/consolidado` (`?year=AAAA&componente=05`).
- Rutas antiguas: `/app/sst/sgsst`, `/app/sst/sgsst/:componentCode`,
  `/app/sst/sgsst/configuracion`, `/app/sst/ruta`, `/app/sst/ronda-mensual` y
  `/app/sst/campana` redirigen al Consolidado; el dashboard limpia los
  parámetros antiguos `fase`, `etapa`, `vista` y hashes.
- El **Mapa PHVA** sigue siendo la fuente de cumplimiento, edición y
  autoevaluación.
- El Consolidado muestra **únicamente el dashboard**: ya no renderiza la Ruta
  SST por fases/etapas, avisos de fase, configuración, auditoría ni selector de
  sede. La lista de estándares fijados tampoco se muestra en esta ruta.
- El dashboard se organiza en:
  - Cabecera con Resolución 0312 de 2019, plan aplicable, selector de año,
    selector de mes de indicadores y botones **Alertas y vencimientos**,
    **Documentos del SG-SST**, **Comparar con `<año anterior>`**,
    **Glosario SST** y **Responsabilidades por perfil**.
  - KPIs **60 estándares · 10 componentes · 4 fases PHVA**.
  - Estado general de cumplimiento ponderado sobre estándares únicos.
  - Distribución por ciclo PHVA.
  - Componente más crítico con acciones recomendadas.
  - Bloque de **Indicadores del SG-SST** (estructura, proceso y resultado).
  - Grid de 10 componentes y detalle con pestañas **Actividades**, **Documentos**
    y **Seguimiento**.
  - Regla visible de evidencia única compartida entre componentes.
- Cada estándar tiene un componente principal y relaciones de evidencia
  compartida. El cumplimiento global se calcula sobre estándares únicos con
  ponderación oficial; no se suman porcentajes de componentes.
- Accesos únicos: los ítems del dashboard abren módulos y estándares existentes;
  **Comunicación y casos** en `/app/sst/comunicacion`; la rendición de cuentas
  se carga dentro de **Dirección** en `/app/sst/direccion?seccion=rendicion`; las
  rutas antiguas `/app/sst/casos`, `/app/sst/entorno-saludable` y
  `/app/sst/direccion/rendicion` redirigen a su destino canónico sin borrar
  datos.

## 2. Alcance

El dashboard usa el alcance de empresa definido por la autoevaluación del año
seleccionado. El selector de año usa `?year=<year>` y el componente seleccionado
`?componente=<01..10>`. Los estándares aplicables dependen del plan 7, 21 o 60
de la empresa; el catálogo de referencia siempre contiene los 60 estándares
oficiales.

### Regreso desde un estándar

Los enlaces del dashboard a los estándares agregan `from=consolidado` y `year`.
El estándar muestra el botón **← Volver al Dashboard** junto al de **← Volver
al mapa PHVA**. Al volver, el dashboard conserva el año seleccionado y limpia
cualquier parámetro antiguo.

## 3. Secciones

La interfaz visible se organiza así:

0. **Dashboard SG-SST:** única vista del Consolidado.
   - Indicadores 60 estándares, 10 componentes y 4 fases PHVA.
   - Estado general de cumplimiento ponderado y distribución por ciclo PHVA.
   - Componente más crítico con acciones recomendadas.
   - Grid de los 10 componentes de gestión.
   - Detalle del componente con pestañas **Actividades**, **Documentos** y
     **Seguimiento**.
   - Regla clave de evidencia única compartida.
1. **Componentes de gestión:**
   - **01 Direccionamiento y gobierno del SG-SST**
   - **02 Planificación y cumplimiento legal**
   - **03 Capacitación y competencias**
   - **04 Participación y comités**
   - **05 Gestión de la salud y vigilancia epidemiológica**
   - **06 Gestión de peligros y riesgos**
   - **07 Gestión de accidentes y enfermedades laborales**
   - **08 Preparación y respuesta ante emergencias**
   - **09 Gestión de contratistas, compras y cambios**
   - **10 Evaluación y mejoramiento continuo**

El catálogo de componentes y el mapa de estándares viven en
`sstComponentsCatalog.ts` y se validan en desarrollo: 60 estándares con un único
componente principal, 10 componentes y destinos únicos por ítem. Las evidencias
compartidas se vinculan sin duplicar registros ni sumar dos veces el
cumplimiento.

## 3.1 Indicadores de estructura, proceso y resultado

El dashboard incluye el bloque **Indicadores del SG-SST** con tres familias
sincronizadas:

- **Estructura (11):** batería de los 11 aspectos del artículo 2.2.4.6.20 del
  Decreto 1072; se calcula con el estado de los estándares de la autoevaluación
  que alimentan cada aspecto (2.1.1, 2.2.1, 2.4.1, 1.1.1/1.1.2, 1.1.3,
  4.1.1/4.1.2, 1.1.6/1.1.7, 2.5.1, 3.1.1, 5.1.1/5.1.2 y 1.2.1/1.2.2/1.2.3).
- **Proceso (18):** indicadores base del artículo 2.2.4.6.21 y de apoyo, con
  meta, periodo, responsable, resultado y fórmula. El resultado se calcula en
  vivo con `useSstProcessIndicatorResults` desde las fuentes reales (plan anual
  2.4.1, cursos, controles GTC 45, EPP, EMO, registros de gestión, AT/EL, SVE,
  presupuesto, comités, emergencias, mediciones ambientales y autoevaluación);
  las metas y análisis propios se conservan desde 6.1.1 y los indicadores
  propios siguen apareciendo en la familia.
- **Resultado (15):** seis indicadores mínimos obligatorios de la Resolución
  0312 (3.3.1 a 3.3.6) calculados con `useSstIndicatorData` y nueve
  resultados complementarios del artículo 2.2.4.6.22 calculados en vivo con
  `useSstProcessIndicatorResults` (matriz legal 2.7.1, objetivos 2.2.1, plan
  anual 2.4.1, auditoría 6.1.2, acciones de mejora 7.1.3, SVE 3.1.4,
  rehabilitación 3.1.6, controles GTC 45 4.1.2 y mediciones ambientales
  4.1.4). Si la fuente no tiene registros se usa el puntaje del estándar en la
  autoevaluación y, como respaldo final, el resultado registrado en 6.1.1.

Cada fila base de estructura y proceso, cada tarjeta oficial de resultado y
cada fila de resultado complementario es un enlace al estándar fuente con
`year`, `from=consolidado` y `section=indicadores`; las filas propias no tienen
enlace. El parámetro `section=indicadores` identifica el origen y mantiene
únicos los enlaces visibles frente a los documentos del componente seleccionado
y el botón de cronograma. En Mediciones la columna **Estándar** de proceso y
resultados complementarios abre el mismo estándar con `seccion=proceso` o
`seccion=resultado-decreto`, de modo que no se repite un enlace dentro de la
misma vista. Así, un clic en cualquier indicador base lleva a su registro fuente
sin crear pantallas ni datos nuevos.

Estructura, proceso y resultado se leen con `useSstIndicatorFamilies(year)`;
no hay botones de precarga. Un único botón abre el módulo de mediciones con el
ancla de la familia activa (y conserva `?year=` cuando el año no es el actual).
No se agregan tablas, endpoints ni registros nuevos.

#### Filtro mensual de indicadores

En la cabecera del Dashboard, junto al selector `Año`, está el selector `Mes`
(`aria-label="Mes de los indicadores"`) con las opciones **Todo el año** y
**Enero…Diciembre**. Se persiste en la URL como `mes=01..12` o `mes=todo` y se
conserva al cambiar de año o de componente:

- Por defecto se selecciona el **mes actual** cuando el año consultado es el
  año actual. En años anteriores el valor por defecto es **Todo el año**,
  salvo que el usuario elija un mes explícitamente.
- El filtro solo modifica las filas con periodicidad **Mensual** según la ficha
  del estándar 6.1.1: **Cumplimiento de inspecciones, Oportunidad en el reporte
  de AT/EL, Participación del COPASST, Investigación de incidentes, AT y EL y
  Actualización del registro estadístico** (proceso), y **3.3.1 Frecuencia,
  3.3.2 Severidad y 3.3.6 Ausentismo** (resultado). Los indicadores anuales,
  semestrales, trimestrales y de estructura conservan su valor del año.
- Con **Todo el año** se muestran los resultados anuales acumulados de siempre.
- **Actualización del registro estadístico (3.2.3)** toma su fuente de la
  autoevaluación anual: al elegir un mes muestra el resultado anual del estándar
  3.2.3. Los indicadores propios con periodicidad mensual sin fuente mensual se
  marcan como **Sin apertura mensual** y se consultan en **Todo el año**.
- El bloque de indicadores muestra el periodo activo (`Periodo: Mayo de 2026` o
  `Periodo: Todo el año 2026`). Las tarjetas mensuales indican el mes
  (`Resultado may 2026`), mientras las anuales mantienen `Resultado <año>`.
- El enlace **Abrir módulo de indicadores** conserva el `mes` seleccionado.
- Los cálculos se reutilizan en `indicatorPeriods.ts`, `indicatorMonthly.ts`,
  `useSstIndicatorFamilies.ts`, `useSstProcessIndicatorResults.ts` y
  `TenantSstMeasurementsPage.tsx`; no se crean tablas ni endpoints.

### 3.2 Comparación de los dos últimos años

En cumplimiento del **artículo 2.2.4.6.16 del Decreto 1072 de 2015** (numeral 8
y parágrafo 1), la cabecera del Dashboard ofrece el botón **Comparar con
`<año anterior>`**, junto al botón **Documentos del SG-SST**.
Al dar clic se abre en **pantalla completa** el componente
`SstIndicatorComparisonView`, que consulta el año anterior con
`useSstIndicatorFamilies(year - 1, { enabled: true })` y muestra las pestañas
de familia, el resultado del año anterior, el del año actual, la variación en
puntos porcentuales y la lectura (Mejora, Desmejora, Sin cambio o Sin dato).
Incluye **Volver** para cerrar la vista y **Volver al Dashboard** para regresar
a `/app/sst/consolidado?year=<año>`. Para los indicadores oficiales 3.3.1 a
3.3.6 un valor menor es mejor.

El mismo componente de pantalla completa se abre desde **Mediciones**
(que además permite seleccionar el año con `?year=`), desde **6.1.1** y desde
la **Evaluación inicial 2.3.1**. En `2.3.1` se conserva el botón **Comparar los 2
últimos años**; el tablero de análisis estadístico de AT/EL ya no se muestra en
los estándares: se consulta en **Mediciones** (`#analisis-atel`). Las fuentes sin
información del año anterior se muestran como **«Sin dato»** y no se reutiliza
el valor del otro año.

### 3.3 Documentos exigidos del artículo 2.2.4.6.12

En la cabecera del Dashboard, junto al selector de año, está el botón
**Documentos del SG-SST**. Al dar clic abre en pantalla completa el componente
`SstDocumentaryRequirementsView` con:

- Los **16 documentos** que el empleador debe mantener disponibles y
  actualizados conforme al artículo 2.2.4.6.12 del Decreto 1072 de 2015.
- Sección **PDF firmados cargados** con los documentos subidos y firmados en
  `sst.standard_evidence` (título, estándar, entidad o firmante, fecha de
  firma, cargado por y botón **Abrir PDF firmado** mediante URL firmada).
- Sección **Actas de comités** con las actas del año seleccionado del COPASST y
  del Comité de Convivencia Laboral (conformación, escrutinio y reuniones);
  incluye botón para abrir el PDF firmado cuando está cargado y muestra
  «Acta generada · sin PDF firmado» cuando aún no tiene PDF.
- Resumen de estados (cumplen, parciales, pendientes, no cumplen, no aplica)
  calculado con la autoevaluación del año seleccionado y los estándares fuente
  de cada documento.
- Soporte descrito en la autoevaluación y enlaces únicos a los estándares
  relacionados para revisar o cargar evidencia.
- Notas de los parágrafos 1 a 3 del artículo 2.2.4.6.12: formatos permitidos,
  custodia, claridad, actualización, difusión, consulta y confidencialidad.
- Sección de conservación documental del artículo 2.2.4.6.13, con la retención
  mínima de **20 años desde el cese de la relación laboral** para los registros
  de salud, exámenes, mediciones ambientales, capacitación y EPP.
- Botones **Volver** y **Volver al Dashboard**.

Los textos legales se comparten con el estándar **2.5.1** desde
`documentaryRequirements.ts`; la vista no crea tablas ni endpoints nuevos.

### 3.4 Alertas y vencimientos accionables

En la cabecera del Dashboard, junto a los demás accesos, está el botón
**Alertas y vencimientos**. Al dar clic abre en **pantalla completa** el
componente `SstDashboardAttentionView` (patrón `FullScreenView`), que muestra la
bandeja accionable, el seguimiento de plan/acciones/auditoría/revisión y los
riesgos críticos. Incluye **Volver** y **Volver al Dashboard**.

La vista calcula los datos en vivo con `useSstDashboardAttention(year, open)` a
partir de los datos operativos existentes; las consultas se activan solo al
abrir la vista (no se cargan en la carga inicial del Dashboard). No crea tablas,
endpoints ni registros: aporta detalle accionable (fechas, responsables y enlace
al estándar fuente) sin repetir porcentajes ni estándares de los indicadores y
componentes.

- **Bandeja de alertas** con filtros por severidad (**Todas**, **Vencidas**,
  **Próximas** y **Pendientes**), conteo por severidad y expansión **Ver
  todas**/**Mostrar menos**. Cada alerta se ordena por severidad y fecha e
  incluye título, detalle con responsable o recomendación, fecha límite cuando
  aplica y enlace **Abrir estándar `<código>`** con `year`, `from=consolidado` y
  una sección única (`alerta-…`) para no duplicar enlaces.
- **Fuentes de las alertas:**
  - Plan Anual **2.4.1** (`matrix_rows`): actividades pendientes vencidas o que
    vencen en los próximos 30 días, con responsable y fecha de fin.
  - Acciones de mejora (`management_records` con `record_type='mejora'`):
    abiertas vencidas o próximas a vencer, con responsable, y conteo de
    cerradas.
  - Controles GTC 45 (`risk-controls`): controles sin verificar con vencimiento
    próximo o vencido (responsable, tipo de control y nivel de riesgo) y un
    agregado de controles pendientes sin vencimiento cercano; estándar
    **4.2.1**.
  - EMO (`occupational-exams`): última evaluación finalizada por trabajador con
    próxima fecha vencida o dentro de 30 días; estándar **3.1.4**.
  - Emergencias (`emergency`): simulacros planeados próximos o vencidos y
    certificaciones de brigadistas por vencer; estándares **5.1.1** y
    **5.1.2**.
  - Comités (`committees`): próxima reunión del COPASST o del Comité de
    Convivencia vencida o próxima, actas sin PDF firmado y reuniones
    pendientes al cierre del periodo; estándares **1.1.6** y **1.1.8**.
  - Auditoría (`audits/overview`): recomendaciones abiertas por estándar con
    resultado, fecha y compromiso; estándar fuente.
  - Revisión por la alta dirección: estado del estándar **6.1.3** cuando no está
    cumplido, con fecha compromiso y responsable.
  - Reportes del artículo 28 (cuando la autoevaluación está finalizada):
    radicación de la autoevaluación y el plan a la ARL, reporte de avances a la
    ARL (3 o 6 meses según el resultado, obligatorio si no es aceptable) e
    informe de avances de julio; estándar **7.1.4**.
  - Curso de 50 horas (`courses`): personas sin certificado aprobado y
    certificados aprobados vencidos o próximos a vencer; estándar **1.2.3**.
  - Documentos del artículo 2.2.4.6.12: conteo de documentos sin PDF firmado
    cargado en `standard-evidence`, con enlace al estándar **2.5.1** y a la
    vista **Documentos del SG-SST**. El estándar **2.5.1** muestra los 16
    documentos como tarjetas con estado, estándares fuente y PDF firmados
    cargados.
- **Seguimiento operativo** con contadores de Plan Anual (pendientes, vencidas,
  próximas), Acciones (abiertas, vencidas, cerradas), Auditoría
  (recomendaciones abiertas, no conformes, observaciones, estándares auditados)
  y Revisión por la alta dirección (estado y fecha compromiso), con accesos
  directos a **2.4.1**, **7.1.1**, **6.1.2** y **6.1.3**.
- **Riesgos críticos y controles:** cuenta riesgos evaluados de la matriz GTC 45,
  riesgos críticos (intolerables e importantes), críticos con controles
  pendientes, controles verificados y pendientes, y lista los riesgos críticos
  priorizados con su nivel y avance de controles; enlaza a **4.2.1** y
  **4.1.2**.

Los enlaces de la vista se verifican en E2E para que sean únicos dentro de ella
y para que cada alerta abra el estándar correspondiente.

### 3.5 Glosario SST

El botón **Glosario SST** de la cabecera abre en pantalla completa
`SstGlossaryView` con:

- Las **36 definiciones** del artículo 2.2.4.6.2 del Decreto 1072 de 2015 y la
  definición de SG-SST del artículo 2.2.4.6.4, reutilizando
  `SST_LEGAL_GLOSSARY` del catálogo normativo (`sstLegalCatalog.ts`) sin
  duplicar textos.
- Búsqueda sin distinción de tildes por término, definición, artículo y
  estándares relacionados.
- Filtros por **grupo temático** (gestión, riesgos, salud y organización) y por
  **letra inicial**, con conteo de resultados en una región `aria-live`.
- Tarjetas con el término, su definición, el artículo de origen y enlaces
  únicos a los estándares relacionados con `year`, `from=consolidado` y
  `section=glosario-<id>`.
- Notas de los parágrafos 1 y 2 del artículo 2.2.4.6.2 sobre la equivalencia
  con salud ocupacional y la denominación COPASST/Vigía.
- Botones **Volver** y **Volver al Dashboard**.

### 3.6 Responsabilidades por perfil

El botón **Responsabilidades por perfil** de la cabecera abre en pantalla
completa `SstResponsibilitiesByRoleView` con los perfiles del Capítulo 6 del
Decreto 1072 de 2015:

- **Empleador o contratante**, **Alta dirección**, **Responsable del SG-SST**,
  **Trabajadores**, **COPASST o Vigía**, **ARL**, **Contratistas, proveedores y
  trabajadores cooperados o en misión** y **Servicios privados de SST y médico
  especialista**.
- Pestañas accesibles (`role="tablist"`/`tab`) con navegación por flechas,
  Inicio y Fin, que muestran descripción, base legal, número de
  responsabilidades y estándares enlazados del perfil seleccionado.
- Cada responsabilidad incluye el artículo de origen, el texto de la obligación
  y enlaces únicos a los estándares relacionados (`section=perfil-<perfil>-<n>`)
  con el año seleccionado.
- Botones **Volver** y **Volver al Dashboard**.

El módulo de datos `sstRoleResponsibilities.ts` concentra los perfiles y sus
responsabilidades sin crear tablas ni endpoints; la vista es de solo lectura.

## 4. Fuentes de datos

| Fuente | Uso |
|---|---|
| `sst.self_assessments` / `sst.self_assessment_items` | Cumplimiento, estado, fecha compromiso, responsable y evidencia por estándar. |
| `GET /v1/tenant/sst/accountability` | Resumen consolidado de trabajadores, indicadores, comités, capacitación, EPP, higiene, emergencias, acciones, plan anual, presupuesto, casos, política, EMO y fuentes. |
| `sst.standard_records` | Datos de los estándares (política, responsable, plan, matrices y formularios). |
| `GET /v1/tenant/sst/courses` | Roster de cursos y resumen de aprobados para cobertura de capacitación. |
| `GET /v1/tenant/sst/risk-controls` | Controles GTC 45 verificados para intervención de riesgos prioritarios. |
| `GET /v1/tenant/sst/epp/deliveries` | Entregas de EPP completadas para cobertura de EPP. |
| `GET /v1/tenant/sst/occupational-exams` | EMO finalizados y vigentes para cobertura de EMO. |
| `GET /v1/tenant/committees` | Reuniones realizadas y esperadas del COPASST. |
| `GET /v1/tenant/sst/emergency` | Simulacros programados y ejecutados. |
| `GET /v1/tenant/sst/hygiene/config` y `.../measurements` | Factores ambientales habilitados y mediciones ejecutadas en el año. |
| `GET /v1/tenant/sst/management-records` | AT/EL con `metadata.report_date` e investigación, registros SVE y seguimiento. |
| `sst.standard_evidence` | Evidencia firmada por estándar. |
| `sst.sst_responsibles` | Responsable SST vigente, licencia y curso. |
| `sst.committees` | COPASST y Comité de Convivencia, periodos, integrantes y actas. |
| `sst.committee_acts` | Actas de conformación, escrutinio y reuniones con su PDF firmado cuando está cargado. |
| `sst.risk_assessments` / `sst.risk_controls` | GTC 45 y controles. |
| `sst.equipment` / `sst.equipment_events` | Equipos, inspecciones y mantenimiento. |
| `sst.occupational_exams` / `sst.occupational_recommendations` | EMO, conceptos y recomendaciones. |
| `sst.emergency_plans` / `sst.emergency_brigades` / `sst.emergency_drills` | Plan, brigada y simulacros. |
| `sst.management_records` | Plan Anual de Trabajo (2.4.1) y registros de gestión de todos los tipos. |
| `sst.cases` | Casos por áreas. |
| `sst.standard_audits` | Auditoría del Ministerio, recomendaciones abiertas y seguimiento de la revisión por la alta dirección. |
| `GET /v1/tenant/sst/standards/2.4.1/workspace` | Actividades del Plan Anual para alertas de vencimiento. |
| `GET /v1/tenant/sst/audits/overview` | Recomendaciones abiertas de auditoría por estándar con fecha, severidad y compromiso. |
| `sst.standard_evidence` | PDF firmados cargados para alertas documentales y vista de documentos. |
| `sstLegalCatalog.ts` (`SST_LEGAL_GLOSSARY`) | Glosario oficial reutilizado por la vista Glosario SST. |
| `core.sites` / `hr.employees` | Sedes, actividad, riesgo y trabajadores. |

## 5. Qué se retiró

- El catálogo de 22 componentes funcionales.
- Los 6 servicios transversales como “módulos”.
- La configuración de componentes y catálogos maestros.
- La sincronización de `sg_records` con sedes, colaboradores, riesgos y AT/EL.
- Los formularios de servicios que solo guardaban `scope` y `rules`.

Las tablas `sst.sg_*` y las rutas backend `/v1/tenant/sgsst/*` quedan dormidas
por compatibilidad; el frontend ya no las usa. No se deben volver a usar para
capturar datos de estándares.

### Evidencia de la redundancia retirada

En la empresa demo, el catálogo anterior tenía:

- 23 registros en el componente 02 (espejo de sedes/áreas).
- 33 registros en el componente 03 (espejo de colaboradores).
- 24 registros en el componente 09 (espejo de riesgos).
- 6 registros en el componente 13 (espejo de AT/EL).
- 0 registros en los 18 componentes restantes y en los 6 servicios.

Por eso el consolidado usa las fuentes originales y no `sg_records`.

## 6. Permisos

- `sst.read`: ver el consolidado.
- `sst.manage`: editar los estándares o módulos enlazados; el consolidado en sí
  es de solo lectura.
- Los datos médicos siguen las reglas de
  `docs/SST-PRIVACIDAD-EXPEDIENTE-MEDICO.md`: `sst.medical.read` ve el detalle
  clínico, `sst.medical.self` el expediente propio y `sst.medical.status` solo
  estado y fechas. El consolidado no expone el detalle clínico: muestra conteos
  y estados.

## 7. Pruebas

```powershell
cd frontend
npx playwright test e2e/sgsst.spec.ts
npx playwright test e2e/sst-route.spec.ts e2e/sst-campaign.spec.ts
npx playwright test e2e/app.spec.ts -g "Consolidado|SG-SST operativo|Mi día SST"
```

La suite valida:

- Redirección de `/app/sst/sgsst` al consolidado.
- Ruta SST integrada, ocho secciones y 60 estándares.
- Cambio entre empresa y sede.
- Apertura del SG-SST operativo de la sede.
- Enlace de regreso al Mapa PHVA.
- Botón **Volver al Dashboard** con año, sede y sección preservados.
- Bandeja de alertas: filtros de severidad, expansión, detalle accionable,
  enlaces únicos y apertura del estándar fuente.
- Glosario SST: 37 términos, búsqueda, filtros por grupo y letra, enlaces a
  estándares, pantalla completa y móvil sin desborde.
- Responsabilidades por perfil: ocho perfiles, navegación con teclado, base
  legal, estándares relacionados, pantalla completa y móvil sin desborde.
- Ausencia de errores de consola.

## 8. Límites

- El consolidado es una vista de lectura; no reemplaza la edición en el estándar.
- El detalle clínico del EMO no se muestra en la vista consolidada.
- La información de sede se limita a los módulos que ya tienen `site_id`.
- El cumplimiento legal sigue siendo de empresa; la sede es una vista operativa.

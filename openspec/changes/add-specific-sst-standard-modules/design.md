# Design

## Context

La autoevaluación ya existe en `sst.self_assessments` y `sst.self_assessment_items`. El catálogo `sst.standards_catalog` contiene los 60 estándares con ciclo, peso, criterio de verificación, `auto_rule`, `module_hint`, `action_path` y `evidence_kind`. `auto-evidence.ts` calcula 17 reglas automáticas; el resto se resuelve con `sst.management_records` o con evidencia manual genérica.

Los módulos existentes ya cubren parte del estándar: colaboradores y afiliaciones (1.1.4), comités (1.1.6 y 1.1.8), EMO y reubicaciones (3.1.x), riesgos y controles (4.1.x y 4.2.1), higiene y dosimetría (4.1.4), EPP (4.2.6) e inducción (1.2.2). Sin embargo, 1.1.1 no tiene historial ni vigencia, 1.1.3 usa el registro genérico de compras y 1.1.5 apunta a un soporte `otro` sin registro de trabajadores ni mediciones. La autoevaluación permite elegir un estado manual sin relación con el criterio de verificación.

## Goals / Non-Goals

**Goals:**
- Convertir cada estándar en un componente dedicado con evidencia específica y estado derivado, sin fallback genérico.
- Implementar los 60 componentes, uno por código, organizados en cuatro fases.
- Implementar a fondo 1.1.1, 1.1.3 y 1.1.5 en la fase 1.
- Producir un paquete de evidencia por estándar para auditoría del Ministerio.

**Non-Goals:**
- Implementar los 60 componentes en un solo despliegue; se construyen por fases dentro del cambio.
- Firmar electrónicamente los paquetes de evidencia.
- Integrar una API externa del Ministerio.
- Reemplazar los módulos existentes de EMO, EPP, higiene, comités o riesgos.

## Decisions

### 1. Registro maestro de espacios de trabajo

Se crea `sst.standard_workspace_definitions` con `standard_code` como llave, `component_key`, `workspace_type`, `evidence_kind`, `module_path`, `auto_rule`, `required_fields` (JSONB), `phase`, `is_active` y vigencias. El catálogo sigue siendo la fuente de código, título, criterio y peso; el registro maestro define el componente dedicado y cómo se demuestra el estándar.

**Alternativa descartada:** un mapa estático en TypeScript. No permite ajustar el alcance por empresa ni auditar cambios de configuración sin desplegar.

### 2. Estado derivado y ajuste manual auditado

`self_assessment_items` conserva `status`, `score`, `source` y `manual_override`, y agrega `override_reason`, `override_by` y `override_at`. La regla automática calcula el estado; el ajuste manual solo se permite con justificación y no se sobrescribe en el siguiente recálculo hasta que se revoque. La UI deja de ofrecer el selector genérico como mecanismo principal.

**Alternativa descartada:** eliminar por completo el ajuste manual. Algunos estándares admiten interpretación legal y requieren una decisión documentada.

### 3. Responsable del SG-SST sobre la tabla existente

Se amplía `sst.responsibility_assignments` para el registro `audience = 'sst_responsible'`: `start_date`, `end_date`, `change_reason`, `change_notes`, `replaced_by_id`, `license_file_path`, `license_expires_at`, `course_file_path`, `course_expires_at`. Un índice único parcial garantiza un solo responsable vigente por empresa. El historial son las filas inactivas con su vigencia y causa.

**Alternativa descartada:** una tabla nueva de responsables. Duplicaría la fuente que ya usa la regla `responsibility_sst` y complicaría la compatibilidad.

### 4. Asignación de recursos independiente de compras

Se crean `sst.resource_allocations` y `sst.resource_allocation_items` para el presupuesto y la ejecución. La categoría es configurable y el registro es manual; no exige una solicitud de compra. La proyección de EPP se guarda en `sst.epp_projection_runs` y `sst.epp_projection_items`, y al aprobarse genera o actualiza el rubro de EPP en `resource_allocations` con `source = 'epp_projection'`.

**Alternativa descartada:** reutilizar `sst.epp_budgets`. Solo cubre EPP y no tiene rubros, responsables ni evidencia por concepto.

### 5. Alto riesgo con registro explícito y vista de candidatos

Se crean `sst.critical_activities`, `sst.high_risk_workers` y `sst.special_measurements`. Los trabajadores se materializan desde una vista de candidatos (riesgo IV–V, actividad crítica o inclusión manual) para conservar vigencia, pensión especial y mediciones. La vista de candidatos se recalcula; el registro explícito conserva historia.

**Alternativa descartada:** una vista pura sin tabla. No permite fechas de inicio/fin, mediciones, soportes ni historial.

### 6. Dosimetría existente y mediciones especiales

`sst.dosimetry_records` sigue siendo la fuente para radiaciones ionizantes y para las alertas de higiene. `sst.special_measurements` cubre audiometría, espirometría, visión, psicosocial y otras mediciones. Una vista `sst.high_risk_measurement_status` unifica ambos orígenes para el estado de 1.1.5 y la UI.

**Alternativa descartada:** migrar dosimetría a una tabla nueva. Rompería el módulo de higiene y sus alertas.

### 7. Paquete de evidencia imprimible

El backend devuelve el paquete estructurado y una vista HTML imprimible; el navegador genera el PDF con impresión. No se agrega una librería de PDF en esta fase.

**Alternativa descartada:** generar PDF en servidor con `pdf-lib`. Agrega dependencia y complejidad de plantillas sin cambiar la evidencia.

### 8. Un componente dedicado por estándar

Cada código del catálogo se resuelve a un componente propio registrado en `standardComponents`. El registro es un mapa `Record<StandardCode, LazyExoticComponent<StandardComponentProps>>`; la autoevaluación renderiza el componente del código y, si falta, muestra `StandardConfigurationPending` sin formulario editable. Se permite compartir primitivas visuales (contenedor, carga de PDF, badges, timeline), pero no un formulario genérico que sustituya la evidencia específica.

Los tres componentes de la fase 1 son `Standard111Responsible`, `Standard113Resources` y `Standard115HighRisk`. Los demás siguen la convención `Standard<CCC><Nombre>` y se incorporan por fase; la prueba de cobertura exige 60 entradas exactas.

**Alternativa descartada:** un workspace genérico configurado por JSON. El usuario pidió explícitamente un componente por estándar y un formulario genérico volvería a ocultar qué evidencia corresponde a cada criterio.

### 9. Datos demo idempotentes

Un seed protegido por el slug `demo-integral` crea actividades críticas, seis trabajadores de alto riesgo, tres meses de dosimetría, un responsable con historial y un presupuesto con proyección EPP. El seed no toca otras empresas y puede ejecutarse nuevamente sin duplicar.

## Mapa de estándares y fases

Las cuatro fases forman parte de este cambio y se implementan en orden. La fase 1 desarrolla a fondo 1.1.1, 1.1.3 y 1.1.5. La fase 2 conecta módulos existentes al marco. La fase 3 convierte los registros genéricos en componentes con formularios específicos. La fase 4 cubre los estándares que requieren un formulario documental propio.

Todas las filas del mapa tienen un componente dedicado. La columna de evidencia describe el formulario del componente; no se usa un componente genérico para ningún código.

### Fase 1

| Código | Estándar | Componente | Evidencia |
|---|---|---|---|
| 1.1.1 | Responsable del SG-SST | `Standard111Responsible` | Responsable vigente, PDFs, cambio con causa e historial |
| 1.1.3 | Asignación de recursos para el SG-SST | `Standard113Resources` | Rubros manuales, ejecución, evidencia y proyección EPP |
| 1.1.5 | Trabajadores de alto riesgo y pensión especial | `Standard115HighRisk` | Registro, actividades críticas, mediciones y pensión especial |

### Fase 2

| Código | Estándar | Espacio de trabajo / evidencia |
|---|---|---|
| 1.1.2 | Responsabilidades en el SG-SST | Matriz de responsabilidades existente |
| 1.1.4 | Afiliación al Sistema General de Riesgos Laborales | Afiliaciones EPS/ARL/pensión |
| 1.1.6 | Conformación COPASST | Comités y actas |
| 1.1.8 | Conformación Comité de Convivencia Laboral | Comités y actas |
| 1.2.2 | Inducción y reinducción en SST | Cursos, evaluaciones y certificados |
| 2.1.1 | Política del SG-SST | Documento firmado y divulgación |
| 3.1.1 | Descripción sociodemográfica y diagnóstico de salud | Caracterización de colaboradores |
| 3.1.2 | Actividades de medicina del trabajo y promoción | EMO y actividades |
| 3.1.3 | Información al médico de los perfiles de cargo | Perfiles y remisión |
| 3.1.4 | Evaluaciones médicas ocupacionales | EMO y conceptos |
| 3.1.5 | Custodia de historias clínicas | Documento de custodia |
| 3.1.6 | Restricciones y recomendaciones médico-laborales | Recomendaciones y reubicaciones |
| 4.1.1 | Metodología de identificación de peligros | Matriz de riesgos |
| 4.1.2 | Identificación de peligros con participación | Matriz y caracterización de áreas |
| 4.1.4 | Mediciones ambientales, químicas, físicas y biológicas | Higiene ocupacional |
| 4.2.1 | Implementación de medidas de prevención y control | Controles de riesgos |
| 4.2.6 | Entrega de EPP y verificación con contratistas | Entregas, inventario y receipts |

### Fase 3

| Código | Estándar | Formulario específico |
|---|---|---|
| 1.1.7 | Capacitación COPASST | Evento, fecha, horas, asistencia y certificados |
| 1.2.1 | Programa de capacitación de promoción y prevención | Actividad, población, horas, fecha y responsable |
| 1.2.3 | Responsables con curso de 50 horas | Certificado, fecha, vigencia y responsable |
| 2.2.1 | Objetivos del SG-SST | Objetivo, indicador, meta, periodo y responsable |
| 2.3.1 | Evaluación inicial del SG-SST | Alcance, resultados y plan de acción |
| 2.4.1 | Plan Anual de Trabajo | Actividad, responsable, fecha, presupuesto y avance |
| 2.5.1 | Archivo y retención documental | Documento, serie, retención y disposición |
| 2.6.1 | Rendición de cuentas | Informe, audiencia, fecha y evidencia |
| 2.7.1 | Matriz legal | Requisito, fuente, aplicabilidad, cumplimiento y evidencia |
| 2.8.1 | Mecanismos de comunicación y auto reporte | Canal, público, fecha y mensaje |
| 2.9.1 | Adquisición de bienes y servicios | Criterio SST, evaluación y evidencia |
| 2.10.1 | Proveedores y contratistas | Proveedor, evaluación SST y evidencia |
| 2.11.1 | Gestión del cambio | Cambio, riesgo, acciones y aprobación |
| 3.1.7 | Estilos de vida y entornos saludables | Programa, actividad y participación |
| 3.1.8 | Agua potable, servicios sanitarios y basuras | Checklist, hallazgos y evidencia |
| 3.1.9 | Eliminación de residuos | Tipo, gestor, manifiesto y evidencia |
| 3.2.1 | Reporte de AT/EL | Evento, fecha, entidad y soporte |
| 3.2.2 | Investigación de AT/EL | Equipo, causas, acciones y evidencia |
| 3.2.3 | Registro y análisis estadístico de AT/EL | Periodo, análisis y conclusiones |
| 3.3.1 | Frecuencia de accidentalidad | Fórmula, numerador, denominador, periodo y resultado |
| 3.3.2 | Severidad de accidentalidad | Fórmula, numerador, denominador, periodo y resultado |
| 3.3.3 | Mortalidad por AT | Fórmula, numerador, denominador, periodo y resultado |
| 3.3.4 | Prevalencia de enfermedad laboral | Fórmula, numerador, denominador, periodo y resultado |
| 3.3.5 | Incidencia de enfermedad laboral | Fórmula, numerador, denominador, periodo y resultado |
| 3.3.6 | Ausentismo por causa médica | Fórmula, numerador, denominador, periodo y resultado |
| 4.2.3 | Procedimientos, instructivos, fichas y protocolos | Tipo, versión, aprobación y entrega |
| 4.2.4 | Inspecciones sistemáticas | Activo/área, checklist, hallazgo y acción |
| 4.2.5 | Mantenimiento periódico | Equipo, plan, ejecución y evidencia |
| 5.1.1 | Plan de emergencias | Plan, revisión, simulacro y análisis |
| 5.1.2 | Brigada de emergencias | Conformación, capacitación y dotación |
| 6.1.1 | Definición de indicadores | Indicador, fórmula, meta y resultado |
| 6.1.2 | Auditoría anual | Programa, ejecución, hallazgos e informe |
| 6.1.3 | Revisión por la alta dirección | Fecha, participantes, entradas y decisiones |
| 6.1.4 | Auditorías con COPASST | Plan, participación e informe |
| 7.1.1 | Acciones preventivas y correctivas | Acción, causa, responsable, cierre y eficacia |
| 7.1.2 | Mejora por revisión de la dirección | Acción, origen y verificación |
| 7.1.3 | Mejora por investigaciones de AT/EL | Acción, origen y verificación |
| 7.1.4 | Plan de mejoramiento | Acción, responsable, fecha y seguimiento |

### Fase 4

| Código | Estándar | Formulario específico |
|---|---|---|
| 4.1.3 | Sustancias carcinógenas o de toxicidad aguda | Inventario, clasificación IARC/SGA y control |
| 4.2.2 | Verificación de medidas por los trabajadores | Registro de verificación y participantes |

## Modelo de datos

- `sst.standard_workspace_definitions`: definición del espacio y del `component_key` por estándar.
- `sst.self_assessment_items`: nuevas columnas de ajuste manual auditado.
- `sst.responsibility_assignments`: vigencia, causa, reemplazo y documentos del responsable.
- `sst.resource_allocations` y `sst.resource_allocation_items`: presupuesto manual, ejecución y evidencia.
- `sst.epp_projection_runs` y `sst.epp_projection_items`: supuestos, desglose y total de EPP del siguiente año.
- `sst.critical_activities`: actividad, medición requerida, frecuencia, límite y unidad.
- `sst.high_risk_workers`: trabajador, riesgo, actividad, vigencia, pensión especial y evidencia.
- `sst.special_measurements`: medición, fecha, próxima fecha, proveedor, resultado, concepto y soporte.
- Vista `sst.high_risk_measurement_status`: unión de dosimetría y mediciones especiales.

## API y UI

- `GET /v1/tenant/sst/standards/:code/workspace` y `GET /v1/tenant/sst/standards/:code/ministry-package`.
- `POST /v1/tenant/sst/standards/:code/override` con justificación.
- `GET/POST/PATCH /v1/tenant/sst/responsible`, `GET /v1/tenant/sst/responsible/history`.
- `GET/POST/PATCH /v1/tenant/sst/resource-allocations`, `POST /v1/tenant/sst/epp-projection`, `POST /v1/tenant/sst/epp-projection/:id/approve`.
- `GET/POST/PATCH /v1/tenant/sst/high-risk-workers`, `GET/POST/PATCH /v1/tenant/sst/critical-activities`, `GET/POST/PATCH /v1/tenant/sst/special-measurements`.
- Frontend: `/app/sst/estandares` se convierte en el tablero de estándares. La autoevaluación resuelve `component_key` contra `standardComponents` y renderiza el componente dedicado de cada código; no existe un formulario genérico de respaldo. `/app/sst/estandares/1.1.1`, `/1.1.3` y `/1.1.5` son los componentes de la fase 1. Los demás componentes incluyen su propio formulario de evidencia, historial y acceso al paquete Ministerio.

## Risks / Trade-offs

- [Riesgo] El mapa de 60 estándares puede requerir ajuste legal → validarlo con el responsable SST y con la tabla de valores de la Resolución 0312 antes de la fase 3.
- [Riesgo] La proyección EPP depende de una matriz y costos completos → mostrar advertencias y permitir ajuste manual justificado.
- [Riesgo] Dos fuentes de mediciones (dosimetría y mediciones especiales) → unificarlas en una vista y no duplicar escrituras.
- [Riesgo] Responsables duplicados en datos existentes → migración que conserva el más reciente y pasa los demás a historial con causa `migracion`.
- [Riesgo] Ajustes manuales usados para ocultar faltantes → exigir justificación, permiso y evidencia; mostrar el ajuste en el paquete Ministerio.
- [Riesgo] Crecimiento del alcance → fases explícitas y criterios de aceptación por fase.
- [Riesgo] 60 componentes pueden duplicar lógica → primitivas compartidas, convención de nombres y prueba de cobertura 1:1 entre códigos y componentes.

## Implementation update (auditoría del Ministerio y guías)

Se añadió un perfil de auditor externo sobre el rol de sistema `auditor`:

- permiso `sst.audit` para escribir únicamente evaluaciones y recomendaciones;
- `sst.read` para consultar el workspace, la evidencia y el paquete;
- sin `sst.manage`, por lo que no puede modificar la operación de la empresa;
- tabla `sst.standard_audits` con RLS, auditor, fecha, resultado, severidad, hallazgos, recomendación, compromiso y estado;
- panel `/app/sst/auditoria` y evaluación dentro de cada componente;
- las evaluaciones se incluyen en el workspace y en el paquete Ministerio.

También se generó una guía práctica para los 60 estándares y se reorganizó el componente en pestañas: Guía, Registro y evidencias, Historial, Auditoría y Paquete Ministerio. La guía es orientativa y debe adaptarse a la actividad, el riesgo y la normativa aplicable.

## Implementation update (entrega de los 60 componentes)

La primera entrega completa la capa de UI y el marco de evidencia:

- los 60 códigos tienen un componente dedicado registrado con carga diferida;
- 1.1.1, 1.1.3 y 1.1.5 tienen módulos especiales;
- el estado efectivo, el ajuste manual, el historial y el paquete Ministerio se resuelven sobre `sst.standard_records` y `sst.standard_record_history`;
- 1.1.1 sigue usando `sst.responsibility_assignments`, que es la fuente de la regla automática `responsibility_sst`;
- 1.1.3 y 1.1.5 guardan sus datos estructurados en el `payload` JSONB del registro, incluida la proyección de EPP y el registro de trabajadores, mediciones y pensión especial.

Las tablas `sst.resource_allocations`, `sst.epp_projection_runs`, `sst.high_risk_workers` y `sst.special_measurements` quedan creadas para una segunda fase de reportes normalizados. No se usan todavía como fuente principal de la UI para no duplicar los 57 esquemas de registro. Los endpoints específicos de 1.1.1, 1.1.3 y 1.1.5 descritos abajo siguen pendientes; la entrega actual usa los endpoints de workspace, evidencia y ajuste manual.

## Migration Plan

1. Migraciones aditivas: tablas, columnas, índices, RLS y seed de las 60 definiciones de espacio con su `component_key`.
2. Backfill de 1.1.1: convertir la asignación vigente en designación con vigencia y documentos; las anteriores quedan inactivas con causa `migracion`.
3. Backfill de 1.1.3: los registros `management_records` de tipo `compra` con código 1.1.3 se muestran como legado y se pueden convertir a rubros manuales.
4. Implementar servicios y rutas de los tres módulos y del paquete Ministerio.
5. Implementar el registro 1:1 de componentes, los componentes de la fase 1 y retirar el selector genérico de la autoevaluación.
6. Cargar datos demo idempotentes en `demo-integral`.
7. Pruebas de integración, unitarias, E2E y accesibilidad.
8. Despliegue; rollback: desactivar las nuevas rutas y eliminar las tablas/columnas nuevas (todas aditivas).

## Open Questions

- Ninguna que cambie el alcance de esta fase. La designación es única por empresa; las responsabilidades por sede o cargo se siguen gestionando en 1.1.2.

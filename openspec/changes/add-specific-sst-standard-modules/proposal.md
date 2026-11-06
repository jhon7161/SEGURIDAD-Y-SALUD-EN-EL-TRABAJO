# Proposal

## Why

La autoevaluación actual presenta los estándares como una lista genérica con un resultado manual (`Cumple`, `Parcial`, `No cumple`) y un campo de evidencia común. El usuario no sabe qué soporte corresponde a cada estándar y la evaluación no demuestra por sí sola el cumplimiento ante el Ministerio del Trabajo. Además, tres estándares críticos no tienen un módulo específico: el responsable del SG-SST no conserva historial de cambios, la asignación de recursos se mezcla con compras genéricas y los trabajadores de alto riesgo quedan en un soporte adjunto sin registro, filtros ni mediciones periódicas.

## What Changes

- **Autoevaluación por estándar, no por lista genérica.** Cada estándar tendrá un **componente propio**, registrado por código, con el tipo de evidencia que exige su criterio de verificación. No existirá un componente o formulario genérico de respaldo. El estado se calculará con los datos del módulo; el ajuste manual solo será posible con justificación, permiso y registro de auditoría.
- **1.1.1 Responsable del SG-SST.** Tarjeta del responsable vigente con nombre, documento, cargo, acto de designación en PDF, licencia SST y certificado de 50 horas. Flujo de cambio con causa (renuncia, terminación de contrato, reasignación u otra), fecha de efecto y observaciones. Solo puede existir un responsable vigente; los anteriores pasan al historial sin borrar sus soportes.
- **1.1.3 Asignación de recursos para el SG-SST.** Módulo independiente de presupuesto y asignación de recursos, separado de compras. Permite registrar manualmente rubros, valores aprobados, ejecutados y comprometidos, responsables, fechas y evidencia. Calcula automáticamente el costo proyectado de EPP del siguiente año a partir del catálogo, la matriz por cargo, las entregas y los costos unitarios, con ajuste manual e inflación configurable.
- **1.1.5 Trabajadores de alto riesgo y pensión especial.** Registro específico de trabajadores de alto riesgo construido desde colaboradores, valoraciones de riesgo y actividades críticas. Filtros por nivel de riesgo (IV–V) y por actividad (radiaciones ionizantes, alturas, espacios confinados, químicos, ruido, etc.). Registro de mediciones especiales periódicas —por ejemplo dosimetría mensual— con frecuencia, última y próxima fecha, proveedor, resultado, concepto y soporte. Incluye datos demo en la empresa de prueba.
- **Marco de componentes por estándar.** Un registro maestro relaciona cada uno de los 60 estándares con su componente dedicado, tipo de evidencia, regla automática, campos obligatorios y ruta de acción. La autoevaluación resuelve el componente por código; si falta, el estándar queda como configuración pendiente y no se evalúa con un formulario genérico.
- **Paquete de evidencia para el Ministerio.** Vista por estándar con código, título, criterio de verificación, responsable, estado, evidencias, fechas y trazabilidad, exportable para sustentar la auditoría.
- **Mapa completo de los 60 estándares.** El diseño clasifica todos los estándares y asigna un componente propio a cada uno. El cambio implementa los 60 componentes organizados en cuatro fases: la fase 1 desarrolla a fondo 1.1.1, 1.1.3 y 1.1.5; las fases 2, 3 y 4 completan los 57 restantes. Ningún estándar se habilita sin su componente dedicado.

**Fuera de alcance:** integración directa con la API del Ministerio, firma electrónica certificada y migración masiva de soportes históricos que no estén asociados a un estándar. Los 60 componentes se implementan por fases dentro de este cambio; no se acepta un componente genérico como sustituto de ninguno.

## Capabilities

### New Capabilities
- `sst/standard-workspaces`: registro 1:1 de estándares a componentes dedicados, evidencia específica, cálculo del estado, ajuste manual auditado y paquete de evidencia para el Ministerio.
- `sst/sgsst-responsible`: designación vigente del responsable del SG-SST, soportes PDF, cambio con causa e historial de responsables.
- `sst/resource-allocation`: presupuesto y asignación de recursos del SG-SST con registro manual, ejecución, evidencia y proyección automática de EPP del siguiente año.
- `sst/high-risk-workers`: registro de trabajadores de alto riesgo por riesgo y actividad, mediciones especiales periódicas y datos demo.

### Modified Capabilities
- Ninguna. El proyecto todavía no tiene specs principales registradas.

## Impact

- **Base de datos:** nuevas tablas y columnas para historial de responsables, rubros de asignación de recursos, proyección de EPP, registro de trabajadores de alto riesgo y mediciones especiales; relación de cada estándar con su módulo y tipo de evidencia.
- **Backend:** nuevos servicios y rutas para los tres módulos; ampliación de `auto-evidence` y del servicio de autoevaluación para derivar estados por estándar; permisos `sst.read`/`sst.manage` y auditoría.
- **Frontend:** un componente dedicado por cada uno de los 60 estándares, registro de componentes y resolución por código; rediseño de la autoevaluación para eliminar el resultado genérico; filtros de alto riesgo y mediciones; paquete de evidencia.
- **Datos demo:** trabajadores de alto riesgo, actividades críticas, mediciones mensuales de ejemplo y un responsable con historial en la empresa de prueba.
- **Pruebas:** integración de los tres módulos, cálculo de la proyección EPP, historial del responsable, filtros de alto riesgo, derivación automática del estado y E2E de la autoevaluación.
- **Dependencias:** módulos existentes de colaboradores, riesgos, profesiograma, EPP, higiene, EMO, comités y documentos.

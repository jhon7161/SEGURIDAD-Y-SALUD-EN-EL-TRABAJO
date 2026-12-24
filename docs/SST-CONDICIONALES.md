# Requisitos condicionales y cierre de brechas

Este documento describe los apoyos añadidos para obligaciones de la Resolución
0312 de 2019 que aplican según la actividad, el tamaño o el interés de la
empresa, sin crear tablas ni endpoints nuevos: los registros usan
`sst.management_records` con `record_type = 'otro'` y `metadata.conditional_requirement`.

## 1. Página Requisitos condicionales

Ruta: `/app/sst/cumplimiento/condicionales?year=<año>`. Se abre desde el botón
**Requisitos condicionales** del Dashboard. Cada sección guarda un registro por
año, con estado, responsable, fechas, contenido estructurado y evidencia PDF en
`sst-evidence`.

- **PESV (artículo 32):** obligación de implementar el Plan Estratégico de
  Seguridad Vial, plan, actividades, indicadores y evidencia.
- **Industrias mayores (artículo 33):** programa de prevención de accidentes
  mayores con actividades, recursos, responsables, metas, indicadores y
  clasificación/etiquetado SGA.
- **Unidades de producción agropecuaria - UPA (artículo 7):** verificación
  complementaria de los tres estándares especiales para UPA con diez o menos
  trabajadores permanentes y riesgo I, II o III. No cambia el conjunto de
  autoevaluación de 7, 21 o 60 estándares; el Mapa PHVA conserva la evaluación
  oficial.
- **Acreditación SST (artículo 22):** seguimiento de dos planes anuales al 100 %,
  programa de auditoría, indicadores comparados, programas de valor agregado y
  visita de verificación.

La edición requiere `sst.manage`. La consulta usa `sst.read`.

## 2. Población adicional para indicadores

Los indicadores del artículo 30 usan empleados activos de la autoevaluación más
la población adicional registrada por conteos en
**Mediciones → Población adicional para indicadores**:

- trabajadores independientes;
- trabajadores cooperados;
- estudiantes;
- trabajadores en misión;
- contratistas.

Los conteos se guardan en `sst.self_assessments` (columnas
`*_worker_count`) mediante `PUT /v1/tenant/sst/self-assessment/population` y no
crean usuarios, colaboradores ni contratos. Se suman a los denominadores de
frecuencia, severidad, prevalencia, incidencia y ausentismo. La prevalencia y la
incidencia usan el promedio mensual del cuadro de turnos más la población
adicional.

## 3. Consolidación de brechas

En **Plan de mejoramiento (7.1.4)**:

- **Consolidar brechas de la autoevaluación:** crea una acción por cada estándar
  en `partial` o `non_compliant` que aún no tenga una acción asociada. La acción
  conserva el código del estándar fuente y se vincula a 7.1.4.
- **Convertir recomendaciones del Ministerio:** crea una acción por cada
  recomendación `issued` del auditor del Ministerio que aún no haya sido
  convertida en acción, conservando el identificador de la auditoría y la fecha
  de compromiso.

Las acciones creadas usan el plan único existente, con recursos, seguimiento,
eficacia, evidencia y reportes a la ARL del artículo 28.

## 4. Formato oficial 0312

El formato imprimible muestra la tabla completa de los 60 estándares. Los
estándares que no pertenecen al plan de 7 o 21 se marcan como **No aplica** y no
suman peso; los pesos del plan se normalizan sobre los estándares aplicables.

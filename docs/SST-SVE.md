# Vigilancia epidemiológica · SVE

## 1. Propósito

La página `/app/sst/salud/sve` es el **gran componente de vigilancia
epidemiológica**. Allí se integran:

- el **SVE** con los programas visual, cardiovascular, osteomuscular y
  psicosocial;
- el **perfil sociodemográfico** y el diagnóstico de condiciones de salud;
- el **personal expuesto** y los trabajadores de alto riesgo;
- la **batería de riesgo psicosocial**;
- los criterios normativos de los estándares 3.1.1, 3.1.4, 3.1.6 y 1.1.5.

No crea listas paralelas: toma los datos del profesiograma, el EMO, las
recomendaciones, la matriz GTC 45, el perfil sociodemográfico, los programas SVE
y los registros de alto riesgo que ya existen en la aplicación. El programa
psicosocial registra la batería como control agregado por área o empresa, no
como cuestionario individual dentro del SVE.

## 2. Ubicación

```text
/app/sst/salud/sve
```

La ruta exige `sst.medical.read` además de `sst.read`, porque muestra
hallazgos y restricciones derivados del EMO. Los roles que solo tienen
`sst.medical.status` no ven el SVE. Ver
`docs/SST-PRIVACIDAD-EXPEDIENTE-MEDICO.md`.

Se accede desde **Salud ocupacional → SVE · Vigilancia epidemiológica**, desde
el tablero SST, desde el EMO, desde el Profesiograma y desde el Mapa PHVA. El
encabezado de EMO reúne **SVE**, **Reubicaciones** y **Profesiograma** en una
sola fila; el encabezado del SVE conserva solo **Volver al Dashboard** y
**Exámenes EMO** para no duplicar la navegación. Los estándares relacionados
son **3.1.4** (evaluaciones médicas) y **3.1.6** (restricciones y
recomendaciones).

Las cinco vistas del componente comparten una **barra de navegación
persistente**: Vigilancia, Perfil sociodemográfico, Alto riesgo (1.1.5), Batería
psicosocial y EMO. La barra indica con color y `aria-current` la sección activa,
muestra el texto **Estás en …** y permanece visible al cambiar de módulo, sin
obligar a volver al consolidado. Cada opción conserva su página o estándar de
origen; no se cargan todos los formularios en una sola pantalla. En pantallas
angostas las pestañas se acomodan en varias filas para que ninguna quede oculta.

## 2.1 Panorama integral

Antes de las tarjetas de programa, la página muestra un panorama con:

1. **Población caracterizada:** total de trabajadores, perfiles completos,
   pendientes, avance promedio y personas con discapacidad reportada.
2. **Perfil sociodemográfico:** distribución por sexo y edad, con enlace al
   módulo completo `/app/sst/salud/sociodemografico` (3.1.1).
3. **Personal expuesto y alto riesgo:** trabajadores clasificados en 1.1.5,
   candidatos por clasificar, mediciones registradas y pensión especial.
   Muestra los primeros trabajadores y enlaza al estándar 1.1.5.
4. **Programas SVE:** resumen de candidatos e incluidos por programa.
5. **Batería psicosocial:** aplicaciones registradas y trabajadores expuestos.
6. **Criterios de la norma:** lista de verificación de perfil sociodemográfico,
   EMO, programas SVE, alto riesgo, batería psicosocial y ausentismo/AT-EL.

El objetivo es que el responsable SST vea en una sola pantalla qué está
caracterizado, qué falta, quién está expuesto y qué programas requieren
seguimiento. Los formularios completos siguen en sus módulos de origen para no
duplicar la edición.

## 3. Programas y criterios

| Programa | Candidatos automáticos |
|---|---|
| SVE Visual | Cargos con visiometría u optometría en el profesiograma, o peligros visuales/iluminación. |
| SVE Cardiovascular | Cargos con electrocardiograma o prueba de esfuerzo, o peligros cardiovasculares. |
| SVE Osteomuscular | Cargos con riesgo biomecánico/ergonómico, o recomendaciones osteomusculares del EMO. |
| SVE Psicosocial | Cargos con riesgo psicosocial en el profesiograma, o recomendaciones del EMO relacionadas con estrés, carga mental, acoso, jornada, clima o salud mental. |

Las recomendaciones activas del EMO también incorporan trabajadores aunque el
profesiograma no tenga el paraclínico. El sistema evita duplicados por
trabajador y programa.

En el programa psicosocial los candidatos detectados son la **población
expuesta** que sirve de referencia para la cobertura. La batería se registra
como una aplicación agregada por área o empresa, no como una fila por
trabajador.

## 4. Cómo se alimenta

El SVE reutiliza `sst.management_records` con `record_type = 'otro'` y metadatos
estructurados:

- `sve_program`: `visual`, `cardiovascular`, `osteomuscular` o `psicosocial`;
- `employee_id`, `employee_name`, `document_number`;
- `position_name`, `area_name`;
- `inclusion_criteria`;
- `last_evaluation_date`, `next_evaluation_date`;
- `findings`, `restrictions`, `recommendations`;
- `sst_responsible`.

La batería psicosocial reutiliza el mismo registro con
`record_kind = 'psychosocial_battery'` y guarda, además:

- `application_date`, `areas`, `coverage`, `provider`;
- `risk_level`, `intralaboral_level`, `extralaboral_level`,
  `stress_level`, `individual_level`;
- `periodicity` (`annual` o `biennial`) y `next_application_date`;
- `findings` y `intervention_plan`.

Los registros SVE se excluyen de la lista general de **Planes y mejora** para no
duplicar la información.

## 5. Operación

1. El sistema detecta candidatos y genera el programa al abrir cada pestaña.
2. El encargado revisa el criterio, los hallazgos y las restricciones.
3. Cambia el estado a **En seguimiento**, **Evaluado** o **Cerrado**.
4. Registra la próxima evaluación y carga el PDF de seguimiento.
5. El sistema sincroniza automáticamente los candidatos cuando cambia el
   profesiograma, el EMO o las recomendaciones; no hay botón manual.
6. Puede retirar un trabajador del programa; el cambio queda auditado.

### Operación del programa psicosocial

1. Abre **SVE Psicosocial**.
2. Revisa la población expuesta detectada y las áreas.
3. Usa **Registrar aplicación** para cargar la fecha, la cobertura, el
   proveedor y los niveles agregados de riesgo.
4. Selecciona la periodicidad: **anual** si el riesgo es alto, **cada 2 años**
   si es medio o bajo. El sistema propone la próxima fecha.
5. Adjunta el informe consolidado en PDF y registra el plan de intervención.
6. El panel avisa si la próxima aplicación está vencida o si hay riesgo alto.
7. No se registran respuestas individuales, diagnósticos ni datos clínicos en
   este componente. La custodia de instrumentos e historias clínicas sigue las
   reglas de la Resolución 2764 de 2022 y de la Resolución 1843 de 2025
   (custodia de la historia clínica ocupacional por 20 años).

### Estados

- **Por incluir:** candidato detectado, pendiente de revisión.
- **En seguimiento:** incluido y activo.
- **Evaluado:** evaluación realizada.
- **Cerrado:** programa cerrado para el periodo.
- **Retirado:** el trabajador sale del programa.

## 6. Evidencia

Cada registro puede tener un PDF en el bucket `sst-evidence`. Se abre desde la
columna **Evidencia** y queda asociado al seguimiento del trabajador o al
informe consolidado de la batería psicosocial. El PDF se conserva al editar el
estado, las fechas o los hallazgos.

## 7. Integraciones

- **Profesiograma:** paraclínicos por categoría y riesgos del cargo.
- **EMO:** cumplimiento, concepto, próxima evaluación y recomendaciones.
- **Reubicación laboral:** restricciones activas que alimentan el seguimiento.
- **Mapa PHVA:** acceso directo y relación con 3.1.4/3.1.6.
- **Matriz legal 2.7.1:** Resolución 2764 de 2022 y Resolución 2646 de 2008.
- **Planes y mejora:** los registros SVE no se mezclan con los planes generales.
- **Indicadores:** el indicador de proceso **Desarrollo de programas de
  vigilancia epidemiológica** (estándar 3.1.6) cuenta los registros SVE
  completados o verificados sobre el total del programa; se muestra en 6.1.1,
  Dashboard y Mediciones sin botones de precarga.

## 8. Pruebas

La suite `frontend/e2e/sst-sve.spec.ts` valida los cuatro programas, los
candidatos, la edición del seguimiento, el registro y eliminación de una
aplicación psicosocial y la ausencia de errores. La suite E2E completa incluye
esta prueba.

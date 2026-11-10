# SVE · Vigilancia epidemiológica

## 1. Propósito

El SVE organiza los programas de vigilancia **visual**, **cardiovascular** y
**osteomuscular** sin crear una lista paralela de trabajadores. Los candidatos
salen del profesiograma, del EMO y de las recomendaciones médico-laborales que
ya existen en la aplicación.

## 2. Ubicación

```text
/app/sst/salud/sve
```

Se accede desde **Salud ocupacional → SVE · Vigilancia epidemiológica**, desde
el tablero SST, desde el Profesiograma y desde el Mapa PHVA. Los estándares
relacionados son **3.1.4** (evaluaciones médicas) y **3.1.6** (restricciones y
recomendaciones).

## 3. Programas y criterios

| Programa | Candidatos automáticos |
|---|---|
| SVE Visual | Cargos con visiometría u optometría en el profesiograma, o peligros visuales/iluminación. |
| SVE Cardiovascular | Cargos con electrocardiograma o prueba de esfuerzo, o peligros cardiovasculares. |
| SVE Osteomuscular | Cargos con riesgo biomecánico/ergonómico, o recomendaciones osteomusculares del EMO. |

Las recomendaciones activas del EMO también incorporan trabajadores aunque el
profesiograma no tenga el paraclínico. El sistema evita duplicados por
trabajador y programa.

## 4. Cómo se alimenta

El SVE reutiliza `sst.management_records` con `record_type = 'otro'` y metadatos
estructurados:

- `sve_program`: `visual`, `cardiovascular` u `osteomuscular`;
- `employee_id`, `employee_name`, `document_number`;
- `position_name`, `area_name`;
- `inclusion_criteria`;
- `last_evaluation_date`, `next_evaluation_date`;
- `findings`, `restrictions`, `recommendations`;
- `sst_responsible`.

Los registros SVE se excluyen de la lista general de **Planes y mejora** para no
duplicar la información.

## 5. Operación

1. El sistema detecta candidatos y genera el programa al abrir cada pestaña.
2. El encargado revisa el criterio, los hallazgos y las restricciones.
3. Cambia el estado a **En seguimiento**, **Evaluado** o **Cerrado**.
4. Registra la próxima evaluación y carga el PDF de seguimiento.
5. Usa **Sincronizar candidatos del programa** cuando cambie el profesiograma,
   el EMO o las recomendaciones.
6. Puede retirar un trabajador del programa; el cambio queda auditado.

### Estados

- **Por incluir:** candidato detectado, pendiente de revisión.
- **En seguimiento:** incluido y activo.
- **Evaluado:** evaluación realizada.
- **Cerrado:** programa cerrado para el periodo.
- **Retirado:** el trabajador sale del programa.

## 6. Evidencia

Cada registro puede tener un PDF en el bucket `sst-evidence`. Se abre desde la
columna **Evidencia** y queda asociado al seguimiento del trabajador. El PDF se
conserva al editar el estado, las fechas o los hallazgos.

## 7. Integraciones

- **Profesiograma:** paraclínicos por categoría y riesgos del cargo.
- **EMO:** cumplimiento, concepto, próxima evaluación y recomendaciones.
- **Reubicación laboral:** restricciones activas que alimentan el seguimiento.
- **Mapa PHVA:** acceso directo y relación con 3.1.4/3.1.6.
- **Planes y mejora:** los registros SVE no se mezclan con los planes generales.

## 8. Pruebas

La suite `frontend/e2e/sst-sve.spec.ts` valida los tres programas, los
candidatos, la edición del seguimiento y la ausencia de errores. La suite E2E
completa incluye esta prueba.

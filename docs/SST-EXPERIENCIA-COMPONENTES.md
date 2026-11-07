# Experiencia de los componentes SST

Este documento resume el rediseño de los componentes de los 60 estándares para
eliminar formularios genéricos, textos redundantes y listas completas de
trabajadores. La regla es: cada componente muestra la información que ya existe
en el sistema y solo pide lo que realmente falta.

## 1. Cambios transversales

### Evidencias específicas

`StandardEvidencePanel` ahora toma la guía del estándar y muestra los soportes
que el auditor espera. Por ejemplo:

- **1.1.1** muestra acto de designación, licencia SST, certificado de 50 horas e
  historial de designaciones. No sugiere una política genérica.
- **1.1.4** muestra afiliaciones, certificados de ARL y periodos de pago.
- **1.1.6/1.1.8** muestran actas y soportes de participación.
- **3.2.1** muestra FURAT y FUREL.

Cada ejemplo se puede usar como título de la evidencia con un clic.

### Responsable del estándar

El campo de texto libre se reemplazó por `StandardResponsiblePicker`, que busca
usuarios del sistema y colaboradores por nombre, correo o cédula. El registro
guarda `responsible_user_id` o `responsible_employee_id`, no solo un nombre.

### Navegación entre estándares

`StandardNavigator` agrega una lista lateral con los 60 estándares agrupados por
fase, con búsqueda por código o nombre. Al hacer clic se abre el componente sin
volver a la autoevaluación.

## 2. Componentes rediseñados

| Estándar | Antes | Ahora |
| --- | --- | --- |
| 1.1.1 | Evidencia genérica con ejemplo de política | Evidencias propias del responsable: acto, licencia, curso e historial |
| 1.1.2 | Dos textareas para niveles y responsabilidades | Matriz de responsabilidades con gerente, alta dirección, SST, trabajadores, ARL, COPASST, convivencia y contratistas; búsqueda de personas y actas |
| 1.1.4 | Nombre de ARL digitado | ARL, contrato, estado, vigencia y certificado tomados de Afiliaciones; historial de cambios de ARL |
| 1.1.6 | Integrantes digitados y reuniones en texto | Integrantes tomados del módulo de comités + matriz de actas mensuales, participación y capacitación |
| 1.1.8 | Integrantes digitados y reuniones en texto | Integrantes del Comité de Convivencia + matriz de actas, casos, capacitación y compromisos |
| 1.2.1 | Textareas y responsable repetido | Matriz de programa de capacitación con actividad, tema, público, fecha, responsable, estado y evidencia |
| 1.2.2 | Fecha, temas y evaluación en texto | Cursos con PDF, cuestionario, porcentaje mínimo, certificados y filtro inducción/reinducción |
| 2.1.1 | Política en texto sin divulgación | Edición de la política, publicación y acuse de recibo dentro de la app |
| 2.4.1 | Textareas del plan | Matriz de plan anual con objetivo, responsable, fechas, presupuesto, estado y evidencia |
| 2.5.1 | Ubicación y retención en texto | Matriz de archivo con documento, caja, ubicación, retención, responsable y evidencia PDF |
| 2.7.1 | Requisitos legales en un textarea | Matriz legal editable con normas generales de ejemplo y opción de agregar o quitar |
| 3.1.1 | Lista de trabajadores y formulario | Tablero agregado: sexo, edad, discapacidad, variables de la empresa y personal de salud |
| 3.1.3 | Perfiles enviados en texto | Matriz de cargo, tareas, medio, riesgos, EPP, restricciones y médico/IPS |
| 3.1.4 | Año y conceptos en texto | Exámenes agrupados por mes, IPS, concepto, próximo examen, restricciones y PDF |
| 3.1.6 | Acciones y conteos en texto | Lista de trabajadores con restricciones y recomendaciones activas desde EMO |
| 3.1.9 | Tipos de residuos en texto | Matriz de residuos con clasificación SGA, peligro, gestor, manifiesto y disposición |
| 3.2.1 | Datos del evento en texto | Matriz de eventos AT/EL/incidente + filtro de PDF FURAT/FUREL por trabajador |
| 3.3.1 | Fórmula y resultado digitados | Matriz de indicadores con horas hombre, número de AT y fórmula automática |

## 3. Integraciones con módulos existentes

- **Afiliaciones:** 1.1.4 lee ARL, contrato, estado, vigencia y certificado.
- **Comités y elecciones:** 1.1.6 y 1.1.8 leen integrantes, periodo y actas de
  conformación.
- **Inducción:** 1.2.2 lee cursos, material, cuestionarios y certificados. Un
  intento fallido crea un documento de inducción pendiente y bloquea el cuadro
  de turno hasta que se apruebe.
- **EMO:** 3.1.4 y 3.1.6 leen exámenes, IPS, conceptos, próximos exámenes y
  recomendaciones/restricciones.
- **Política:** 2.1.1 publica la política y `/app/politica-sst` permite el acuse
  a cualquier usuario de la empresa.

## 4. Matrices por estándar

Los estándares convertidos a matriz usan `StandardMatrixRecord` y
`FlexibleMatrixGrid`. Cada uno trae columnas propias y un botón **Cargar
ejemplo** con filas de demostración editables. El registro se guarda en
`sst.standard_records.payload` como `matrix_columns` y `matrix_rows`.

Estándares convertidos:

- 1.2.1, 2.4.1, 2.5.1, 2.7.1, 3.1.3, 3.1.9, 3.2.1 y 3.3.1.
- 1.1.6 y 1.1.8 usan la misma matriz para actas y agregan el resumen del comité.
- 1.1.2 usa una matriz de responsabilidades con búsqueda de personas.

## 5. Límites actuales

- **3.3.1** permite calcular el índice con la fórmula de la fila, pero las horas
  hombre todavía se ingresan o ajustan manualmente. La conexión automática con
  el cuadro de turnos y la nómina queda como siguiente iteración.
- **1.1.6/1.1.8** guardan las actas mensuales en la matriz y permiten cargar el
  PDF firmado en evidencias. No generan automáticamente el PDF del acta mensual.
- **1.2.2** usa el módulo de inducción existente para cursos y certificados. Las
  listas físicas firmadas se cargan en evidencias.
- **2.1.1** registra el acuse de usuarios con cuenta. Los trabajadores sin
  cuenta no pueden firmar dentro de la app.
- La evidencia firmada sigue siendo un PDF por estándar; no se convierte en un
  expediente documental ilimitado.

## 6. Pruebas

La suite E2E de `e2e/standard-workspaces.spec.ts` cubre los componentes
rediseñados. La integración de matrices está en
`test/integration/api-flexible-matrices.test.ts` y la de inducción en
`test/integration/api-induction.test.ts`.

Resultados de la última ejecución:

- unitarias backend: **127/127**;
- integración backend: **123/123**;
- E2E + Axe: **51/51**.

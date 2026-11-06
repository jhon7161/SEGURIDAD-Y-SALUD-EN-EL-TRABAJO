# Spec Delta

## Purpose

Define un componente y un espacio de trabajo dedicados para cada estándar del SG-SST, con evidencia verificable, estado derivado de los datos y un paquete de sustentación para el Ministerio del Trabajo.

## ADDED Requirements

### Requirement: Catálogo de espacios de trabajo por estándar

El sistema SHALL asociar cada estándar del catálogo con un componente dedicado y un espacio de trabajo que declare el tipo de evidencia, la ruta, los campos obligatorios y la regla de verificación aplicable.

#### Scenario: Abrir el componente de un estándar

- **WHEN** un usuario autorizado selecciona un estándar en la autoevaluación
- **THEN** el sistema abre su componente dedicado con el criterio de verificación, la evidencia requerida y la acción del módulo correspondiente

#### Scenario: Estándar sin componente dedicado

- **WHEN** un estándar no tiene un componente o tipo de evidencia asociado
- **THEN** el sistema lo marca como configuración pendiente y no permite evaluarlo con un formulario genérico

### Requirement: Componente dedicado por estándar

El sistema SHALL registrar exactamente un componente de interfaz por cada código del catálogo y SHALL renderizarlo al abrir el estándar; no SHALL usar un componente o formulario genérico como respaldo.

#### Scenario: Correspondencia 1:1 entre códigos y componentes

- **WHEN** se carga el catálogo de estándares
- **THEN** cada uno de los 60 códigos tiene exactamente una entrada en el registro de componentes

#### Scenario: Abrir el estándar 1.1.1

- **WHEN** el usuario abre el estándar 1.1.1
- **THEN** se renderiza el componente específico del responsable del SG-SST y no un formulario genérico

#### Scenario: Código sin componente

- **WHEN** un código del catálogo no tiene componente registrado
- **THEN** el sistema lo muestra como configuración pendiente y bloquea la evaluación de ese estándar

#### Scenario: Prueba de cobertura de componentes

- **WHEN** se ejecutan las pruebas del frontend
- **THEN** falla si falta un componente para algún código o si existe un fallback genérico

### Requirement: Estado de cumplimiento derivado de la evidencia

El sistema SHALL calcular el estado de cada estándar a partir de la evidencia vigente del módulo correspondiente y no a partir de un selector manual de `Cumple`, `Parcial` o `No cumple`.

#### Scenario: Evidencia completa

- **WHEN** el módulo del estándar tiene la evidencia obligatoria vigente y cumple el criterio de verificación
- **THEN** el estándar queda en estado `compliant` y muestra la evidencia que lo sustenta

#### Scenario: Evidencia parcial o vencida

- **WHEN** el módulo tiene evidencia incompleta, vencida o sin el soporte obligatorio
- **THEN** el estándar queda en estado `partial` o `non_compliant` y muestra qué falta para completarlo

#### Scenario: Estándar no aplicable

- **WHEN** el estándar no aplica al plan, al riesgo o al alcance de la empresa
- **THEN** el sistema lo marca como no aplicable con la justificación registrada y no lo cuenta en el porcentaje de cumplimiento

### Requirement: Ajuste manual auditado

El sistema SHALL permitir un ajuste manual del estado solo a un usuario con permiso de gestión, exigiendo justificación y conservando el estado anterior, el usuario, la fecha y la evidencia de respaldo.

#### Scenario: Registrar un ajuste manual

- **WHEN** un usuario autorizado cambia el estado de un estándar manualmente sin justificación
- **THEN** el sistema rechaza el cambio y exige una justificación

#### Scenario: Recalcular después de un ajuste manual

- **WHEN** el sistema recalcula la autoevaluación y existe un ajuste manual vigente
- **THEN** conserva el ajuste, lo identifica como manual y no lo sobrescribe con la regla automática

### Requirement: Línea de tiempo de evidencia

El sistema SHALL mostrar por estándar la línea de tiempo de evidencias con tipo, fecha, fuente, usuario que la registró, vigencia y estado.

#### Scenario: Consultar evidencias de un estándar

- **WHEN** un usuario abre el espacio de trabajo de un estándar
- **THEN** ve las evidencias ordenadas por fecha, su origen y si están vigentes o vencidas

#### Scenario: Evidencia reemplazada

- **WHEN** se carga una nueva evidencia para el mismo requisito
- **THEN** la anterior permanece en el historial y la nueva queda como evidencia vigente

### Requirement: Paquete de evidencia para el Ministerio

El sistema SHALL generar un paquete por estándar con código, título, criterio de verificación, responsable, estado, evidencias, fechas y trazabilidad de cambios, apto para revisión o impresión.

#### Scenario: Generar el paquete de un estándar

- **WHEN** un usuario autorizado solicita el paquete de evidencia de un estándar
- **THEN** el sistema genera el documento con la evidencia vigente y advierte si falta algún soporte obligatorio

#### Scenario: Paquete con evidencia incompleta

- **WHEN** el estándar tiene evidencia pendiente o vencida
- **THEN** el paquete incluye la advertencia y no presenta el estándar como cumplido

### Requirement: Navegación desde la autoevaluación al módulo específico

La autoevaluación SHALL mostrar la acción que abre el componente dedicado de cada estándar y SHALL eliminar el selector genérico de resultado como mecanismo principal de evaluación.

#### Scenario: Ir al componente del estándar

- **WHEN** el usuario selecciona la acción de un estándar
- **THEN** el sistema abre el componente específico con el contexto del estándar y su formulario correspondiente

#### Scenario: Consulta de solo lectura

- **WHEN** un usuario sin permiso de gestión abre la autoevaluación
- **THEN** puede consultar el estado y la evidencia, pero no modificar ni ajustar el resultado

# Spec Delta

## Purpose

Gestiona el presupuesto y la asignación de recursos del SG-SST, permite el registro manual de rubros y calcula la proyección del costo de EPP del siguiente año.

## ADDED Requirements

### Requirement: Registro manual de asignación de recursos

El sistema SHALL permitir registrar manualmente rubros de asignación de recursos con año, categoría, concepto, valor aprobado, valor ejecutado, valor comprometido, responsable, fecha y evidencia, sin exigir una solicitud de compra.

#### Scenario: Registrar un rubro manual

- **WHEN** un usuario autorizado registra un rubro con año, categoría, concepto y valor aprobado
- **THEN** el sistema lo guarda como presupuesto del SG-SST y calcula el saldo disponible

#### Scenario: Valor negativo o año inválido

- **WHEN** se intenta registrar un valor negativo o un año fuera del rango permitido
- **THEN** el sistema rechaza el registro con un error de validación

### Requirement: Categorías de recursos del SG-SST

El sistema SHALL clasificar los rubros en categorías configurables, incluyendo al menos EPP, capacitación, exámenes médicos, inspecciones, mantenimiento, emergencias y otros.

#### Scenario: Seleccionar una categoría

- **WHEN** el usuario registra un rubro
- **THEN** debe seleccionar una categoría y el sistema la usa para agrupar el presupuesto y los reportes

#### Scenario: Agregar una categoría propia

- **WHEN** el administrador crea una categoría adicional
- **THEN** la categoría queda disponible para nuevos rubros sin afectar los registros existentes

### Requirement: Proyección automática del costo de EPP del siguiente año

El sistema SHALL calcular el costo proyectado de EPP del siguiente año a partir de los trabajadores activos, la matriz de EPP por cargo y área, la frecuencia de reposición, el costo unitario de referencia y un porcentaje de inflación configurable.

#### Scenario: Calcular la proyección

- **WHEN** el usuario solicita la proyección de EPP del siguiente año
- **THEN** el sistema muestra el total y el desglose por EPP, cargo, área y cantidad estimada

#### Scenario: Ajustar la proyección manualmente

- **WHEN** el usuario modifica una cantidad, un costo unitario o la inflación
- **THEN** el sistema recalcula el total y conserva la justificación del ajuste

#### Scenario: Sin matriz de EPP

- **WHEN** no existe matriz de EPP para un cargo con trabajadores activos
- **THEN** el sistema incluye una advertencia y no presenta la proyección como completa

### Requirement: Seguimiento de ejecución presupuestal

El sistema SHALL comparar el valor aprobado, ejecutado y comprometido por rubro y SHALL alertar cuando la ejecución supere el valor aprobado.

#### Scenario: Registrar una ejecución

- **WHEN** el usuario actualiza el valor ejecutado de un rubro
- **THEN** el sistema recalcula el saldo y actualiza el porcentaje de ejecución

#### Scenario: Sobreejecución

- **WHEN** la suma de ejecutado y comprometido supera el valor aprobado
- **THEN** el sistema muestra una alerta y exige justificación para continuar

### Requirement: Evidencia y estado del estándar 1.1.3

El sistema SHALL asociar al menos un soporte de aprobación o ejecución a la asignación de recursos y SHALL derivar el estado del estándar 1.1.3 de la existencia de presupuesto aprobado y evidencia vigente.

#### Scenario: Presupuesto aprobado con evidencia

- **WHEN** existe un rubro aprobado con soporte vigente
- **THEN** el estándar 1.1.3 queda en estado `compliant`

#### Scenario: Presupuesto sin evidencia

- **WHEN** existe presupuesto registrado pero no tiene soporte de aprobación o ejecución
- **THEN** el estándar 1.1.3 queda en estado `partial`

#### Scenario: Sin asignación de recursos

- **WHEN** no existe ningún rubro registrado para el año evaluado
- **THEN** el estándar 1.1.3 queda en estado `non_compliant`

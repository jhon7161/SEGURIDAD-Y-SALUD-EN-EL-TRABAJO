# Spec Delta

## Purpose

Identifica y gestiona los trabajadores de alto riesgo por nivel de riesgo y actividad crítica, y controla las mediciones especiales periódicas que exige cada exposición.

## ADDED Requirements

### Requirement: Registro de trabajadores de alto riesgo

El sistema SHALL construir un registro de trabajadores de alto riesgo a partir de los colaboradores activos, sus valoraciones de riesgo, cargos y actividades críticas, permitiendo también la inclusión manual justificada.

#### Scenario: Incluir automáticamente por riesgo IV o V

- **WHEN** un colaborador activo tiene una valoración de riesgo nivel IV o V
- **THEN** aparece en el registro de alto riesgo con el peligro, el cargo, el área y la fecha de valoración

#### Scenario: Incluir manualmente una actividad crítica

- **WHEN** un usuario autorizado asocia una actividad crítica a un colaborador
- **THEN** el colaborador aparece en el registro aunque su valoración global sea inferior a IV

#### Scenario: Finalizar la exposición

- **WHEN** el colaborador deja la actividad o el riesgo
- **THEN** se registra la fecha de fin y el trabajador deja de contar como alto riesgo vigente sin borrar su historial

### Requirement: Filtros por riesgo y actividad

El sistema SHALL permitir filtrar el registro por nivel de riesgo, actividad crítica, área, cargo, sede y estado, y SHALL mostrar el conteo de trabajadores por combinación.

#### Scenario: Filtrar por riesgo IV–V y radiaciones

- **WHEN** el usuario selecciona riesgo IV–V y actividad de radiaciones ionizantes
- **THEN** la lista muestra solo los trabajadores que cumplen ambos criterios

#### Scenario: Limpiar filtros

- **WHEN** el usuario limpia los filtros
- **THEN** vuelve a ver todos los trabajadores de alto riesgo vigentes de su alcance

### Requirement: Catálogo configurable de actividades críticas

El sistema SHALL permitir configurar actividades críticas con el tipo de medición especial requerido y su frecuencia, de modo que el módulo sirva para cualquier empresa.

#### Scenario: Crear una actividad crítica

- **WHEN** el administrador crea la actividad `radiaciones ionizantes` con medición `dosimetría` y frecuencia mensual
- **THEN** la actividad queda disponible para asignarla a trabajadores y para exigir la medición correspondiente

#### Scenario: Actividad sin medición requerida

- **WHEN** una actividad crítica no requiere medición especial
- **THEN** el sistema permite registrarla y no genera alertas de medición

### Requirement: Mediciones especiales periódicas

El sistema SHALL registrar mediciones especiales por trabajador y actividad, con tipo, fecha de realización, frecuencia, próxima fecha, proveedor, resultado, concepto y soporte.

#### Scenario: Registrar dosimetría mensual

- **WHEN** se registra una dosimetría mensual para un trabajador expuesto a radiaciones ionizantes
- **THEN** el sistema guarda el resultado, calcula la próxima fecha y actualiza el estado de la exposición

#### Scenario: Medición vencida

- **WHEN** la fecha de la próxima medición es anterior a la fecha actual
- **THEN** el sistema muestra la medición como vencida y alerta al responsable

#### Scenario: Resultado fuera de límite

- **WHEN** el resultado de la medición supera el límite configurado
- **THEN** el sistema genera una alerta y exige un registro de acción o remisión

### Requirement: Datos demo de alto riesgo

El sistema SHALL incluir en la empresa de prueba trabajadores de alto riesgo por riesgo IV–V y por actividades críticas, con mediciones mensuales de ejemplo.

#### Scenario: Consultar la lista demo

- **WHEN** el administrador de la empresa de prueba abre el módulo de alto riesgo
- **THEN** encuentra trabajadores filtrables por riesgo y actividad, con sus mediciones y próximas fechas

### Requirement: Estado automático del estándar 1.1.5

El sistema SHALL derivar el estado del estándar 1.1.5 de la existencia del registro de alto riesgo y de que las mediciones especiales exigidas estén vigentes.

#### Scenario: Todos los trabajadores con mediciones vigentes

- **WHEN** todos los trabajadores de alto riesgo tienen las mediciones exigidas vigentes
- **THEN** el estándar 1.1.5 queda en estado `compliant`

#### Scenario: Mediciones pendientes

- **WHEN** al menos un trabajador de alto riesgo tiene una medición pendiente o vencida
- **THEN** el estándar 1.1.5 queda en estado `partial` y muestra los casos pendientes

#### Scenario: Sin registro de alto riesgo

- **WHEN** no existe ningún trabajador de alto riesgo registrado y la empresa tiene exposiciones que lo requieren
- **THEN** el estándar 1.1.5 queda en estado `non_compliant`

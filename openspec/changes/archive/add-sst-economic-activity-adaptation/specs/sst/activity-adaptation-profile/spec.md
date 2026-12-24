# Spec Delta

## Purpose

Define perfiles sectoriales configurables que traducen una actividad económica en sugerencias de peligros, EPP, exámenes médicos, actividades críticas y estándares prioritarios para la empresa.

## ADDED Requirements

### Requirement: Perfil sectorial configurable
El sistema SHALL permitir definir perfiles sectoriales con nombre, descripción, fuente, vigencia y una o varias reglas de aplicación por sección, división, clase CIIU o actividad específica. Cada regla SHALL tener una prioridad para resolver el perfil más específico.

#### Scenario: Perfil por división
- **WHEN** una empresa selecciona una actividad de la división 86 (salud)
- **THEN** el sistema resuelve el perfil de salud antes que el perfil genérico de su sección
- **AND** muestra el nombre y la fuente del perfil aplicado

#### Scenario: Perfil por actividad específica
- **WHEN** existe un perfil para una actividad concreta y otro para su división
- **THEN** el sistema aplica el perfil de la actividad concreta
- **AND** conserva el perfil de división como alternativa si el específico se desactiva

#### Scenario: Sin perfil específico
- **WHEN** la actividad no tiene perfil de actividad, clase o división
- **THEN** el sistema aplica el perfil de su sección si existe
- **AND** si tampoco existe, devuelve un perfil genérico vacío con una advertencia de configuración pendiente

### Requirement: Contenido mínimo del perfil
Cada perfil SHALL poder declarar peligros prioritarios del catálogo de peligros, EPP sugerido por código, exámenes médicos sugeridos por código, actividades críticas del catálogo y estándares prioritarios del catálogo de estándares. Las referencias SHALL validarse contra los catálogos existentes.

#### Scenario: Perfil de construcción
- **WHEN** se consulta el perfil de construcción
- **THEN** incluye peligros de trabajo en alturas, espacios confinados, ruido, sílice y riesgo eléctrico
- **AND** incluye EPP como casco, arnés, botas, protección auditiva y respiratoria
- **AND** incluye actividades críticas de alturas y espacios confinados
- **AND** marca como prioritarios los estándares de peligros, mediciones, inspecciones y EPP

#### Scenario: Referencia inválida
- **WHEN** un perfil intenta referenciar un código de peligro, EPP, examen o estándar que no existe
- **THEN** el sistema rechaza la configuración
- **AND** indica qué referencia es inválida

### Requirement: Sugerencias, no obligaciones
El sistema SHALL presentar los perfiles como sugerencias configurables y SHALL indicar su fuente. La empresa SHALL poder aceptar, ajustar o ignorar una sugerencia sin que el sistema la convierta automáticamente en una obligación legal.

#### Scenario: Aplicar sugerencias
- **WHEN** la empresa revisa el perfil sugerido y decide aplicarlo
- **THEN** el sistema registra la actividad crítica seleccionada y muestra las sugerencias aceptadas
- **AND** mantiene la posibilidad de editar o retirar cada sugerencia

#### Scenario: Ignorar sugerencias
- **WHEN** la empresa decide no aplicar un EPP o un examen sugerido
- **THEN** el sistema no crea registros de entrega, EMO ni evidencia
- **AND** conserva la sugerencia como referencia no aplicada

### Requirement: Catálogo de actividades críticas
El sistema SHALL mantener un catálogo configurable de actividades críticas con código, nombre, tipo de medición, frecuencia, unidad y notas. Las actividades críticas activas de una empresa SHALL poder influir en el set SST y en las mediciones periódicas.

#### Scenario: Actividad crítica de radiaciones ionizantes
- **WHEN** una empresa registra una actividad crítica de radiaciones ionizantes
- **THEN** el sistema muestra la medición requerida y la frecuencia configurada
- **AND** la actividad queda disponible para el módulo de trabajadores de alto riesgo

#### Scenario: Actividad crítica sin medición
- **WHEN** una actividad crítica no tiene tipo de medición configurado
- **THEN** el sistema la acepta pero muestra una advertencia de configuración
- **AND** no inventa una frecuencia ni un límite legal

### Requirement: Edición y consulta de perfiles
Los perfiles y sus reglas SHALL ser editables solo por un administrador de plataforma. Los usuarios de empresa con `sst.read` SHALL poder consultar el perfil resuelto y su fuente, sin modificar el catálogo global.

#### Scenario: Consulta del perfil resuelto
- **WHEN** un usuario con `sst.read` consulta la adaptación de su empresa
- **THEN** ve el perfil aplicado, sus sugerencias y la fuente
- **AND** no ve controles para editar el catálogo global

#### Scenario: Edición de plataforma
- **WHEN** un administrador de plataforma actualiza un perfil
- **THEN** el cambio se aplica a las empresas que lo usan en la siguiente consulta
- **AND** queda registro de quién y cuándo lo cambió

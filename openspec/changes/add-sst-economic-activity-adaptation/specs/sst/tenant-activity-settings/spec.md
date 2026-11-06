# Spec Delta

## Purpose

Permite que cada empresa y cada sede declaren su actividad económica, resuelvan su riesgo efectivo y recalculen el conjunto de estándares SST aplicable sin perder la autoevaluación existente.

## ADDED Requirements

### Requirement: Actividad principal y secundarias
La empresa SHALL poder seleccionar una actividad principal del catálogo oficial y cero o más actividades secundarias. La actividad principal SHALL ser única y SHALL provenir de una actividad activa del catálogo.

#### Scenario: Configurar actividad principal
- **WHEN** el administrador de la empresa selecciona una actividad principal
- **THEN** el sistema guarda el código de 7 dígitos y el rol `main`
- **AND** muestra la clase de riesgo y la fuente oficial
- **AND** recalcula el perfil SST de la empresa

#### Scenario: Cambiar actividad principal
- **WHEN** el administrador cambia la actividad principal
- **THEN** la actividad anterior deja de ser principal
- **AND** la nueva actividad queda como única principal
- **AND** el cambio queda auditado con usuario y fecha

#### Scenario: Actividad duplicada
- **WHEN** se intenta registrar la misma actividad dos veces para la misma empresa
- **THEN** el sistema rechaza el duplicado
- **AND** conserva la configuración anterior

#### Scenario: Actividad inactiva
- **WHEN** se intenta asignar una actividad inactiva
- **THEN** el sistema rechaza la operación con un error de validación

### Requirement: Actividad por sede
Cada sede SHALL poder tener su propia actividad económica. Si la sede no tiene actividad, SHALL heredar la actividad y el riesgo de la empresa. Si la sede tiene actividad, su riesgo SHALL resolverse desde esa actividad.

#### Scenario: Sede con actividad propia
- **WHEN** una sede declara una actividad de riesgo V
- **THEN** la sede muestra riesgo V
- **AND** la empresa conserva su riesgo principal para las demás sedes

#### Scenario: Sede sin actividad
- **WHEN** una sede no tiene actividad asignada
- **THEN** el sistema muestra la actividad y el riesgo de la empresa como heredados
- **AND** no crea una actividad duplicada en la sede

#### Scenario: Sede de otra empresa
- **WHEN** se intenta asignar una actividad a una sede que no pertenece a la empresa
- **THEN** el sistema rechaza la operación
- **AND** no revela datos de la otra empresa

### Requirement: Riesgo efectivo y ajuste justificado
El riesgo efectivo de la empresa SHALL ser el de su actividad principal cuando la opción de usar el riesgo de la actividad esté activa. El sistema SHALL permitir un ajuste manual del riesgo con motivo obligatorio, usuario y fecha. El ajuste manual SHALL prevalecer sobre el riesgo de la actividad hasta que se revoque.

#### Scenario: Riesgo derivado de la actividad
- **WHEN** la empresa usa el riesgo de su actividad principal de clase 3
- **THEN** el riesgo efectivo es III
- **AND** la fuente se muestra como `actividad económica`

#### Scenario: Ajuste manual de la ARL
- **WHEN** la ARL asigna un riesgo distinto al de la actividad
- **THEN** el administrador registra el riesgo ajustado y un motivo de al menos 10 caracteres
- **AND** el riesgo efectivo usa el ajuste
- **AND** la fuente se muestra como `ajuste manual`

#### Scenario: Ajuste sin motivo
- **WHEN** se intenta guardar un ajuste manual sin motivo suficiente
- **THEN** el sistema rechaza la operación
- **AND** no cambia el riesgo efectivo

#### Scenario: Revocar ajuste
- **WHEN** el administrador revoca el ajuste manual
- **THEN** el riesgo efectivo vuelve al de la actividad principal
- **AND** el cambio queda auditado

### Requirement: Recálculo del set de estándares
El sistema SHALL recalcular el set SST aplicable usando los trabajadores activos y el riesgo efectivo: hasta 10 trabajadores y riesgo I–III usa 7 estándares; 11–50 y riesgo I–III usa 21; más de 50 o riesgo IV–V usa 60. Si la empresa tiene una actividad crítica activa y la opción de forzar el set completo está habilitada, SHALL usar 60 estándares y explicar el motivo.

#### Scenario: Empresa pequeña de riesgo II
- **WHEN** la empresa tiene 8 trabajadores y riesgo efectivo II
- **THEN** el set aplicable es de 7 estándares
- **AND** el perfil explica trabajadores y riesgo

#### Scenario: Empresa mediana de riesgo III
- **WHEN** la empresa tiene 30 trabajadores y riesgo efectivo III
- **THEN** el set aplicable es de 21 estándares

#### Scenario: Empresa con riesgo V
- **WHEN** la empresa tiene 12 trabajadores y riesgo efectivo V
- **THEN** el set aplicable es de 60 estándares
- **AND** el motivo indica el riesgo IV–V

#### Scenario: Actividad crítica en empresa pequeña
- **WHEN** una empresa de 5 trabajadores y riesgo II registra una actividad crítica activa
- **THEN** el sistema aplica 60 estándares si la opción de forzar está activa
- **AND** el motivo menciona la actividad crítica
- **AND** si la opción está desactivada, conserva el set de 7 y muestra una advertencia

#### Scenario: Sede de alto riesgo
- **WHEN** una empresa tiene una sede con riesgo IV o V
- **THEN** el set de la empresa es de 60 estándares
- **AND** el motivo identifica la sede de mayor riesgo

### Requirement: Conservación de la autoevaluación
Al cambiar la actividad, el riesgo o las actividades críticas, el sistema SHALL refrescar el perfil y los estándares aplicables, pero SHALL conservar la autoevaluación, las evidencias, los responsables y el historial existentes. Los ítems que dejen de aplicar SHALL marcarse como no aplicables, no eliminarse.

#### Scenario: Cambio de actividad con autoevaluación en curso
- **WHEN** la empresa cambia su actividad y el set pasa de 21 a 60 estándares
- **THEN** la autoevaluación conserva los ítems y evidencias anteriores
- **AND** agrega los nuevos estándares como pendientes
- **AND** no borra responsables ni soportes

#### Scenario: Cambio a un set menor
- **WHEN** la empresa cambia a un set de menos estándares
- **THEN** los estándares que dejan de aplicar se marcan como no aplicables
- **AND** su evidencia histórica permanece consultable

#### Scenario: Autoevaluación finalizada
- **WHEN** la autoevaluación del año está finalizada y cambia la actividad
- **THEN** el sistema no modifica el documento finalizado
- **AND** muestra que el siguiente periodo o una reapertura debe reflejar el nuevo perfil

### Requirement: Sincronización con plan y nómina
El riesgo efectivo SHALL sincronizarse con el riesgo de la empresa usado por el plan y por la cotización ARL de nómina. La sincronización SHALL hacerse como actualización de sistema y SHALL quedar auditada.

#### Scenario: Actividad de riesgo IV
- **WHEN** la empresa selecciona una actividad de riesgo IV
- **THEN** el riesgo de la empresa usado por plan y nómina se actualiza a IV
- **AND** el sistema registra que el origen es la actividad económica

#### Scenario: Ajuste manual de riesgo
- **WHEN** la empresa revoca un ajuste manual
- **THEN** el riesgo de plan y nómina vuelve al de la actividad
- **AND** el cambio queda auditado

### Requirement: Resumen de adaptación SST
La vista de actividad económica SHALL mostrar la actividad principal, las secundarias, las sedes, el riesgo efectivo, el set de estándares, el perfil sugerido, las actividades críticas y los enlaces a los módulos de peligros, EPP, EMO e higiene. La vista SHALL diferenciar datos oficiales de sugerencias configurables.

#### Scenario: Resumen de una empresa de salud
- **WHEN** el administrador abre la vista de adaptación
- **THEN** ve la actividad CIIU, el riesgo, el set, los peligros biológicos y de radiación, el EPP y los EMO sugeridos
- **AND** ve qué datos provienen del Decreto 768 de 2022 y qué datos son sugerencias del perfil

#### Scenario: Empresa sin actividad configurada
- **WHEN** la empresa todavía no tiene actividad principal
- **THEN** la vista muestra un estado de configuración pendiente
- **AND** permite buscar y seleccionar una actividad
- **AND** no inventa un riesgo ni un perfil

### Requirement: Permisos y aislamiento
La consulta de la configuración SHALL requerir `sst.read`; la modificación SHALL requerir `sst.manage`. Toda consulta y escritura SHALL estar aislada por empresa y sede.

#### Scenario: Usuario sin permiso de escritura
- **WHEN** un usuario con `sst.read` intenta cambiar la actividad
- **THEN** el sistema rechaza la operación
- **AND** conserva la configuración

#### Scenario: Aislamiento entre empresas
- **WHEN** una empresa consulta o modifica su actividad
- **THEN** solo ve sus propias actividades y sedes
- **AND** no puede leer ni modificar la configuración de otra empresa

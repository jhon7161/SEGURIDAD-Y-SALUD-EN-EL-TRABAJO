# Spec Delta

## Purpose

Ofrece el catálogo oficial de actividades económicas CIIU Rev. 4 A.C. y de la tabla del SGRL, con su clase de riesgo, para que la app adapte la SST a cualquier empresa sin inventar clasificaciones.

## ADDED Requirements

### Requirement: Catálogo oficial completo
El sistema SHALL cargar las 1.104 actividades de la tabla de clasificación del SGRL del Decreto 768 de 2022, cada una con código de 7 dígitos, código CIIU de 4 dígitos, código adicional de 2 dígitos, clase de riesgo de 1 a 5, nivel de riesgo I–V y descripción. También SHALL cargar las 21 secciones, 88 divisiones, 246 grupos y las clases CIIU Rev. 4 A.C. de la estructura DANE 2022 que estructuran el catálogo.

#### Scenario: Catálogo completo y consistente
- **WHEN** se ejecuta la carga inicial del catálogo
- **THEN** existen exactamente 1.104 actividades activas
- **AND** cada actividad tiene un código de 7 dígitos único
- **AND** la clase de riesgo coincide con el primer dígito del código
- **AND** cada actividad referencia una clase CIIU existente

#### Scenario: Código inválido rechazado
- **WHEN** se intenta registrar una actividad con un código que no tiene 7 dígitos o con clase de riesgo fuera de 1–5
- **THEN** el sistema rechaza el registro
- **AND** conserva el catálogo anterior sin cambios

### Requirement: Búsqueda de actividades
El sistema SHALL permitir buscar actividades por código CIIU, código SGRL o texto de la descripción, con filtros por clase de riesgo, sección y división, y con resultados paginados. La búsqueda SHALL priorizar coincidencias exactas de código y luego coincidencias de texto.

#### Scenario: Búsqueda por código
- **WHEN** la empresa busca `8611`
- **THEN** el sistema devuelve las actividades cuya clase CIIU es 8611
- **AND** muestra código de 7 dígitos, clase de riesgo y descripción

#### Scenario: Búsqueda por texto y riesgo
- **WHEN** la empresa busca `construcción` y filtra riesgo IV
- **THEN** el sistema devuelve solo actividades de construcción con clase de riesgo 4
- **AND** el resultado indica la sección y división CIIU

#### Scenario: Sin resultados
- **WHEN** la búsqueda no coincide con ninguna actividad
- **THEN** el sistema devuelve una lista vacía con el total en cero
- **AND** no genera un error de servidor

### Requirement: Resolución de riesgo desde la actividad
El sistema SHALL resolver el nivel de riesgo I–V de una actividad a partir de su clase de riesgo oficial: 1 = I, 2 = II, 3 = III, 4 = IV y 5 = V. La resolución SHALL ser determinista y no depender del tamaño de la empresa.

#### Scenario: Actividad de riesgo IV
- **WHEN** se selecciona una actividad con clase de riesgo 4
- **THEN** el sistema resuelve el nivel de riesgo `IV`
- **AND** expone la fuente `Decreto 768 de 2022`

#### Scenario: Actividad inexistente
- **WHEN** se intenta resolver el riesgo de un código que no existe o está inactivo
- **THEN** el sistema responde con un error de validación
- **AND** no asigna un riesgo por defecto

### Requirement: Trazabilidad y vigencia del catálogo
Cada actividad SHALL conservar la fuente normativa, la versión del catálogo y la fecha de carga. Las actualizaciones del catálogo SHALL ser idempotentes y SHALL registrar qué cambió sin eliminar actividades usadas por empresas.

#### Scenario: Recarga idempotente
- **WHEN** se vuelve a ejecutar la carga del mismo catálogo
- **THEN** no se duplican actividades ni clases CIIU
- **AND** se conservan las relaciones existentes con empresas y sedes

#### Scenario: Actividad usada por una empresa
- **WHEN** una actividad está asignada a una empresa y se intenta desactivar
- **THEN** el sistema la marca como inactiva para nuevas selecciones
- **AND** conserva la asignación histórica y el riesgo ya resuelto

### Requirement: Catálogo de solo lectura para empresas
Los usuarios de una empresa SHALL poder consultar el catálogo con permiso `sst.read`. Solo un administrador de plataforma SHALL poder modificar el catálogo o sus fuentes.

#### Scenario: Empresa consulta el catálogo
- **WHEN** un usuario con `sst.read` abre el buscador
- **THEN** puede consultar actividades y ver su clase de riesgo
- **AND** no ve acciones de edición del catálogo

#### Scenario: Empresa intenta editar el catálogo
- **WHEN** un usuario de empresa intenta modificar una actividad del catálogo
- **THEN** el sistema rechaza la operación por permisos
- **AND** registra el intento en auditoría

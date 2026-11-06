# Spec Delta

## Purpose

Ejecuta la nómina mensual por empresa: periodos, conceptos, cálculo por colaborador, ajustes, aprobación, cierre, recálculo y auditoría.

## ADDED Requirements

### Requirement: Periodo mensual de nómina

El sistema SHALL crear un periodo de nómina por empresa, año y mes, con estados `draft`, `calculated`, `reviewed`, `approved`, `paid` y `closed`, y SHALL impedir periodos duplicados para el mismo mes.

#### Scenario: Crear un periodo

- **WHEN** un usuario autorizado crea la nómina de un mes que no existe
- **THEN** el sistema crea el periodo en estado `draft` con su rango de fechas y totales en cero

#### Scenario: Periodo duplicado

- **WHEN** se intenta crear un segundo periodo para la misma empresa, año y mes
- **THEN** el sistema rechaza la operación y muestra el periodo existente

### Requirement: Cálculo de nómina por colaborador

El sistema SHALL calcular la nómina de cada colaborador activo con contrato vigente a partir de su salario, días trabajados, turnos, recargos, novedades aprobadas y ajustes manuales.

#### Scenario: Colaborador con turnos y novedades

- **WHEN** se calcula el periodo
- **THEN** el sistema genera el ítem del colaborador con sus devengos, deducciones, aportes, provisiones y neto a pagar

#### Scenario: Colaborador sin contrato vigente

- **WHEN** un colaborador no tiene contrato activo en el periodo
- **THEN** el sistema lo excluye del cálculo y lo reporta como novedad de nómina

#### Scenario: Novedad aprobada después del cálculo

- **WHEN** se aprueba una incapacidad, licencia, permiso o vacaciones después de calcular el periodo
- **THEN** el sistema invalida el cálculo no aprobado y exige recalcular

### Requirement: Catálogo de conceptos de nómina

El sistema SHALL administrar conceptos configurables de tipo devengo, deducción, aporte patronal y provisión, con código, nombre, base, fórmula, tratamiento de IBC y estado.

#### Scenario: Crear un concepto

- **WHEN** un usuario autorizado crea un concepto con código único
- **THEN** el concepto queda disponible para el cálculo y los reportes

#### Scenario: Concepto inactivo

- **WHEN** un concepto se desactiva
- **THEN** no se usa en nuevos cálculos, pero permanece en los periodos históricos

### Requirement: Ajustes manuales de nómina

El sistema SHALL permitir agregar devengos o deducciones manuales a un colaborador con concepto, valor, justificación y evidencia, dejando trazabilidad del usuario y la fecha.

#### Scenario: Registrar un ajuste

- **WHEN** un usuario autorizado agrega un devengo manual con justificación
- **THEN** el sistema lo incluye en el cálculo y lo muestra en el detalle del colaborador

#### Scenario: Ajuste sin justificación

- **WHEN** se intenta guardar un ajuste manual sin justificación
- **THEN** el sistema rechaza la operación

### Requirement: Recalculo y bloqueo por cambios

El sistema SHALL invalidar el cálculo de un periodo no aprobado cuando cambien turnos, contrato, salario o novedades, y SHALL exigir reapertura con justificación cuando el periodo esté aprobado o cerrado.

#### Scenario: Cambio antes de aprobar

- **WHEN** cambia un turno o una novedad de un periodo en `calculated` o `reviewed`
- **THEN** el sistema marca el periodo como desactualizado y exige recalcular antes de aprobarlo

#### Scenario: Reapertura de un periodo aprobado

- **WHEN** un usuario autorizado reabre un periodo aprobado o cerrado
- **THEN** el sistema registra la justificación, el usuario y la fecha, y habilita un nuevo cálculo

### Requirement: Aprobación y snapshot inmutable

El sistema SHALL permitir aprobar un periodo calculado, guardar un snapshot inmutable de los ítems y totales, y registrar quién aprobó y cuándo.

#### Scenario: Aprobar el periodo

- **WHEN** un usuario con permiso de aprobación aprueba un periodo sin pendientes
- **THEN** el periodo pasa a `approved` y el snapshot queda disponible para pago y desprendibles

#### Scenario: Aprobar con pendientes

- **WHEN** el periodo tiene colaboradores sin calcular o ajustes sin justificar
- **THEN** el sistema bloquea la aprobación y muestra los pendientes

### Requirement: Cierre y auditoría del periodo

El sistema SHALL cerrar un periodo pagado y SHALL conservar el historial de cálculos, aprobaciones, reaperturas y cambios de estado.

#### Scenario: Cerrar la nómina

- **WHEN** un usuario autorizado cierra un periodo pagado
- **THEN** el periodo queda en `closed`, no admite cambios y conserva su snapshot y auditoría

#### Scenario: Consultar auditoría

- **WHEN** un usuario autorizado consulta el historial del periodo
- **THEN** ve cada cambio de estado con usuario, fecha, motivo y totales resultantes

### Requirement: Permisos y alcance de nómina

El sistema SHALL separar los permisos de consulta, gestión, aprobación y cierre de nómina, y SHALL respetar el alcance por sede del usuario.

#### Scenario: Usuario sin permiso de aprobación

- **WHEN** un usuario con permiso de gestión intenta aprobar el periodo
- **THEN** el sistema rechaza la aprobación por falta de permiso

#### Scenario: Usuario de sede limitada

- **WHEN** un usuario con alcance de sede consulta la nómina
- **THEN** solo ve los colaboradores de las sedes a las que tiene acceso

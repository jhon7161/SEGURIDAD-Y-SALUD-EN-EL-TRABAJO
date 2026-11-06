# Spec Delta

## Purpose

Genera los desprendibles de nómina, administra los datos bancarios y controla el archivo de dispersión y el pago a los colaboradores.

## ADDED Requirements

### Requirement: Datos bancarios del colaborador

El sistema SHALL registrar y validar banco, tipo de cuenta, número de cuenta y titular para cada colaborador, con estado activo o bloqueado.

#### Scenario: Registrar cuenta bancaria

- **WHEN** un usuario autorizado registra una cuenta con banco, tipo y número válidos
- **THEN** la cuenta queda disponible para el archivo de pago

#### Scenario: Cuenta incompleta

- **WHEN** el colaborador no tiene una cuenta bancaria activa
- **THEN** el sistema lo marca como pendiente y lo excluye del archivo de pago

### Requirement: Desprendible de nómina

El sistema SHALL generar un desprendible por colaborador y periodo con devengos, deducciones, aportes, provisiones, neto y costo empleador, en formato imprimible.

#### Scenario: Generar desprendible

- **WHEN** el periodo está aprobado
- **THEN** el sistema genera el desprendible del colaborador con el detalle de sus conceptos y totales

#### Scenario: Periodo no aprobado

- **WHEN** se intenta generar un desprendible de un periodo no aprobado
- **THEN** el sistema lo bloquea y muestra el estado del periodo

### Requirement: Archivo bancario de dispersión

El sistema SHALL generar un archivo de pago por periodo con colaborador, banco, tipo de cuenta, número de cuenta y valor neto, usando el formato configurado por la empresa.

#### Scenario: Generar archivo

- **WHEN** el periodo está aprobado y todos los colaboradores tienen datos bancarios
- **THEN** el sistema genera el archivo con el total y el detalle por colaborador

#### Scenario: Colaborador bloqueado

- **WHEN** un colaborador tiene la cuenta bloqueada o pendiente
- **THEN** el sistema lo excluye del archivo y lo reporta para corrección

### Requirement: Control de pagos

El sistema SHALL registrar el estado de pago por colaborador, la fecha, el medio, la referencia y las devoluciones o rechazos.

#### Scenario: Marcar pago realizado

- **WHEN** el usuario confirma el pago de un colaborador
- **THEN** el sistema registra la fecha, la referencia y cambia el estado a pagado

#### Scenario: Pago devuelto

- **WHEN** el banco devuelve un pago
- **THEN** el sistema registra la devolución, el motivo y deja el pago pendiente de corrección

### Requirement: Autoservicio de desprendibles

El colaborador SHALL poder consultar y descargar sus desprendibles de nómina de los periodos aprobados y pagados, únicamente de su propio registro.

#### Scenario: Consultar mis desprendibles

- **WHEN** el colaborador entra a su autoservicio
- **THEN** ve sus desprendibles por periodo y puede descargarlos

#### Scenario: Acceso a otro colaborador

- **WHEN** un colaborador intenta consultar el desprendible de otro
- **THEN** el sistema rechaza el acceso

### Requirement: Seguridad de datos bancarios

El sistema SHALL restringir la consulta y modificación de datos bancarios a usuarios con permiso de nómina y SHALL auditar cada cambio.

#### Scenario: Consulta no autorizada

- **WHEN** un usuario sin permiso de nómina intenta ver datos bancarios
- **THEN** el sistema rechaza la consulta

#### Scenario: Cambio de cuenta

- **WHEN** se modifica una cuenta bancaria
- **THEN** el sistema registra el valor anterior, el nuevo, el usuario y la fecha

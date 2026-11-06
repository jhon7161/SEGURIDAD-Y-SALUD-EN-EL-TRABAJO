# Spec Delta

## Purpose

Gestiona la designación vigente del responsable del SG-SST, sus soportes documentales y el historial de cambios por renuncia, terminación de contrato u otra causa.

## ADDED Requirements

### Requirement: Responsable vigente único

El sistema SHALL mantener un solo responsable vigente del SG-SST por empresa, con nombre, documento, cargo, fecha de inicio, acto de designación en PDF, licencia SST y certificado del curso de 50 horas.

#### Scenario: Designar el primer responsable

- **WHEN** un usuario autorizado registra un responsable con todos los soportes obligatorios
- **THEN** el sistema lo deja como responsable vigente y calcula el estado del estándar 1.1.1

#### Scenario: Intentar un segundo responsable vigente

- **WHEN** un usuario intenta designar un nuevo responsable sin cerrar la designación vigente
- **THEN** el sistema exige registrar primero el cambio o la finalización del responsable actual

### Requirement: Cambio de responsable con causa

El sistema SHALL permitir cambiar al responsable vigente registrando la causa, la fecha de efecto y las observaciones, y SHALL finalizar la designación anterior sin borrar sus soportes.

#### Scenario: Cambio por renuncia

- **WHEN** un usuario autorizado registra la renuncia del responsable con fecha de efecto
- **THEN** la designación anterior queda finalizada con causa `renuncia` y el nuevo responsable queda vigente desde la fecha indicada

#### Scenario: Cambio por terminación de contrato

- **WHEN** el responsable vigente termina su contrato y se registra la causal
- **THEN** el sistema conserva el acto de designación y el historial, y permite designar al reemplazo

#### Scenario: Cambio por otra causa

- **WHEN** el cambio no corresponde a renuncia ni terminación de contrato
- **THEN** el sistema exige seleccionar `otra` causa y describirla

### Requirement: Historial de responsables del SG-SST

El sistema SHALL conservar un historial inmutable de designaciones con responsable, documento, cargo, vigencia, causa de retiro, usuario que registró el cambio y soportes documentales.

#### Scenario: Consultar el historial

- **WHEN** un usuario autorizado abre el historial del responsable del SG-SST
- **THEN** ve las designaciones vigentes y anteriores en orden cronológico, con su causa y vigencia

#### Scenario: Descargar un soporte anterior

- **WHEN** un usuario consulta una designación anterior
- **THEN** puede descargar el acto de designación y los certificados conservados

### Requirement: Validación documental del responsable

El sistema SHALL validar que el acto de designación sea PDF, que la licencia SST y el certificado de 50 horas estén vigentes y que exista una fecha de inicio de la designación.

#### Scenario: Falta el acto de designación

- **WHEN** se intenta dejar vigente un responsable sin el PDF del acto de designación
- **THEN** el sistema rechaza la designación y muestra el soporte faltante

#### Scenario: Licencia o certificado vencido

- **WHEN** la licencia SST o el certificado de 50 horas está vencido
- **THEN** el sistema deja el estándar en estado parcial y genera la alerta de renovación

### Requirement: Estado automático del estándar 1.1.1

El sistema SHALL derivar el estado del estándar 1.1.1 de la existencia de un responsable vigente y de la vigencia de sus soportes obligatorios.

#### Scenario: Responsable completo

- **WHEN** existe un responsable vigente con acto de designación, licencia y certificado válidos
- **THEN** el estándar 1.1.1 queda en estado `compliant`

#### Scenario: Responsable sin algún soporte

- **WHEN** existe un responsable vigente pero falta un soporte obligatorio o está vencido
- **THEN** el estándar 1.1.1 queda en estado `partial` y muestra el documento pendiente

#### Scenario: Sin responsable

- **WHEN** no existe un responsable vigente
- **THEN** el estándar 1.1.1 queda en estado `non_compliant`

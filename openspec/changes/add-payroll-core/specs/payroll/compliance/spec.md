# Spec Delta

## Purpose

Produce las exportaciones y reportes de cumplimiento de la nómina para seguridad social, contabilidad, nómina electrónica y control interno.

## ADDED Requirements

### Requirement: Exportación para PILA

El sistema SHALL generar una exportación por periodo con colaboradores, IBC, días cotizados, EPS, ARL, pensión, caja de compensación, tasas y totales, en el formato configurado por la empresa.

#### Scenario: Generar exportación PILA

- **WHEN** el periodo está aprobado y los datos de seguridad social están completos
- **THEN** el sistema genera el archivo con el detalle por colaborador y los totales por entidad

#### Scenario: Datos incompletos para PILA

- **WHEN** un colaborador no tiene EPS, ARL o pensión activa
- **THEN** el sistema bloquea la exportación y reporta los colaboradores pendientes

### Requirement: Exportación contable

El sistema SHALL generar una exportación contable por periodo con centro de costo, cuenta, débito, crédito y concepto, usando el mapeo configurado por la empresa.

#### Scenario: Generar contabilidad

- **WHEN** el periodo está aprobado y el mapeo contable está configurado
- **THEN** el sistema genera el archivo con los asientos de devengos, deducciones, aportes y provisiones

#### Scenario: Mapeo incompleto

- **WHEN** falta la cuenta contable de un concepto
- **THEN** el sistema bloquea la exportación y muestra el concepto sin mapeo

### Requirement: Datos para nómina electrónica DIAN

El sistema SHALL generar una estructura de datos por periodo con identificación del empleador, colaborador, devengos, deducciones, neto y fechas, preparada para nómina electrónica.

#### Scenario: Generar datos DIAN

- **WHEN** el periodo está aprobado
- **THEN** el sistema genera la estructura con el detalle requerido y advierte que no sustituye la transmisión oficial

#### Scenario: Periodo no aprobado

- **WHEN** se intenta exportar un periodo no aprobado
- **THEN** el sistema bloquea la exportación

### Requirement: Reportes de nómina

El sistema SHALL generar reportes de resumen de nómina, aportes, provisiones, costo por área o sede, archivo bancario y comparación con el periodo anterior.

#### Scenario: Reporte de costo por área

- **WHEN** el usuario consulta el reporte por área
- **THEN** ve el costo empleador y el neto agrupados por área y sede

#### Scenario: Comparación mensual

- **WHEN** el usuario compara dos periodos
- **THEN** ve las variaciones de devengos, deducciones, aportes y neto

### Requirement: Validación previa a exportaciones

El sistema SHALL validar que el periodo esté aprobado, que los totales cuadren y que no existan colaboradores con datos obligatorios faltantes antes de generar una exportación.

#### Scenario: Validación exitosa

- **WHEN** el periodo cumple todas las validaciones
- **THEN** el sistema genera la exportación y registra el usuario, la fecha y el archivo

#### Scenario: Validación fallida

- **WHEN** el periodo no está aprobado o los totales no cuadran
- **THEN** el sistema bloquea la exportación y muestra las inconsistencias

### Requirement: Conservación y trazabilidad de exportaciones

El sistema SHALL conservar cada exportación con tipo, periodo, archivo, usuario, fecha y hash de integridad, y SHALL permitir descargarla nuevamente.

#### Scenario: Consultar exportaciones

- **WHEN** un usuario autorizado abre el historial de exportaciones
- **THEN** ve las exportaciones generadas y puede descargar la versión archivada

#### Scenario: Archivo alterado

- **WHEN** el hash del archivo no coincide con el registrado
- **THEN** el sistema muestra una advertencia de integridad

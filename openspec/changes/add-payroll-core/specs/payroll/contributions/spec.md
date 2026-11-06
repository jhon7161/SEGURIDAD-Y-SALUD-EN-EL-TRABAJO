# Spec Delta

## Purpose

Calcula la base de cotización, los aportes del empleado y del empleador, los parafiscales y las provisiones legales de cada periodo de nómina.

## ADDED Requirements

### Requirement: Base de cotización IBC

El sistema SHALL calcular el IBC de cada colaborador con los pagos constitutivos de salario, excluyendo auxilio de transporte y pagos no salariales, aplicando el mínimo de un SMMLV y el máximo de 25 SMMLV.

#### Scenario: IBC con salario y recargos

- **WHEN** el colaborador tiene salario base, horas extras y recargos
- **THEN** el sistema suma los conceptos salariales y calcula el IBC resultante

#### Scenario: IBC por debajo del mínimo

- **WHEN** el IBC calculado es inferior a un SMMLV
- **THEN** el sistema lo ajusta al mínimo legal configurado

#### Scenario: IBC por encima del máximo

- **WHEN** el IBC calculado supera 25 SMMLV
- **THEN** el sistema lo limita al máximo legal configurado

### Requirement: Aportes del empleado

El sistema SHALL calcular los aportes de salud, pensión y fondo de solidaridad del empleado con las tasas configuradas y SHALL registrarlos como deducciones del periodo.

#### Scenario: Aportes estándar

- **WHEN** el colaborador tiene un IBC dentro del rango
- **THEN** el sistema calcula salud y pensión con las tasas vigentes y los descuenta del neto

#### Scenario: Fondo de solidaridad

- **WHEN** el IBC supera el umbral configurado para el fondo de solidaridad
- **THEN** el sistema agrega la deducción correspondiente

### Requirement: Aportes y parafiscales del empleador

El sistema SHALL calcular salud, pensión, ARL, SENA, ICBF y caja de compensación a cargo del empleador con las tasas y la clasificación de riesgo configuradas.

#### Scenario: ARL por nivel de riesgo

- **WHEN** el colaborador tiene un nivel de riesgo asignado
- **THEN** el sistema aplica la tarifa de ARL correspondiente al nivel

#### Scenario: Parafiscales

- **WHEN** la empresa está obligada a parafiscales
- **THEN** el sistema calcula SENA, ICBF y caja sobre el IBC y los suma al costo empleador

### Requirement: Provisiones sociales

El sistema SHALL calcular mensualmente las provisiones de prima, cesantías, intereses de cesantías y vacaciones con las bases y porcentajes configurados.

#### Scenario: Provisión mensual

- **WHEN** se calcula la nómina del mes
- **THEN** el sistema registra las cuatro provisiones por colaborador y el total acumulado

#### Scenario: Base de provisión configurable

- **WHEN** el administrador define qué conceptos entran en la base de cada provisión
- **THEN** el sistema aplica esa configuración en los cálculos siguientes

### Requirement: Costo total del empleador

El sistema SHALL mostrar por colaborador y por periodo el costo total del empleador, compuesto por devengos, aportes patronales, parafiscales y provisiones.

#### Scenario: Ver costo empleador

- **WHEN** un usuario autorizado consulta el detalle de nómina
- **THEN** ve el neto del colaborador y el costo total del empleador desglosados por concepto

### Requirement: Parámetros anuales de nómina

El sistema SHALL administrar por año el SMMLV, auxilio de transporte, UVT, tasas de aportes, tarifas de ARL, umbrales y porcentajes de provisión, con vigencia y auditoría.

#### Scenario: Actualizar parámetros

- **WHEN** el administrador actualiza el SMMLV o una tasa para un nuevo año
- **THEN** el sistema conserva los valores anteriores para los periodos históricos

#### Scenario: Periodo con parámetros incompletos

- **WHEN** falta un parámetro obligatorio para el año del periodo
- **THEN** el sistema bloquea el cálculo y muestra el parámetro faltante

### Requirement: Redondeo y cuadre de aportes

El sistema SHALL aplicar reglas de redondeo configurables y SHALL garantizar que la suma de deducciones, aportes y provisiones coincida con los totales del periodo.

#### Scenario: Cuadre de nómina

- **WHEN** se aprueba el periodo
- **THEN** la suma de líneas coincide con los totales del colaborador y del periodo dentro del margen de redondeo configurado

#### Scenario: Diferencia de redondeo

- **WHEN** existe una diferencia por redondeo
- **THEN** el sistema la registra en una línea de ajuste y la muestra en el detalle

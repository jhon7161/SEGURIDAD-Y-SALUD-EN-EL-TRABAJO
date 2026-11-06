# Proposal

## Why

El módulo de nómina actual calcula turnos, recargos y una liquidación estimada, pero no ejecuta una nómina mensual. No existen periodos, conceptos de devengo y deducción, aportes a seguridad social, parafiscales, provisiones, desprendibles, archivo bancario ni exportaciones de cumplimiento. Eso impide reemplazar la nómina operativa y obliga a mantener el cálculo por fuera de la app.

## What Changes

- **Periodos de nómina:** creación, cálculo, revisión, aprobación, pago y cierre por empresa y mes, con recálculo controlado y bloqueo después del cierre.
- **Conceptos y cálculo:** catálogo configurable de devengos, deducciones, aportes patronales y provisiones; cálculo por colaborador desde contrato, turnos, novedades y ajustes manuales.
- **Seguridad social y parafiscales:** IBC, salud y pensión del empleado, ARL, SENA, ICBF y caja de compensación, con tasas configurables y topes de IBC.
- **Provisiones:** prima, cesantías, intereses de cesantías y vacaciones, con base y porcentaje configurables.
- **Desprendibles y autoservicio:** comprobante de nómina por colaborador, consulta de su histórico y aceptación del desprendible.
- **Pago y archivo bancario:** datos bancarios del colaborador, archivo de dispersión, control de pagos y estado por colaborador.
- **Cumplimiento y contabilidad:** exportación para PILA, contabilidad por centro de costo y datos preparados para nómina electrónica DIAN.
- **Aprobación y auditoría:** flujo de aprobación, reapertura con justificación, snapshot inmutable de la nómina aprobada y trazabilidad de cambios.
- **Integración con lo existente:** la liquidación de turnos y las novedades aprobadas se convierten en insumos de la nómina; los cambios de turnos, contrato o novedades invalidan el cálculo no aprobado.

**Fuera de alcance:** integración directa con las APIs de PILA, DIAN o bancos; motor tributario completo de retención en la fuente (se permite retención manual y parametrización); liquidación definitiva por retiro (queda para un cambio posterior); firma electrónica de desprendibles.

## Capabilities

### New Capabilities
- `payroll/core`: periodos, conceptos, cálculo por colaborador, aprobación, cierre, recálculo y auditoría.
- `payroll/contributions`: IBC, seguridad social, parafiscales, provisiones y costo empleador.
- `payroll/disbursement`: desprendibles, datos bancarios, archivo de pago y control de dispersión.
- `payroll/compliance`: exportaciones para PILA, contabilidad, nómina electrónica DIAN y reportes de cumplimiento.

### Modified Capabilities
- Ninguna. El proyecto todavía no tiene specs principales registradas.

## Impact

- **Base de datos:** nuevas tablas en `nm` para configuración, periodos, conceptos, nómina por colaborador, líneas de cálculo, aportes, provisiones, datos bancarios, pagos, desprendibles y exportaciones; relación con contratos, turnos, novedades y sedes.
- **Backend:** nuevo módulo `payroll` con servicios, esquemas, rutas y permisos; integración con `shifts`, `employees`, `contracts` y `employee-requests`; invalidación de cálculos y snapshots.
- **Frontend:** nuevas páginas de periodos, novedades de nómina, cálculo, revisión, desprendibles, archivo bancario y reportes; autoservicio del colaborador.
- **Integraciones:** archivos CSV/JSON para banco, PILA y contabilidad; estructura preparada para APIs futuras.
- **Pruebas:** unitarias de cálculo, integración de periodos y aprobación, E2E de nómina y autoservicio, validación de totales y aislamiento por empresa.
- **Dependencias:** `nm.shift_settings`, `nm.shift_assignments`, `nm.payroll_acceptances`, `hr.contracts`, `hr.employee_requests`, `hr.employees`, `core.sites` y `core.areas`.

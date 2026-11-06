# Design

## Context

Ver `proposal.md` para la motivación. El módulo actual `nm.shifts` calcula turnos, recargos, novedades y una liquidación estimada por colaborador y mes. `nm.payroll_acceptances` registra la aceptación de esa liquidación, pero no existe un periodo de nómina, un catálogo de conceptos, aportes, provisiones, desprendibles ni archivo bancario. La nueva nómina debe consumir la liquidación de turnos sin duplicar el cálculo y debe conservar un snapshot auditable.

## Goals / Non-Goals

**Goals:**
- Ejecutar una nómina mensual completa por empresa y colaborador.
- Calcular IBC, aportes del empleado y del empleador, parafiscales y provisiones.
- Aprobar, pagar y cerrar periodos con snapshot inmutable.
- Generar desprendibles, archivo bancario y exportaciones de cumplimiento.
- Integrar turnos, novedades, contratos y autoservicio sin romper lo existente.

**Non-Goals:**
- Integración directa con APIs de PILA, DIAN o bancos.
- Motor tributario completo de retención en la fuente.
- Liquidación definitiva por retiro, indemnizaciones y conciliaciones.
- Firma electrónica de desprendibles.
- Reemplazar el cálculo de turnos o la aceptación de la liquidación existente.

## Decisions

### 1. Periodo de nómina con snapshot versionado

Se crea `nm.payroll_periods` por empresa, año y mes. El cálculo genera `nm.payroll_items` y `nm.payroll_lines`; al aprobar se congela un snapshot JSON y se impide modificarlo. Un recálculo reemplaza solo el borrador. Un periodo aprobado o cerrado requiere reapertura con justificación.

**Alternativa descartada:** calcular la nómina al vuelo cada vez que se consulta. No permite auditoría, pago ni comparación histórica.

### 2. Catálogo de conceptos configurable

`nm.payroll_concepts` define código, nombre, tipo (`earning`, `deduction`, `employer_contribution`, `provision`), fórmula, base, tratamiento de IBC, cuenta contable y estado. Los conceptos del sistema se siembran; la empresa puede crear conceptos propios. Las líneas guardan el código y el valor calculado, no solo el nombre.

**Alternativa descartada:** conceptos fijos en código. Impide adaptar tasas, bonificaciones y cuentas por empresa.

### 3. Motor de cálculo puro y adaptador de turnos

El cálculo se implementa como funciones puras sobre un `PayrollInput` normalizado por colaborador. Un adaptador toma la liquidación de `nm.shifts` y la convierte en conceptos: salario ordinario trabajado, recargos, extras, pagos de novedades y auxilio de transporte. Las novedades aprobadas se leen de `hr.employee_requests`; los ajustes manuales se agregan como líneas.

**Alternativa descartada:** calcular la nómina directamente desde los turnos dentro del motor. Acopla la nómina a la grilla y dificulta probar reglas y agregar conceptos.

### 4. IBC y aportes parametrizados por año

`nm.payroll_settings` guarda por año SMMLV, auxilio de transporte, UVT, tasas de salud y pensión, tarifas de ARL por nivel de riesgo, parafiscales, umbrales y porcentajes de provisión. El IBC suma conceptos marcados como salariales, excluye transporte y pagos no salariales, y aplica mínimo de 1 SMMLV y máximo de 25 SMMLV. La tarifa ARL se toma del nivel de riesgo del cargo y, si falta, del riesgo de la empresa.

**Alternativa descartada:** tasas fijas en código. Las normas y los parámetros cambian cada año y por empresa.

### 5. Provisiones separadas del neto

Las provisiones de prima, cesantías, intereses y vacaciones se calculan y registran en `nm.payroll_provisions` como costo empleador, sin descontarlas del neto. La base de cada provisión es configurable. Se conserva el acumulado por colaborador y concepto.

**Alternativa descartada:** incluir provisiones como deducción. Distorsiona el neto y el costo empleador.

### 6. Aprobación, pago y cierre como estados separados

El flujo es `draft -> calculated -> reviewed -> approved -> paid -> closed`. `approved` habilita desprendibles y archivo bancario; `paid` registra la dispersión; `closed` bloquea cambios. La reapertura exige permiso, justificación y auditoría. Permisos: `nm.payroll.read`, `nm.payroll.manage`, `nm.payroll.approve`, `nm.payroll.close`.

**Alternativa descartada:** un solo estado “pagado”. No permite separar revisión, aprobación, dispersión y cierre.

### 7. Desprendibles imprimibles sin dependencia PDF

El desprendible se genera como HTML imprimible desde el snapshot y se guarda en Storage como artefacto. El navegador produce el PDF. Se evita agregar una librería de PDF en el servidor.

**Alternativa descartada:** generar PDF con una librería nueva. Agrega dependencia y plantillas sin cambiar la información.

### 8. Archivo bancario y exportaciones versionadas

`hr.employee_bank_accounts` guarda los datos bancarios con estado y auditoría. `nm.payroll_bank_files` registra el archivo generado, su formato, total y hash. Las exportaciones PILA, contables y DIAN se guardan en `nm.payroll_exports` con tipo, periodo, archivo, usuario, fecha y hash. Los formatos son plantillas configurables; la primera versión entrega CSV/JSON genéricos.

**Alternativa descartada:** integración directa con bancos y PILA en esta fase. Aumenta el alcance y depende de credenciales externas.

### 9. Snapshots y auditoría

Cada aprobación guarda un snapshot JSON de ítems, líneas y totales. Los triggers de auditoría existentes registran cambios; además se crea `nm.payroll_approvals` para el historial de estados. Las reaperturas y ajustes manuales conservan motivo, usuario y fecha.

**Alternativa descartada:** confiar solo en las tablas mutables. Un cambio posterior alteraría la nómina histórica.

## Modelo de datos

- `nm.payroll_settings`: parámetros anuales y configuración de formatos.
- `nm.payroll_concepts`: catálogo de conceptos y mapeo contable.
- `nm.payroll_periods`: periodo, estado, fechas, totales y snapshot.
- `nm.payroll_items`: resumen por colaborador y contrato.
- `nm.payroll_lines`: detalle por concepto, cantidad, base, tasa y valor.
- `nm.payroll_adjustments`: devengos y deducciones manuales con justificación.
- `nm.payroll_provisions`: provisión por colaborador, concepto y periodo.
- `nm.payroll_approvals`: historial de estados y reaperturas.
- `hr.employee_bank_accounts`: banco, tipo, número, titular y estado.
- `nm.payroll_bank_files`: archivo de dispersión y control.
- `nm.payroll_payments`: pago por colaborador, fecha, referencia y estado.
- `nm.payroll_payslips`: desprendible generado y snapshot.
- `nm.payroll_account_mappings`: cuenta contable por concepto y centro de costo.
- `nm.payroll_exports`: exportaciones PILA, contabilidad y DIAN con hash.

## Integración con módulos existentes

- `nm.shifts`: la liquidación aprobada o aceptada es un insumo; el adaptador mapea sus totales a conceptos. Un cambio posterior invalida el cálculo no aprobado.
- `hr.contracts`: salario, vigencia, cargo, sede y riesgo para el cálculo y el IBC.
- `hr.employee_requests`: novedades aprobadas que afectan días, pagos y deducciones.
- `hr.employees` y `core.sites`: alcance, sede, área y datos del colaborador.
- `nm.payroll_acceptances`: se conserva como aceptación de la liquidación de turnos; la aprobación de nómina es independiente y requiere que la liquidación esté aceptada o que exista una justificación registrada.
- `core.roles` y permisos: nuevos permisos de nómina y RLS por tenant/sede.
- Storage: desprendibles, archivos bancarios y exportaciones.

## API y UI

- `GET/POST /v1/tenant/nm/payroll/periods`, `POST /periods/:id/calculate`, `/review`, `/approve`, `/pay`, `/close`, `/reopen`.
- `GET/POST/PATCH /v1/tenant/nm/payroll/concepts`.
- `GET /v1/tenant/nm/payroll/periods/:id/items`, `GET /items/:id`.
- `POST /v1/tenant/nm/payroll/items/:id/adjustments`.
- `GET /v1/tenant/nm/payroll/periods/:id/payslips`, `GET /payslips/:id`.
- `GET/POST /v1/tenant/nm/payroll/periods/:id/bank-file`, `/payments`.
- `GET /v1/tenant/nm/payroll/periods/:id/exports/pila`, `/accounting`, `/dian`.
- `GET /v1/tenant/nm/payroll/reports/summary`, `/cost-by-area`, `/contributions`, `/provisions`.
- Frontend: `/app/nomina`, `/app/nomina/periodos`, `/app/nomina/conceptos`, `/app/nomina/periodos/:id`, `/app/nomina/desprendibles`, `/app/nomina/reportes`; autoservicio en `/app/mi-perfil` o `/app/mis-desprendibles`.

## Risks / Trade-offs

- [Riesgo] Reglas legales y tributarias cambian con frecuencia → parametrizar por año, validar con contador y permitir ajustes manuales justificados.
- [Riesgo] Doble conteo entre liquidación de turnos y nómina → adaptador único con pruebas de equivalencia y snapshots.
- [Riesgo] Datos bancarios sensibles → RLS, permisos específicos, auditoría y exclusión de exportaciones no autorizadas.
- [Riesgo] Formatos PILA, DIAN y bancos distintos → plantillas configurables y versión de formato.
- [Riesgo] Nómina de muchos colaboradores → cálculo por lote, índices por periodo/empleado y pruebas de rendimiento.
- [Riesgo] Reapertura usada para alterar histórico → snapshot inmutable, motivo obligatorio y auditoría visible.
- [Riesgo] Retención en la fuente incompleta → dejar el cálculo automático fuera de alcance y permitir retención manual parametrizada.

## Migration Plan

1. Migraciones aditivas: tablas, columnas, índices, RLS y seed de conceptos del sistema.
2. Parámetros iniciales por empresa: SMMLV y tasas del año en curso; conceptos base.
3. Backend: motor de cálculo, adaptador de turnos, periodos, aprobación, desprendibles y exportaciones.
4. Frontend: páginas de nómina y autoservicio.
5. Pruebas de equivalencia contra la liquidación de turnos y de cuadre de totales.
6. Piloto en la empresa demo con un periodo calculado, aprobado y pagado.
7. Rollback: desactivar rutas y eliminar tablas/columnas nuevas; no se modifican tablas existentes de turnos.

## Open Questions

- Ninguna que cambie el alcance de esta fase. La retención en la fuente, la liquidación definitiva y las APIs externas quedan explícitamente fuera y se abordarán en cambios posteriores.

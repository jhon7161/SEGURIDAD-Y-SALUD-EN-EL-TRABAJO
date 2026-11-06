# Nómina mensual

## Alcance

El módulo `nm.payroll` ejecuta la nómina mensual por empresa. Toma como insumos el contrato activo, los turnos y recargos liquidados, las novedades aprobadas y los ajustes manuales. Produce ítems por colaborador, líneas de concepto, aportes, provisiones, neto, costo empleador y snapshot de aprobación.

No reemplaza todavía la integración directa con PILA, DIAN o bancos. Genera datos y archivos para esos procesos.

## Flujo del periodo

```
draft -> calculated -> reviewed -> approved -> paid -> closed
                                  \-> reopen -> calculated
```

- `draft`: periodo creado, sin cálculo vigente.
- `calculated`: cálculo generado; admite revisión y ajustes.
- `reviewed`: revisión interna registrada.
- `approved`: snapshot inmutable; habilita desprendibles y pago.
- `paid`: pago registrado por nómina.
- `closed`: periodo bloqueado; solo se reabre con motivo.

Un cambio de turno, contrato, salario o novedad posterior al cálculo marca el periodo como desactualizado y exige recalcular antes de aprobar.

## Tablas principales

| Tabla | Propósito |
|---|---|
| `nm.payroll_settings` | Parámetros anuales: SMMLV, auxilio, tasas, IBC y provisiones. |
| `nm.payroll_concepts` | Catálogo de devengos, deducciones, aportes y provisiones. |
| `nm.payroll_periods` | Periodo mensual, estado, totales y snapshot. |
| `nm.payroll_items` | Resumen por colaborador y contrato. |
| `nm.payroll_lines` | Detalle por concepto, cantidad, base, tasa y valor. |
| `nm.payroll_adjustments` | Devengos o deducciones manuales con justificación. |
| `nm.payroll_provisions` | Provisión mensual por colaborador y concepto. |
| `nm.payroll_approvals` | Historial de estados, aprobaciones y reaperturas. |
| `hr.employee_bank_accounts` | Datos bancarios del colaborador. |
| `nm.payroll_bank_files` | Archivo de dispersión y control. |
| `nm.payroll_payments` | Pago por colaborador y estado. |
| `nm.payroll_payslips` | Desprendible generado. |
| `nm.payroll_account_mappings` | Mapeo contable por concepto. |
| `nm.payroll_exports` | Exportaciones PILA, contabilidad y DIAN. |

## Parámetros iniciales

La función `app.seed_payroll_defaults(tenant_id, year)` crea la configuración y los conceptos del sistema. Toma el SMMLV y el auxilio de transporte de `nm.shift_settings` cuando existen.

Valores iniciales para 2026:

- SMMLV: `1.750.905`
- Auxilio de transporte: `200.000`
- Salud empleado: `4 %`
- Pensión empleado: `4 %`
- Solidaridad: `1 %` desde `4 SMMLV`
- Salud empleador: `8.5 %`
- Pensión empleador: `12 %`
- ARL: `0.522 %`, `1.044 %`, `2.436 %`, `4.350 %` y `6.960 %` según riesgo I–V
- SENA: `2 %`
- ICBF: `3 %`
- Caja: `4 %`
- Prima: `8.33 %`
- Cesantías: `8.33 %`
- Intereses de cesantías: `1 %`
- Vacaciones: `4.17 %`
- IBC mínimo: `1 SMMLV`
- IBC máximo: `25 SMMLV`

## Fórmulas

### IBC

```
IBC = suma de conceptos con is_ibc = true
IBC = max(IBC, SMMLV * ibc_min_smmlv * dias_trabajados / 30)
IBC = min(IBC, SMMLV * ibc_max_smmlv)
```

El auxilio de transporte y los pagos no salariales tienen `is_ibc = false`.

### Deducciones del empleado

```
Salud     = IBC * health_employee_pct / 100
Pensión   = IBC * pension_employee_pct / 100
Solidaridad = IBC * solidarity_pct / 100  si IBC >= SMMLV * solidarity_threshold_smmlv
```

### Aportes del empleador

```
Salud empleador = IBC * health_employer_pct / 100
Pensión empleador = IBC * pension_employer_pct / 100
ARL = IBC * arl_rates[nivel_riesgo] / 100
SENA = IBC * sena_pct / 100
ICBF = IBC * icbf_pct / 100
Caja = IBC * caja_pct / 100
```

### Provisiones

```
Prima = IBC * prima_pct / 100
Cesantías = IBC * cesantias_pct / 100
Intereses = IBC * intereses_cesantias_pct / 100
Vacaciones = IBC * vacaciones_pct / 100
```

Las provisiones son costo empleador; no se descuentan del neto.

### Neto y costo empleador

```
Neto = total devengos - total deducciones
Costo empleador = total devengos + aportes empleador + provisiones
```

## Integración con turnos y novedades

El adaptador toma la liquidación de `nm.shifts`:

- `SALARIO_BASE`: pago ordinario menos recargos.
- `RECARGOS`: recargos nocturnos y festivos.
- `HORAS_EXTRA`: pago de horas extras.
- `INCAPACIDAD`, `LICENCIA`, `VACACIONES`, `PERMISO`: valor liquidado de la novedad.
- `AUXILIO_TRANSPORTE`: auxilio prorrateado por turno.
- Si no hay turnos ni novedades, usa el salario mensual del contrato.

## Ajustes manuales

Los ajustes se registran con colaborador, concepto, valor, motivo y evidencia opcional. Solo se permiten conceptos de tipo devengo o deducción. El periodo vuelve a `calculated` si estaba revisado. Todo ajuste queda auditado.

## API

- `GET /v1/tenant/nm/payroll/settings?year=`
- `PUT /v1/tenant/nm/payroll/settings`
- `GET/POST /v1/tenant/nm/payroll/concepts`
- `PATCH /v1/tenant/nm/payroll/concepts/:id`
- `GET/POST /v1/tenant/nm/payroll/periods`
- `GET /v1/tenant/nm/payroll/periods/:id`
- `POST /v1/tenant/nm/payroll/periods/:id/calculate`
- `POST /v1/tenant/nm/payroll/periods/:id/review`
- `POST /v1/tenant/nm/payroll/periods/:id/approve`
- `POST /v1/tenant/nm/payroll/periods/:id/pay`
- `POST /v1/tenant/nm/payroll/periods/:id/close`
- `POST /v1/tenant/nm/payroll/periods/:id/reopen`
- `POST /v1/tenant/nm/payroll/periods/:id/adjustments`
- `GET /v1/tenant/nm/payroll/items/:id`

## Permisos

- `nm.payroll.read`: consultar periodos, ítems, conceptos y reportes.
- `nm.payroll.manage`: crear periodos, calcular, ajustar y pagar.
- `nm.payroll.approve`: revisar y aprobar.
- `nm.payroll.close`: cerrar y reabrir.

## Pruebas

```powershell
cd backend
npx vitest run test/payroll-calculation.test.ts
$env:RUN_DB_INTEGRATION='1'; npx vitest run --config vitest.integration.config.ts test/integration/api-payroll.test.ts
```

## Limitaciones de esta fase

- La retención en la fuente se registra manualmente; no hay motor tributario completo.
- La integración con PILA, DIAN y bancos es por archivos, no por API directa.
- La liquidación definitiva por retiro y las indemnizaciones quedan para un cambio posterior.
- El pago registra el estado del periodo; el archivo bancario y la conciliación detallada se implementan en las siguientes tareas.

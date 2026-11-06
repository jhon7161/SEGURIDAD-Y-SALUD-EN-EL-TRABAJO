# Tasks

## 1. Base de datos y parámetros

- [x] 1.1 Crear migración aditiva para `nm.payroll_settings`, `nm.payroll_concepts`, `nm.payroll_periods`, `nm.payroll_items`, `nm.payroll_lines`, `nm.payroll_adjustments`, `nm.payroll_provisions`, `nm.payroll_approvals`, `hr.employee_bank_accounts`, `nm.payroll_bank_files`, `nm.payroll_payments`, `nm.payroll_payslips`, `nm.payroll_account_mappings` y `nm.payroll_exports`; verificar que aplica sin errores en la base de integración.
- [x] 1.2 Sembrar conceptos del sistema y parámetros iniciales por empresa y año (SMMLV, auxilio, salud, pensión, ARL, parafiscales, provisiones e IBC); verificar que una empresa nueva queda con la configuración mínima completa.
- [x] 1.3 Agregar índices, restricciones, RLS por tenant/sede y permisos `nm.payroll.read`, `nm.payroll.manage`, `nm.payroll.approve` y `nm.payroll.close`; verificar aislamiento entre dos empresas y denegación sin permiso.
- [x] 1.4 Agregar triggers de auditoría para periodos, ajustes, cuentas bancarias y exportaciones; verificar que cada cambio deja usuario, fecha y valores anterior/nuevo.
- [x] 1.5 Documentar el modelo de datos y los parámetros anuales en `docs/`; verificar que el documento coincide con las tablas y campos creados.

## 2. Motor de cálculo y conceptos

- [x] 2.1 Implementar el CRUD de conceptos con tipo, fórmula, base, tratamiento de IBC, cuenta contable y estado; verificar creación, edición, desactivación y código único.
- [x] 2.2 Implementar el motor puro de cálculo de devengos y deducciones con cantidad, tasa, fórmula y redondeo; verificar con pruebas unitarias de valores fijos, porcentajes y cantidades.
- [x] 2.3 Implementar el adaptador que convierte la liquidación de turnos y las novedades aprobadas en un `PayrollInput` por colaborador; verificar que no hay doble conteo contra la liquidación existente.
- [x] 2.4 Implementar ajustes manuales de devengo y deducción con justificación y evidencia; verificar rechazo sin justificación y trazabilidad en el detalle.
- [x] 2.5 Agregar pruebas unitarias de redondeo, conceptos inactivos y ajustes manuales; verificar que los totales cuadran al centavo.
- [x] 2.6 Documentar el catálogo de conceptos y el adaptador de turnos; verificar que el ejemplo documentado reproduce el cálculo de un colaborador.

## 3. IBC, aportes y provisiones

- [x] 3.1 Implementar el cálculo del IBC con conceptos salariales, exclusiones, mínimo de 1 SMMLV y máximo de 25 SMMLV; verificar los tres casos límite.
- [x] 3.2 Implementar los aportes del empleado a salud, pensión y fondo de solidaridad; verificar tasas, umbral y deducciones del neto.
- [x] 3.3 Implementar los aportes del empleador a salud, pensión, ARL, SENA, ICBF y caja; verificar la tarifa ARL por nivel de riesgo y los parafiscales.
- [x] 3.4 Implementar las provisiones de prima, cesantías, intereses y vacaciones con base configurable y acumulado por colaborador; verificar el cálculo mensual y el acumulado.
- [x] 3.5 Implementar el costo total del empleador y la conciliación entre devengos, deducciones, aportes y provisiones; verificar que el detalle suma el total del periodo.
- [x] 3.6 Agregar pruebas unitarias y de integración de IBC, aportes y provisiones; documentar las fórmulas y los parámetros usados.

## 4. Periodos, aprobación y auditoría

- [x] 4.1 Implementar el CRUD y la máquina de estados del periodo (`draft`, `calculated`, `reviewed`, `approved`, `paid`, `closed`); verificar transiciones válidas y rechazo de periodos duplicados.
- [x] 4.2 Implementar el cálculo por lote del periodo con ítems y líneas por colaborador; verificar que un periodo de prueba genera todos los colaboradores activos con contrato vigente.
- [x] 4.3 Implementar la invalidación por cambios de turnos, contrato, salario o novedades; verificar que un periodo no aprobado queda desactualizado y exige recálculo.
- [x] 4.4 Implementar aprobación, reapertura y cierre con permisos, justificación y auditoría; verificar que un periodo cerrado no admite cambios.
- [x] 4.5 Implementar el snapshot JSON inmutable y el historial de aprobaciones; verificar que el snapshot conserva los totales aunque cambien las tablas fuente.
- [x] 4.6 Agregar pruebas de integración del flujo completo y documentar la operación de periodos; verificar que el flujo documentado se ejecuta sin errores.

## 5. Desprendibles, banco y pagos

- [ ] 5.1 Implementar el CRUD de cuentas bancarias con banco, tipo, número, titular, estado y auditoría; verificar validación y bloqueo de cuentas incompletas.
- [ ] 5.2 Generar el desprendible imprimible por colaborador desde el snapshot, con devengos, deducciones, aportes, provisiones, neto y costo empleador; verificar impresión y archivo en Storage.
- [ ] 5.3 Generar el archivo bancario del periodo con formato configurable, totales y hash; verificar exclusión de colaboradores sin cuenta y cuadre del archivo.
- [ ] 5.4 Implementar el control de pagos por colaborador con fecha, referencia, devolución y rechazo; verificar los estados `pendiente`, `pagado` y `devuelto`.
- [ ] 5.5 Implementar el autoservicio del colaborador para consultar y descargar sus desprendibles; verificar que no puede ver los de otro colaborador.
- [ ] 5.6 Agregar pruebas de integración y E2E del flujo de desprendible, archivo bancario y pago; documentar el proceso operativo.

## 6. Cumplimiento, contabilidad y reportes

- [ ] 6.1 Implementar la exportación PILA con IBC, días, entidades, tasas y totales; verificar bloqueo por datos de seguridad social incompletos.
- [ ] 6.2 Implementar el mapeo contable por concepto y la exportación de asientos por centro de costo; verificar bloqueo por cuentas faltantes.
- [ ] 6.3 Implementar la estructura de datos para nómina electrónica DIAN; verificar que el periodo aprobado genera el detalle y advierte que no sustituye la transmisión oficial.
- [ ] 6.4 Implementar reportes de resumen, costo por área/sede, aportes, provisiones y comparación mensual; verificar totales contra el periodo aprobado.
- [ ] 6.5 Implementar el historial de exportaciones con tipo, archivo, usuario, fecha y hash; verificar descarga y advertencia de integridad.
- [ ] 6.6 Agregar pruebas de integración y documentar formatos, validaciones y limitaciones; verificar que los ejemplos documentados se generan.

## 7. Frontend de nómina

- [x] 7.1 Crear la página de periodos con listado, estado, totales y acciones de calcular, revisar, aprobar, pagar y cerrar; verificar con E2E.
- [x] 7.2 Crear el detalle del periodo con ítems por colaborador, líneas, ajustes manuales y totales; verificar cálculos y edición de ajustes.
- [ ] 7.3 Crear las páginas de conceptos y parámetros anuales; verificar validación y persistencia.
- [ ] 7.4 Crear las vistas de desprendibles, archivo bancario y control de pagos; verificar descarga y estados.
- [ ] 7.5 Crear la vista de reportes y exportaciones PILA, contabilidad y DIAN; verificar filtros y descargas.
- [ ] 7.6 Crear el autoservicio de desprendibles en el perfil del colaborador; verificar acceso propio y descarga.
- [ ] 7.7 Agregar tipos y hooks de API, navegación y accesibilidad WCAG AA; verificar typecheck, Axe y navegación por teclado.

## 8. Integración y cierre

- [x] 8.1 Ejecutar la suite de integración del backend y verificar nómina, aislamiento por empresa, permisos y snapshot.
- [x] 8.2 Ejecutar las pruebas unitarias del motor, IBC, aportes, provisiones y redondeo; verificar cobertura de casos límite.
- [x] 8.3 Ejecutar la suite E2E completa y Axe; verificar periodos, cálculo, aprobación, desprendible, banco y autoservicio.
- [x] 8.4 Ejecutar typecheck y build de backend y frontend; verificar que no hay errores.
- [ ] 8.5 Ejecutar un piloto en `demo-integral` con un periodo calculado, aprobado y pagado; verificar totales contra la liquidación de turnos y los reportes.
- [x] 8.6 Actualizar README y `docs/PRUEBAS-NO-FUNCIONALES.md` con rutas, permisos, parámetros y flujo de nómina; verificar que los comandos documentados funcionan.
- [ ] 8.7 Revisar que no haya doble conteo entre turnos y nómina, que el periodo cerrado sea inmutable y que las exportaciones cuadren con el snapshot.

## Workflow follow-up

- Archivar el change después de la revisión del contador o responsable de nómina.
- Verificar el resultado archivado y que las specs principales quedaron actualizadas.

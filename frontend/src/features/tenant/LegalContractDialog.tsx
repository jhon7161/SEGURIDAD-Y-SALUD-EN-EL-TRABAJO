import { useEffect, useState } from 'react';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateLegalContractMutation,
  useUpdateLegalContractMutation,
  type LegalContract,
  type LegalContractType,
} from '../api/tenantApi';

interface EmployeeOption {
  id: string;
  first_name: string;
  last_name: string | null;
  document_type: string;
  document_number: string;
}

interface LegalContractDialogProps {
  open: boolean;
  contract: LegalContract | null;
  defaultEmployeeId?: string;
  employees: EmployeeOption[];
  contractTypes: LegalContractType[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function oneYearFromToday() {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

export function LegalContractDialog({
  open,
  contract,
  defaultEmployeeId,
  employees,
  contractTypes,
  onClose,
  onSaved,
}: LegalContractDialogProps) {
  const [createContract, { isLoading: creating }] =
    useCreateLegalContractMutation();
  const [updateContract, { isLoading: updating }] =
    useUpdateLegalContractMutation();
  const [employeeId, setEmployeeId] = useState('');
  const [typeCode, setTypeCode] = useState('');
  const [contractNumber, setContractNumber] = useState('');
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState('');
  const [salary, setSalary] = useState('');
  const [providerName, setProviderName] = useState('');
  const [providerNit, setProviderNit] = useState('');
  const [providerContact, setProviderContact] = useState('');
  const [alertDays, setAlertDays] = useState(30);
  const [correctionDays, setCorrectionDays] = useState(5);
  const [documentPath, setDocumentPath] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEmployeeId(contract?.employee_id ?? defaultEmployeeId ?? '');
    const initialTypeCode =
      contract?.contract_type_code ??
      contractTypes.find((type) => type.code === 'fijo')?.code ??
      contractTypes[0]?.code ??
      '';
    const initialType = contractTypes.find(
      (type) => type.code === initialTypeCode,
    );
    setTypeCode(initialTypeCode);
    setContractNumber(contract?.contract_number ?? '');
    setStartDate(contract?.start_date ?? today());
    setEndDate(
      contract?.end_date ??
        (initialType?.requires_end_date ? oneYearFromToday() : ''),
    );
    setSalary(
      contract?.base_salary_cop !== null &&
        contract?.base_salary_cop !== undefined
        ? String(contract.base_salary_cop)
        : '',
    );
    setProviderName(contract?.provider_name ?? '');
    setProviderNit(contract?.provider_nit ?? '');
    setProviderContact(contract?.provider_contact ?? '');
    setAlertDays(contract?.alert_days ?? 30);
    setCorrectionDays(contract?.correction_days ?? 5);
    setDocumentPath(contract?.document_path ?? '');
    setNotes(contract?.legal_notes ?? '');
  }, [open, contract, contractTypes, defaultEmployeeId]);

  const selectedType = contractTypes.find((type) => type.code === typeCode);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!employeeId || !typeCode) {
      setError('Selecciona el colaborador y el tipo de contrato.');
      return;
    }
    if (selectedType?.requires_end_date && !endDate) {
      setError('Este tipo de contrato exige fecha de terminación.');
      return;
    }
    if (selectedType?.requires_end_date && endDate < startDate) {
      setError('La fecha final no puede ser anterior a la fecha inicial.');
      return;
    }
    try {
      const body = {
        contract_type_code: typeCode,
        contract_number: contractNumber.trim() || null,
        start_date: startDate,
        end_date: selectedType?.requires_end_date ? endDate || null : null,
        base_salary_cop: salary ? Number(salary) : null,
        provider_name: providerName.trim() || null,
        provider_nit: providerNit.trim() || null,
        provider_contact: providerContact.trim() || null,
        alert_days: alertDays,
        correction_days: correctionDays,
        document_path: documentPath.trim() || null,
        notes: notes.trim() || null,
      };
      if (contract) {
        await updateContract({ id: contract.id, body }).unwrap();
        onSaved(
          `Contrato de ${contract.employee_name} actualizado. Si la nueva fecha es futura, el colaborador queda desbloqueado para turnos.`,
        );
      } else {
        await createContract({ employee_id: employeeId, ...body }).unwrap();
        onSaved('Contrato creado. El cronómetro de vencimiento quedó activo.');
      }
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el contrato.'));
    }
  }

  const busy = creating || updating;

  return (
    <FullScreenView
      open={open}
      title={
        contract
          ? `Renovar / corregir · ${contract.employee_name}`
          : 'Nuevo contrato'
      }
      eyebrow="Jurídica · Contrato"
      wide
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Colaborador</span>
            <select
              className="input"
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
              disabled={Boolean(contract)}
              required
            >
              <option value="">Selecciona…</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.first_name} {employee.last_name ?? ''} ·{' '}
                  {employee.document_number}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Tipo de contrato</span>
            <select
              className="input"
              value={typeCode}
              onChange={(event) => {
                const next = contractTypes.find(
                  (type) => type.code === event.target.value,
                );
                setTypeCode(event.target.value);
                if (next && !next.requires_end_date) {
                  setEndDate('');
                } else if (next?.requires_end_date && !endDate) {
                  setEndDate(oneYearFromToday());
                }
              }}
              required
            >
              {contractTypes
                .filter((type) => type.is_active || type.code === typeCode)
                .map((type) => (
                  <option key={type.id} value={type.code}>
                    {type.name}
                  </option>
                ))}
            </select>
            <span className="field-hint">
              {selectedType?.requires_end_date
                ? 'Este tipo de contrato exige fecha de terminación.'
                : 'El contrato indefinido no lleva fecha de terminación.'}
            </span>
          </label>
          <label className="field">
            <span>Número de contrato</span>
            <input
              className="input"
              value={contractNumber}
              onChange={(event) => setContractNumber(event.target.value)}
              placeholder="Opcional"
            />
          </label>
          <label className="field">
            <span>Fecha de inicio</span>
            <input
              className="input"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              required
            />
          </label>
          {selectedType?.requires_end_date && (
            <label className="field">
              <span>Fecha de terminación *</span>
              <input
                className="input"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(event) => setEndDate(event.target.value)}
                required
              />
              <span className="field-hint">Obligatoria para este tipo.</span>
            </label>
          )}
          <label className="field">
            <span>Salario base</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={salary}
              onChange={(event) => setSalary(event.target.value)}
              placeholder="Opcional"
            />
          </label>
          <label className="field">
            <span>Días de alerta antes del vencimiento</span>
            <input
              className="input"
              type="number"
              min={0}
              max={365}
              value={alertDays}
              onChange={(event) => setAlertDays(Number(event.target.value))}
            />
          </label>
          <label className="field">
            <span>Días de corrección después del vencimiento</span>
            <input
              className="input"
              type="number"
              min={0}
              max={365}
              value={correctionDays}
              onChange={(event) =>
                setCorrectionDays(Number(event.target.value))
              }
            />
          </label>
          <label className="field">
            <span>Documento firmado (ruta opcional)</span>
            <input
              className="input"
              value={documentPath}
              onChange={(event) => setDocumentPath(event.target.value)}
              placeholder="Opcional"
            />
          </label>
        </div>

        {(selectedType?.category === 'tercerizada' ||
          selectedType?.category === 'prestacion_servicios') && (
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Empresa / proveedor</span>
              <input
                className="input"
                value={providerName}
                onChange={(event) => setProviderName(event.target.value)}
                placeholder={
                  selectedType.category === 'tercerizada'
                    ? 'Obligatorio para tercerizada'
                    : 'Opcional para OPS'
                }
                required={selectedType.category === 'tercerizada'}
              />
            </label>
            <label className="field">
              <span>NIT del tercero</span>
              <input
                className="input"
                value={providerNit}
                onChange={(event) => setProviderNit(event.target.value)}
                placeholder="Opcional"
              />
            </label>
            <label className="field">
              <span>Contacto del tercero</span>
              <input
                className="input"
                value={providerContact}
                onChange={(event) => setProviderContact(event.target.value)}
                placeholder="Opcional"
              />
            </label>
          </div>
        )}

        <label className="field">
          <span>Notas jurídicas</span>
          <textarea
            className="input textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
            placeholder="Opcional"
          />
        </label>

        {contract?.expiry_state === 'bloqueado' && (
          <p className="alert alert--warning" role="status">
            Este contrato está bloqueando el cuadro de turnos. Cambia la fecha
            final a una fecha futura para renovarlo y desbloquear al
            colaborador.
          </p>
        )}
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={busy}
          >
            {busy ? 'Guardando…' : 'Guardar contrato'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={busy}
          >
            Cancelar
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}

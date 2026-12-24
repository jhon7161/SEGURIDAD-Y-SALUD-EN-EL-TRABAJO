import { useEffect, useMemo, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useCreateUploadUrlMutation,
  useGetAreasQuery,
  useGetPositionsQuery,
  useGetTenantSitesQuery,
  useRehireEmployeeMutation,
  type TenantEmployee,
} from '../api/tenantApi';
import { contractTypeLabels } from './labels';

interface EmployeeRehireDialogProps {
  open: boolean;
  employee: TenantEmployee | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

function today(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

const CONTRACT_TYPES = [
  'indefinido',
  'fijo',
  'obra_labor',
  'aprendizaje',
  'prestacion_servicios',
  'practicante',
];

export function EmployeeRehireDialog({
  open,
  employee,
  onClose,
  onSuccess,
}: EmployeeRehireDialogProps) {
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const { data: positionsData } = useGetPositionsQuery();
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [rehire, { isLoading }] = useRehireEmployeeMutation();

  const [siteId, setSiteId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [contractType, setContractType] = useState('fijo');
  const [contractNumber, setContractNumber] = useState('');
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState('');
  const [salary, setSalary] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && employee) {
      setSiteId(employee.site_id);
      setAreaId(employee.area_id ?? '');
      setPositionId(employee.position_id ?? '');
      setContractType('fijo');
      setContractNumber('');
      setStartDate(today());
      setEndDate('');
      setSalary('');
      setNotes('');
      setFile(null);
      setError(null);
    }
  }, [open, employee]);

  const sites = sitesData?.items ?? [];
  const areas = useMemo(
    () =>
      (areasData?.items ?? []).filter(
        (area) => !siteId || area.site_id === siteId,
      ),
    [areasData, siteId],
  );
  const positions = (positionsData?.items ?? []).filter(
    (position) => position.status === 'active',
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!employee) return;
    setError(null);
    if (!siteId || !positionId) {
      setError('Selecciona la sede y el nuevo cargo.');
      return;
    }
    if (!file) {
      setError('Sube el PDF del contrato firmado para el reingreso.');
      return;
    }
    try {
      const signed = await createUploadUrl({
        purpose: 'contract',
        employee_id: employee.id,
        file_name: file.name,
        mime_type: 'application/pdf',
        size_bytes: file.size,
      }).unwrap();
      const response = await fetch(signed.signed_url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': 'application/pdf' },
      });
      if (!response.ok) throw new Error('No se pudo subir el contrato');
      const result = await rehire({
        id: employee.id,
        body: {
          site_id: siteId,
          area_id: areaId || null,
          position_id: positionId,
          contract_type: contractType,
          contract_number: contractNumber.trim() || null,
          start_date: startDate,
          end_date: endDate || null,
          salary: salary ? Number(salary) : null,
          contract_file_path: signed.path,
          contract_file_name: file.name,
          notes: notes.trim() || null,
        },
      }).unwrap();
      const userMessage = result.user_id
        ? result.membership_reactivated
          ? ' Se reactivó la misma cuenta de usuario y se asignó el nuevo cargo.'
          : ' La cuenta existe, pero no se pudo reactivar automáticamente; revisa su membresía.'
        : ' El colaborador no tiene cuenta de usuario; puedes crearla después del reingreso.';
      onSuccess(
        `Reingreso registrado con nuevo contrato y nuevo cargo.${userMessage}`,
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar el reingreso.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Registrar reingreso"
      eyebrow={
        employee
          ? `${employee.first_name} ${employee.last_name ?? ''}`.trim()
          : undefined
      }
      wide
      onClose={onClose}
    >
      <form className="form-section" onSubmit={handleSubmit}>
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <Alert tone="info" title="Reingreso con el mismo usuario">
          {employee?.user_id
            ? `Se reutilizará la cuenta ${employee.email ?? 'del colaborador'} y se reactivará su acceso.`
            : 'El colaborador no tiene una cuenta vinculada. El reingreso conservará su historial y podrás crear la cuenta después.'}
          {employee?.termination_date
            ? ` Último egreso: ${employee.termination_date}.`
            : ''}
        </Alert>

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Sede *</span>
            <select
              className="input"
              value={siteId}
              onChange={(event) => {
                setSiteId(event.target.value);
                setAreaId('');
              }}
              required
            >
              <option value="">Selecciona…</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={areaId}
              onChange={(event) => setAreaId(event.target.value)}
              disabled={!siteId}
            >
              <option value="">Sin área</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nuevo cargo *</span>
            <select
              className="input"
              value={positionId}
              onChange={(event) => setPositionId(event.target.value)}
              required
            >
              <option value="">Selecciona…</option>
              {positions.map((position) => (
                <option key={position.id} value={position.id}>
                  {position.name}
                  {position.risk_level ? ` · Riesgo ${position.risk_level}` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Tipo de contrato *</span>
            <select
              className="input"
              value={contractType}
              onChange={(event) => setContractType(event.target.value)}
            >
              {CONTRACT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {contractTypeLabels[type] ?? type}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Número de contrato</span>
            <input
              className="input"
              value={contractNumber}
              onChange={(event) => setContractNumber(event.target.value)}
              placeholder="Automático si se deja vacío"
            />
          </label>
          <label className="field">
            <span>Salario base (COP)</span>
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={salary}
              onChange={(event) => setSalary(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha de reingreso *</span>
            <input
              className="input"
              type="date"
              value={startDate}
              min={employee?.termination_date ?? undefined}
              max={today()}
              onChange={(event) => setStartDate(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Fecha de fin</span>
            <input
              className="input"
              type="date"
              value={endDate}
              min={startDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
          <label className="field field--span-2">
            <span>Contrato firmado (PDF) *</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              required
            />
          </label>
          <label className="field field--span-2">
            <span>Observaciones del reingreso</span>
            <textarea
              className="input textarea"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
        </div>

        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={isLoading}
          >
            {isLoading ? 'Registrando…' : 'Confirmar reingreso'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}

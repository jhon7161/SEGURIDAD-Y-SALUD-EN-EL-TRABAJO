import { currentYear } from '../../../lib/year';
import { useEffect, useMemo, useState } from 'react';
import { queryErrorMessage } from '../../../lib/api';
import { FullScreenView } from '../../../components/FullScreenView';
import { Alert } from '../../../components/Alert';
import { OpenFileButton } from '../OpenFileButton';
import {
  useCreateHygieneDosimetryMutation,
  useCreateUploadUrlMutation,
  useGetEmployeesQuery,
  useGetHygieneAreasQuery,
  useGetHygieneDosimetryQuery,
  useGetHygieneLimitsQuery,
  type DosimetryRecord,
} from '../../api/tenantApi';
import {
  MONTHS,
  RESULT_CLASSES,
  RESULT_LABELS,
  formatNumber,
} from './utils';

interface DosimetryPanelProps {
  canManage: boolean;
}

function emptyForm() {
  const now = new Date();
  return {
    area_id: '',
    employee_id: '',
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1),
    dose_msv: '',
    measured_at: now.toISOString().slice(0, 10),
    provider: '',
    notes: '',
  };
}

const CURRENT_YEAR = currentYear;
const EMPTY_LIST: never[] = [];

export function DosimetryPanel({ canManage }: DosimetryPanelProps) {
  const currentYear = CURRENT_YEAR;
  const [areaFilter, setAreaFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeQuery, setEmployeeQuery] = useState('');
  const [selectedEmployeeName, setSelectedEmployeeName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultMessage, setResultMessage] = useState<{
    result: string;
    severity: string | null;
    reasons: string[];
    annual_accumulated_msv: number;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(searchInput.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setEmployeeQuery(employeeSearch.trim()),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [employeeSearch]);

  const args = useMemo(
    () => ({
      area_id: areaFilter || undefined,
      year: yearFilter ? Number(yearFilter) : undefined,
      search: searchTerm || undefined,
    }),
    [areaFilter, yearFilter, searchTerm],
  );
  const { data: dosimetryData, isError } = useGetHygieneDosimetryQuery(args);
  const { data: areasData } = useGetHygieneAreasQuery();
  const { data: limitsData } = useGetHygieneLimitsQuery();
  const { data: employeeResults } = useGetEmployeesQuery(
    { search: employeeQuery },
    { skip: Boolean(form.employee_id) || employeeQuery.length < 2 },
  );
  const [createDosimetry, { isLoading: saving }] =
    useCreateHygieneDosimetryMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const records = dosimetryData?.items ?? EMPTY_LIST;
  const radiationAreas = (areasData?.items ?? []).filter(
    (area) => area.is_radiation_area,
  );
  const employeeOptions = (employeeResults?.items ?? []).slice(0, 12);
  const dosimetryLimits = limitsData?.dosimetry ?? {};

  const summary = useMemo(() => {
    const total = records.reduce(
      (sum, item) => sum + Number(item.dose_msv),
      0,
    );
    return {
      count: records.length,
      total: Number(total.toFixed(3)),
      max: records.reduce(
        (max, item) => Math.max(max, Number(item.dose_msv)),
        0,
      ),
      exceeded: records.filter((item) => item.result === 'exceeded').length,
    };
  }, [records]);

  function openCreate() {
    setForm(emptyForm());
    setEmployeeSearch('');
    setEmployeeQuery('');
    setSelectedEmployeeName('');
    setFile(null);
    setError(null);
    setResultMessage(null);
    setOpen(true);
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.area_id || !form.employee_id) {
      setError('Selecciona el área radiológica y el colaborador.');
      return;
    }
    const dose = Number(form.dose_msv);
    if (!Number.isFinite(dose) || dose < 0) {
      setError('Ingresa una dosis válida en mSv.');
      return;
    }
    try {
      let documentPath: string | null = null;
      if (file) {
        const signed = await createUploadUrl({
          purpose: 'area_evidence',
          area_id: form.area_id,
          file_name: file.name,
          mime_type: 'application/pdf',
          size_bytes: file.size,
        }).unwrap();
        const response = await fetch(signed.signed_url, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': 'application/pdf' },
        });
        if (!response.ok) throw new Error('No se pudo subir el reporte');
        documentPath = signed.path;
      }
      const result = await createDosimetry({
        area_id: form.area_id,
        employee_id: form.employee_id,
        year: Number(form.year),
        month: Number(form.month),
        dose_msv: dose,
        measured_at: form.measured_at || null,
        provider: form.provider || null,
        notes: form.notes || null,
        document_path: documentPath,
      }).unwrap();
      setResultMessage(result);
      setOpen(false);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar la dosimetría.'));
    }
  }

  return (
    <div>
      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Buscar colaborador</span>
            <input
              className="input"
              placeholder="Nombre o documento"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Área radiológica</span>
            <select
              className="input"
              value={areaFilter}
              onChange={(event) => setAreaFilter(event.target.value)}
            >
              <option value="">Todas</option>
              {radiationAreas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Año</span>
            <select
              className="input"
              value={yearFilter}
              onChange={(event) => setYearFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {[currentYear, currentYear - 1, currentYear - 2].map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row-actions" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              setSearchInput('');
              setSearchTerm('');
              setAreaFilter('');
              setYearFilter('');
            }}
          >
            Limpiar filtros
          </button>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
              disabled={radiationAreas.length === 0}
            >
              Nueva dosimetría
            </button>
          )}
          <span className="table-secondary">{records.length} registros</span>
        </div>
      </div>

      <div className="stats-grid" style={{ padding: 16 }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Registros</span>
          <strong className="stat-value">{summary.count}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Dosis sumada del filtro</span>
          <strong className="stat-value">{formatNumber(summary.total)}</strong>
          <span className="table-secondary">mSv</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Dosis mensual máxima</span>
          <strong className="stat-value">{formatNumber(summary.max)}</strong>
          <span className="table-secondary">mSv</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Fuera de límite</span>
          <strong className="stat-value">{summary.exceeded}</strong>
        </article>
      </div>

      {radiationAreas.length === 0 && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="warning" title="Sin áreas radiológicas">
            Marca un área como “Área de radiaciones ionizantes” en la pestaña
            Áreas y evidencia para habilitar el registro dosimétrico.
          </Alert>
        </div>
      )}

      {resultMessage && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert
            tone={
              resultMessage.result === 'exceeded'
                ? 'error'
                : resultMessage.result === 'warning'
                  ? 'warning'
                  : 'success'
            }
            title={
              resultMessage.result === 'exceeded'
                ? 'Dosis fuera del límite: protocolo activado'
                : resultMessage.result === 'warning'
                  ? 'Dosis en alerta preventiva'
                  : 'Dosis registrada dentro de los límites'
            }
            onClose={() => setResultMessage(null)}
          >
            {resultMessage.reasons.length > 0
              ? `${resultMessage.reasons.join(' ')} Acumulado anual: ${resultMessage.annual_accumulated_msv} mSv.`
              : `Acumulado anual: ${resultMessage.annual_accumulated_msv} mSv.`}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudo cargar la dosimetría.</Alert>
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Colaborador</th>
              <th>Área / sede</th>
              <th>Periodo</th>
              <th>Dosis mensual</th>
              <th>Acumulado anual</th>
              <th>Resultado</th>
              <th>Prestador</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record: DosimetryRecord) => (
              <tr key={record.id}>
                <td>
                  <div className="table-primary">{record.employee_name}</div>
                  <div className="table-secondary">
                    {record.document_number ?? '—'}
                  </div>
                </td>
                <td>
                  <div className="table-primary">{record.area_name}</div>
                  <div className="table-secondary">
                    {record.site_name ?? '—'}
                  </div>
                </td>
                <td>
                  {MONTHS[record.month - 1] ?? record.month} {record.year}
                </td>
                <td>{formatNumber(record.dose_msv, 'mSv')}</td>
                <td>{formatNumber(record.annual_accumulated_msv, 'mSv')}</td>
                <td>
                  <span
                    className={`badge ${RESULT_CLASSES[record.result] ?? 'badge--inactive'}`}
                  >
                    {RESULT_LABELS[record.result] ?? record.result}
                  </span>
                </td>
                <td>
                  {record.provider ?? '—'}
                  {record.document_path && (
                    <div>
                      <OpenFileButton
                        bucket="employee-documents"
                        path={record.document_path}
                        label="Reporte"
                        onError={setError}
                      />
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {records.length === 0 && (
              <tr>
                <td colSpan={7} className="table-empty">
                  No hay registros dosimétricos.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={open}
        title="Nuevo registro dosimétrico"
        eyebrow="SST · Radiaciones ionizantes"
        wide
        onClose={() => setOpen(false)}
      >
        <form className="form-section" onSubmit={handleCreate}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <Alert tone="info" title="Límites de referencia">
            {dosimetryLimits.reference ?? '20 mSv/año'} · Advertencia mensual:{' '}
            {dosimetryLimits.monthly_warning_msv ?? 1} mSv · Límite mensual:{' '}
            {dosimetryLimits.monthly_limit_msv ?? 1.67} mSv · Advertencia anual:{' '}
            {dosimetryLimits.annual_warning_msv ?? 15} mSv · Límite anual:{' '}
            {dosimetryLimits.annual_limit_msv ?? 20} mSv.
          </Alert>

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Área radiológica *</span>
              <select
                className="input"
                value={form.area_id}
                onChange={(event) =>
                  setForm({ ...form, area_id: event.target.value })
                }
                required
              >
                <option value="">Selecciona…</option>
                {radiationAreas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.site_name ? `${area.site_name} · ` : ''}
                    {area.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Colaborador *</span>
              <input
                className="input"
                value={
                  form.employee_id
                    ? selectedEmployeeName || 'Colaborador seleccionado'
                    : employeeSearch
                }
                placeholder="Busca por nombre o documento"
                onChange={(event) => {
                  setForm({ ...form, employee_id: '' });
                  setSelectedEmployeeName('');
                  setEmployeeSearch(event.target.value);
                }}
              />
            </label>
            {!form.employee_id && employeeQuery.length >= 2 && (
              <div className="field field--span-2">
                <div className="table-wrap">
                  <table className="data-table">
                    <tbody>
                      {employeeOptions.map((employee) => (
                        <tr key={employee.id}>
                          <td>
                            {employee.first_name} {employee.last_name ?? ''} ·{' '}
                            {employee.document_number}
                          </td>
                          <td className="table-actions">
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => {
                                setForm({
                                  ...form,
                                  employee_id: employee.id,
                                });
                                setSelectedEmployeeName(
                                  `${employee.first_name} ${employee.last_name ?? ''}`.trim(),
                                );
                                setEmployeeSearch('');
                              }}
                            >
                              Seleccionar
                            </button>
                          </td>
                        </tr>
                      ))}
                      {employeeOptions.length === 0 && (
                        <tr>
                          <td className="table-empty">
                            No se encontraron colaboradores.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <label className="field">
              <span>Año *</span>
              <input
                className="input"
                type="number"
                min={2000}
                max={2100}
                value={form.year}
                onChange={(event) =>
                  setForm({ ...form, year: event.target.value })
                }
                required
              />
            </label>
            <label className="field">
              <span>Mes *</span>
              <select
                className="input"
                value={form.month}
                onChange={(event) =>
                  setForm({ ...form, month: event.target.value })
                }
              >
                {MONTHS.map((month, index) => (
                  <option key={month} value={index + 1}>
                    {month}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Dosis mensual (mSv) *</span>
              <input
                className="input"
                type="number"
                step="0.001"
                min={0}
                value={form.dose_msv}
                onChange={(event) =>
                  setForm({ ...form, dose_msv: event.target.value })
                }
                required
              />
            </label>
            <label className="field">
              <span>Fecha del reporte</span>
              <input
                className="input"
                type="date"
                value={form.measured_at}
                onChange={(event) =>
                  setForm({ ...form, measured_at: event.target.value })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Prestador / laboratorio</span>
              <input
                className="input"
                value={form.provider}
                onChange={(event) =>
                  setForm({ ...form, provider: event.target.value })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Observaciones</span>
              <textarea
                className="input textarea"
                rows={2}
                value={form.notes}
                onChange={(event) =>
                  setForm({ ...form, notes: event.target.value })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Reporte dosimétrico (PDF, opcional)</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={saving}
            >
              {saving ? 'Guardando…' : 'Registrar dosimetría'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}

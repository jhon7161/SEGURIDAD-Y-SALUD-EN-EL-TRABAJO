import { currentYear } from '../../../lib/year';
import { MeasurementReview } from './MeasurementReview';
import { useGuideContext } from '../sst/useGuideContext';
import { GuideSuggestions } from '../sst/GuideSuggestions';
import { useMemo, useState } from 'react';
import { queryErrorMessage } from '../../../lib/api';
import { FullScreenView } from '../../../components/FullScreenView';
import { Alert } from '../../../components/Alert';
import { OpenFileButton } from '../OpenFileButton';
import {
  useCreateHygieneMeasurementMutation,
  useCreateUploadUrlMutation,
  useGetHygieneAreasQuery,
  useGetHygieneLimitsQuery,
  useGetHygieneMeasurementsQuery,
  type HygieneMeasurement,
} from '../../api/tenantApi';
import {
  FACTOR_LABELS,
  FACTOR_UNITS,
  RESULT_CLASSES,
  RESULT_LABELS,
  formatDate,
  formatNumber,
} from './utils';

interface MeasurementsPanelProps {
  canManage: boolean;
  enabledFactors: string[];
}

const FACTOR_OPTIONS = [
  'illumination',
  'noise',
  'temperature',
  'thermal_stress',
  'vibration',
  'chemical',
  'ergonomic',
  'biological',
  'psychosocial',
  'non_ionizing',
];

function emptyForm() {
  return {
    area_id: '',
    factor: 'illumination',
    value: '',
    measured_at: new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Bogota',
    }).format(new Date()),
    measurement_point: '',
    instrument: '',
    method: '',
    duration_minutes: '',
    conditions: '',
    agent: '',
    limit_value: '',
    limit_reference: '',
    unit: '',
    notes: '',
  };
}

const CURRENT_YEAR = currentYear;
const EMPTY_LIST: never[] = [];

export function MeasurementsPanel({
  canManage,
  enabledFactors,
}: MeasurementsPanelProps) {
  const guide = useGuideContext();
  const currentYear = CURRENT_YEAR;
  const [areaFilter, setAreaFilter] = useState('');
  const [factorFilter, setFactorFilter] = useState('');
  const [yearFilter, setYearFilter] = useState(
    guide.id ? String(guide.year) : '',
  );
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultMessage, setResultMessage] = useState<{
    result: string;
    severity: string | null;
    reasons: string[];
  } | null>(null);

  const args = useMemo(
    () => ({
      area_id: areaFilter || undefined,
      factor: factorFilter || undefined,
      year: yearFilter ? Number(yearFilter) : undefined,
    }),
    [areaFilter, factorFilter, yearFilter],
  );
  const {
    currentData: measurementsData,
    isError,
    isFetching,
  } = useGetHygieneMeasurementsQuery(args);
  const { data: areasData } = useGetHygieneAreasQuery();
  const { data: limitsData } = useGetHygieneLimitsQuery();
  const [createMeasurement, { isLoading: saving }] =
    useCreateHygieneMeasurementMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const measurements = measurementsData?.items ?? EMPTY_LIST;
  const [alertsOnly, setAlertsOnly] = useState(false);
  const [selected, select] = useState('');
  const alerts = measurements.filter(
    (m) => m.result === 'warning' || m.result === 'exceeded',
  );
  const rows = alertsOnly ? alerts : measurements;
  const active = rows.find((m) => m.id === selected);
  const areas = areasData?.items ?? [];
  const factorOptions = FACTOR_OPTIONS.filter((factor) =>
    enabledFactors.includes(factor),
  );
  const activeLimits = limitsData?.factors?.[form.factor];
  const factorLabel =
    limitsData?.labels?.[form.factor] ??
    FACTOR_LABELS[form.factor] ??
    form.factor;
  const unit = activeLimits?.manual
    ? form.unit || activeLimits.unit
    : (activeLimits?.unit ?? FACTOR_UNITS[form.factor] ?? '');

  const summary = useMemo(
    () => ({
      total: measurements.length,
      warning: measurements.filter((item) => item.result === 'warning').length,
      exceeded: measurements.filter((item) => item.result === 'exceeded')
        .length,
    }),
    [measurements],
  );

  function openCreate() {
    const firstFactor = factorOptions[0] ?? '';
    const initial = emptyForm();
    setForm({
      ...initial,
      measured_at: guide.accepts(initial.measured_at)
        ? initial.measured_at
        : '',
      factor: firstFactor,
      unit: limitsData?.factors?.[firstFactor]?.unit ?? '',
    });
    setFile(null);
    setError(null);
    setResultMessage(null);
    setOpen(true);
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.area_id) {
      setError('Selecciona el área medida.');
      return;
    }
    if (!guide.accepts(form.measured_at)) {
      setError(
        'Indica la fecha real de medición de la vigencia ' + guide.year + '.',
      );
      return;
    }
    const value = Number(form.value);
    if (!form.value.trim() || !Number.isFinite(value)) {
      setError('Ingresa un valor numérico válido.');
      return;
    }
    if (activeLimits?.manual) {
      if (!form.agent.trim()) {
        setError('Indica el agente, sustancia o tarea evaluada.');
        return;
      }
      if (!form.limit_value || Number(form.limit_value) <= 0) {
        setError('Ingresa el límite específico aplicable.');
        return;
      }
    }
    try {
      let evidencePath: string | null = null;
      if (file) {
        const signed = await createUploadUrl({
          purpose: 'area_evidence',
          area_id: form.area_id,
          file_name: file.name,
          mime_type: file.type as
            'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp',
          size_bytes: file.size,
        }).unwrap();
        const response = await fetch(signed.signed_url, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type },
        });
        if (!response.ok) throw new Error('No se pudo subir el soporte');
        evidencePath = signed.path;
      }
      const result = await createMeasurement({
        area_id: form.area_id,
        factor: form.factor,
        value,
        measured_at: form.measured_at || null,
        measurement_point: form.measurement_point || null,
        instrument: form.instrument || null,
        method: form.method || null,
        duration_minutes: form.duration_minutes
          ? Number(form.duration_minutes)
          : null,
        conditions: form.conditions || null,
        agent: form.agent || null,
        limit_value: form.limit_value ? Number(form.limit_value) : null,
        limit_reference: form.limit_reference || null,
        unit: form.unit || undefined,
        notes: form.notes || null,
        evidence_path: evidencePath,
      }).unwrap();
      setResultMessage(result);
      setOpen(false);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar la medición.'));
    }
  }

  return (
    <div>
      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={areaFilter}
              onChange={(event) => setAreaFilter(event.target.value)}
            >
              <option value="">Todas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Factor</span>
            <select
              className="input"
              value={factorFilter}
              onChange={(event) => setFactorFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {FACTOR_OPTIONS.map((factor) => (
                <option key={factor} value={factor}>
                  {FACTOR_LABELS[factor]}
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
              {[
                ...new Set([
                  guide.year,
                  currentYear,
                  currentYear - 1,
                  currentYear - 2,
                ]),
              ]
                .sort((a, b) => b - a)
                .map((year) => (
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
              setAlertsOnly(false);
              select('');
              setAreaFilter('');
              setFactorFilter('');
              setYearFilter('');
            }}
          >
            Limpiar filtros
          </button>
          <button
            className="button button--ghost button--small"
            aria-pressed={alertsOnly}
            onClick={() => setAlertsOnly(!alertsOnly)}
          >
            {alertsOnly ? 'Mostrar todas' : 'Solo alertas'} ({alerts.length})
          </button>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
              disabled={factorOptions.length === 0}
            >
              Nueva medición
            </button>
          )}
          <span className="table-secondary">
            {measurements.length} mediciones
          </span>
        </div>
      </div>

      <div className="stats-grid" style={{ padding: 16 }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Mediciones</span>
          <strong className="stat-value">{summary.total}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Advertencias</span>
          <strong className="stat-value">{summary.warning}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Fuera de límite</span>
          <strong className="stat-value">{summary.exceeded}</strong>
        </article>
      </div>

      {factorOptions.length === 0 && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="warning" title="Sin factores habilitados">
            La empresa no tiene factores ambientales activos. Configúralos en la
            pestaña Configuración de higiene.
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
                ? 'Medición fuera de límite: protocolo activado'
                : resultMessage.result === 'warning'
                  ? 'Medición en alerta preventiva'
                  : 'Medición registrada dentro de los límites'
            }
            onClose={() => setResultMessage(null)}
          >
            {resultMessage.reasons.length > 0
              ? resultMessage.reasons.join(' ')
              : 'No se generaron alertas para esta medición.'}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">No se pudieron cargar las mediciones.</Alert>
        </div>
      )}

      {active && (
        <MeasurementReview
          key={active.id}
          m={active}
          site={areas.find((a) => a.id === active.area_id)?.site_id}
          canManage={canManage}
          close={() => select('')}
        />
      )}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Área / sede</th>
              <th>Factor</th>
              <th>Valor</th>
              <th>Resultado</th>
              <th>Límite</th>
              <th>Seguimiento</th>
              <th>Punto / método</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((measurement: HygieneMeasurement) => (
              <tr key={measurement.id}>
                <td>{formatDate(measurement.measured_at)}</td>
                <td>
                  <div className="table-primary">{measurement.area_name}</div>
                  <div className="table-secondary">
                    {measurement.site_name ?? '—'}
                  </div>
                </td>
                <td>
                  {FACTOR_LABELS[measurement.factor] ?? measurement.factor}
                </td>
                <td>{formatNumber(measurement.value, measurement.unit)}</td>
                <td>
                  <span
                    className={`badge ${RESULT_CLASSES[measurement.result] ?? 'badge--inactive'}`}
                  >
                    {RESULT_LABELS[measurement.result] ?? measurement.result}
                  </span>
                </td>
                <td>
                  {measurement.limit_value !== null ? (
                    <>
                      <div className="table-secondary">
                        Límite:{' '}
                        {formatNumber(
                          measurement.limit_value,
                          measurement.unit,
                        )}
                      </div>
                      {measurement.limit_reference && (
                        <div className="table-secondary">
                          {measurement.limit_reference}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="table-secondary">
                      {[
                        measurement.limits?.limit_min != null
                          ? 'Mín. ' +
                            measurement.limits.limit_min +
                            ' ' +
                            measurement.unit
                          : '',
                        measurement.limits?.limit_max != null
                          ? 'Máx. ' +
                            measurement.limits.limit_max +
                            ' ' +
                            measurement.unit
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Sin límite registrado'}
                    </div>
                  )}
                </td>
                <td>
                  <button
                    className="button button--ghost button--small"
                    aria-expanded={selected === measurement.id}
                    onClick={() =>
                      select(selected === measurement.id ? '' : measurement.id)
                    }
                  >
                    Revisar GTC 45
                  </button>
                </td>
                <td>
                  <div className="table-secondary">
                    {measurement.measurement_point ?? '—'}
                  </div>
                  <div className="table-secondary">
                    {measurement.method ?? measurement.instrument ?? '—'}
                  </div>
                  {measurement.evidence_path && (
                    <OpenFileButton
                      bucket="employee-documents"
                      path={measurement.evidence_path}
                      label="Soporte"
                      onError={setError}
                    />
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && !isError && (
              <tr>
                <td colSpan={8} className="table-empty">
                  {isFetching
                    ? 'Consultando…'
                    : alertsOnly
                      ? 'Sin alertas para estos filtros.'
                      : 'No hay mediciones registradas.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={open}
        title="Nueva medición higiénica"
        eyebrow="SST · Higiene ocupacional"
        wide
        onClose={() => setOpen(false)}
      >
        <form className="form-section" onSubmit={handleCreate}>
          <GuideSuggestions
            year={
              guide.id
                ? guide.year
                : Number(form.measured_at.slice(0, 4)) || CURRENT_YEAR
            }
            kind="measurement"
            accept={(id, l) =>
              factorOptions.some((f) => f === id) &&
              areas.some((a) => a.id === l.area_id)
            }
            choose={(factor, l) =>
              setForm({
                ...form,
                area_id: l.area_id,
                factor,
                unit: limitsData?.factors?.[factor]?.unit ?? '',
                value: '',
                agent: '',
                limit_value: '',
                limit_reference: '',
                measurement_point: '',
              })
            }
          />
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Área *</span>
              <select
                className="input"
                value={form.area_id}
                onChange={(event) =>
                  setForm({ ...form, area_id: event.target.value })
                }
                required
              >
                <option value="">Selecciona…</option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.site_name ? `${area.site_name} · ` : ''}
                    {area.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Factor *</span>
              <select
                className="input"
                value={form.factor}
                onChange={(event) => {
                  const factor = event.target.value;
                  setForm({
                    ...form,
                    factor,
                    unit: limitsData?.factors?.[factor]?.unit ?? '',
                    agent: '',
                    limit_value: '',
                    limit_reference: '',
                  });
                }}
              >
                {factorOptions.map((factor) => (
                  <option key={factor} value={factor}>
                    {FACTOR_LABELS[factor]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Valor ({unit}) *</span>
              <input
                className="input"
                type="number"
                step="0.001"
                value={form.value}
                onChange={(event) =>
                  setForm({ ...form, value: event.target.value })
                }
                required
              />
            </label>
            <label className="field">
              <span>Fecha de medición</span>
              <input
                className="input"
                type="date"
                min={guide.min}
                max={guide.max}
                required={!!guide.id}
                value={form.measured_at}
                onChange={(event) =>
                  setForm({ ...form, measured_at: event.target.value })
                }
              />
            </label>
          </div>

          {activeLimits?.manual ? (
            <>
              <Alert tone="info" title={`Límite específico de ${factorLabel}`}>
                Este factor no tiene un límite único: depende del agente,
                sustancia o método evaluado. Ingresa el límite aplicable; el
                sistema alertará al 80 % y al 100 %.
                <br />
                <span className="table-secondary">
                  {activeLimits.reference}
                </span>
              </Alert>
              <div className="form-grid form-grid--two">
                <label className="field field--span-2">
                  <span>Agente, sustancia o tarea evaluada *</span>
                  <input
                    className="input"
                    value={form.agent}
                    onChange={(event) =>
                      setForm({ ...form, agent: event.target.value })
                    }
                    placeholder="Ej: tolueno, sílice, tarea de empacado, REBA"
                    required
                  />
                </label>
                <label className="field">
                  <span>Límite aplicable *</span>
                  <input
                    className="input"
                    type="number"
                    step="0.001"
                    min={0}
                    value={form.limit_value}
                    onChange={(event) =>
                      setForm({ ...form, limit_value: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="field">
                  <span>Unidad</span>
                  <input
                    className="input"
                    value={form.unit}
                    onChange={(event) =>
                      setForm({ ...form, unit: event.target.value })
                    }
                    placeholder={activeLimits.unit}
                  />
                </label>
                <label className="field field--span-2">
                  <span>Referencia del límite</span>
                  <input
                    className="input"
                    value={form.limit_reference}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        limit_reference: event.target.value,
                      })
                    }
                    placeholder={activeLimits.reference}
                  />
                </label>
              </div>
            </>
          ) : (
            activeLimits && (
              <Alert tone="info" title={`Límites de ${factorLabel}`}>
                {activeLimits.limit_min !== null &&
                  `Mínimo legal: ${activeLimits.limit_min} ${activeLimits.unit}. `}
                {activeLimits.limit_max !== null &&
                  `Máximo legal: ${activeLimits.limit_max} ${activeLimits.unit}. `}
                {activeLimits.warning_min !== null &&
                  `Umbral preventivo inferior: ${activeLimits.warning_min}. `}
                {activeLimits.warning_max !== null &&
                  `Umbral preventivo superior: ${activeLimits.warning_max}. `}
                <br />
                <span className="table-secondary">
                  {activeLimits.reference}
                </span>
              </Alert>
            )
          )}

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Punto de medición</span>
              <input
                className="input"
                value={form.measurement_point}
                onChange={(event) =>
                  setForm({ ...form, measurement_point: event.target.value })
                }
                placeholder="Ej: puesto de trabajo, zona de espera"
              />
            </label>
            <label className="field">
              <span>Instrumento</span>
              <input
                className="input"
                value={form.instrument}
                onChange={(event) =>
                  setForm({ ...form, instrument: event.target.value })
                }
                placeholder="Ej: luxómetro calibrado"
              />
            </label>
            <label className="field">
              <span>Método</span>
              <input
                className="input"
                value={form.method}
                onChange={(event) =>
                  setForm({ ...form, method: event.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Duración (min)</span>
              <input
                className="input"
                type="number"
                min={1}
                value={form.duration_minutes}
                onChange={(event) =>
                  setForm({ ...form, duration_minutes: event.target.value })
                }
              />
            </label>
            <label className="field field--span-2">
              <span>Condiciones del entorno</span>
              <input
                className="input"
                value={form.conditions}
                onChange={(event) =>
                  setForm({ ...form, conditions: event.target.value })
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
              <span>Soporte de la medición (foto o PDF, opcional)</span>
              <input
                className="input"
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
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
              {saving ? 'Guardando…' : 'Registrar medición'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { confirmAction } from '../../../../lib/confirm';
import { queryErrorMessage } from '../../../../lib/api';
import { formatDateOnly } from '../../../../lib/format';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import {
  useCreateSstManagementRecordMutation,
  useDeleteSstManagementRecordMutation,
  useUpdateSstManagementRecordMutation,
  type SstManagementRecord,
  type SstManagementRecordStatus,
} from '../../../api/tenantApi';
import { OpenFileButton } from '../../OpenFileButton';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';

const NORM_URL =
  'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=127124';

type RiskLevel = 'alto' | 'medio' | 'bajo';
type Periodicity = 'annual' | 'biennial';

export interface PsychosocialCandidate {
  employee_id: string;
  employee_name: string;
  area_name: string;
  criteria: string;
}

interface SstPsychosocialBatteryPanelProps {
  records: SstManagementRecord[];
  candidates: PsychosocialCandidate[];
  canManage: boolean;
  responsibleName: string;
  onChanged: () => Promise<unknown> | unknown;
}

interface BatteryForm {
  application_date: string;
  areas: string;
  coverage: string;
  provider: string;
  risk_level: RiskLevel;
  intralaboral_level: RiskLevel;
  extralaboral_level: RiskLevel;
  stress_level: RiskLevel;
  individual_level: RiskLevel;
  periodicity: Periodicity;
  next_application_date: string;
  status: SstManagementRecordStatus;
  findings: string;
  intervention_plan: string;
  file: File | null;
}

const RISK_LABELS: Record<RiskLevel, string> = {
  alto: 'Alto',
  medio: 'Medio',
  bajo: 'Bajo',
};

const PERIODICITY_LABELS: Record<Periodicity, string> = {
  annual: 'Anual',
  biennial: 'Cada 2 años',
};

const STATUS_LABELS: Record<SstManagementRecordStatus, string> = {
  planned: 'Planeada',
  in_progress: 'En ejecución',
  completed: 'Aplicada',
  verified: 'Cerrada',
  cancelled: 'Cancelada',
};

const STATUS_CLASSES: Record<SstManagementRecordStatus, string> = {
  planned: 'badge badge--self-pending',
  in_progress: 'badge badge--self-partial',
  completed: 'badge badge--self-compliant',
  verified: 'badge badge--self-compliant',
  cancelled: 'badge badge--none',
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function addMonths(value: string, months: number): string {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  date.setMonth(date.getMonth() + months);
  return date.toISOString().slice(0, 10);
}

function nextDateFor(value: string, periodicity: Periodicity): string {
  return addMonths(value, periodicity === 'annual' ? 12 : 24);
}

function periodicityForRisk(level: RiskLevel): Periodicity {
  return level === 'alto' ? 'annual' : 'biennial';
}

function riskBadge(level: RiskLevel): string {
  if (level === 'alto') return 'badge badge--self-non-compliant';
  if (level === 'medio') return 'badge badge--self-partial';
  return 'badge badge--self-compliant';
}

function metaText(record: SstManagementRecord, key: string): string {
  const value = record.metadata?.[key];
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function metaNumber(record: SstManagementRecord, key: string): number {
  const value = Number(record.metadata?.[key]);
  return Number.isFinite(value) ? value : 0;
}

function metaRisk(record: SstManagementRecord, key: string): RiskLevel {
  const value = metaText(record, key);
  return value === 'alto' || value === 'medio' || value === 'bajo'
    ? value
    : 'medio';
}

function metaPeriodicity(record: SstManagementRecord): Periodicity {
  return metaText(record, 'periodicity') === 'annual' ? 'annual' : 'biennial';
}

function isBatteryRecord(record: SstManagementRecord): boolean {
  return metaText(record, 'record_kind') === 'psychosocial_battery';
}

function recordDate(record: SstManagementRecord): string {
  return metaText(record, 'application_date') || record.start_date || '';
}

function recordNextDate(record: SstManagementRecord): string {
  return record.due_date || metaText(record, 'next_application_date');
}

function emptyForm(areaText: string, coverage: number): BatteryForm {
  const date = today();
  return {
    application_date: date,
    areas: areaText || 'Toda la empresa',
    coverage: coverage > 0 ? String(coverage) : '',
    provider: '',
    risk_level: 'medio',
    intralaboral_level: 'medio',
    extralaboral_level: 'medio',
    stress_level: 'medio',
    individual_level: 'medio',
    periodicity: 'biennial',
    next_application_date: nextDateFor(date, 'biennial'),
    status: 'completed',
    findings: '',
    intervention_plan: '',
    file: null,
  };
}

function formFromRecord(record: SstManagementRecord): BatteryForm {
  return {
    application_date: recordDate(record) || today(),
    areas: metaText(record, 'areas') || 'Toda la empresa',
    coverage: metaText(record, 'coverage'),
    provider: metaText(record, 'provider'),
    risk_level: metaRisk(record, 'risk_level'),
    intralaboral_level: metaRisk(record, 'intralaboral_level'),
    extralaboral_level: metaRisk(record, 'extralaboral_level'),
    stress_level: metaRisk(record, 'stress_level'),
    individual_level: metaRisk(record, 'individual_level'),
    periodicity: metaPeriodicity(record),
    next_application_date: recordNextDate(record),
    status: record.status,
    findings: metaText(record, 'findings'),
    intervention_plan: metaText(record, 'intervention_plan'),
    file: null,
  };
}

export function SstPsychosocialBatteryPanel({
  records,
  candidates,
  canManage,
  responsibleName,
  onChanged,
}: SstPsychosocialBatteryPanelProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SstManagementRecord | null>(null);
  const [form, setForm] = useState<BatteryForm>(() => emptyForm('', 0));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { uploadPdf } = useStandardEvidenceUpload();
  const [createRecord] = useCreateSstManagementRecordMutation();
  const [updateRecord] = useUpdateSstManagementRecordMutation();
  const [deleteRecord] = useDeleteSstManagementRecordMutation();

  const applications = useMemo(
    () =>
      records
        .filter(isBatteryRecord)
        .sort((left, right) =>
          recordDate(right).localeCompare(recordDate(left)),
        ),
    [records],
  );

  const areaOptions = useMemo(() => {
    const values = candidates.flatMap((candidate) =>
      candidate.area_name
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    );
    return [...new Set(values)];
  }, [candidates]);

  const stats = useMemo(() => {
    const active = applications.filter(
      (record) => record.status !== 'cancelled',
    );
    const latest = active[0];
    const next = active
      .map(recordNextDate)
      .filter(Boolean)
      .sort()[0] ?? '';
    const overdue = active.filter((record) => {
      const due = recordNextDate(record);
      return Boolean(due && due < today());
    }).length;
    const high = active.filter(
      (record) => metaText(record, 'risk_level') === 'alto',
    ).length;
    return {
      total: applications.length,
      coverage: latest ? metaNumber(latest, 'coverage') : 0,
      next,
      overdue,
      high,
    };
  }, [applications]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm(areaOptions.join(', '), candidates.length));
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(record: SstManagementRecord) {
    setEditing(record);
    setForm(formFromRecord(record));
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  }

  function updateApplicationDate(value: string) {
    setForm((current) => ({
      ...current,
      application_date: value,
      next_application_date: value
        ? nextDateFor(value, current.periodicity)
        : '',
    }));
  }

  function updateRisk(value: RiskLevel) {
    setForm((current) => {
      const periodicity = periodicityForRisk(value);
      return {
        ...current,
        risk_level: value,
        periodicity,
        next_application_date: current.application_date
          ? nextDateFor(current.application_date, periodicity)
          : '',
      };
    });
  }

  function updatePeriodicity(value: Periodicity) {
    setForm((current) => ({
      ...current,
      periodicity: value,
      next_application_date: current.application_date
        ? nextDateFor(current.application_date, value)
        : '',
    }));
  }

  async function save() {
    if (!form.application_date) {
      setFormError('Indica la fecha de aplicación de la batería.');
      return;
    }
    setSaving(true);
    setFormError(null);
    setError(null);
    try {
      let evidencePath = editing?.evidence_path ?? null;
      let evidenceName = editing?.evidence_name ?? null;
      if (form.file) {
        evidencePath = await uploadPdf(form.file);
        evidenceName = form.file.name;
      }
      const coverage = Number(form.coverage);
      const safeCoverage = Number.isFinite(coverage) && coverage > 0 ? coverage : 0;
      const title =
        `Batería de riesgo psicosocial Â· ${form.areas || 'Toda la empresa'} Â· ${form.application_date}`.slice(
          0,
          240,
        );
      const description = `Cobertura: ${safeCoverage} trabajador(es). Riesgo global: ${RISK_LABELS[form.risk_level]}.`;
      const progress =
        form.status === 'completed' || form.status === 'verified'
          ? 100
          : form.status === 'in_progress'
            ? 25
            : 0;
      const metadata = {
        sve: true,
        sve_program: 'psicosocial',
        record_kind: 'psychosocial_battery',
        application_date: form.application_date,
        areas: form.areas,
        coverage: safeCoverage,
        provider: form.provider,
        risk_level: form.risk_level,
        intralaboral_level: form.intralaboral_level,
        extralaboral_level: form.extralaboral_level,
        stress_level: form.stress_level,
        individual_level: form.individual_level,
        periodicity: form.periodicity,
        next_application_date: form.next_application_date || null,
        findings: form.findings,
        intervention_plan: form.intervention_plan,
        sst_responsible: responsibleName,
      };
      if (editing) {
        await updateRecord({
          id: editing.id,
          body: {
            title,
            description,
            start_date: form.application_date,
            due_date: form.next_application_date || null,
            status: form.status,
            progress,
            evidence_path: evidencePath,
            evidence_name: evidenceName,
            signed_date: form.application_date,
            metadata,
          },
        }).unwrap();
      } else {
        await createRecord({
          record_type: 'otro',
          standard_codes: ['3.1.4', '4.1.4', '2.7.1'],
          title,
          description,
          start_date: form.application_date,
          due_date: form.next_application_date || null,
          status: form.status,
          progress,
          evidence_path: evidencePath,
          evidence_name: evidenceName,
          signed_date: form.application_date,
          metadata,
        }).unwrap();
      }
      await onChanged();
      setNotice(
        editing
          ? 'Aplicación de la batería actualizada.'
          : 'Aplicación de la batería registrada.',
      );
      closeForm();
    } catch (err) {
      setFormError(
        queryErrorMessage(
          err,
          'No se pudo guardar la aplicación de la batería.',
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!editing) return;
    const confirmed = await confirmAction(
      'Â¿Eliminar esta aplicación de la batería? El registro quedará en la auditoría.',
    );
    if (!confirmed) return;
    setSaving(true);
    setFormError(null);
    try {
      await deleteRecord(editing.id).unwrap();
      await onChanged();
      setNotice('Aplicación de la batería eliminada.');
      closeForm();
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo eliminar la aplicación.'),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="sve-psychosocial"
      aria-label="Batería de riesgo psicosocial"
    >
      <div className="sve-psychosocial__head">
        <div>
          <span className="eyebrow">Programa de vigilancia</span>
          <h3>Batería de riesgo psicosocial</h3>
          <p>
            Aplica la Resolución 2764 de 2022 y registra los resultados
            agregados, la periodicidad y el plan de intervención. La Resolución
            2404 de 2019 fue derogada.
          </p>
        </div>
        <div className="row-actions">
          <a
            className="button button--ghost button--small"
            href={NORM_URL}
            target="_blank"
            rel="noreferrer"
          >
            Ver Resolución 2764 de 2022
          </a>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Registrar aplicación
            </button>
          )}
        </div>
      </div>

      <Alert tone="info" title="Resultados agregados y confidencialidad">
        Registra solo resultados consolidados por área o empresa. No cargues
        respuestas individuales, diagnósticos ni datos clínicos. La custodia de
        los instrumentos y las historias clínicas sigue las reglas de la
        Resolución 2764 de 2022 y de la Resolución 1843 de 2025.
      </Alert>

      {candidates.length > 0 && (
        <div className="sve-psychosocial__coverage">
          <span>
            <strong>{candidates.length} trabajador(es)</strong> con exposición
            psicosocial detectada en el profesiograma o en recomendaciones EMO.
          </span>
          {areaOptions.length > 0 && (
            <span className="table-secondary">
              Áreas: {areaOptions.join(', ')}.
            </span>
          )}
        </div>
      )}

      <div className="stats-grid">
        <article className="stat-card">
          <span className="stat-label">Aplicaciones registradas</span>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-hint">Baterías documentadas</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Cobertura última aplicación</span>
          <strong className="stat-value">{stats.coverage}</strong>
          <span className="stat-hint">Trabajadores evaluados</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Próxima aplicación</span>
          <strong className="stat-value">
            {stats.next ? formatDateOnly(stats.next) : 'â€”'}
          </strong>
          <span className="stat-hint">Según periodicidad</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Riesgo alto / vencidas</span>
          <strong className="stat-value">
            {stats.high} / {stats.overdue}
          </strong>
          <span className="stat-hint">Requieren priorización</span>
        </article>
      </div>

      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {!canManage && (
        <Alert tone="info">
          Tienes acceso de consulta. Para registrar aplicaciones, cargar
          evidencias o editar el plan necesitas el permiso{' '}
          <code>sst.manage</code>.
        </Alert>
      )}

      <div className="table-wrap" tabIndex={0}>
        <table className="data-table data-table--wide">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Áreas</th>
              <th>Cobertura</th>
              <th>Riesgo global</th>
              <th>Dimensiones</th>
              <th>Periodicidad</th>
              <th>Próxima aplicación</th>
              <th>Estado</th>
              <th>Evidencia</th>
              {canManage && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {applications.length === 0 && (
              <tr>
                <td
                  colSpan={canManage ? 10 : 9}
                  className="table-empty"
                >
                  Aún no hay aplicaciones de la batería registradas.
                </td>
              </tr>
            )}
            {applications.map((record) => {
              const risk = metaRisk(record, 'risk_level');
              const nextDate = recordNextDate(record);
              const overdue = Boolean(
                nextDate &&
                  nextDate < today() &&
                  record.status !== 'verified' &&
                  record.status !== 'cancelled',
              );
              return (
                <tr key={record.id}>
                  <td>{formatDateOnly(recordDate(record))}</td>
                  <td>
                    <div className="table-primary">
                      {metaText(record, 'areas') || 'Toda la empresa'}
                    </div>
                    {metaText(record, 'provider') && (
                      <div className="table-secondary">
                        {metaText(record, 'provider')}
                      </div>
                    )}
                  </td>
                  <td>{metaText(record, 'coverage') || 'â€”'}</td>
                  <td>
                    <span className={riskBadge(risk)}>
                      {RISK_LABELS[risk]}
                    </span>
                  </td>
                  <td>
                    <div className="sve-psychosocial__risk">
                      <span className={riskBadge(metaRisk(record, 'intralaboral_level'))}>
                        Intra: {RISK_LABELS[metaRisk(record, 'intralaboral_level')]}
                      </span>
                      <span className={riskBadge(metaRisk(record, 'extralaboral_level'))}>
                        Extra: {RISK_LABELS[metaRisk(record, 'extralaboral_level')]}
                      </span>
                      <span className={riskBadge(metaRisk(record, 'stress_level'))}>
                        Estrés: {RISK_LABELS[metaRisk(record, 'stress_level')]}
                      </span>
                      <span className={riskBadge(metaRisk(record, 'individual_level'))}>
                        Individual: {RISK_LABELS[metaRisk(record, 'individual_level')]}
                      </span>
                    </div>
                  </td>
                  <td>{PERIODICITY_LABELS[metaPeriodicity(record)]}</td>
                  <td>
                    <span
                      className={
                        overdue
                          ? 'badge badge--self-non-compliant'
                          : 'badge badge--none'
                      }
                    >
                      {formatDateOnly(nextDate)}
                    </span>
                  </td>
                  <td>
                    <span className={STATUS_CLASSES[record.status]}>
                      {STATUS_LABELS[record.status]}
                    </span>
                  </td>
                  <td>
                    {record.evidence_path ? (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={record.evidence_path}
                        label="Abrir PDF"
                      />
                    ) : (
                      <span className="table-secondary">Sin PDF</span>
                    )}
                  </td>
                  {canManage && (
                    <td>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => openEdit(record)}
                      >
                        Editar
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={formOpen}
        title={
          editing
            ? 'Editar batería de riesgo psicosocial'
            : 'Registrar batería de riesgo psicosocial'
        }
        eyebrow="SVE Psicosocial"
        wide
        onClose={closeForm}
      >
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Fecha de aplicación</span>
            <input
              className="input"
              type="date"
              value={form.application_date}
              onChange={(event) => updateApplicationDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Cobertura (trabajadores)</span>
            <input
              className="input"
              type="number"
              min={0}
              value={form.coverage}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  coverage: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Áreas evaluadas</span>
            <input
              className="input"
              value={form.areas}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  areas: event.target.value,
                }))
              }
              placeholder="Ej.: Administración, Operaciones, Salud"
            />
          </label>
          <label className="field">
            <span>Proveedor / responsable</span>
            <input
              className="input"
              value={form.provider}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  provider: event.target.value,
                }))
              }
              placeholder="IPS, psicólogo especializado o ARL"
            />
          </label>
          <label className="field">
            <span>Riesgo global</span>
            <select
              className="input"
              value={form.risk_level}
              onChange={(event) =>
                updateRisk(event.target.value as RiskLevel)
              }
            >
              {(['alto', 'medio', 'bajo'] as RiskLevel[]).map((level) => (
                <option key={level} value={level}>
                  {RISK_LABELS[level]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Periodicidad</span>
            <select
              className="input"
              value={form.periodicity}
              onChange={(event) =>
                updatePeriodicity(event.target.value as Periodicity)
              }
            >
              {(['annual', 'biennial'] as Periodicity[]).map((value) => (
                <option key={value} value={value}>
                  {PERIODICITY_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Próxima aplicación</span>
            <input
              className="input"
              type="date"
              value={form.next_application_date}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  next_application_date: event.target.value,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value as SstManagementRecordStatus,
                }))
              }
            >
              {(Object.keys(STATUS_LABELS) as SstManagementRecordStatus[]).map(
                (status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="field">
            <span>Nivel intralaboral</span>
            <select
              className="input"
              value={form.intralaboral_level}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  intralaboral_level: event.target.value as RiskLevel,
                }))
              }
            >
              {(['alto', 'medio', 'bajo'] as RiskLevel[]).map((level) => (
                <option key={level} value={level}>
                  {RISK_LABELS[level]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nivel extralaboral</span>
            <select
              className="input"
              value={form.extralaboral_level}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  extralaboral_level: event.target.value as RiskLevel,
                }))
              }
            >
              {(['alto', 'medio', 'bajo'] as RiskLevel[]).map((level) => (
                <option key={level} value={level}>
                  {RISK_LABELS[level]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nivel de estrés</span>
            <select
              className="input"
              value={form.stress_level}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  stress_level: event.target.value as RiskLevel,
                }))
              }
            >
              {(['alto', 'medio', 'bajo'] as RiskLevel[]).map((level) => (
                <option key={level} value={level}>
                  {RISK_LABELS[level]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nivel individual</span>
            <select
              className="input"
              value={form.individual_level}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  individual_level: event.target.value as RiskLevel,
                }))
              }
            >
              {(['alto', 'medio', 'bajo'] as RiskLevel[]).map((level) => (
                <option key={level} value={level}>
                  {RISK_LABELS[level]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          <span>Hallazgos y resultados agregados</span>
          <textarea
            className="input"
            rows={4}
            value={form.findings}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                findings: event.target.value,
              }))
            }
            placeholder="Describe los niveles por dimensión, áreas priorizadas y conclusiones generales."
          />
        </label>
        <label className="field">
          <span>Plan de intervención</span>
          <textarea
            className="input"
            rows={4}
            value={form.intervention_plan}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                intervention_plan: event.target.value,
              }))
            }
            placeholder="Acciones, responsables, cronograma y seguimiento."
          />
        </label>
        <label className="field">
          <span>PDF del informe consolidado</span>
          <input
            className="input"
            type="file"
            accept="application/pdf"
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                file: event.target.files?.[0] ?? null,
              }))
            }
          />
        </label>
        {editing?.evidence_path && (
          <OpenFileButton
            bucket="sst-evidence"
            path={editing.evidence_path}
            label="Abrir PDF actual"
          />
        )}
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="row-actions">
          {editing && (
            <button
              type="button"
              className="button button--ghost"
              onClick={() => void remove()}
              disabled={saving}
            >
              Eliminar
            </button>
          )}
          <button
            type="button"
            className="button button--ghost"
            onClick={closeForm}
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => void save()}
            disabled={saving}
          >
            {saving ? 'Guardandoâ€¦' : 'Guardar aplicación'}
          </button>
        </div>
      </FullScreenView>
    </section>
  );
}

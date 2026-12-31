import { useEffect, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import { useAppSelector } from '../../../app/hooks';
import {
  useGetSstSelfAssessmentQuery,
  useUpdateSstSelfAssessmentPopulationMutation,
  type SstWorkerPopulationInput,
} from '../../api/tenantApi';

const POPULATION_FIELDS: Array<{
  key: keyof SstWorkerPopulationInput;
  label: string;
  hint: string;
}> = [
  {
    key: 'independent_worker_count',
    label: 'Trabajadores independientes',
    hint: 'Personas naturales que prestan servicios sin contrato laboral.',
  },
  {
    key: 'cooperative_worker_count',
    label: 'Trabajadores cooperados',
    hint: 'Cooperados o asociados que ejecutan labores en la empresa.',
  },
  {
    key: 'student_worker_count',
    label: 'Estudiantes',
    hint: 'Estudiantes en prácticas o pasantías dentro de la empresa.',
  },
  {
    key: 'mission_worker_count',
    label: 'Trabajadores en misión',
    hint: 'Personal enviado por empresas de servicios temporales.',
  },
  {
    key: 'contractor_worker_count',
    label: 'Contratistas',
    hint: 'Contratistas y subcontratistas que laboran en sedes o centros de trabajo.',
  },
];

type PopulationDraft = Record<keyof SstWorkerPopulationInput, string>;

const EMPTY_DRAFT: PopulationDraft = {
  independent_worker_count: '0',
  cooperative_worker_count: '0',
  student_worker_count: '0',
  mission_worker_count: '0',
  contractor_worker_count: '0',
};

function toCount(value: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 1_000_000 ? parsed : 0;
}

interface SstIndicatorPopulationPanelProps {
  year: number;
}

export function SstIndicatorPopulationPanel({
  year,
}: SstIndicatorPopulationPanelProps) {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const { currentData: data, isFetching, isError, refetch } = useGetSstSelfAssessmentQuery({
    year,
  });
  const [updatePopulation, { isLoading: saving }] =
    useUpdateSstSelfAssessmentPopulationMutation();
  const [draft, setDraft] = useState<PopulationDraft>(EMPTY_DRAFT);
  const [loadedAssessmentId, setLoadedAssessmentId] = useState<string | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const assessment = data?.assessment.year === year && !isError ? data.assessment : undefined;
  const finalized = assessment?.status === 'finalized';
  const ready = Boolean(assessment && assessment.id === loadedAssessmentId);
  const disabled = !canManage || saving || !ready || isFetching || finalized || assessment?.cycle_locked === true;
  const invalid = POPULATION_FIELDS.some(({ key }) =>
    !/^\d+$/.test(draft[key]) || Number(draft[key]) > 1_000_000
  );
  useEffect(() => {
    if (!assessment || assessment.id === loadedAssessmentId) return;
    setLoadedAssessmentId(assessment.id);
    setDraft({
      independent_worker_count: String(assessment.independent_worker_count ?? 0),
      cooperative_worker_count: String(assessment.cooperative_worker_count ?? 0),
      student_worker_count: String(assessment.student_worker_count ?? 0),
      mission_worker_count: String(assessment.mission_worker_count ?? 0),
      contractor_worker_count: String(assessment.contractor_worker_count ?? 0),
    });
  }, [assessment, loadedAssessmentId]);

  const externalTotal = POPULATION_FIELDS.reduce(
    (total, field) => total + toCount(draft[field.key]),
    0,
  );
  const baseWorkers = assessment?.worker_count ?? 0;

  async function savePopulation() {
    if (disabled || invalid) return;
    setNotice(null);
    setError(null);
    try {
      await updatePopulation({
        year,
        body: {
          independent_worker_count: toCount(draft.independent_worker_count),
          cooperative_worker_count: toCount(draft.cooperative_worker_count),
          student_worker_count: toCount(draft.student_worker_count),
          mission_worker_count: toCount(draft.mission_worker_count),
          contractor_worker_count: toCount(draft.contractor_worker_count),
        },
      }).unwrap();
      setNotice(
        `Población adicional guardada para ${year}.`,
      );
    } catch (saveError) {
      setError(
        queryErrorMessage(
          saveError,
          'No se pudo guardar la población adicional.',
        ),
      );
    }
  }

  return (
    <section
      className="form-section standard-panel sst-population-panel"
      aria-labelledby="sst-population-title"
    >
      <div className="form-section-heading">
        <div>
          <span className="module-chip">Artículo 30 · denominadores</span>
          <h3 id="sst-population-title">
            Población adicional para indicadores
          </h3>
          <p>
            Suma aquí a las personas que deben contar en los indicadores sin
            crearles usuario en la plataforma. Los empleados activos se toman
            automáticamente de la autoevaluación.
          </p>
        </div>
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
      {isError && (
        <Alert tone="error" title="No se pudo consultar la autoevaluación">
          No se pudo cargar la población base.{' '}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void refetch()}
          >
            Reintentar
          </button>
        </Alert>
      )}
      {!canManage && (
        <Alert tone="info">
          Tienes acceso de consulta. Para modificar la población adicional
          necesitas el permiso <code>sst.manage</code>.
        </Alert>
      )}

      {assessment?.cycle_locked
        ? <Alert tone="info">La vigencia {year} está en cierre o cerrada. Solo puedes consultarla.</Alert>
        : finalized && <Alert tone="info">La autoevaluación de {year} está finalizada.</Alert>}
      {isFetching && !ready && <p role="status">Cargando población de {year}…</p>}
      {invalid && ready && (
        <Alert tone="error">Usa números enteros entre 0 y 1.000.000 en los cinco campos.</Alert>
      )}
      <div className="stats-grid">
        <article className="stat-card stat-card--module">
          <span className="stat-label">Empleados activos (autoevaluación)</span>
          <strong className="stat-value">{ready ? baseWorkers : '—'}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Población adicional</span>
          <strong className="stat-value">{ready && !invalid ? externalTotal : '—'}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Total para indicadores</span>
          <strong className="stat-value">{ready && !invalid ? baseWorkers + externalTotal : '—'}</strong>
        </article>
      </div>

      <div className="form-grid form-grid--three">
        {POPULATION_FIELDS.map((field) => (
          <label key={field.key} className="field">
            <span>{field.label}</span>
            <input
              className="input"
              aria-label={field.label}
              type="number"
              min={0}
              max={1_000_000}
              step={1}
              required
              value={ready ? draft[field.key] : ''}
              disabled={disabled}
              onChange={(event) => {
                const value = event.target.value;
                setNotice(null);
                setError(null);
                setDraft((current) => ({ ...current, [field.key]: value }));
              }}
            />
            <small className="table-secondary">{field.hint}</small>
          </label>
        ))}
      </div>

      <div className="row-actions" style={{ marginTop: 12 }}>
        <button
          type="button"
          className="button button--primary"
          onClick={() => void savePopulation()}
          disabled={disabled || invalid}
        >
          {saving ? 'Guardando…' : 'Guardar población'}
        </button>
        <span className="table-secondary">
          La población adicional se suma a la base de trabajadores de la vigencia o del periodo.
          El ausentismo se calcula con días programados. No se crean usuarios ni colaboradores.
        </span>
      </div>
    </section>
  );
}

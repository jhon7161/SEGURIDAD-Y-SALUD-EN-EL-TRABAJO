import { currentExposure, hasCurrentMeasurement, healthCutoff } from '../healthCoverage';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstHighRiskCandidatesQuery,
  useGetSstStandardWorkspaceQuery,
  useGetSociodemographicProfilesQuery,
} from '../../../api/tenantApi';

interface EpidemiologicalProgram {
  key: string;
  label: string;
  short: string;
  candidates: number;
  records: number;
}

interface SstEpidemiologicalOverviewProps {
  year: number;
  programs: EpidemiologicalProgram[];
}

const GENDER_LABELS: Record<string, string> = {
  M: 'Hombres',
  F: 'Mujeres',
  OTHER: 'Otro',
  UNSPECIFIED: 'Sin especificar',
};

const RISK_LEVEL_LABELS: Record<string, string> = {
  I: 'I · Mínimo',
  II: 'II · Bajo',
  III: 'III · Medio',
  IV: 'IV · Alto',
  V: 'V · Máximo',
};

function riskLabel(level: string): string {
  return RISK_LEVEL_LABELS[level.toUpperCase()] ?? level;
}

function riskBadge(level: string): string {
  const normalized = level.toUpperCase();
  if (
    normalized === 'V' ||
    normalized === 'IV' ||
    normalized === 'ALTO' ||
    normalized === 'HIGH' ||
    normalized === 'CRITICO'
  ) {
    return 'badge badge--self-non-compliant';
  }
  if (
    normalized === 'III' ||
    normalized === 'MEDIO' ||
    normalized === 'MEDIUM' ||
    normalized === 'MODERADO'
  ) {
    return 'badge badge--self-partial';
  }
  return 'badge badge--self-compliant';
}

function number(value: number | undefined | null): number {
  return Number.isFinite(value) ? Number(value) : 0;
}

export function SstEpidemiologicalOverview({
  year,
  programs,
}: SstEpidemiologicalOverviewProps) {
  const {
    data: sociodemographic,
    isLoading: loadingSociodemographic,
    isError: sociodemographicError,
  } = useGetSociodemographicProfilesQuery();
  const {
    data: highRiskWorkspace,
    isLoading: loadingHighRisk,
    isError: highRiskError,
  } = useGetSstStandardWorkspaceQuery({ code: '1.1.5', year });
  const { data: highRiskCandidates } = useGetSstHighRiskCandidatesQuery();

  const summary = sociodemographic?.summary;
  const population = number(summary?.total);
  const complete = number(summary?.complete);
  const pending = number(summary?.pending);
  const disability = number(summary?.with_disability);
  const averageCompletion = number(summary?.average_completion);
  const genderEntries = Object.entries(summary?.by_gender ?? {});
  const ageEntries = Object.entries(summary?.by_age ?? {});

  const cutoff = healthCutoff(year);
  const highRiskWorkers = (highRiskWorkspace?.high_risk_workers ?? []).filter(
    worker => currentExposure(worker, year, cutoff),
  );
  const registeredHighRiskIds = new Set(
    highRiskWorkers.map((worker) => worker.employee_id),
  );
  const highRiskPending = (highRiskCandidates?.items ?? []).filter(
    (candidate) => !registeredHighRiskIds.has(candidate.employee_id),
  );
  const measurementsPending = highRiskWorkers.filter(
    (worker) => !hasCurrentMeasurement(worker, cutoff),
  ).length;
  const pensionPending = highRiskWorkers.filter(
    (worker) => worker.pension_scheme !== 'Pensión especial' && worker.pension_scheme !== 'Régimen general',
  ).length;

  const workerPrograms = programs.filter(
    (program) => program.key !== 'psicosocial',
  );
  const sveCandidates = workerPrograms.reduce(
    (total, program) => total + program.candidates,
    0,
  );
  const sveIncluded = workerPrograms.reduce(
    (total, program) => total + program.records,
    0,
  );
  const psychosocial = programs.find(
    (program) => program.key === 'psicosocial',
  );
  const psychosocialApplications = psychosocial?.records ?? 0;
  const psychosocialExposed = psychosocial?.candidates ?? 0;

  return (
    <section className="sve-overview" aria-label="Panorama de vigilancia epidemiológica">
      <Alert tone="info" title="Vigilancia epidemiológica integral">
        Este tablero integra el perfil sociodemográfico, el personal expuesto,
        los programas SVE y la batería de riesgo psicosocial. Reutiliza los
        datos de los módulos existentes y los criterios del Decreto 1072 de
        2015, la Resolución 0312 de 2019 (3.1.1, 3.1.4, 3.1.6 y 1.1.5), la
        Resolución 1843 de 2025, la Resolución 2646 de 2008 y la Resolución 2764
        de 2022.
      </Alert>

      <div className="sve-overview__stats">
        <article className="stat-card">
          <span className="stat-label">Población caracterizada</span>
          <strong className="stat-value">{population}</strong>
          <span className="stat-hint">
            {complete} perfil(es) completo(s) · {pending} pendiente(s)
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Personal expuesto</span>
          <strong className="stat-value">{highRiskWorkers.length}</strong>
          <span className="stat-hint">
            {highRiskPending.length} candidato(s) por clasificar
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Inscripciones en programas SVE</span>
          <strong className="stat-value">{sveIncluded}</strong>
          <span className="stat-hint">
            {sveCandidates} candidaturas sumadas por programa
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Batería psicosocial</span>
          <strong className="stat-value">{psychosocialApplications}</strong>
          <span className="stat-hint">
            {psychosocialExposed} trabajador(es) expuesto(s)
          </span>
        </article>
      </div>

      <div className="sve-overview__grid">
        <article className="sve-overview__card">
          <div className="sve-overview__card-head">
            <div>
              <span className="eyebrow">3.1.1</span>
              <h3>Perfil sociodemográfico</h3>
            </div>
          </div>
          {loadingSociodemographic ? (
            <p className="table-secondary">Cargando caracterización…</p>
          ) : sociodemographicError ? (
            <p className="table-secondary">
              No se pudo cargar el perfil sociodemográfico. Abre el módulo para
              revisarlo.
            </p>
          ) : (
            <>
              <p className="sve-overview__lead">
                {population} trabajador(es) en la caracterización;{' '}
                {averageCompletion.toFixed(0)} % de avance promedio y{' '}
                {disability} con discapacidad reportada.
              </p>
              <div className="sve-overview__chips">
                {genderEntries.length === 0 && (
                  <span className="table-secondary">Sin datos por sexo.</span>
                )}
                {genderEntries.map(([key, value]) => (
                  <span key={key} className="badge badge--none">
                    {GENDER_LABELS[key] ?? key}: {value}
                  </span>
                ))}
              </div>
              <div className="sve-overview__chips">
                {ageEntries.length === 0 && (
                  <span className="table-secondary">Sin datos por edad.</span>
                )}
                {ageEntries.map(([key, value]) => (
                  <span key={key} className="badge badge--none">
                    {key}: {value}
                  </span>
                ))}
              </div>
            </>
          )}
        </article>

        <article className="sve-overview__card">
          <div className="sve-overview__card-head">
            <div>
              <span className="eyebrow">1.1.5</span>
              <h3>Personal expuesto y alto riesgo</h3>
            </div>
          </div>
          {loadingHighRisk ? (
            <p className="table-secondary">Cargando trabajadores expuestos…</p>
          ) : highRiskError ? (
            <p className="table-secondary">
              No se pudo cargar el alto riesgo. Revisa el estándar 1.1.5.
            </p>
          ) : highRiskWorkers.length === 0 ? (
            <p className="table-secondary">
              Aún no hay trabajadores clasificados de alto riesgo. El estándar
              1.1.5 los detecta desde la matriz GTC 45 y el profesiograma.
            </p>
          ) : (
            <>
              <p className="sve-overview__lead">
                {highRiskWorkers.length} trabajador(es) clasificado(s);{' '}
                {measurementsPending} sin medición vigente y {pensionPending}{' '}
                sin régimen confirmado.
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Trabajador</th>
                      <th>Área / actividad</th>
                      <th>Riesgo</th>
                      <th>Mediciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {highRiskWorkers.slice(0, 5).map((worker) => (
                      <tr key={worker.id}>
                        <td>
                          <div className="table-primary">
                            {worker.employee_name}
                          </div>
                          <div className="table-secondary">
                            {worker.position_name ?? 'Sin cargo'}
                          </div>
                        </td>
                        <td>
                          <div className="table-primary">
                            {worker.area_name ?? 'Sin área'}
                          </div>
                          <div className="table-secondary">
                            {worker.critical_activity_name}
                          </div>
                        </td>
                        <td>
                          <span className={riskBadge(worker.risk_level)}>
                            {riskLabel(worker.risk_level)}
                          </span>
                        </td>
                        <td>
                          <span className="table-secondary">
                            {hasCurrentMeasurement(worker, cutoff) ? 'Vigente' : 'Pendiente'} · {worker.measurements.length} registro(s)
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {highRiskWorkers.length > 5 && (
                <p className="table-secondary">
                  Mostrando 5 de {highRiskWorkers.length}. Abre 1.1.5 para ver
                  el listado completo.
                </p>
              )}
            </>
          )}
        </article>
      </div>

      <article className="sve-overview__card">
        <div className="sve-overview__card-head">
          <div>
            <span className="eyebrow">Criterios de la norma</span>
            <h3>Qué debe demostrar la vigilancia epidemiológica</h3>
          </div>
        </div>
        <ul className="sve-overview__checklist">
          <li>
            <span
              className={
                complete > 0
                  ? 'badge badge--self-compliant'
                  : 'badge badge--self-pending'
              }
            >
              {complete > 0 ? 'Con avance' : 'Pendiente'}
            </span>
            <span>
              <strong>Perfil sociodemográfico y diagnóstico de salud</strong>{' '}
              (3.1.1): características de la población, condiciones de salud y
              personal de salud.
            </span>
          </li>
          <li>
            <span className="badge badge--on-leave">Se gestiona en EMO</span>
            <span>
              <strong>EMO, recomendaciones y restricciones</strong>{' '}
              (3.1.4/3.1.6): conceptos, restricciones y seguimiento.
            </span>
          </li>
          <li>
            <span
              className={
                sveIncluded > 0
                  ? 'badge badge--self-compliant'
                  : 'badge badge--self-pending'
              }
            >
              {sveIncluded > 0 ? 'Con avance' : 'Pendiente'}
            </span>
            <span>
              <strong>Programas de vigilancia epidemiológica</strong> (3.1.4):
              población objeto, criterios, seguimiento y evidencias.
            </span>
          </li>
          <li>
            <span
              className={
                highRiskWorkers.length > 0
                  ? 'badge badge--self-compliant'
                  : 'badge badge--self-pending'
              }
            >
              {highRiskWorkers.length > 0 ? 'Con avance' : 'Pendiente'}
            </span>
            <span>
              <strong>Trabajadores de alto riesgo y mediciones</strong> (1.1.5):
              actividades críticas, mediciones y pensión especial.
            </span>
          </li>
          <li>
            <span
              className={
                psychosocialApplications > 0
                  ? 'badge badge--self-compliant'
                  : 'badge badge--self-pending'
              }
            >
              {psychosocialApplications > 0 ? 'Con avance' : 'Pendiente'}
            </span>
            <span>
              <strong>Riesgo psicosocial y batería</strong> (Resolución 2764 de
              2022): evaluación, periodicidad, intervención y vigilancia.
            </span>
          </li>
          <li>
            <span className="badge badge--on-leave">Revisar indicadores</span>
            <span>
              <strong>Ausentismo y AT/EL</strong> (3.3.1 a 3.3.6): seguimiento
              de indicadores y análisis de tendencias.
            </span>
          </li>
        </ul>
      </article>
    </section>
  );
}

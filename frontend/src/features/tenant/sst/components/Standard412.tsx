import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { formatDateOnly } from '../../../../lib/format';
import {
  useGetCommitteesQuery,
  useGetRiskMatrixQuery,
  useGetSstResponsibilitiesQuery,
} from '../../../api/tenantApi';
import type { StandardComponentProps } from '../standardComponentTypes';

const ROLE_LABELS: Record<string, string> = {
  president: 'Presidente',
  secretary: 'Secretario',
  member: 'Miembro',
  alternate: 'Suplente',
};

const PARTY_LABELS: Record<string, string> = {
  worker: 'Representante de los trabajadores',
  employer: 'Representante del empleador',
};

interface Participant {
  key: string;
  name: string;
  sources: string[];
  details: string[];
}

export function Standard412(props: StandardComponentProps) {
  const { data: riskMatrix, isLoading, isError } = useGetRiskMatrixQuery();
  const { data: committees } = useGetCommitteesQuery({
    year: props.workspace.year,
  });
  const { data: responsible } = useGetSstResponsibilitiesQuery({
    audience: 'sst_responsible',
  });

  const participants = useMemo<Participant[]>(() => {
    const map = new Map<string, Participant>();
    const add = (
      key: string,
      name: string,
      source: string,
      detail?: string | null,
    ) => {
      const current = map.get(key) ?? {
        key,
        name,
        sources: [],
        details: [],
      };
      if (!current.sources.includes(source)) current.sources.push(source);
      if (detail && !current.details.includes(detail)) {
        current.details.push(detail);
      }
      map.set(key, current);
    };

    for (const committee of committees?.items ?? []) {
      const source =
        committee.type === 'copasst' ? 'COPASST' : 'Comité de Convivencia';
      for (const member of committee.members) {
        const roleParts = [
          PARTY_LABELS[member.party] ?? member.party,
          ROLE_LABELS[member.role] ?? member.role,
          member.position_name,
        ].filter(Boolean);
        add(
          member.employee_id,
          member.employee_name,
          source,
          roleParts.join(' · '),
        );
      }
    }

    for (const item of responsible?.items ?? []) {
      if (item.status !== 'active') continue;
      const name =
        item.employee_name ??
        item.full_name ??
        item.user_name ??
        item.position_name ??
        'Responsable SST';
      const key =
        item.employee_id ?? item.user_id ?? `responsable:${name.toLowerCase()}`;
      add(
        key,
        name,
        'Responsable SST',
        item.position_name ?? item.responsibility,
      );
    }

    return [...map.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    );
  }, [committees?.items, responsible?.items]);

  const assessments = useMemo(
    () => riskMatrix?.assessments ?? [],
    [riskMatrix?.assessments],
  );
  const riskCount = riskMatrix?.summary.total ?? assessments.length;
  const controlCount = assessments.reduce(
    (total, assessment) => total + assessment.control_count,
    0,
  );
  const areas = useMemo(
    () =>
      [
        ...new Set(
          assessments
            .map((assessment) => assessment.area_name?.trim())
            .filter((value): value is string => Boolean(value)),
        ),
      ].sort((a, b) => a.localeCompare(b, 'es')),
    [assessments],
  );
  const latestEvaluation = useMemo(() => {
    const dates = assessments
      .map((assessment) => assessment.evaluation_date)
      .filter(Boolean)
      .sort();
    return dates.length > 0 ? dates[dates.length - 1] : null;
  }, [assessments]);
  const latestReview = useMemo(() => {
    const dates = assessments
      .map((assessment) => assessment.review_date)
      .filter((value): value is string => Boolean(value))
      .sort();
    return dates.length > 0 ? dates[dates.length - 1] : null;
  }, [assessments]);

  const riskUrl = `/app/sst/riesgos?seccion=gtc45&standard=4.1.2&year=${props.workspace.year}`;
  const recordPayload = props.workspace.record?.payload ?? {};
  const registeredAreas = Number(recordPayload.areas_covered ?? 0);
  const areaCount = areas.length || registeredAreas;
  const findings =
    riskCount === 0
      ? 'Aún no hay peligros valorados en la matriz GTC 45. Regístralos una sola vez en 4.1.1 o en Riesgos.'
      : participants.length === 0
        ? `La matriz GTC 45 tiene ${riskCount} peligro(s) valorado(s), pero aún no hay participantes de comités ni responsable SST vigente.`
        : `La matriz GTC 45 tiene ${riskCount} peligro(s) valorado(s) y ${controlCount} control(es). Participaron ${participants.length} persona(s) de comités y responsable SST en ${areaCount} área(s).`;

  return (
    <section
      className="form-section standard-panel standard-risk-live standard-412-participation"
      aria-labelledby="standard-412-title"
    >
      <div className="form-section-heading">
        <h3 id="standard-412-title">
          Identificación de peligros con participación de todos los niveles
        </h3>
        <p>
          La matriz GTC 45 es única y se consulta en el estándar 4.1.1 o en
          Riesgos; aquí no se repite. Esta vista evidencia quiénes participaron
          en la identificación de peligros, las áreas cubiertas y las fechas de
          actualización.
        </p>
      </div>

      {isError && (
        <Alert tone="error">
          No se pudieron cargar los datos de la matriz GTC 45.
        </Alert>
      )}

      <Alert tone="info" title="Participación de todos los niveles">
        La matriz de peligros no se duplica en este estándar. Consulta la
        matriz GTC 45 completa en{' '}
        <Link to={`/app/sst?seccion=estandares&estandar=4.1.1&tab=registro&year=${props.workspace.year}`}>
          4.1.1
        </Link>{' '}
        o en{' '}
        <Link to={riskUrl}>Riesgos</Link>. Para
        actualizar participantes, abre{' '}
        <Link to="/app/comites">Comités</Link>.{' '}
        <Link to={riskUrl}>
          Abrir matriz GTC 45
        </Link>{' '}
        (vista completa).
      </Alert>

      <div className="standard-risk-live__summary">
        <article>
          <span>Peligros valorados</span>
          <strong>{riskCount}</strong>
        </article>
        <article>
          <span>Controles registrados</span>
          <strong>{controlCount}</strong>
        </article>
        <article>
          <span>Áreas cubiertas</span>
          <strong>{areaCount}</strong>
        </article>
        <article className="standard-risk-live__participants">
          <span>Participación detectada</span>
          <strong>{participants.length}</strong>
          <p>
            {participants.length > 0
              ? `${participants.filter((item) => item.sources.includes('COPASST')).length} de COPASST · ${participants.filter((item) => item.sources.includes('Comité de Convivencia')).length} de Convivencia · ${participants.filter((item) => item.sources.includes('Responsable SST')).length} responsable SST`
              : 'Aún no hay integrantes de comités ni responsable SST registrados.'}
          </p>
        </article>
      </div>

      <p className="table-secondary standard-risk-live__hint">
        {isLoading
          ? 'Cargando datos de la matriz GTC 45…'
          : `Última identificación: ${
              latestEvaluation ? formatDateOnly(latestEvaluation) : 'sin fecha'
            } · Próxima revisión: ${
              latestReview ? formatDateOnly(latestReview) : 'sin programar'
            }. El registro del estándar 4.1.2 se actualiza automáticamente con estos datos.`}
      </p>

      <section
        className="standard-412-participants"
        aria-labelledby="standard-412-participants-title"
      >
        <div className="form-section-heading">
          <h4 id="standard-412-participants-title">
            Participantes en la identificación de peligros
          </h4>
          <p>
            Integrantes de los comités conformados y responsable vigente del
            SG-SST que evidencian la participación de todos los niveles.
          </p>
        </div>
        {participants.length === 0 ? (
          <Alert tone="warning">
            Aún no hay participantes detectados. Conforma los comités en{' '}
            <Link to="/app/comites">Comités</Link> o designa el responsable SST
            en{' '}
            <Link to={`/app/sst?seccion=estandares&estandar=1.1.1&tab=registro&year=${props.workspace.year}`}>
              1.1.1
            </Link>
            .
          </Alert>
        ) : (
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Participante</th>
                  <th>Fuente de participación</th>
                  <th>Rol o cargo</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((participant) => (
                  <tr key={participant.key}>
                    <td>
                      <div className="table-primary">{participant.name}</div>
                    </td>
                    <td>
                      <div className="row-actions">
                        {participant.sources.map((source) => (
                          <span key={source} className="badge badge--sst">
                            {source}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      {participant.details.length > 0
                        ? participant.details.join(' · ')
                        : 'Participante registrado'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {areas.length > 0 && (
        <div className="standard-412-areas">
          <span className="stat-label">Áreas cubiertas en la identificación</span>
          <div className="row-actions">
            {areas.map((area) => (
              <span key={area} className="badge badge--none">
                {area}
              </span>
            ))}
          </div>
        </div>
      )}

      <Alert tone={riskCount > 0 && participants.length > 0 ? 'success' : 'info'}>
        {findings}
      </Alert>
    </section>
  );
}

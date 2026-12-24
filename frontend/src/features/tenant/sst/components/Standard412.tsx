import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetCommitteesQuery,
  useGetRiskMatrixQuery,
  useGetSstResponsibilitiesQuery,
} from '../../../api/tenantApi';
import { TenantRisksPage } from '../../TenantRisksPage';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';

/**
 * 4.1.2 ya no guarda una copia de la matriz. Usa la misma pantalla y los
 * mismos registros de la matriz GTC 45; el registro del estándar se mantiene
 * sincronizado desde el backend con conteos y participantes.
 */
export function Standard412(props: StandardComponentProps) {
  const { data: riskMatrix } = useGetRiskMatrixQuery();
  const { data: committees } = useGetCommitteesQuery({
    year: props.workspace.year,
  });
  const { data: responsible } = useGetSstResponsibilitiesQuery({
    audience: 'sst_responsible',
  });

  const participants = useMemo(() => {
    const names = new Set<string>();
    for (const committee of committees?.items ?? []) {
      for (const member of committee.members) names.add(member.employee_name);
    }
    for (const item of responsible?.items ?? []) {
      if (item.status !== 'active') continue;
      names.add(item.employee_name ?? item.user_name ?? item.position_name ?? '');
    }
    names.delete('');
    return [...names];
  }, [committees?.items, responsible?.items]);

  const riskCount = riskMatrix?.summary.total ?? 0;
  const controlCount =
    riskMatrix?.assessments.reduce(
      (total, assessment) => total + assessment.control_count,
      0,
    ) ?? 0;

  return (
    <div className="standard-risk-live">
      <Alert tone="info" title="Una sola matriz GTC 45">
        Esta es la misma matriz operativa de riesgos. Los peligros que crees o
        edites aquí se guardan en la única matriz GTC 45 y se actualizan solos.
        No hay copia ni botón de recarga. Las fechas, participantes, áreas
        cubiertas y hallazgos se completan automáticamente desde la matriz y los
        comités.{' '}
        <Link to="/app/sst/riesgos">Abrir matriz GTC 45</Link>.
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
        <article className="standard-risk-live__participants">
          <span>Participación detectada</span>
          <strong>{participants.length}</strong>
          <p>
            {participants.length > 0
              ? participants.join(' · ')
              : 'Aún no hay integrantes de comités ni responsable SST registrados.'}
          </p>
        </article>
      </div>

      <p className="table-secondary standard-risk-live__hint">
        La participación se toma de los comités y del responsable SST. Si falta
        alguien, se agrega en{' '}
        <Link to="/app/comites">Comités</Link> o en{' '}
        <Link to="/app/sst/direccion/rendicion">Rendición de cuentas</Link>. El
        registro del estándar 4.1.2 se actualiza automáticamente con estos
        datos.
      </p>

      <TenantRisksPage embedded />

      <StandardSupportPanels
        workspace={props.workspace}
        canManage={props.canManage}
        onChanged={props.onChanged}
      />
    </div>
  );
}

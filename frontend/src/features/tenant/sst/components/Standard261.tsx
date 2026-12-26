import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetSstAccountabilityQuery,
  useGetSstResponsibilitiesQuery,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { StandardMatrixRecord } from '../StandardMatrixRecord';
import { getStandardMatrixTemplate } from '../standardMatrixTemplates';
import { formatRatePer100k } from '../indicatorData';
import { newMatrixRowId } from '../matrices/matrixUtils';
import { SstAccountabilityDashboard } from '../SstAccountabilityDashboard';
import type { StandardComponentProps } from '../standardComponentTypes';

const template = getStandardMatrixTemplate('2.6.1');

const RATING_LABELS: Record<string, string> = {
  critico: 'Crítico',
  moderadamente_aceptable: 'Moderadamente aceptable',
  aceptable: 'Aceptable',
};

const TODAY_ISO = new Date().toISOString().slice(0, 10);

function money(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

export function Standard261(props: StandardComponentProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: accountability } = useGetSstAccountabilityQuery(
    { year: props.workspace.year },
    { refetchOnMountOrArgChange: true },
  );
  const { data: responsible, isLoading: loadingResponsible } =
    useGetSstResponsibilitiesQuery({
      audience: 'sst_responsible',
    });

  const seedRows = useMemo<SstMatrixRow[]>(() => {
    if (!accountability || loadingResponsible) return [];
    const activeResponsible = responsible?.items.find(
      (item) => item.status === 'active',
    );
    const responsibleName =
      activeResponsible?.employee_name ??
      activeResponsible?.user_name ??
      activeResponsible?.position_name ??
      'Responsable SST';
    const compliance = accountability.compliance;
    const indicators = accountability.indicators;
    const budget = accountability.budget;
    const cases = accountability.cases;
    const training = accountability.training;
    const results = [
      compliance
        ? `Cumplimiento del PHVA: ${compliance.compliance_pct.toFixed(1)} % (${
            RATING_LABELS[compliance.rating ?? ''] ??
            compliance.rating ??
            'Sin calificación'
          }). ${compliance.compliant} de ${compliance.total} estándares cumplen; ${compliance.partial} parciales, ${compliance.non_compliant} no cumplen y ${compliance.pending} pendientes.`
        : 'Sin autoevaluación del año.',
      `Indicadores: frecuencia ${indicators.frequency.toFixed(2)} %, severidad ${indicators.severity.toFixed(2)} %, mortalidad ${indicators.mortality.toFixed(2)} %, prevalencia de EL ${formatRatePer100k(indicators.prevalence)} trabajadores, incidencia de EL ${formatRatePer100k(indicators.incidence)} trabajadores y ausentismo por causa médica ${
        indicators.scheduled_days > 0
          ? `${indicators.absence_rate.toFixed(2)} %`
          : 'sin días programados para calcular'
      }.`,
      `AT: ${indicators.at_count} (${indicators.fatal_at_count} mortales), días perdidos: ${indicators.lost_days}. EL nuevas: ${indicators.new_el_count}; prevalentes: ${indicators.prevalent_el_count}. Incapacidades: ${indicators.incapacity_days} día(s) (${indicators.common_incapacity_days} comunes y ${indicators.work_incapacity_days} laborales); ${indicators.pending_incapacities} pendiente(s) por revisar.`,
      `Capacitaciones ejecutadas: ${training.executed} de ${training.total} (${training.source}). EPP: ${accountability.epp.deliveries} entrega(s) y ${accountability.epp.items} ítem(s). Casos por áreas: ${cases.open} abierto(s) de ${cases.total}; ${cases.closed} cerrado(s).`,
      budget
        ? `Presupuesto SST: ${money(budget.executed_total)} ejecutados de ${money(
            budget.approved_total,
          )} aprobados (${budget.execution_pct.toFixed(1)} %); saldo ${money(
            budget.remaining_total,
          )} y proyección próximo año ${money(budget.next_year_projection)}.`
        : 'Presupuesto SST: sin registro del estándar 1.1.3 para el año.',
    ].join('\n');
    const decisions = [
      compliance && (compliance.pending > 0 || compliance.partial > 0)
        ? `Aprobar el plan de mejoramiento y asignar responsables y recursos para ${compliance.pending} estándar(es) pendiente(s) y ${compliance.partial} parcial(es).`
        : 'Mantener los controles y el seguimiento mensual de los estándares.',
      cases.open > 0
        ? `Asignar seguimiento a los ${cases.open} caso(s) abierto(s) por área y exigir fecha de solución en la próxima reunión.`
        : 'Mantener el canal de casos por áreas y revisar los cierres con el COPASST.',
      accountability.hygiene.critical_alerts > 0
        ? `Priorizar el cierre de ${accountability.hygiene.critical_alerts} alerta(s) crítica(s) de higiene ocupacional.`
        : 'Sostener las mediciones de higiene y la vigilancia de la salud.',
      indicators.pending_incapacities > 0
        ? `Revisar ${indicators.pending_incapacities} incapacidad(es) pendiente(s) y conciliar con nómina y la ARL.`
        : 'Mantener conciliadas las incapacidades con nómina y la ARL.',
    ].join(' ');

    return [
      {
        id: newMatrixRowId(),
        source_ref: `accountability:${accountability.year}`,
        cells: {
          report_date: TODAY_ISO,
          audience:
            'Alta dirección, COPASST, Comité de Convivencia y trabajadores',
          results,
          decisions,
          responsible: responsibleName,
          evidence:
            'Tablero consolidado de rendición de cuentas 2.6.1, acta de reunión y soportes de los módulos del SG-SST',
        },
      },
    ];
  }, [
    accountability,
    loadingResponsible,
    responsible?.items,
  ]);

  if (!template) return null;

  const headerContent = (
    <div className="standard-source-panel">
      <Alert tone="info" title="Acta de rendición de cuentas">
        El tablero de arriba consolida los resultados del SG-SST y es la fuente
        principal para rendir cuentas. Esta matriz conserva el acta formal con
        la audiencia, los resultados presentados, las decisiones y los
        responsables. Revisa el texto propuesto, ajusta los compromisos y
        guarda la fila. Los casos por áreas se consultan en la bandeja de casos.
      </Alert>
    </div>
  );

  return (
    <>
      <SstAccountabilityDashboard
        year={props.workspace.year}
        onYearChange={(year) => {
          const params = new URLSearchParams(location.search);
          params.set('year', String(year));
          navigate(
            `${location.pathname}?${params.toString()}${location.hash}`,
            { replace: true },
          );
        }}
      />
      <StandardMatrixRecord
        {...props}
        template={template}
        headerContent={headerContent}
        seedRows={seedRows}
        seedLabel="el consolidado del SG-SST"
      />
    </>
  );
}

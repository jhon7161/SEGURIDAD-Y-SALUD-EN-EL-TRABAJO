import { notifyAction } from '../../../lib/confirm';
import { FullScreenView } from '../../../components/FullScreenView';
import type {
  SstSelfAssessmentItem,
  SstSelfAssessmentResponse,
} from '../../api/tenantApi';
import { OFFICIAL_STANDARDS_CATALOG } from './standardOfficialCatalog';

interface OfficialFormProps {
  open: boolean;
  onClose: () => void;
  data: SstSelfAssessmentResponse;
}

const GROUP_META: Record<
  string,
  { cycle: string; group: string; subgroup: string; order: number }
> = {
  '1.1': {
    cycle: 'I. Planear',
    group: 'Recursos (10%)',
    subgroup:
      'Recursos financieros, técnicos, humanos y de otra índole (4%)',
    order: 10,
  },
  '1.2': {
    cycle: 'I. Planear',
    group: 'Capacitación (6%)',
    subgroup: 'Capacitación en el SG-SST (6%)',
    order: 20,
  },
  '2.1': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Política de SST (1%)',
    order: 30,
  },
  '2.2': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Objetivos del SG-SST (1%)',
    order: 40,
  },
  '2.3': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Evaluación inicial del SG-SST (1%)',
    order: 50,
  },
  '2.4': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Plan Anual de Trabajo (2%)',
    order: 60,
  },
  '2.5': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Conservación de la documentación (2%)',
    order: 70,
  },
  '2.6': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Rendición de cuentas (1%)',
    order: 80,
  },
  '2.7': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Normatividad nacional vigente (2%)',
    order: 90,
  },
  '2.8': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Comunicación (1%)',
    order: 100,
  },
  '2.9': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Adquisiciones (1%)',
    order: 110,
  },
  '2.10': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Contratación (2%)',
    order: 120,
  },
  '2.11': {
    cycle: 'I. Planear',
    group: 'Gestión integral del SG-SST (15%)',
    subgroup: 'Gestión del cambio (1%)',
    order: 130,
  },
  '3.1': {
    cycle: 'II. Hacer',
    group: 'Gestión de la salud (20%)',
    subgroup: 'Condiciones de salud en el trabajo (9%)',
    order: 140,
  },
  '3.2': {
    cycle: 'II. Hacer',
    group: 'Gestión de la salud (20%)',
    subgroup:
      'Registro, reporte e investigación de AT/EL (5%)',
    order: 150,
  },
  '3.3': {
    cycle: 'II. Hacer',
    group: 'Gestión de la salud (20%)',
    subgroup: 'Vigilancia de las condiciones de salud (6%)',
    order: 160,
  },
  '4.1': {
    cycle: 'II. Hacer',
    group: 'Gestión de peligros y riesgos (30%)',
    subgroup:
      'Identificación de peligros, evaluación y valoración (15%)',
    order: 170,
  },
  '4.2': {
    cycle: 'II. Hacer',
    group: 'Gestión de peligros y riesgos (30%)',
    subgroup: 'Medidas de prevención y control (15%)',
    order: 180,
  },
  '5.1': {
    cycle: 'II. Hacer',
    group: 'Gestión de amenazas (10%)',
    subgroup:
      'Plan de prevención, preparación y respuesta ante emergencias (10%)',
    order: 190,
  },
  '6.1': {
    cycle: 'III. Verificar',
    group: 'Verificación del SG-SST (5%)',
    subgroup: 'Gestión y resultados del SG-SST (5%)',
    order: 200,
  },
  '7.1': {
    cycle: 'IV. Actuar',
    group: 'Mejoramiento (10%)',
    subgroup: 'Acciones preventivas y correctivas (10%)',
    order: 210,
  },
};

interface OfficialStandardsGroup {
  key: string;
  meta: (typeof GROUP_META)[string];
  rows: Array<{
    code: string;
    title: string;
    weight: number;
    score: number;
    statusLabel: string;
    applicable: boolean;
  }>;
  weight: number;
  earned: number;
}

function officialRating(item: SstSelfAssessmentItem): string {
  if (item.status === 'compliant') return 'Cumple totalmente';
  if (item.status === 'not_applicable') return 'No aplica';
  return 'No cumple';
}

function article28(rating: string) {
  if (rating === 'critico') {
    return {
      label: 'Crítico',
      action:
        'Realizar y tener a disposición del Ministerio del Trabajo un Plan de Mejoramiento de inmediato. Enviar a la ARL un reporte de avances en máximo 3 meses. Seguimiento anual y plan de visita del Ministerio.',
      months: 3,
    };
  }
  if (rating === 'moderadamente_aceptable') {
    return {
      label: 'Moderadamente aceptable',
      action:
        'Realizar y tener a disposición del Ministerio del Trabajo un Plan de Mejoramiento. Enviar a la ARL un reporte de avances en máximo 6 meses. Plan de visita del Ministerio.',
      months: 6,
    };
  }
  return {
    label: 'Aceptable',
    action:
      'Mantener la calificación y las evidencias a disposición del Ministerio del Trabajo. Incluir en el Plan Anual de Trabajo las mejoras detectadas.',
    months: null as number | null,
  };
}

function formatPct(value: number): string {
  return `${Number(value).toFixed(2)}%`;
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(
    value,
  );
}

const NOW = new Date();

export function SelfAssessmentOfficialForm({
  open,
  onClose,
  data,
}: OfficialFormProps) {
  const { assessment, items } = data;
  const rating = assessment.rating ?? 'critico';
  const article = article28(rating);
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  const earned = items.reduce((sum, item) => sum + item.score, 0);
  const baseDate = assessment.finalized_at
    ? new Date(assessment.finalized_at)
    : NOW;
  const deadline =
    article.months != null ? addMonths(baseDate, article.months) : null;

  const groups = (() => {
    const itemByCode = new Map(items.map((item) => [item.code, item]));
    const inPlan = (standard: (typeof OFFICIAL_STANDARDS_CATALOG)[number]) => {
      if (assessment.standard_set === 'large_60') return standard.large;
      if (assessment.standard_set === 'medium_21') return standard.medium;
      if (assessment.standard_set === 'small_7') return standard.small;
      return true;
    };
    const map = new Map<string, OfficialStandardsGroup>();
    for (const standard of OFFICIAL_STANDARDS_CATALOG) {
      const meta = GROUP_META[standard.groupKey] ?? {
        cycle: 'Sin ciclo',
        group: 'Sin grupo',
        subgroup: 'Sin subgrupo',
        order: 999,
      };
      const item = itemByCode.get(standard.code);
      const applicable = inPlan(standard);
      const weight = item?.weight ?? standard.weight;
      const score = applicable ? (item?.score ?? 0) : 0;
      const existing = map.get(standard.groupKey) ?? {
        key: standard.groupKey,
        meta,
        rows: [],
        weight: 0,
        earned: 0,
      };
      existing.rows.push({
        code: standard.code,
        title: item?.title ?? standard.title,
        weight,
        score,
        statusLabel: applicable
          ? item
            ? officialRating(item)
            : 'Pendiente'
          : 'No aplica',
        applicable,
      });
      if (applicable) {
        existing.weight += weight;
        existing.earned += score;
      }
      map.set(standard.groupKey, existing);
    }
    return [...map.values()].sort(
      (a, b) => a.meta.order - b.meta.order,
    );
  })();

  function handlePrint() {
    const content = document.getElementById('sst-official-form');
    if (!content) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      void notifyAction('Permite las ventanas emergentes para imprimir el formato.');
      return;
    }
    printWindow.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Formato oficial 0312 · ${assessment.year}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #172033; margin: 18mm; font-size: 10px; }
    h1 { font-size: 17px; margin: 0 0 4px; }
    h2 { font-size: 13px; margin: 18px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
    .muted { color: #526173; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #94a3b8; padding: 4px 5px; text-align: left; vertical-align: top; }
    th { background: #e2e8f0; font-size: 9px; text-transform: uppercase; }
    .num { text-align: right; white-space: nowrap; }
    .group { background: #f1f5f9; font-weight: bold; }
    .total { background: #e2e8f0; font-weight: bold; }
    .official-form__group { font-weight: bold; }
    .official-form__subgroup { color: #526173; font-size: 9px; }
    .official-form__row--na td { color: #64748b; background: #f8fafc; }
    .official-form__result,
    .official-form__article28 { border: 1px solid #94a3b8; padding: 8px 10px; margin-top: 12px; }
    .official-form__signatures { margin-top: 28px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
    .official-form__signatures > div { border-top: 1px solid #475569; padding-top: 6px; text-align: center; }
    .official-form__legal { margin-top: 18px; color: #526173; font-size: 9px; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>${content.innerHTML}</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 250);
  }

  return (
    <FullScreenView
      open={open}
      wide
      title="Formato oficial 0312"
      eyebrow={`${assessment.year} · Tabla de valores y calificación`}
      onClose={onClose}
    >
      <div id="sst-official-form" className="official-form">
        <h1>Estándares mínimos del SG-SST</h1>
        <p className="official-form__subtitle">
          Tabla de valores y calificación · Resolución 0312 de 2019 · Año{' '}
          {assessment.year}
        </p>
        <p className="official-form__meta">
          Riesgo {assessment.risk_level} · {assessment.worker_count}{' '}
          {assessment.worker_count === 1 ? 'trabajador' : 'trabajadores'} ·{' '}
          {assessment.standard_set === 'large_60'
            ? '60 estándares'
            : assessment.standard_set === 'medium_21'
              ? '21 estándares'
              : '7 estándares'}{' '}
          · {assessment.compliance_pct.toFixed(2)}% · {article.label}
        </p>
        <p className="official-form__legal">
          Pesos normalizados sobre los estándares aplicables al plan (
          {items.length} de 60). El puntaje se calcula sobre el peso total
          aplicable de {totalWeight.toFixed(2)} puntos.
        </p>

        <table className="official-form__table">
          <thead>
            <tr>
              <th>Ciclo</th>
              <th>Grupo / subgrupo</th>
              <th>Estándar / ítem</th>
              <th className="num">Valor del ítem</th>
              <th className="num">Peso en el plan</th>
              <th className="num">Puntaje posible</th>
              <th>Calificación</th>
              <th className="num">Puntaje obtenido</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <FragmentGroup key={group.key} group={group} totalWeight={totalWeight} />
            ))}
            <tr className="total">
              <td colSpan={3}>TOTALES</td>
              <td className="num">100.00</td>
              <td className="num">100%</td>
              <td className="num">{totalWeight.toFixed(2)}</td>
              <td>{article.label}</td>
              <td className="num">{earned.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>

        <div className="official-form__result">
          <strong>Resultado: {assessment.compliance_pct.toFixed(2)}%</strong> ·{' '}
          {article.label}
          {deadline && (
            <>
              {' '}
              · Reporte de avances a la ARL: <strong>{formatDate(deadline)}</strong>
            </>
          )}
        </div>

        <div className="official-form__article28">
          <h2>Artículo 28 · Planes de mejoramiento</h2>
          <p>{article.action}</p>
        </div>

        <div className="official-form__signatures">
          <div>
            <div className="official-form__line" />
            <span>Firma del empleador o contratante</span>
          </div>
          <div>
            <div className="official-form__line" />
            <span>Firma del responsable de la ejecución del SG-SST</span>
          </div>
        </div>

        <p className="official-form__legal">
          El presente formulario es documento público. La información aquí
          consignada debe ser veraz. La inclusión de manifestaciones falsas
          estará sujeta a las sanciones contempladas en la Ley 599 de 2000,
          Código Penal Colombiano (artículos 287, 288, 291, 294).
        </p>
      </div>

      <div className="row-actions" style={{ marginTop: 12 }}>
        <button type="button" className="button button--ghost" onClick={onClose}>
          Cerrar
        </button>
        <button
          type="button"
          className="button button--primary"
          onClick={handlePrint}
        >
          Imprimir / guardar PDF
        </button>
      </div>
    </FullScreenView>
  );
}

function FragmentGroup({
  group,
  totalWeight,
}: {
  group: OfficialStandardsGroup;
  totalWeight: number;
}) {
  const pct = totalWeight > 0 ? (group.weight / totalWeight) * 100 : 0;
  return (
    <>
      {group.rows.map((row, index) => (
        <tr
          key={row.code}
          className={row.applicable ? undefined : 'official-form__row--na'}
        >
          {index === 0 && (
            <>
              <td rowSpan={group.rows.length}>{group.meta.cycle}</td>
              <td rowSpan={group.rows.length}>
                <div className="official-form__group">{group.meta.group}</div>
                <div className="official-form__subgroup">
                  {group.meta.subgroup}
                </div>
                <div className="official-form__group-weight">
                  {formatPct(pct)}
                </div>
              </td>
            </>
          )}
          <td>
            <strong>{row.code}</strong> {row.title}
          </td>
          <td className="num">{row.weight.toFixed(2)}</td>
          {index === 0 && (
            <>
              <td className="num" rowSpan={group.rows.length}>
                {formatPct(pct)}
              </td>
              <td className="num" rowSpan={group.rows.length}>
                {group.weight.toFixed(2)}
              </td>
            </>
          )}
          <td>{row.statusLabel}</td>
          <td className="num">{row.score.toFixed(2)}</td>
        </tr>
      ))}
    </>
  );
}

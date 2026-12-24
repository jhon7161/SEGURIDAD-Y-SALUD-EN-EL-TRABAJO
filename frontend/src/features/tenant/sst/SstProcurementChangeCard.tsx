import { Link } from 'react-router-dom';
import type { SstSelfAssessmentItem } from '../../api/tenantApi';
import { SstPinButton } from './SstPinnedStandards';

const STANDARD_CODES = ['2.9.1', '2.10.1', '2.11.1'] as const;

const FALLBACK_TITLES: Record<string, string> = {
  '2.9.1': 'Identificación y evaluación para adquisición de bienes y servicios',
  '2.10.1': 'Evaluación y selección de proveedores y contratistas',
  '2.11.1': 'Gestión del cambio',
};

const STATUS_LABELS: Record<string, string> = {
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  pending: 'Pendiente',
  not_applicable: 'No aplica',
};

const STATUS_CLASSES: Record<string, string> = {
  compliant: 'badge badge--self-compliant',
  partial: 'badge badge--self-partial',
  non_compliant: 'badge badge--self-non-compliant',
  pending: 'badge badge--pending',
  not_applicable: 'badge badge--none',
};

function sourceLabel(item: SstSelfAssessmentItem | null): string {
  if (!item) return 'Sin evaluar';
  if (item.manual_override) return 'Evaluado manualmente · ajustado';
  if (item.source === 'auto') return 'Calculado con datos';
  return 'Evaluado manualmente';
}

interface SstProcurementChangeCardProps {
  items: SstSelfAssessmentItem[];
  year: number;
}

export function SstProcurementChangeCard({
  items,
  year,
}: SstProcurementChangeCardProps) {
  const byCode = new Map(items.map((item) => [item.code, item]));
  const compliantCount = STANDARD_CODES.filter(
    (code) => byCode.get(code)?.status === 'compliant',
  ).length;

  return (
    <section
      className="sst-procurement-card"
      aria-labelledby="sst-procurement-title"
    >
      <div className="sst-hub-card__head">
        <span className="sst-hub-card__icon" aria-hidden="true">
          🧾
        </span>
        <span className="sst-hub-card__status">
          {compliantCount}/3 al día
        </span>
      </div>
      <h3 id="sst-procurement-title">
        Compras, proveedores y gestión del cambio
      </h3>
      <p>
        Identificación y evaluación de compras, selección de proveedores y
        control de cambios con impacto en SST.
      </p>

      <ul className="sst-procurement-list">
        {STANDARD_CODES.map((code) => {
          const item = byCode.get(code) ?? null;
          const status = item?.status ?? 'pending';
          return (
            <li key={code}>
              <div className="sst-procurement-row">
                <div className="sst-procurement-main">
                  <strong>{code}</strong>
                  <span>{item?.title ?? FALLBACK_TITLES[code]}</span>
                  <small>
                    {sourceLabel(item)}
                    {item ? ` · ${item.score} punto(s)` : ''}
                  </small>
                </div>
                <span className={STATUS_CLASSES[status] ?? 'badge badge--none'}>
                  {STATUS_LABELS[status] ?? status}
                </span>
                <div className="sst-procurement-actions">
                  <Link
                    to={`/app/sst?seccion=estandares&estandar=${code}&year=${year}&tab=registro`}
                    className="button button--ghost button--small"
                  >
                    Abrir estándar
                  </Link>
                  <SstPinButton code={code} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

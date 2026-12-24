import { Link } from 'react-router-dom';
import { SST_INDICATOR_FAMILIES } from './indicatorFamilies';

export function SstIndicatorFamilyCards() {
  return (
    <div className="indicator-family-grid">
      {SST_INDICATOR_FAMILIES.map((family) => (
        <Link
          key={family.id}
          to={family.href}
          className="stat-card indicator-family-card"
        >
          <span className="indicator-family-card__label">{family.label}</span>
          <strong className="indicator-family-card__count">
            {family.count}
          </strong>
          <span className="indicator-family-card__definition">
            {family.definition}
          </span>
          <span className="indicator-family-card__cta">
            Ver detalle <span aria-hidden="true">→</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

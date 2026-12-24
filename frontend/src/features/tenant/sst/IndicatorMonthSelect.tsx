import { useState } from 'react';
import {
  INDICATOR_ALL_YEAR_VALUE,
  INDICATOR_MONTH_OPTIONS,
  indicatorMonthParamValue,
  type IndicatorMonthSelection,
} from './indicatorPeriods';

export function IndicatorMonthSelect({
  year,
  month,
  onChange,
  label = 'Mes',
  ariaLabel = 'Mes de los indicadores',
  variant = 'inline',
  title = 'Filtra los indicadores con periodicidad mensual. «Todo el año» muestra el resultado anual.',
}: {
  year: number;
  month: IndicatorMonthSelection;
  onChange: (value: string) => void;
  label?: string;
  ariaLabel?: string;
  variant?: 'inline' | 'field';
  title?: string;
}) {
  const [current] = useState(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: String(now.getMonth() + 1).padStart(2, '0'),
    };
  });

  const select = (
    <select
      className={variant === 'inline' ? 'input input--compact' : 'input'}
      aria-label={ariaLabel}
      value={indicatorMonthParamValue(month)}
      title={title}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value={INDICATOR_ALL_YEAR_VALUE}>Todo el año</option>
      {INDICATOR_MONTH_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
          {year === current.year && option.value === current.month
            ? ' (mes actual)'
            : ''}
        </option>
      ))}
    </select>
  );

  if (variant === 'field') {
    return (
      <label className="field sst-indicator-month-field">
        <span>{label}</span>
        {select}
      </label>
    );
  }

  return (
    <label className="sst-dashboard-year sst-dashboard-month">
      <span>{label}</span>
      {select}
    </label>
  );
}

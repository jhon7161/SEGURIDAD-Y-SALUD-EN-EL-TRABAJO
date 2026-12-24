import type { ReactNode } from 'react';
import { formatNumber } from './utils';

export interface ChartSeries {
  label: string;
  color: string;
  values: Array<number | null>;
}

export interface ChartLimit {
  value: number;
  label: string;
  color?: string;
}

interface HygieneLineChartProps {
  title: string;
  subtitle?: string;
  labels: string[];
  series: ChartSeries[];
  unit: string;
  limits?: ChartLimit[];
  height?: number;
  onOpen?: () => void;
  openLabel?: string;
  summary?: ReactNode;
}

const WIDTH = 640;

export function HygieneLineChart({
  title,
  subtitle,
  labels,
  series,
  unit,
  limits = [],
  height = 230,
  onOpen,
  openLabel = 'Ver detalle',
  summary,
}: HygieneLineChartProps) {
  const padding = { left: 48, right: 16, top: 12, bottom: 30 };
  const innerWidth = WIDTH - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const numbers = [
    ...series.flatMap((item) =>
      item.values.filter((value): value is number => value !== null),
    ),
    ...limits.map((limit) => limit.value),
  ];

  const hasData = series.some((item) =>
    item.values.some((value) => value !== null),
  );

  let min = numbers.length ? Math.min(...numbers) : 0;
  let max = numbers.length ? Math.max(...numbers) : 1;
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const rangePadding = (max - min) * 0.1;
  min = Math.max(0, min - rangePadding);
  max += rangePadding;

  const x = (index: number) =>
    padding.left +
    (labels.length <= 1 ? innerWidth / 2 : (index / (labels.length - 1)) * innerWidth);

  const y = (value: number) =>
    padding.top + innerHeight - ((value - min) / (max - min)) * innerHeight;

  const ticks = Array.from({ length: 5 }, (_, index) => {
    const value = min + ((max - min) * index) / 4;
    return {
      value,
      y: y(value),
    };
  }).reverse();

  return (
    <div className="panel" style={{ padding: 16 }}>
      <div className="hygiene-chart__head">
        <div>
          <h3 className="hygiene-chart__title">{title}</h3>
          {subtitle && <p className="hygiene-chart__subtitle">{subtitle}</p>}
        </div>
        {onOpen && (
          <span className="hygiene-chart__open">
            {openLabel} <span aria-hidden="true">↗</span>
          </span>
        )}
      </div>
      {summary && <div className="hygiene-chart__summary">{summary}</div>}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 8,
          fontSize: 12,
        }}
      >
        {series.map((item) => (
          <span key={item.label} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            <span
              style={{
                width: 10,
                height: 3,
                borderRadius: 2,
                background: item.color,
                display: 'inline-block',
              }}
            />
            {item.label}
          </span>
        ))}
        {limits.map((limit) => (
          <span
            key={limit.label}
            style={{ display: 'inline-flex', gap: 6, alignItems: 'center', opacity: 0.8 }}
          >
            <span
              style={{
                width: 10,
                height: 0,
                borderTop: `2px dashed ${limit.color ?? '#fb7185'}`,
                display: 'inline-block',
              }}
            />
            {limit.label}
          </span>
        ))}
      </div>
      {hasData ? (
        <svg
          viewBox={`0 0 ${WIDTH} ${height}`}
          width="100%"
          height={height}
          role="img"
          aria-label={title}
        >
          {ticks.map((tick) => (
            <g key={tick.y}>
              <line
                x1={padding.left}
                x2={WIDTH - padding.right}
                y1={tick.y}
                y2={tick.y}
                stroke="var(--line)"
              />
              <text
                x={padding.left - 8}
                y={tick.y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--muted-2)"
              >
                {formatNumber(Number(tick.value.toFixed(2)))}
              </text>
            </g>
          ))}

          {limits.map((limit) => (
            <g key={`${limit.label}-${limit.value}`}>
              <line
                x1={padding.left}
                x2={WIDTH - padding.right}
                y1={y(limit.value)}
                y2={y(limit.value)}
                stroke={limit.color ?? '#fb7185'}
                strokeDasharray="4 4"
                strokeWidth="1.5"
                opacity="0.8"
              />
              <text
                x={WIDTH - padding.right}
                y={y(limit.value) - 5}
                textAnchor="end"
                fontSize="11"
                fill={limit.color ?? '#fb7185'}
              >
                {limit.label}
              </text>
            </g>
          ))}

          {labels.map((label, index) => (
            <text
              key={label}
              x={x(index)}
              y={height - 8}
              textAnchor="middle"
              fontSize="11"
              fill="var(--muted-2)"
            >
              {label}
            </text>
          ))}

          {series.map((item) => {
            const points = item.values
              .map((value, index) =>
                value === null ? null : `${x(index)},${y(value)}`,
              )
              .filter(Boolean)
              .join(' ');
            return (
              <g key={item.label}>
                {points && (
                  <polyline
                    points={points}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {item.values.map((value, index) =>
                  value === null ? null : (
                    <circle
                      key={`${item.label}-${index}`}
                      cx={x(index)}
                      cy={y(value)}
                      r="3.5"
                      fill={item.color}
                    />
                  ),
                )}
              </g>
            );
          })}
        </svg>
      ) : (
        <p className="table-secondary" style={{ padding: '32px 0', textAlign: 'center' }}>
          Sin datos para el periodo seleccionado.
        </p>
      )}
      <div className="table-secondary" style={{ marginTop: 4, fontSize: 11 }}>
        Unidad: {unit}
      </div>
    </div>
  );
}

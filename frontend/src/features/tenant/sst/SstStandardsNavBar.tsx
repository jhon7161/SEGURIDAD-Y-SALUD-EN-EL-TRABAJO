import type { RefObject } from 'react';
import type { SstSelfAssessmentItemStatus } from '../../api/tenantApi';
import {
  COMPONENT_PROGRESS_LABELS,
  type SstComponentProgress,
  type SstComponentProgressStatus,
} from './sstComponentProgress';
import type { SstComponentId } from './sstComponentsCatalog';

const STANDARD_STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  pending: 'Pendiente',
  not_applicable: 'No aplica',
};

/** Etiquetas breves y legibles para los chips de la botonera. */
const COMPONENT_NAV_LABELS: Record<string, string> = {
  '01': 'Direccionamiento',
  '02': 'Planificación legal',
  '03': 'Capacitación',
  '04': 'Participación',
  '05': 'Salud y vigilancia',
  '06': 'Peligros y riesgos',
  '07': 'Accidentes y enfermedades',
  '08': 'Emergencias',
  '09': 'Contratistas y compras',
  '10': 'Evaluación y mejora',
};

function formatPct(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

function shortStandardTitle(title: string): string {
  return title.length > 38 ? `${title.slice(0, 36).trimEnd()}…` : title;
}

export interface SstStandardsNavBarProps {
  year: number;
  yearOptions: number[];
  onYearChange: (year: number) => void;
  components: SstComponentProgress[];
  activeComponent: SstComponentProgress | null;
  standardCode: string | null;
  navRef?: RefObject<HTMLElement | null>;
  onBackToMap: () => void;
  onSelectComponent: (id: SstComponentId | null) => void;
  onSelectStandard: (code: string) => void;
}

export function SstStandardsNavBar({
  year,
  yearOptions,
  onYearChange,
  components,
  activeComponent,
  standardCode,
  navRef,
  onBackToMap,
  onSelectComponent,
  onSelectStandard,
}: SstStandardsNavBarProps) {
  const statusByCode = new Map<string, SstSelfAssessmentItemStatus>();
  if (activeComponent) {
    for (const item of activeComponent.items) {
      statusByCode.set(item.code, item.status);
    }
  }
  const componentStandards = activeComponent
    ? activeComponent.definition.standards
        .filter((code) => statusByCode.has(code))
        .map((code) => {
          const item = activeComponent.items.find((entry) => entry.code === code);
          return {
            code,
            title: item?.title ?? code,
            status: statusByCode.get(code)!,
          };
        })
    : [];
  const currentIndex = standardCode
    ? componentStandards.findIndex((entry) => entry.code === standardCode)
    : -1;
  const previous =
    currentIndex > 0 ? componentStandards[currentIndex - 1] : null;
  const next =
    currentIndex >= 0 && currentIndex < componentStandards.length - 1
      ? componentStandards[currentIndex + 1]
      : null;

  function selectComponent(id: SstComponentId | null) {
    onSelectComponent(id);
  }

  return (
    <nav
      ref={navRef}
      className="sst-nav"
      aria-label="Navegación de estándares del SG-SST"
      data-has-standard={standardCode ? 'true' : undefined}
    >
      <div className="sst-nav__primary">
        {standardCode && (
          <button
            type="button"
            className="button button--ghost button--small sst-nav__back"
            onClick={onBackToMap}
          >
            ← Mapa PHVA
          </button>
        )}
        <label className="sst-nav__year">
          <span>Año</span>
          <select
            className="input input--compact"
            aria-label="Año de autoevaluación"
            value={year}
            onChange={(event) => onYearChange(Number(event.target.value))}
          >
            {yearOptions.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>

        <div
          className="sst-nav__components"
          role="group"
          aria-label="Componentes de gestión"
        >
          <button
            type="button"
            className={`sst-nav__component sst-nav__component--all${
              !activeComponent ? ' is-active' : ''
            }`}
            aria-pressed={!activeComponent}
            onClick={() => selectComponent(null)}
            title="Ver todos los estándares por ciclo PHVA"
          >
            Todos
          </button>
          {components.map((entry) => {
            const active = activeComponent?.definition.id === entry.definition.id;
            return (
              <button
                key={entry.definition.id}
                type="button"
                className={`sst-nav__component sst-nav__component--${entry.status}${
                  active ? ' is-active' : ''
                }`}
                aria-pressed={active}
                onClick={() => selectComponent(entry.definition.id)}
                title={`Componente ${entry.definition.id} · ${entry.definition.name} · ${formatPct(entry.compliancePct)}`}
              >
                <span className="sst-nav__component-num">
                  {entry.definition.id}
                </span>
                <span className="sst-nav__component-name">
                  {COMPONENT_NAV_LABELS[entry.definition.id] ??
                    entry.definition.shortName}
                </span>
                <span className="sst-nav__dot" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      {activeComponent && (
        <div className="sst-nav__secondary">
          <div className="sst-nav__component-summary">
            <div className="sst-nav__component-title">
              <span className="sst-nav__component-badge">
                Componente {activeComponent.definition.id}
              </span>
              <strong>{activeComponent.definition.name}</strong>
              <span
                className={`sst-nav__pill sst-nav__pill--${activeComponent.status}`}
              >
                {COMPONENT_PROGRESS_LABELS[
                  activeComponent.status as SstComponentProgressStatus
                ]}
              </span>
              <span className="table-secondary sst-nav__meta">
                {activeComponent.applicableCount} estándar
                {activeComponent.applicableCount === 1 ? '' : 'es'} aplicable
                {activeComponent.applicableCount === 1 ? '' : 's'} ·{' '}
                {formatPct(activeComponent.compliancePct)} de cumplimiento
              </span>
            </div>
            {standardCode && (previous || next) && (
              <div className="row-actions sst-nav__steps">
                {previous ? (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => onSelectStandard(previous.code)}
                    aria-label={`Estándar anterior ${previous.code}`}
                    title={`Anterior: ${previous.code} · ${previous.title}`}
                  >
                    ← {previous.code}
                  </button>
                ) : null}
                {next ? (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => onSelectStandard(next.code)}
                    aria-label={`Estándar siguiente ${next.code}`}
                    title={`Siguiente: ${next.code} · ${next.title}`}
                  >
                    {next.code} →
                  </button>
                ) : null}
              </div>
            )}
          </div>

          {componentStandards.length === 0 ? (
            <p className="table-secondary sst-nav__empty">
              Este componente no tiene estándares aplicables en el plan de la
              empresa para {year}.
            </p>
          ) : (
            <div
              className="sst-nav__standards"
              role="group"
              aria-label={`Estándares del componente ${activeComponent.definition.id}`}
            >
              {componentStandards.map((entry) => {
                const active = entry.code === standardCode;
                return (
                  <button
                    key={entry.code}
                    type="button"
                    className={`sst-nav__standard sst-nav__standard--${entry.status}${
                      active ? ' is-active' : ''
                    }`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onSelectStandard(entry.code)}
                    title={`${entry.code} · ${entry.title} · ${
                      STANDARD_STATUS_LABELS[entry.status]
                    }`}
                  >
                    <span className="sst-nav__dot" aria-hidden="true" />
                    <strong>{entry.code}</strong>
                    <span className="sst-nav__standard-title">
                      {shortStandardTitle(entry.title)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}

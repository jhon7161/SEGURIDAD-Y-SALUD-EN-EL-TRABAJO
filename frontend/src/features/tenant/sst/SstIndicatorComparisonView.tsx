import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FullScreenView } from '../../../components/FullScreenView';
import { SST_INDICATOR_FAMILIES } from './indicatorFamilies';
import {
  SstIndicatorComparisonTable,
  comparisonFamilyLabel,
  comparisonRowsForFamily,
  type IndicatorComparisonFamily,
} from './SstIndicatorComparisonTable';
import { useSstIndicatorFamilies } from './useSstIndicatorFamilies';

export function SstIndicatorComparisonView({
  open,
  year,
  initialFamily = 'resultado',
  onClose,
}: {
  open: boolean;
  year: number;
  initialFamily?: IndicatorComparisonFamily;
  onClose: () => void;
}) {
  const previousYear = year - 1;
  const [family, setFamily] =
    useState<IndicatorComparisonFamily>(initialFamily);
  const current = useSstIndicatorFamilies(year, { enabled: open });
  const previous = useSstIndicatorFamilies(previousYear, {
    enabled: open,
  });
  const currentRows = comparisonRowsForFamily(current, family);
  const previousRows = comparisonRowsForFamily(previous, family);

  return (
    <FullScreenView
      open={open}
      title={`Comparación de indicadores · ${previousYear} vs ${year}`}
      eyebrow="Decreto 1072 de 2015 · Art. 2.2.4.6.16"
      onClose={onClose}
    >
      <div className="sst-indicator-comparison-view">
        <div className="sst-indicator-comparison-view__toolbar">
          <p className="table-secondary">
            El numeral 8 exige hacer seguimiento a los indicadores del año
            inmediatamente anterior y el parágrafo 1 analizar la accidentalidad
            y enfermedad de los dos últimos años. Variación en puntos
            porcentuales (pp); en los resultados oficiales 3.3.1 a 3.3.6 un
            valor menor es mejor. Las fuentes sin información del año anterior
            se muestran como «Sin dato».
          </p>
          <div className="row-actions">
            <Link
              to={`/app/sst?seccion=mediciones&year=${year}`}
              className="button button--primary button--small"
              onClick={onClose}
            >
              Volver a Mediciones
            </Link>
          </div>
        </div>

        <div
          className="sst-dashboard-family-tabs sst-indicator-comparison-view__tabs"
          role="tablist"
          aria-label="Familia de indicadores para comparar"
        >
          {SST_INDICATOR_FAMILIES.map((item) => {
            const active = family === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`sst-comparison-family-${item.id}`}
                aria-selected={active}
                aria-controls="sst-comparison-family-panel"
                className={`sst-dashboard-family-tab${
                  active ? ' is-active' : ''
                }`}
                onClick={() => setFamily(item.id)}
              >
                <span className="sst-dashboard-family-tab__top">
                  <strong>{item.label}</strong>
                  <span className="sst-dashboard-family-tab__count">
                    {item.count}
                  </span>
                </span>
                <small>{item.definition}</small>
              </button>
            );
          })}
        </div>

        <section
          id="sst-comparison-family-panel"
          role="tabpanel"
          aria-labelledby={`sst-comparison-family-${family}`}
          className="sst-indicator-comparison sst-indicator-comparison--fullscreen"
        >
          <div className="sst-indicator-comparison__head">
            <div>
              <strong>
                Comparación {previousYear} vs {year} ·{' '}
                {comparisonFamilyLabel(family)}
              </strong>
              <span className="table-secondary">
                {currentRows.length} indicador(es) de la familia consultada.
              </span>
            </div>
          </div>
          <SstIndicatorComparisonTable
            year={year}
            previousYear={previousYear}
            family={family}
            currentRows={currentRows}
            previousRows={previousRows}
            isLoading={current.isLoading || previous.isLoading}
            isError={previous.isError}
          />
        </section>
      </div>
    </FullScreenView>
  );
}

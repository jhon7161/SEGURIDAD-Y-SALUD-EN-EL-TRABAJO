import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SstIndicatorComparisonView } from '../SstIndicatorComparisonView';

export function InitialEvaluationTwoYearPanel({ year }: { year: number }) {
  const [compareOpen, setCompareOpen] = useState(false);

  return (
    <section
      className="form-section initial-evaluation__two-year"
      aria-labelledby="initial-evaluation-two-year-title"
    >
      <div className="initial-evaluation__two-year-head">
        <div>
          <span className="module-chip">
            Decreto 1072 de 2015 · Art. 2.2.4.6.16
          </span>
          <h4 id="initial-evaluation-two-year-title">
            Resultados de indicadores de los dos últimos años
          </h4>
          <p className="table-secondary">
            El numeral 8 exige registrar y hacer seguimiento a los resultados de
            los indicadores del año inmediatamente anterior; el parágrafo 1
            exige analizar las estadísticas de enfermedad y accidentalidad de
            los dos últimos años para establecer la línea base y evaluar la
            mejora continua. El análisis estadístico de AT/EL está en{' '}
            <Link
              to={`/app/sst?seccion=mediciones&year=${year}#analisis-atel`}
              className="sst-standard-link"
            >
              Indicadores · Análisis estadístico de AT/EL
            </Link>
            . Registra la conclusión de este análisis en los campos de hallazgos
            y plan de acción de la evaluación inicial.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => setCompareOpen(true)}
          >
            Comparar los 2 últimos años
          </button>
        </div>
      </div>

      {compareOpen && (
        <SstIndicatorComparisonView
          open
          year={year}
          initialFamily="resultado"
          onClose={() => setCompareOpen(false)}
        />
      )}
    </section>
  );
}

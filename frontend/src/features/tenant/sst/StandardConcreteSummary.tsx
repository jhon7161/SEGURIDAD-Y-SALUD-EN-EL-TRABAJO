import { STANDARD_GUIDANCE } from './standardGuidance.generated';

/**
 * Franja concreta del estándar: qué pide, evidencia mínima, frecuencia y
 * responsable en una sola lectura. La explicación extensa vive en la pestaña
 * Guía.
 */
export function StandardConcreteSummary({
  code,
  onOpenGuide,
  onOpenEvidence,
  evidenceLabel,
}: {
  code: string;
  onOpenGuide?: () => void;
  onOpenEvidence?: () => void;
  evidenceLabel?: string;
}) {
  const guidance = STANDARD_GUIDANCE.find((item) => item.code === code);
  if (!guidance) return null;
  const evidence =
    guidance.evidence.length > 0
      ? guidance.evidence.slice(0, 2).join(' · ')
      : 'Evidencia definida en la guía del estándar.';
  return (
    <section
      className="standard-concrete"
      aria-label="Requisito concreto del estándar"
    >
      <div className="standard-concrete__item standard-concrete__item--wide">
        <span className="standard-concrete__label">Qué pide</span>
        <p title={guidance.purpose}>{guidance.purpose}</p>
      </div>
      <div className="standard-concrete__item">
        <span className="standard-concrete__label">Evidencia</span>
        <p title={guidance.evidence.join(' · ')}>{evidence}</p>
      </div>
      <div className="standard-concrete__item">
        <span className="standard-concrete__label">Frecuencia</span>
        <p>{guidance.frequency}</p>
      </div>
      <div className="standard-concrete__item">
        <span className="standard-concrete__label">Responsable</span>
        <p>{guidance.responsible}</p>
      </div>
      {(onOpenEvidence || onOpenGuide) && (
        <div className="standard-concrete__actions">
          {onOpenEvidence && (
            <button
              type="button"
              id="standard-evidence-button"
              className="button button--primary button--small"
              onClick={onOpenEvidence}
            >
              {evidenceLabel ?? 'Agregar evidencia del estándar'}
            </button>
          )}
          {onOpenGuide && (
            <button
              type="button"
              className="button button--ghost button--small standard-concrete__guide"
              onClick={onOpenGuide}
            >
              Ver guía completa
            </button>
          )}
        </div>
      )}
    </section>
  );
}

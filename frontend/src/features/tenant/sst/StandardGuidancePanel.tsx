import { STANDARD_GUIDANCE_BY_CODE } from './standardGuidance.generated';

interface StandardGuidancePanelProps {
  code: string;
}

export function StandardGuidancePanel({ code }: StandardGuidancePanelProps) {
  const guidance = STANDARD_GUIDANCE_BY_CODE.get(code);

  if (!guidance) {
    return (
      <section className="form-section standard-panel">
        <div className="form-section-heading">
          <h3>Guía de implementación</h3>
          <p>No hay una guía configurada para este estándar.</p>
        </div>
      </section>
    );
  }

  return (
    <section
      className="form-section standard-panel standard-guidance"
      aria-labelledby="standard-guidance-title"
    >
      <div className="standard-guidance__header">
        <div>
          <span className="eyebrow">Guía práctica</span>
          <h3 id="standard-guidance-title">Cómo implementar este estándar</h3>
          <p>{guidance.purpose}</p>
        </div>
        <div className="standard-guidance__chips">
          <span className="badge badge--sst">
            Responsable: {guidance.responsible}
          </span>
          <span className="badge badge--none">
            Frecuencia: {guidance.frequency}
          </span>
        </div>
      </div>

      <div className="standard-guidance__criteria">
        <span className="stat-label">Criterio de verificación</span>
        <p>{guidance.verificationCriteria}</p>
      </div>

      <div className="standard-guidance__grid">
        <div>
          <h4>Ruta de implementación</h4>
          <ol className="standard-guidance__steps">
            {guidance.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
        <div>
          <h4>Evidencia mínima que debe existir</h4>
          <ul className="standard-guidance__checklist">
            {guidance.evidence.map((item) => (
              <li key={item}>
                <span aria-hidden="true">✓</span> {item}
              </li>
            ))}
          </ul>
          {guidance.requiredFields.length > 0 && (
            <p className="table-secondary">
              Campos obligatorios del componente:{' '}
              {guidance.requiredFields.join(', ')}.
            </p>
          )}
        </div>
      </div>

      <div className="standard-guidance__details">
        <details>
          <summary>Errores frecuentes que deben evitarse</summary>
          <ul>
            {guidance.commonMistakes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
        <details>
          <summary>Preguntas que hará el auditor del Ministerio</summary>
          <ul>
            {guidance.auditQuestions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      </div>

      <p className="standard-guidance__note">
        Esta guía es práctica y debe adaptarse a la actividad económica, el nivel
        de riesgo, el tamaño de la empresa y la normativa vigente. No reemplaza
        la asesoría jurídica ni la evaluación del responsable del SG-SST.
      </p>
    </section>
  );
}

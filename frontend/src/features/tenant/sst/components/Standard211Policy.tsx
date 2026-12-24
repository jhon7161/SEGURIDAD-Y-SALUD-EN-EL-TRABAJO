import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { formatDate, formatDateTime } from '../../../../lib/format';
import {
  useGetSstPolicyAcknowledgementsQuery,
  useGetSstPolicyStateQuery,
  usePublishSstPolicyMutation,
} from '../../../api/tenantApi';
import { StandardFieldInput } from '../StandardFieldInput';
import { StandardRecordMeta } from '../StandardRecordMeta';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import { missingRequiredFields } from '../standardUi';
import { SstPlanningChain } from '../SstPlanningChain';
import {
  matchesMinimumObjective,
  MINIMUM_POLICY_OBJECTIVES,
} from '../planning';
import { useSstPlanningContext } from '../useSstPlanningContext';
import { useStandardRecordForm } from '../useStandardRecordForm';

export function Standard211Policy({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const planning = useSstPlanningContext(workspace.year);
  const objectives = planning.objectives;
  const objectiveCoverage = planning.coverage;
  const { data: policyState, refetch: refetchPolicy } =
    useGetSstPolicyStateQuery();
  const { data: acknowledgements, refetch: refetchAcknowledgements } =
    useGetSstPolicyAcknowledgementsQuery();
  const [publishPolicy] = usePublishSstPolicyMutation();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const fields = workspace.standard.field_schema;
  const canEdit = canManage && workspace.can_edit;
  const missing = missingRequiredFields(fields, form.payload);
  const policy = policyState?.policy;
  const summary = policyState?.summary;

  async function saveDraft() {
    setError(null);
    setNotice(null);
    try {
      await form.saveRecord({
        status: workspace.record?.status === 'complete' ? 'complete' : 'in_progress',
      });
      setNotice('Borrador de la política guardado.');
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  async function publish() {
    setError(null);
    setNotice(null);
    if (missing.length > 0) {
      setError(
        `Completa los campos obligatorios antes de publicar: ${missing.join(', ')}.`,
      );
      return;
    }
    if (!objectiveCoverage.complete) {
      setError(
        'Antes de publicar, carga los tres objetivos mínimos del artículo 2.2.4.6.7 en el estándar 2.2.1 y completa su indicador, meta y responsable.',
      );
      return;
    }
    setPublishing(true);
    try {
      await publishPolicy({
        payload: {
          ...form.payload,
          policy_objectives: objectives.map((objective) => ({
            code: objective.sourceRef || objective.id,
            objective: objective.objective,
            indicator: objective.indicator,
            target: objective.target,
            responsible: objective.responsible,
          })),
        },
        summary: form.summary.trim() || null,
        status: 'complete',
      }).unwrap();
      await Promise.all([refetchPolicy(), refetchAcknowledgements()]);
      onChanged();
      setNotice(
        'Política publicada para divulgación. Los trabajadores verán un aviso destacado durante los próximos 7 días y deberán registrar un nuevo acuse.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    } finally {
      setPublishing(false);
    }
  }

  return (
    <>
      <StandardRecordMeta form={form} canEdit={canEdit} showSummary={false} />

      <section
        className="form-section standard-panel"
        aria-labelledby="standard-211-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-211-title">Política del SG-SST</h3>
          <p>
            Edita la política y publícala para que los trabajadores la lean y
            acepten dentro de la aplicación. El acuse queda registrado con
            usuario y fecha. La política es el marco de los objetivos y del plan
            anual del SG-SST.
          </p>
        </div>

        <SstPlanningChain
          steps={planning.steps}
          warning={planning.warning}
          loading={planning.isLoading}
          compact
        />

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            Necesitas el permiso sst.manage para editar o publicar la política.
          </Alert>
        )}

        <div className="policy-publication">
          <div>
            <span className="stat-label">Estado</span>
            <strong>
              {policy?.published_at ? 'Publicada' : 'Sin publicar'}
            </strong>
            <span className="table-secondary">
              {policy?.published_at
                ? `Versión ${policy.version} · ${formatDateTime(policy.published_at)}`
                : 'Publica la política para habilitar el acuse en la app.'}
            </span>
          </div>
          <div>
            <span className="stat-label">Acuses</span>
            <strong>{summary?.acknowledged ?? 0}</strong>
            <span className="table-secondary">
              de {summary?.eligible ?? 0} trabajadores con cuenta
            </span>
          </div>
          <div>
            <span className="stat-label">Pendientes</span>
            <strong>{summary?.pending ?? 0}</strong>
            <span className="table-secondary">por aceptar</span>
          </div>
          <div>
            <span className="stat-label">Mi acuse</span>
            <strong>
              {policyState?.my_acknowledged_at ? 'Registrado' : 'Pendiente'}
            </strong>
            <span className="table-secondary">
              {policyState?.my_acknowledged_at
                ? formatDateTime(policyState.my_acknowledged_at)
                : 'Aún no has aceptado esta versión.'}
            </span>
          </div>
        </div>

        <div className="row-actions" style={{ marginBottom: 12 }}>
          {canEdit && (
            <>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={publishing || form.saving}
                data-standard-save="primary"
                onClick={() => void saveDraft()}
              >
                {form.saving ? 'Guardando…' : 'Guardar avance'}
              </button>
              <button
                type="button"
                className="button button--primary button--small"
                disabled={publishing || form.saving}
                data-standard-save="complete"
                onClick={() => void publish()}
              >
                {publishing ? 'Publicando…' : 'Publicar para divulgación'}
              </button>
            </>
          )}
          <Link
            to="/app/sst/direccion?seccion=politica"
            className="button button--ghost button--small"
          >
            Abrir vista del trabajador
          </Link>
        </div>

        <div className="form-grid form-grid--two standard-fields-grid">
          {fields.map((field) => (
            <StandardFieldInput
              key={field.key}
              field={field}
              value={form.payload[field.key]}
              disabled={!canEdit}
              onChange={(value) => form.setField(field.key, value)}
            />
          ))}
        </div>

        <div className="form-grid form-grid--two" style={{ marginTop: 12 }}>
          <label className="field">
            <span>Resumen para el paquete Ministerio</span>
            <textarea
              className="input input--policy"
              rows={6}
              value={form.summary}
              disabled={!canEdit}
              onChange={(event) => form.setSummary(event.target.value)}
            />
          </label>
        </div>

        <section
          className="policy-objectives-panel"
          aria-labelledby="policy-objectives-title"
        >
          <div className="policy-objectives-panel__head">
            <div>
              <span className="eyebrow">Política y objetivos</span>
              <h4 id="policy-objectives-title">
                Objetivos que desarrollan esta política
              </h4>
              <p>
                El artículo 2.2.4.6.7 exige que la política incluya como mínimo
                tres objetivos. El estándar 2.2.1 los documenta con indicador,
                meta, periodo y responsable.
              </p>
            </div>
            <div className="row-actions">
              <span
                className={
                  objectiveCoverage.complete
                    ? 'badge badge--self-compliant'
                    : 'badge badge--self-partial'
                }
              >
                {objectiveCoverage.present}/{objectiveCoverage.total} mínimos
              </span>
            </div>
          </div>

          {planning.isLoading ? (
            <p className="table-secondary">Cargando objetivos de 2.2.1…</p>
          ) : objectives.length === 0 ? (
            <Alert tone="warning">
              La política aún no tiene objetivos documentados. Crea los tres
              objetivos mínimos en 2.2.1 antes de publicarla.
            </Alert>
          ) : (
            <div className="policy-objectives-panel__grid">
              {objectives.map((objective) => {
                const isMinimum = MINIMUM_POLICY_OBJECTIVES.some((minimum) =>
                  matchesMinimumObjective(objective, minimum),
                );
                return (
                  <article
                    key={objective.id}
                    className="policy-objective-card"
                  >
                    <div className="policy-objective-card__head">
                      <span className="badge badge--sst">
                        {isMinimum ? 'Mínimo legal' : 'Objetivo propio'}
                      </span>
                      <span className="table-secondary">
                        {objective.period || 'Periodo sin definir'}
                      </span>
                    </div>
                    <strong>{objective.objective}</strong>
                    <span className="table-secondary">
                      Indicador: {objective.indicator || 'Sin definir'} · Meta:{' '}
                      {objective.target || 'Sin definir'} · Responsable:{' '}
                      {objective.responsible || 'Sin definir'}
                    </span>
                  </article>
                );
              })}
            </div>
          )}

          <details className="policy-legal-checklist">
            <summary>Checklist legal de la política</summary>
            <ul>
              <li>
                {form.payload.policy_date && form.payload.signed_by
                  ? '✓'
                  : '○'}{' '}
                Política fechada y firmada por el representante legal.
              </li>
              <li>
                {form.payload.communication_date ? '✓' : '○'} Comunicada al
                COPASST o Vigía.
              </li>
              <li>
                {form.payload.review_date ? '✓' : '○'} Revisión anual
                programada.
              </li>
              <li>
                {(summary?.acknowledged ?? 0) > 0 ? '✓' : '○'} Difundida y con
                acuses de los trabajadores.
              </li>
              <li>
                {objectiveCoverage.complete ? '✓' : '○'} Incluye los tres
                objetivos mínimos y están completos.
              </li>
            </ul>
          </details>
          <ul className="standard-doc-checklist">
            <li>
              Alcance explícito a todos los centros de trabajo, trabajadores,
              contratistas y subcontratistas.
            </li>
            <li>La política hace parte de las políticas de gestión de la empresa.</li>
            <li>
              Es específica, concisa, clara, fechada y firmada por el
              representante legal.
            </li>
            <li>
              Se comunica al COPASST o Vigía y se revisa como mínimo una vez al
              año.
            </li>
          </ul>
        </section>

        <div className="form-section-heading" style={{ marginTop: 18 }}>
          <h4>Acuses de recibo</h4>
          <p>
            Trabajadores que ya leyeron y aceptaron la política publicada.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Trabajador / usuario</th>
                <th>Documento</th>
                <th>Versión</th>
                <th>Fecha de acuse</th>
              </tr>
            </thead>
            <tbody>
              {(acknowledgements?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="table-empty">
                    Aún no hay acuses registrados.
                  </td>
                </tr>
              )}
              {(acknowledgements?.items ?? []).map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="table-primary">
                      {item.employee_name ?? item.user_name ?? 'Usuario'}
                    </div>
                    <div className="table-secondary">
                      {item.user_email ?? ''}
                    </div>
                  </td>
                  <td>{item.document_number ?? '—'}</td>
                  <td>{item.policy_version}</td>
                  <td>{formatDateTime(item.acknowledged_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="form-section-heading" style={{ marginTop: 18 }}>
          <h4>Historial de publicaciones</h4>
          <p>
            Cada publicación conserva su versión, fecha, responsable y resumen.
            Las publicaciones anteriores no se sobrescriben.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Versión</th>
                <th>Publicada</th>
                <th>Publicada por</th>
                <th>Fecha de la política</th>
                <th>Resumen</th>
              </tr>
            </thead>
            <tbody>
              {(policyState?.publications ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="table-empty">
                    Aún no hay publicaciones registradas.
                  </td>
                </tr>
              )}
              {(policyState?.publications ?? []).map((publication) => (
                <tr key={publication.id}>
                  <td>{publication.version}</td>
                  <td>{formatDateTime(publication.published_at)}</td>
                  <td>{publication.published_by_name ?? '—'}</td>
                  <td>
                    {publication.policy_date
                      ? formatDate(publication.policy_date)
                      : '—'}
                  </td>
                  <td>{publication.summary ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />
    </>
  );
}

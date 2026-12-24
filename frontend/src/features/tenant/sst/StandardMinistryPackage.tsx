import { notifyAction } from '../../../lib/confirm';
import { useState } from 'react';
import { FullScreenView } from '../../../components/FullScreenView';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useGetSstMinistryPackageQuery,
  type SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import {
  auditResultClass,
  auditResultLabel,
  auditSeverityLabel,
  auditStatusLabel,
  escapeHtml,
  formatDate,
  formatDateTime,
  missingRequiredFields,
  statusLabelEs,
  textValue,
} from './standardUi';
import { StandardPayloadView } from './StandardPayloadView';
import { buildPayloadFields } from './standardPayloadDisplay';
import { workspaceStatusClass } from './useStandardRecordForm';

interface StandardMinistryPackageProps {
  workspace: SstStandardWorkspaceResponse;
}

export function StandardMinistryPackage({
  workspace,
}: StandardMinistryPackageProps) {
  const [open, setOpen] = useState(false);
  const [generatedAt] = useState(() => new Date().toISOString());
  const { data, isFetching, isError, error } = useGetSstMinistryPackageQuery(
    { code: workspace.standard.code, year: workspace.year },
    { skip: !open },
  );
  const packageData = data ?? null;
  const current = packageData ?? workspace;
  const source = current.standard;
  const record = current.record;
  const assessment = current.assessment_item;
  const missing = missingRequiredFields(
    source.field_schema,
    record?.payload ?? {},
  );
  const responsible =
    textValue(record?.payload?.responsible_name) ||
    assessment?.responsible ||
    record?.summary ||
    'Sin responsable registrado';
  const override = record?.manual_override && record.override_status;
  const RECORD_STATUS_LABELS: Record<string, string> = {
    draft: 'Borrador',
    in_progress: 'En progreso',
    complete: 'Completo',
    verified: 'Verificado',
  };
  const recordFields = buildPayloadFields(
    record?.payload ?? {},
    source.field_schema,
  );
  const recordRows =
    recordFields.length > 0
      ? recordFields
          .map(
            (field) => `
              <tr>
                <th>${escapeHtml(field.label)}</th>
                <td>${escapeHtml(
                  field.kind === 'file'
                    ? 'Archivo cargado'
                    : field.displayValue,
                )}</td>
              </tr>`,
          )
          .join('')
      : '<tr><td colspan="2">Sin datos del registro.</td></tr>';

  function handlePrint() {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      void notifyAction('Permite las ventanas emergentes para imprimir el paquete.');
      return;
    }
    const evidenceRows =
      current.evidence.length > 0
        ? current.evidence
            .map(
              (item) => `
                <tr>
                  <td>${escapeHtml(item.title)}</td>
                  <td>${escapeHtml(item.entity_name ?? '—')}</td>
                  <td>${escapeHtml(formatDate(item.signed_date))}</td>
                  <td>${escapeHtml(item.file_name ?? item.file_path)}</td>
                </tr>`,
            )
            .join('')
        : '<tr><td colspan="4">Sin evidencias firmadas cargadas.</td></tr>';
    const auditRows =
      current.audits.length > 0
        ? current.audits
            .map(
              (audit) => `
                <tr>
                  <td>${escapeHtml(formatDate(audit.audit_date))}</td>
                  <td>${escapeHtml(auditResultLabel(audit.result))}</td>
                  <td>${escapeHtml(audit.auditor_name)} · ${escapeHtml(audit.auditor_entity)}</td>
                  <td>${escapeHtml(audit.findings)}</td>
                  <td>${escapeHtml(audit.recommendation)}</td>
                  <td>${escapeHtml(formatDate(audit.due_date))}</td>
                </tr>`,
            )
            .join('')
        : '<tr><td colspan="6">Sin evaluaciones de auditoría registradas.</td></tr>';
    const historyRows =
      current.history.length > 0
        ? current.history
            .map(
              (entry) => `
                <tr>
                  <td>${escapeHtml(formatDateTime(entry.created_at))}</td>
                  <td>${escapeHtml(RECORD_STATUS_LABELS[entry.status] ?? entry.status)}</td>
                  <td>${escapeHtml(entry.changed_by_name ?? 'Sistema')}</td>
                  <td>${escapeHtml(entry.summary ?? 'Sin resumen')}</td>
                </tr>`,
            )
            .join('')
        : '<tr><td colspan="4">Sin cambios registrados.</td></tr>';
    const warnings = [
      current.evidence.length === 0
        ? 'No hay evidencias firmadas cargadas.'
        : null,
      missing.length > 0
        ? `Campos obligatorios pendientes: ${missing.join(', ')}.`
        : null,
      override
        ? `Ajuste manual vigente a ${record?.override_status}: ${record?.override_reason ?? ''}`
        : null,
      current.assessment_finalized
        ? 'La autoevaluación está finalizada; el paquete es de solo lectura.'
        : null,
    ].filter(Boolean);

    printWindow.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Paquete Ministerio ${escapeHtml(source.code)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #172033; margin: 32px; font-size: 12px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    h2 { font-size: 14px; margin: 24px 0 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
    .muted { color: #526173; }
    .badge { display: inline-block; padding: 3px 8px; border: 1px solid #94a3b8; border-radius: 12px; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; }
    .warning { background: #fff7ed; border: 1px solid #fdba74; padding: 8px 10px; margin-top: 8px; }
    @media print { body { margin: 18mm; } }
  </style>
</head>
<body>
  <h1>Paquete de evidencia · Estándar ${escapeHtml(source.code)}</h1>
  <p class="muted">${escapeHtml(source.title)} · Generado ${escapeHtml(formatDateTime(packageData?.generated_at ?? generatedAt))}</p>
  <p class="badge">${escapeHtml(statusLabelEs(current.effective_status))}</p>
  <h2>Criterio de verificación</h2>
  <p>${escapeHtml(source.verification_criteria ?? source.description)}</p>
  <h2>Identificación del estándar</h2>
  <div class="grid">
    <div><strong>Código:</strong> ${escapeHtml(source.code)}</div>
    <div><strong>Ciclo:</strong> ${escapeHtml(source.cycle)}</div>
    <div><strong>Grupo:</strong> ${escapeHtml(source.group_name ?? '—')}</div>
    <div><strong>Peso:</strong> ${escapeHtml(source.weight)}</div>
    <div><strong>Responsable:</strong> ${escapeHtml(responsible)}</div>
    <div><strong>Fecha compromiso:</strong> ${escapeHtml(formatDate(record?.due_date ?? assessment?.due_date))}</div>
    <div><strong>Última actualización:</strong> ${escapeHtml(formatDateTime(record?.updated_at))}</div>
    <div><strong>Estado del registro:</strong> ${escapeHtml(RECORD_STATUS_LABELS[record?.status ?? ''] ?? record?.status ?? 'sin registro')}</div>
  </div>
  <h2>Evidencias firmadas</h2>
  <table>
    <thead><tr><th>Título</th><th>Entidad</th><th>Fecha de firma</th><th>Archivo</th></tr></thead>
    <tbody>${evidenceRows}</tbody>
  </table>
  <h2>Evaluaciones de auditoría</h2>
  <table>
    <thead><tr><th>Fecha</th><th>Resultado</th><th>Auditor</th><th>Hallazgos</th><th>Recomendación</th><th>Compromiso</th></tr></thead>
    <tbody>${auditRows}</tbody>
  </table>
  <h2>Trazabilidad</h2>
  <table>
    <thead><tr><th>Fecha y hora</th><th>Estado</th><th>Usuario</th><th>Resumen</th></tr></thead>
    <tbody>${historyRows}</tbody>
  </table>
  <h2>Advertencias</h2>
  ${warnings.length > 0 ? warnings.map((warning) => `<div class="warning">${escapeHtml(warning)}</div>`).join('') : '<p>Sin advertencias.</p>'}
  <h2>Datos del registro</h2>
  <table><tbody>${recordRows}</tbody></table>
</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 250);
  }

  return (
    <>
      <section className="form-section standard-panel" aria-labelledby="standard-package-title">
        <div className="form-section-heading">
          <h3 id="standard-package-title">Paquete Ministerio</h3>
          <p>
            Exporta criterio, responsable, evidencias, fechas, estado y
            trazabilidad en una vista imprimible para auditoría.
          </p>
        </div>
        <div className="standard-package-actions">
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => setOpen(true)}
          >
            Ver paquete de evidencia
          </button>
          <span className="table-secondary">
            {workspace.evidence.length} evidencia(s) ·{' '}
            {workspace.history.length} cambio(s)
          </span>
        </div>
      </section>

      <FullScreenView
        open={open}
        wide
        title={`Paquete Ministerio · ${workspace.standard.code}`}
        eyebrow={`${workspace.year} · ${workspace.standard.title}`}
        onClose={() => setOpen(false)}
      >
        {isFetching && <div className="table-loading">Generando paquete…</div>}
        {isError && (
          <Alert tone="error" onClose={() => setOpen(false)}>
            {queryErrorMessage(error, 'No se pudo generar el paquete.')}
          </Alert>
        )}
        <div className="standard-package">
          <div className="standard-package__header">
            <div>
              <span className="eyebrow">Estándar</span>
              <h3>
                {source.code} · {source.title}
              </h3>
              <p>{source.verification_criteria ?? source.description}</p>
            </div>
            <span className={workspaceStatusClass(current.effective_status)}>
              {statusLabelEs(current.effective_status)}
            </span>
          </div>

          <div className="standard-package__grid">
            <div>
              <span className="stat-label">Responsable</span>
              <strong>{responsible}</strong>
            </div>
            <div>
              <span className="stat-label">Fecha compromiso</span>
              <strong>{formatDate(record?.due_date ?? assessment?.due_date)}</strong>
            </div>
            <div>
              <span className="stat-label">Última actualización</span>
              <strong>{formatDateTime(record?.updated_at)}</strong>
            </div>
            <div>
              <span className="stat-label">Generado</span>
              <strong>{formatDateTime(packageData?.generated_at)}</strong>
            </div>
          </div>

          {override && (
            <Alert tone="warning" title="Ajuste manual incluido">
              Estado {record?.override_status && statusLabelEs(record.override_status)}:{' '}
              {record?.override_reason}
            </Alert>
          )}
          {missing.length > 0 && (
            <Alert tone="warning" title="Campos obligatorios pendientes">
              {missing.join(', ')}
            </Alert>
          )}
          {current.evidence.length === 0 && (
            <Alert tone="warning">
              El paquete no tiene evidencias firmadas. Carga los soportes antes
              de presentarlo.
            </Alert>
          )}

          <div className="standard-package__record">
            <h4>Datos del registro</h4>
            <StandardPayloadView
              payload={record?.payload ?? {}}
              fieldSchema={source.field_schema}
            />
          </div>

          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Evidencia</th>
                  <th>Entidad</th>
                  <th>Firmada</th>
                  <th>Archivo</th>
                </tr>
              </thead>
              <tbody>
                {current.evidence.length === 0 && (
                  <tr>
                    <td colSpan={4} className="table-empty">
                      Sin evidencias firmadas.
                    </td>
                  </tr>
                )}
                {current.evidence.map((item) => (
                  <tr key={item.id}>
                    <td>{item.title}</td>
                    <td>{item.entity_name ?? '—'}</td>
                    <td>{formatDate(item.signed_date)}</td>
                    <td>{item.file_name ?? item.file_path}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Auditoría</th>
                  <th>Resultado</th>
                  <th>Hallazgos y recomendación</th>
                  <th>Compromiso</th>
                </tr>
              </thead>
              <tbody>
                {current.audits.length === 0 && (
                  <tr>
                    <td colSpan={4} className="table-empty">
                      Sin evaluaciones de auditoría registradas.
                    </td>
                  </tr>
                )}
                {current.audits.map((audit) => (
                  <tr key={audit.id}>
                    <td>
                      <div className="table-primary">{audit.auditor_name}</div>
                      <div className="table-secondary">
                        {audit.auditor_entity} · {formatDate(audit.audit_date)}
                      </div>
                    </td>
                    <td>
                      <span className={auditResultClass(audit.result)}>
                        {auditResultLabel(audit.result)}
                      </span>
                      <div className="table-secondary">
                        {auditSeverityLabel(audit.severity)} ·{' '}
                        {auditStatusLabel(audit.status)}
                      </div>
                    </td>
                    <td>
                      <div className="table-primary">Hallazgos</div>
                      <p>{audit.findings}</p>
                      <div className="table-primary">Recomendación</div>
                      <p>{audit.recommendation}</p>
                    </td>
                    <td>{formatDate(audit.due_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Estado</th>
                  <th>Usuario</th>
                  <th>Resumen</th>
                </tr>
              </thead>
              <tbody>
                {current.history.length === 0 && (
                  <tr>
                    <td colSpan={4} className="table-empty">
                      Sin trazabilidad registrada.
                    </td>
                  </tr>
                )}
                {current.history.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateTime(entry.created_at)}</td>
                    <td>
                      {RECORD_STATUS_LABELS[entry.status] ?? entry.status}
                    </td>
                    <td>{entry.changed_by_name ?? 'Sistema'}</td>
                    <td>{entry.summary ?? 'Sin resumen'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setOpen(false)}
          >
            Cerrar
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={handlePrint}
          >
            Imprimir / guardar PDF
          </button>
        </div>
      </FullScreenView>
    </>
  );
}

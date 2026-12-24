import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import { formatDate } from '../../../../lib/format';
import { OpenFileButton } from '../../OpenFileButton';
import {
  useGetAffiliationsQuery,
  useGetCompanyArlContractsQuery,
  type Affiliation,
} from '../../../api/tenantApi';
import { CompanyArlContractCard } from '../../CompanyArlContractCard';
import { StandardEvidencePanel } from '../StandardEvidencePanel';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function isActiveArl(item: Affiliation): boolean {
  return (
    item.entity_type === 'arl' &&
    item.status !== 'terminated' &&
    item.status !== 'rejected'
  );
}

const AFFILIATION_STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programada',
  active: 'Activa',
  pending_disaffiliation: 'Desafiliación pendiente',
  terminated: 'Terminada',
  rejected: 'Rechazada',
};

export function Standard114Affiliations({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { data, isLoading, isError } = useGetAffiliationsQuery();
  const { data: companyArlData } = useGetCompanyArlContractsQuery();
  const companyArl = companyArlData?.current ?? null;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all'>('active');
  const [showAll, setShowAll] = useState(false);
  const [paymentPeriod, setPaymentPeriod] = useState(
    String(form.payload.payment_period ?? currentMonth()),
  );
  const [coverageNotes, setCoverageNotes] = useState(
    String(form.payload.coverage_notes ?? ''),
  );
  const [arlSupportDate, setArlSupportDate] = useState(
    String(form.payload.arl_support_date ?? ''),
  );
  const [arlSupportNotes, setArlSupportNotes] = useState(
    String(form.payload.arl_support_notes ?? ''),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  const canEdit = canManage && workspace.can_edit;
  const canEditEvidence = canManage && workspace.can_edit;

  const arlAffiliations = useMemo(
    () => (data?.items ?? []).filter((item) => item.entity_type === 'arl'),
    [data?.items],
  );
  const activeArl = arlAffiliations.filter(isActiveArl);
  const arlNames = Array.from(
    new Set(
      activeArl
        .map((item) => item.entity_name)
        .filter((name): name is string => Boolean(name)),
    ),
  );
  const withoutCertificate = activeArl.filter((item) => !item.document_path);
  const pending = arlAffiliations.filter(
    (item) => item.status === 'pending_disaffiliation',
  );
  const summary = [
    companyArl
      ? `ARL de la empresa: ${companyArl.provider_name}, contrato ${companyArl.contract_number}.`
      : 'Falta registrar la ARL de la empresa y su contrato.',
    `${activeArl.length} afiliación(es) ARL vigente(s) en ${new Set(
      activeArl.map((item) => item.employee_id),
    ).size} trabajador(es).`,
    arlNames.length > 0
      ? `ARL de trabajadores: ${arlNames.join(', ')}.`
      : 'No hay una ARL de trabajador registrada en afiliaciones.',
    pending.length > 0
      ? `${pending.length} afiliación(es) con desafiliación pendiente.`
      : 'Sin desafiliaciones pendientes.',
    withoutCertificate.length > 0
      ? `${withoutCertificate.length} afiliación(es) sin certificado cargado.`
      : 'Todas las afiliaciones vigentes tienen certificado.',
    arlSupportNotes.trim()
      ? `Asesoría o capacitación de la ARL registrada${arlSupportDate ? ` el ${arlSupportDate}` : ''}.`
      : 'Sin registro de capacitación o asesoría de la ARL al COPASST y al SG-SST.',
  ].join(' ');
  const filtered = arlAffiliations.filter((item) => {
    if (statusFilter === 'active' && !isActiveArl(item)) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      item.employee_name.toLowerCase().includes(term) ||
      (item.document_number ?? '').toLowerCase().includes(term) ||
      (item.entity_name ?? '').toLowerCase().includes(term) ||
      (item.contract_number ?? '').toLowerCase().includes(term)
    );
  });
  const visible = showAll ? filtered : filtered.slice(0, 25);

  async function save(complete: boolean) {
    setError(null);
    setNotice(null);
    const arlName = companyArl?.provider_name ?? '';
    if (complete && (!arlName || !paymentPeriod)) {
      setError(
        'Registra la ARL de la empresa en la sección superior y el periodo de pago verificado.',
      );
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          affiliation_summary: summary,
          arl_name: arlName,
          payment_period: paymentPeriod,
          coverage_notes: coverageNotes.trim() || null,
          arl_support_date: arlSupportDate || null,
          arl_support_notes: arlSupportNotes.trim() || null,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setNotice(
        complete
          ? 'Afiliación al SG-SST guardada como completa.'
          : 'Afiliación guardada.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  return (
    <>
      <section
        className="form-section standard-panel"
        aria-labelledby="standard-114-title"
      >
        <div className="form-section-heading standard-responsible-heading">
          <div>
            <h3 id="standard-114-title">
              Afiliación al Sistema General de Riesgos Laborales
            </h3>
            <p>
              Registra la ARL con la que tiene contrato la empresa y revisa las
              afiliaciones ARL de los trabajadores. Los cambios de contrato y de
              afiliación se conservan en el historial.
            </p>
          </div>
          <button
            type="button"
            className="button button--ghost button--small standard-responsible-evidence-button"
            onClick={() => setEvidenceOpen(true)}
            title="Abre el formulario para cargar un PDF firmado como evidencia específica del estándar 1.1.4"
          >
            {canEditEvidence
              ? 'Cargar evidencia específica del estándar'
              : 'Ver evidencias específicas del estándar'}
          </button>
        </div>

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
        {isError && (
          <Alert tone="error">
            No se pudieron cargar las afiliaciones. Revisa el módulo de
            afiliaciones.
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            Necesitas el permiso sst.manage, ser administrador o coordinador SST para modificar este estándar.
          </Alert>
        )}

        <CompanyArlContractCard />

        <div className="affiliation-summary">
          <div>
            <span className="stat-label">Trabajadores con ARL vigente</span>
            <strong>
              {new Set(activeArl.map((item) => item.employee_id)).size}
            </strong>
          </div>
          <div>
            <span className="stat-label">ARL registradas</span>
            <strong>{arlNames.join(', ') || 'Sin ARL'}</strong>
          </div>
          <div>
            <span className="stat-label">Sin certificado</span>
            <strong>{withoutCertificate.length}</strong>
          </div>
          <div>
            <span className="stat-label">Desafiliaciones pendientes</span>
            <strong>{pending.length}</strong>
          </div>
        </div>

        {arlNames.length === 0 && (
          <Alert tone="info">
            Aún no hay ARL registrada. <Link to="/app/afiliaciones">Abre Afiliaciones</Link>{' '}
            para registrar la ARL y el contrato de cada trabajador.
          </Alert>
        )}

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>ARL de la empresa (tomada del sistema)</span>
            <input
              className="input"
              value={companyArl?.provider_name ?? ''}
              readOnly
              placeholder="Regístrala en la sección ARL de la empresa"
            />
          </label>
          <label className="field">
            <span>Periodo de pago verificado *</span>
            <input
              className="input"
              type="month"
              value={paymentPeriod}
              disabled={!canEdit}
              onChange={(event) => setPaymentPeriod(event.target.value)}
            />
          </label>
        </div>

        <label className="field">
          <span>Observaciones de cobertura</span>
          <textarea
            className="input"
            rows={2}
            value={coverageNotes}
            disabled={!canEdit}
            onChange={(event) => setCoverageNotes(event.target.value)}
            placeholder="Ej.: todos los trabajadores están afiliados; pendiente certificado de un ingreso nuevo."
          />
        </label>

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Fecha de capacitación o asesoría de la ARL</span>
            <input
              className="input"
              type="date"
              value={arlSupportDate}
              disabled={!canEdit}
              onChange={(event) => setArlSupportDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Capacitación o asesoría de la ARL</span>
            <textarea
              className="input"
              rows={2}
              value={arlSupportNotes}
              disabled={!canEdit}
              onChange={(event) => setArlSupportNotes(event.target.value)}
              placeholder="Ej.: capacitación al COPASST sobre SG-SST y asistencia técnica para la autoevaluación."
            />
          </label>
        </div>

        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button button--ghost"
            disabled={form.saving}
            data-standard-save="primary"
            onClick={() => void save(false)}
          >
            Guardar avance
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={form.saving}
            data-standard-save="complete"
            onClick={() => void save(true)}
          >
            Guardar como completo
          </button>
        </div>

        <div className="form-section-heading" style={{ marginTop: 18 }}>
          <h4>Afiliaciones ARL de los trabajadores</h4>
          <p>
            Incluye el contrato y el certificado cargado. Para cambiar de ARL se
            termina la afiliación actual y se crea la nueva; el historial se
            conserva.
          </p>
        </div>

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar trabajador, cédula, ARL o contrato</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ej.: 10101004, Sura o contrato"
            />
          </label>
          <label className="field">
            <span>Mostrar</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'active' | 'all')
              }
            >
              <option value="active">Solo ARL vigentes</option>
              <option value="all">Todo el historial</option>
            </select>
          </label>
        </div>

        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Trabajador</th>
                <th>ARL</th>
                <th>Contrato</th>
                <th>Estado</th>
                <th>Vigencia</th>
                <th>Certificado</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={6} className="table-empty">
                    Cargando afiliaciones…
                  </td>
                </tr>
              )}
              {!isLoading && visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="table-empty">
                    No hay afiliaciones ARL con ese criterio.
                  </td>
                </tr>
              )}
              {visible.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="table-primary">{item.employee_name}</div>
                    <div className="table-secondary">
                      {item.document_number ?? 'Sin documento'}
                    </div>
                  </td>
                  <td>{item.entity_name ?? 'Sin ARL'}</td>
                  <td>
                    <div className="table-primary">
                      {item.contract_number ?? 'Sin contrato'}
                    </div>
                    <div className="table-secondary">
                      {item.affiliation_number ?? 'Sin número de afiliación'}
                    </div>
                  </td>
                  <td>{AFFILIATION_STATUS_LABELS[item.status] ?? item.status}</td>
                  <td>
                    {formatDate(item.start_date)} —{' '}
                    {item.end_date ? formatDate(item.end_date) : 'vigente'}
                  </td>
                  <td>
                    {item.document_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={item.document_path}
                        label="Ver certificado"
                      />
                    ) : (
                      <span className="table-secondary">Sin certificado</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > 25 && (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => setShowAll((current) => !current)}
          >
            {showAll
              ? 'Mostrar solo 25'
              : `Mostrar todos (${filtered.length})`}
          </button>
        )}
      </section>

      <details className="standard-114-summary">
        <summary>Resumen que se guarda en el paquete Ministerio</summary>
        <p>{summary}</p>
      </details>

      <FullScreenView
        open={evidenceOpen}
        title="Cargar evidencia específica del estándar"
        eyebrow="1.1.4 · Afiliación al Sistema General de Riesgos Laborales"
        onClose={() => setEvidenceOpen(false)}
      >
        <StandardEvidencePanel
          workspace={workspace}
          canManage={canManage}
          onChanged={onChanged}
          embedded
        />
      </FullScreenView>
    </>
  );
}

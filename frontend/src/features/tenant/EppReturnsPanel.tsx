import { useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { confirmAction } from '../../lib/confirm';
import { queryErrorMessage } from '../../lib/api';
import { formatDate, formatDateOnly } from '../../lib/format';
import {
  useGetEmployeesQuery,
  useGetEppReturnContextQuery,
  useIssueSstClearanceMutation,
  useRegisterEppReturnMutation,
  type EppReturnCondition,
} from '../api/tenantApi';

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

const CONDITION_LABELS: Record<EppReturnCondition, string> = {
  bueno: 'Bueno',
  regular: 'Regular',
  malo: 'Malo',
};

const STATUS_LABELS: Record<string, string> = {
  active: 'Activo',
  on_leave: 'Incapacidad / licencia',
  suspended: 'Suspendido',
  terminated: 'Desvinculado',
  inactive: 'Inactivo',
};

interface CertificateView {
  number: string;
  html: string;
}

export function EppReturnsPanel() {
  const authContext = useAppSelector((state) => state.auth.context);
  const canManage =
    !authContext?.read_only &&
    ((authContext?.permissions.includes('employee.update') ?? false) ||
      (authContext?.permissions.includes('sst.manage') ?? false));
  const [params] = useSearchParams();
  const exitId = params.get('egreso');
  useEffect(() => {
    if (exitId) selectEmployee(exitId);
  }, [exitId]);
  const [search, setSearch] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [returnDate, setReturnDate] = useState(todayLocal());
  const [returnNotes, setReturnNotes] = useState('');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [conditions, setConditions] = useState<
    Record<string, EppReturnCondition>
  >({});
  const [clearanceNotes, setClearanceNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<CertificateView | null>(null);

  const term = search.trim();
  const { data: employeesData, isFetching: searching } = useGetEmployeesQuery(
    { search: term },
    { skip: term.length < 2 },
  );
  const employees = useMemo(
    () => (employeesData?.items ?? []).slice(0, 10),
    [employeesData?.items],
  );
  const { currentData: context, isLoading, isError, refetch } =
    useGetEppReturnContextQuery(selectedEmployeeId, {
      skip: !selectedEmployeeId,
      refetchOnMountOrArgChange: true,
    });
  const [registerReturn, { isLoading: saving }] =
    useRegisterEppReturnMutation();
  const [issueClearance, { isLoading: issuing }] =
    useIssueSstClearanceMutation();

  const outstanding = context?.outstanding ?? [];
  const returns = context?.returns ?? [];
  const canIssue = Boolean(context?.can_issue_clearance);

  function selectEmployee(employeeId: string) {
    setSelectedEmployeeId(employeeId);
    setReturnNotes('');
    setClearanceNotes('');
    setReturnDate(todayLocal());
    setQuantities({});
    setConditions({});
    setError(null);
    setNotice(null);
    setCertificate(null);
  }

  async function submitReturn() {
    if (!context) return;
    setError(null);
    setNotice(null);
    const items = outstanding
      .map((item) => ({
        epp_id: item.epp_id,
        quantity: Number(
          quantities[item.epp_id] ?? String(item.pending_quantity),
        ),
        condition: conditions[item.epp_id] ?? 'bueno',
      }))
      .filter((item) => item.quantity > 0);
    if (items.length === 0) {
      setError('Indica al menos una cantidad a devolver.');
      return;
    }
    const invalid = items.find((item) => {
      const source = outstanding.find((row) => row.epp_id === item.epp_id);
      return !source || item.quantity > source.pending_quantity;
    });
    if (invalid) {
      setError('La cantidad a devolver no puede superar lo pendiente.');
      return;
    }
    try {
      await registerReturn({
        employee_id: context.worker.id,
        returned_at: returnDate || undefined,
        notes: returnNotes.trim() || null,
        items,
      }).unwrap();
      setQuantities({});
      setConditions({});
      setReturnNotes('');
      setNotice('Devolución registrada. Puedes generar el paz y salvo SST.');
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar la devolución.'));
    }
  }

  async function submitClearance() {
    if (!context) return;
    if (
      !(await confirmAction(
        '¿Confirmas que el trabajador devolvió todos los EPP uniformes y que se puede emitir el paz y salvo SST?',
      ))
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const result = await issueClearance({
        employeeId: context.worker.id,
        observations: clearanceNotes.trim() || null,
      }).unwrap();
      setCertificate({
        number: result.certificate_number,
        html: result.certificate_html,
      });
      setNotice(
        `Paz y salvo SST generado: ${result.certificate_number}.`,
      );
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo generar el paz y salvo SST.'),
      );
    }
  }

  function downloadCertificate() {
    if (!certificate) return;
    const blob = new Blob([certificate.html], {
      type: 'text/html;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${certificate.number}.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="epp-returns" aria-labelledby="epp-returns-title">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · EPP</span>
          <h2 id="epp-returns-title">Devoluciones y paz y salvo SST</h2>
          <p>
            Registra la devolución de uniformes o dotación retornable. El paz y
            salvo SST solo se emite cuando no quedan EPP pendientes y el
            colaborador terminó su relación laboral.
          </p>
        </div>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}

      <div className="form-section" style={{ padding: '0 16px 16px' }}>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar trabajador</span>
            <input
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre o documento"
            />
          </label>
          <div className="field">
            <span>Colaborador seleccionado</span>
            <strong>{context?.worker.employee_name ?? 'Ninguno'}</strong>
          </div>
        </div>

        {term.length >= 2 && (
          <div className="delivery-worker-list">
            {searching && (
              <p className="table-secondary">Buscando colaboradores…</p>
            )}
            {!searching && employees.length === 0 && (
              <p className="table-secondary">
                No hay colaboradores con ese criterio.
              </p>
            )}
            {employees.map((employee) => (
              <button
                key={employee.id}
                type="button"
                className={`delivery-worker-card${selectedEmployeeId === employee.id ? ' delivery-worker-card--active' : ''}`}
                onClick={() => selectEmployee(employee.id)}
              >
                <strong>
                  {employee.first_name} {employee.last_name ?? ''}
                </strong>
                <span>
                  {employee.document_type} {employee.document_number} ·{' '}
                  {STATUS_LABELS[employee.employment_status] ??
                    employee.employment_status}
                </span>
                <span className="table-secondary">
                  {employee.position_name ?? 'Sin cargo'} · {employee.site_name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedEmployeeId && isLoading && (
        <p className="table-secondary" style={{ padding: '0 16px 16px' }}>
          Cargando devoluciones del colaborador…
        </p>
      )}
      {selectedEmployeeId && isError && (
        <div style={{ padding: '0 16px 16px' }}>
          <Alert tone="error">
            No se pudo cargar la información de devoluciones.
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => void refetch()}
            >
              Reintentar
            </button>
          </Alert>
        </div>
      )}

      {context && (
        <div className="epp-returns__body">
          <div className="epp-returns__summary">
            <div>
              <span className="stat-label">Trabajador</span>
              <strong>{context.worker.employee_name}</strong>
              <span className="table-secondary">
                {context.worker.document_number} ·{' '}
                {STATUS_LABELS[context.worker.employment_status] ??
                  context.worker.employment_status}
              </span>
            </div>
            <div>
              <span className="stat-label">Cargo / sede</span>
              <strong>{context.worker.position_name ?? 'Sin cargo'}</strong>
              <span className="table-secondary">{context.worker.site_name}</span>
            </div>
            <div>
              <span className="stat-label">Egreso</span>
              <strong>
                {context.worker.termination_date
                  ? formatDateOnly(context.worker.termination_date)
                  : 'No registrado'}
              </strong>
            </div>
            <div>
              <span className="stat-label">Pendientes de devolución</span>
              <strong>{outstanding.length}</strong>
            </div>
          </div>

          <div className="form-section-heading">
            <h3>EPP uniforme o dotación pendiente</h3>
            <p>
              Solo aparecen los EPP del catálogo marcados como uniforme o
              dotación retornable.
            </p>
          </div>

          {outstanding.length === 0 ? (
            <Alert tone="success">
              No hay EPP uniforme pendiente de devolución para este
              colaborador.
            </Alert>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>EPP</th>
                    <th>Entregado</th>
                    <th>Devuelto</th>
                    <th>Pendiente</th>
                    <th>Cantidad a devolver</th>
                    <th>Condición</th>
                    <th>Última entrega</th>
                  </tr>
                </thead>
                <tbody>
                  {outstanding.map((item) => (
                    <tr key={item.epp_id}>
                      <td>
                        <strong>{item.name}</strong>
                        <div className="table-secondary">{item.code}</div>
                      </td>
                      <td>{item.delivered_quantity}</td>
                      <td>{item.returned_quantity}</td>
                      <td>
                        <span className="badge badge--pending">
                          {item.pending_quantity}
                        </span>
                      </td>
                      <td>
                        <input
                          className="input"
                          type="number"
                          min={0}
                          max={item.pending_quantity}
                          step={1}
                          disabled={!canManage}
                          value={
                            quantities[item.epp_id] ??
                            String(item.pending_quantity)
                          }
                          onChange={(event) =>
                            setQuantities((prev) => ({
                              ...prev,
                              [item.epp_id]: event.target.value,
                            }))
                          }
                        />
                      </td>
                      <td>
                        <select
                          className="input"
                          disabled={!canManage}
                          value={conditions[item.epp_id] ?? 'bueno'}
                          onChange={(event) =>
                            setConditions((prev) => ({
                              ...prev,
                              [item.epp_id]: event.target
                                .value as EppReturnCondition,
                            }))
                          }
                        >
                          {Object.entries(CONDITION_LABELS).map(
                            ([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ),
                          )}
                        </select>
                      </td>
                      <td>
                        {item.last_delivered_at
                          ? formatDate(item.last_delivered_at)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {outstanding.length > 0 && (
            <div className="form-grid form-grid--two" style={{ marginTop: 12 }}>
              <label className="field">
                <span>Fecha de devolución</span>
                <input
                  className="input"
                  type="date"
                  disabled={!canManage}
                  value={returnDate}
                  onChange={(event) => setReturnDate(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Observaciones de la devolución</span>
                <textarea
                  className="input"
                  rows={2}
                  disabled={!canManage}
                  value={returnNotes}
                  onChange={(event) => setReturnNotes(event.target.value)}
                />
              </label>
            </div>
          )}

          {outstanding.length > 0 && (
            <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="button button--primary"
                disabled={saving || !canManage}
                onClick={() => void submitReturn()}
              >
                {saving ? 'Registrando…' : 'Registrar devolución'}
              </button>
            </div>
          )}

          <div className="form-section-heading">
            <h3>Historial de devoluciones</h3>
            <p>Registro de las devoluciones de EPP uniforme del trabajador.</p>
          </div>
          {returns.length === 0 ? (
            <p className="table-secondary">
              Este colaborador no tiene devoluciones registradas.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Recibido por</th>
                    <th>EPP devuelto</th>
                    <th>Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {returns.map((record) => (
                    <tr key={record.id}>
                      <td>{formatDateOnly(record.returned_at)}</td>
                      <td>{record.received_by_name ?? 'SST'}</td>
                      <td>
                        <ul className="epp-return-items">
                          {record.items.map((item) => (
                            <li key={`${record.id}-${item.epp_id}`}>
                              {item.epp_name} × {item.quantity} ·{' '}
                              {CONDITION_LABELS[item.condition] ??
                                item.condition}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td>{record.notes ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="epp-clearance-card">
            <div>
              <span className="eyebrow">Cierre SST</span>
              <h3>Paz y salvo SST</h3>
              <p>
                Se emite cuando el colaborador está desvinculado y no tiene EPP
                uniforme pendiente. El certificado queda firmado con hash
                SHA-256.
              </p>
            </div>
            {context.clearance ? (
              <div className="epp-clearance-card__result">
                <strong>{context.clearance.certificate_number}</strong>
                <span className="table-secondary">
                  Emitido el {formatDate(context.clearance.issued_at)}
                </span>
                {context.clearance.certificate_html && (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() =>
                      setCertificate({
                        number: context.clearance!.certificate_number,
                        html: context.clearance!.certificate_html!,
                      })
                    }
                  >
                    Ver paz y salvo
                  </button>
                )}
              </div>
            ) : canIssue ? (
              <div className="epp-clearance-card__result">
                <label className="field">
                  <span>Observaciones del certificado</span>
                  <textarea
                    className="input"
                    rows={2}
                    disabled={!canManage}
                    value={clearanceNotes}
                    onChange={(event) => setClearanceNotes(event.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={issuing || !canManage}
                  onClick={() => void submitClearance()}
                >
                  {issuing ? 'Generando…' : 'Generar paz y salvo SST'}
                </button>
              </div>
            ) : (
              <Alert tone="info">
                {context.worker.employment_status !== 'terminated'
                  ? 'El paz y salvo SST se habilita cuando el colaborador finaliza su relación laboral.'
                  : 'Primero registra la devolución de todos los EPP uniformes pendientes.'}
              </Alert>
            )}
          </div>
        </div>
      )}

      <FullScreenView
        open={Boolean(certificate)}
        title={
          certificate
            ? `Paz y salvo ${certificate.number}`
            : 'Paz y salvo SST'
        }
        eyebrow="SST · EPP"
        wide
        onClose={() => setCertificate(null)}
      >
        {certificate && (
          <>
            <div className="row-actions" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className="button button--primary button--small"
                onClick={downloadCertificate}
              >
                Descargar HTML
              </button>
            </div>
            <iframe
              className="receipt-preview"
              title={certificate.number}
              sandbox=""
              srcDoc={certificate.html}
            />
          </>
        )}
      </FullScreenView>
    </section>
  );
}

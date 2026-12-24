import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import { InstallAppButton } from '../../components/InstallAppButton';
import {
  useCreateEppDeliveryMutation,
  useGetEppDeliveryContextQuery,
  useSearchEppWorkersQuery,
  type EppDeliveryContext,
  type EppDeliveryReceipt,
} from '../api/tenantApi';
import {
  EPP_DELIVERY_REASONS,
  eppDeliveryReasonLabel,
  type EppDeliveryReason,
} from './eppDeliveryReasons';

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `epp-${crypto.randomUUID()}`;
  }
  return `epp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function deviceIdentifier(): string {
  try {
    const key = 'vamostio-epp-device';
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const random =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID().slice(0, 8)
        : String(Date.now()).slice(-8);
    const created = `EPP-${random.toUpperCase()}`;
    window.localStorage.setItem(key, created);
    return created;
  } catch {
    return 'OPTIMUS-PWA';
  }
}

const EXAM_LABELS: Record<string, string> = {
  ingreso: 'Ingreso',
  periodica: 'Periódico',
  egreso: 'Egreso',
  post_incapacidad: 'Post-incapacidad',
  reubicacion: 'Reubicación',
};

const CONCEPT_LABELS: Record<string, string> = {
  apto: 'Apto',
  apto_con_restricciones: 'Apto con restricciones',
  no_apto: 'No apto',
  aplazado: 'Aplazado',
};

type DeliveryStep = 1 | 2 | 3;

const EMPTY_LIST: never[] = [];
const STEPS: Array<{ number: DeliveryStep; label: string }> = [
  { number: 1, label: 'Trabajador' },
  { number: 2, label: 'EPP y capacitación' },
  { number: 3, label: 'Confirmar' },
];

export function TenantEppDeliveryPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) && !context?.read_only;
  const [searchParams, setSearchParams] = useSearchParams();
  const legacyMode = searchParams.has('mode');

  useEffect(() => {
    if (!legacyMode) return;
    const next = new URLSearchParams(searchParams);
    next.delete('mode');
    setSearchParams(next, { replace: true });
  }, [legacyMode, searchParams, setSearchParams]);

  const [step, setStep] = useState<DeliveryStep>(1);
  const [search, setSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedEppIds, setSelectedEppIds] = useState<string[]>([]);
  const [specialSelection, setSpecialSelection] = useState<
    Record<string, string>
  >({});
  const [itemQuantities, setItemQuantities] = useState<Record<string, string>>(
    {},
  );
  const [deliveryReason, setDeliveryReason] = useState<
    EppDeliveryReason | ''
  >('');
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [emoAcknowledged, setEmoAcknowledged] = useState(false);
  const [notes, setNotes] = useState('');
  const [acceptanceMode, setAcceptanceMode] = useState<'immediate' | 'remote'>(
    'immediate',
  );
  const [workerIdentifier, setWorkerIdentifier] = useState('');
  const [workerPassword, setWorkerPassword] = useState('');
  const [deviceId] = useState(deviceIdentifier);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<EppDeliveryReceipt | null>(null);

  const remoteAcceptance = acceptanceMode === 'remote';

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data: workersData } = useSearchEppWorkersQuery(
    { search: searchTerm },
    { skip: searchTerm.length < 2 },
  );
  const employees = workersData?.items ?? EMPTY_LIST;

  const {
    data: deliveryContext,
    isLoading: loadingContext,
    isError: contextError,
  } = useGetEppDeliveryContextQuery(selectedEmployeeId, {
    skip: !selectedEmployeeId,
  });

  const [createDelivery, { isLoading: delivering }] =
    useCreateEppDeliveryMutation();

  useEffect(() => {
    if (!deliveryContext) return;
    const quantities: Record<string, string> = {};
    for (const item of deliveryContext.epp_items) {
      quantities[item.epp_id] = String(item.quantity);
    }
    setSelectedEppIds([]);
    setSpecialSelection({});
    setItemQuantities(quantities);
    setDeliveryReason('');
    const checks: Record<string, boolean> = {};
    for (const item of deliveryContext.checklist_template) {
      checks[item.code] = true;
    }
    setChecklist(checks);
    setEmoAcknowledged(false);
    setNotes('');
    setError(null);
    setWorkerIdentifier('');
    setWorkerPassword('');
  }, [deliveryContext]);

  useEffect(() => {
    setError(null);
    setSuccess(null);
  }, [selectedEmployeeId]);

  const selectedWorker = useMemo(
    () => employees.find((employee) => employee.id === selectedEmployeeId),
    [employees, selectedEmployeeId],
  );

  const requiresEmoAck = Boolean(
    deliveryContext &&
      (!deliveryContext.exam ||
        (deliveryContext.exam.next_exam_date &&
          deliveryContext.exam.next_exam_date < todayLocal())),
  );
  const noApto = deliveryContext?.exam?.concept === 'no_apto';
  const hasRestrictions = (deliveryContext?.restrictions.length ?? 0) > 0;

  const selectedItems = useMemo(() => {
    if (!deliveryContext) return [];
    return deliveryContext.epp_items.filter((item) =>
      selectedEppIds.includes(item.epp_id),
    );
  }, [deliveryContext, selectedEppIds]);

  const selectedUnits = useMemo(
    () =>
      selectedItems.reduce((sum, item) => {
        const quantity =
          item.is_special || item.requires_serial
            ? 1
            : Number(itemQuantities[item.epp_id] ?? item.quantity);
        return sum + (Number.isFinite(quantity) ? quantity : 0);
      }, 0),
    [itemQuantities, selectedItems],
  );

  const checklistCompleted = useMemo(
    () =>
      deliveryContext
        ? deliveryContext.checklist_template.filter(
            (item) => checklist[item.code],
          ).length
        : 0,
    [checklist, deliveryContext],
  );

  const lastDeliveryByEpp = useMemo(() => {
    const map = new Map<string, string>();
    for (const delivery of deliveryContext?.delivery_history ?? []) {
      for (const item of delivery.items ?? []) {
        if (!map.has(item.epp_id)) {
          map.set(item.epp_id, delivery.delivered_at);
        }
      }
    }
    return map;
  }, [deliveryContext?.delivery_history]);

  function goToStep(next: DeliveryStep) {
    setStep(next);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function clearWorker() {
    setSelectedEmployeeId('');
    setSelectedEppIds([]);
    setSpecialSelection({});
    setItemQuantities({});
    setDeliveryReason('');
    setChecklist({});
    setEmoAcknowledged(false);
    setNotes('');
    setWorkerIdentifier('');
    setWorkerPassword('');
    setStep(1);
    setError(null);
  }

  function resetTerminal() {
    clearWorker();
    setSearch('');
    setSearchTerm('');
    setSuccess(null);
    setError(null);
    setReceipt(null);
    setAcceptanceMode('immediate');
    setIdempotencyKey(newIdempotencyKey());
  }

  function toggleEpp(eppId: string) {
    setSelectedEppIds((prev) =>
      prev.includes(eppId)
        ? prev.filter((id) => id !== eppId)
        : [...prev, eppId],
    );
  }

  function validateAndBuildItems():
    | {
        ok: true;
        items: Array<{
          epp_id: string;
          special_item_id: string | null;
          quantity: number;
        }>;
      }
    | { ok: false; message: string } {
    if (!deliveryReason) {
      return { ok: false, message: 'Selecciona el motivo de la entrega.' };
    }
    if (selectedItems.length === 0) {
      return {
        ok: false,
        message: 'Selecciona al menos un EPP para entregar.',
      };
    }
    if (
      deliveryContext?.checklist_template.some(
        (item) => !checklist[item.code],
      )
    ) {
      return {
        ok: false,
        message:
          'Debes completar todo el checklist de capacitación antes de la entrega.',
      };
    }
    if (requiresEmoAck && !emoAcknowledged) {
      return {
        ok: false,
        message:
          'El EMO no está vigente. Marca la autorización expresa de SST para continuar.',
      };
    }

    const items: Array<{
      epp_id: string;
      special_item_id: string | null;
      quantity: number;
    }> = [];
    for (const item of selectedItems) {
      if (item.is_special || item.requires_serial) {
        if (!specialSelection[item.epp_id]) {
          return {
            ok: false,
            message: `Selecciona el serial del EPP ${item.name}.`,
          };
        }
        items.push({
          epp_id: item.epp_id,
          special_item_id: specialSelection[item.epp_id] ?? null,
          quantity: 1,
        });
        continue;
      }
      const quantity = Number(itemQuantities[item.epp_id] ?? item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return {
          ok: false,
          message: `Indica una cantidad válida para ${item.name}. Debe ser un número entero mayor a cero.`,
        };
      }
      if (quantity > item.stock) {
        return {
          ok: false,
          message: `La cantidad de ${item.name} supera el stock disponible (${item.stock}).`,
        };
      }
      items.push({
        epp_id: item.epp_id,
        special_item_id: null,
        quantity,
      });
    }
    return { ok: true, items };
  }

  function continueFromWorker() {
    if (!selectedEmployeeId) {
      setError('Selecciona primero al trabajador.');
      return;
    }
    if (!deliveryContext) {
      setError('Espera a que cargue el contexto del trabajador.');
      return;
    }
    goToStep(2);
  }

  function continueFromEpp() {
    const result = validateAndBuildItems();
    if (!result.ok) {
      setError(result.message);
      return;
    }
    goToStep(3);
  }

  async function submitDelivery() {
    if (!deliveryContext) return;
    if (noApto) {
      setError(
        'El último EMO es NO APTO. La entrega está bloqueada hasta que SST actualice el concepto médico.',
      );
      return;
    }
    const result = validateAndBuildItems();
    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (!remoteAcceptance && (!workerIdentifier.trim() || !workerPassword)) {
      setError(
        'Para la firma inmediata, el trabajador debe ingresar su correo o documento y su contraseña.',
      );
      return;
    }

    setError(null);
    try {
      const created = await createDelivery({
        idempotency_key: idempotencyKey,
        employee_id: deliveryContext.worker.id,
        site_id: deliveryContext.worker.site_id,
        area_id: deliveryContext.worker.area_id,
        position_id: deliveryContext.worker.position_id,
        acceptance_mode: remoteAcceptance ? 'remote' : 'immediate',
        biometric_verification_id: null,
        worker_acceptance: remoteAcceptance
          ? undefined
          : {
              method: 'password',
              identifier: workerIdentifier.trim(),
              password: workerPassword,
            },
        device_id: deviceId,
        app_version: 'OPTIMUS-PWA-1.0',
        emo_acknowledged: emoAcknowledged,
        notes: notes.trim() || null,
        delivery_reason: deliveryReason,
        items: result.items,
        checklist: deliveryContext.checklist_template.map((item) => ({
          item_code: item.code,
          completed: Boolean(checklist[item.code]),
        })),
      }).unwrap();

      setReceipt(remoteAcceptance ? null : created);
      setSuccess(
        remoteAcceptance
          ? 'Entrega registrada. Quedó pendiente de aceptación en el perfil del trabajador.'
          : `Entrega registrada. Comprobante ${created.receipt_number} con hash SHA-256.`,
      );
      setIdempotencyKey(newIdempotencyKey());
      clearWorker();
    } catch (failure) {
      setError(
        queryErrorMessage(failure, 'No se pudo registrar la entrega de EPP.'),
      );
    }
  }

  function downloadReceipt() {
    if (!receipt?.receipt_html) return;
    const blob = new Blob([receipt.receipt_html], {
      type: 'text/html;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${receipt.receipt_number}.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function printReceipt() {
    if (!receipt?.receipt_html) return;
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(receipt.receipt_html);
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <section className="panel panel--module delivery-terminal delivery-terminal--compact">
      <div className="delivery-terminal-head">
        <div>
          <span className="module-chip">SST · EPP</span>
          <h2>Entrega de EPP</h2>
          <p>
            Identifica al trabajador, entrega el EPP y firma el comprobante en
            este mismo teléfono o déjalo pendiente para su perfil.
          </p>
        </div>
        <div className="delivery-terminal-actions">
          <InstallAppButton />
          <Link
            to="/app/sst/operacion/epp?tab=deliveries"
            className="button button--ghost button--small"
          >
            Historial
          </Link>
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver
          </Link>
        </div>
      </div>

      {!canManage && (
        <div className="delivery-alert">
          <Alert tone="warning">
            Se requiere el permiso <strong>sst.manage</strong> y una empresa
            habilitada para registrar entregas.
          </Alert>
        </div>
      )}
      {success && (
        <div className="delivery-alert">
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {error && (
        <div className="delivery-alert">
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <ol className="delivery-steps" aria-label="Pasos de la entrega">
        {STEPS.map((item) => (
          <li
            key={item.number}
            className={`delivery-step-pill${
              step === item.number ? ' delivery-step-pill--active' : ''
            }${step > item.number ? ' delivery-step-pill--done' : ''}`}
            aria-current={step === item.number ? 'step' : undefined}
          >
            <span>{step > item.number ? '✓' : item.number}</span>
            {item.label}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <div className="delivery-stage">
          <div className="delivery-stage-card">
            <div className="delivery-stage-head">
              <div>
                <span className="eyebrow">Paso 1 de 3</span>
                <h3>¿A quién le entregas el EPP?</h3>
                <p>
                  Busca por nombre o documento. El contexto de EMO, cargo y
                  matriz de EPP se carga al seleccionarlo.
                </p>
              </div>
            </div>

            {!selectedEmployeeId && (
              <>
                <label className="field">
                  <span>Buscar trabajador</span>
                  <input
                    className="input"
                    placeholder="Nombre o documento"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    autoFocus
                  />
                </label>
                <div className="delivery-worker-list">
                  {employees.slice(0, 8).map((employee) => (
                    <button
                      key={employee.id}
                      type="button"
                      className="delivery-worker-card"
                      onClick={() => {
                        setSelectedEmployeeId(employee.id);
                        setError(null);
                      }}
                    >
                      <strong>{employee.employee_name}</strong>
                      <span>
                        {employee.document_type} {employee.document_number}
                      </span>
                      <span className="table-secondary">
                        {employee.position_name ?? 'Sin cargo'} ·{' '}
                        {employee.site_name}
                      </span>
                    </button>
                  ))}
                  {searchTerm.length < 2 && (
                    <p className="table-secondary">
                      Escribe al menos dos caracteres para buscar colaboradores
                      activos.
                    </p>
                  )}
                  {searchTerm.length >= 2 && employees.length === 0 && (
                    <p className="table-secondary">
                      No encontramos colaboradores activos con ese nombre o
                      documento.
                    </p>
                  )}
                </div>
              </>
            )}

            {selectedEmployeeId && (
              <>
                <div className="delivery-worker-strip">
                  <div>
                    <strong>
                      {deliveryContext?.worker.employee_name ??
                        selectedWorker?.employee_name ??
                        'Trabajador seleccionado'}
                    </strong>
                    <p className="table-secondary">
                      {deliveryContext?.worker.document_number ??
                        selectedWorker?.document_number}
                      {deliveryContext?.worker.position_name
                        ? ` · ${deliveryContext.worker.position_name}`
                        : selectedWorker?.position_name
                          ? ` · ${selectedWorker.position_name}`
                          : ''}
                      {deliveryContext?.worker.site_name
                        ? ` · ${deliveryContext.worker.site_name}`
                        : selectedWorker?.site_name
                          ? ` · ${selectedWorker.site_name}`
                          : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={clearWorker}
                  >
                    Cambiar
                  </button>
                </div>

                {loadingContext && (
                  <p className="table-secondary">
                    Cargando EMO, restricciones y matriz de EPP…
                  </p>
                )}
                {contextError && (
                  <Alert tone="error">
                    No se pudo cargar el contexto del trabajador. Revisa que
                    tenga sede, cargo y matriz de EPP.
                  </Alert>
                )}

                {deliveryContext && (
                  <WorkerContextSummary
                    context={deliveryContext}
                    requiresEmoAck={requiresEmoAck}
                    noApto={noApto}
                    hasRestrictions={hasRestrictions}
                  />
                )}
              </>
            )}

            <div className="delivery-stage-actions">
              <button
                type="button"
                className="button button--primary"
                disabled={!selectedEmployeeId || !deliveryContext || noApto}
                onClick={continueFromWorker}
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 2 && deliveryContext && (
        <div className="delivery-stage">
          <div className="delivery-stage-card">
            <div className="delivery-stage-head">
              <div>
                <span className="eyebrow">Paso 2 de 3</span>
                <h3>EPP, motivo y capacitación</h3>
                <p>
                  Marca solo lo que entregas en esta diligencia. El stock se
                  descuenta al registrar.
                </p>
              </div>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => goToStep(1)}
              >
                Cambiar trabajador
              </button>
            </div>

            <div className="delivery-worker-strip">
              <div>
                <strong>{deliveryContext.worker.employee_name}</strong>
                <p className="table-secondary">
                  {deliveryContext.worker.document_number} ·{' '}
                  {deliveryContext.worker.position_name ?? 'Sin cargo'} ·{' '}
                  {deliveryContext.worker.area_name ?? 'Sin área'} · Tallas:
                  camisa {deliveryContext.worker.shirt_size ?? '—'} / pantalón{' '}
                  {deliveryContext.worker.pants_size ?? '—'} / botas{' '}
                  {deliveryContext.worker.boot_size ?? '—'}
                </p>
              </div>
            </div>

            {deliveryContext.warnings.length > 0 && (
              <div className="delivery-warnings">
                {deliveryContext.warnings.map((warning) => (
                  <Alert key={warning} tone="warning">
                    {warning}
                  </Alert>
                ))}
              </div>
            )}

            <details className="delivery-history-details">
              <summary>
                Historial reciente
                <span className="table-secondary">
                  {deliveryContext.delivery_history.length} entrega(s)
                </span>
              </summary>
              {deliveryContext.delivery_history.length === 0 ? (
                <p className="table-secondary">
                  Este trabajador no tiene entregas de EPP registradas.
                </p>
              ) : (
                <div className="delivery-history">
                  {deliveryContext.delivery_history.map((delivery) => (
                    <article
                      key={delivery.id}
                      className="delivery-history-card"
                    >
                      <div className="delivery-history-card__head">
                        <strong>{formatDate(delivery.delivered_at)}</strong>
                        <span
                          className={`badge ${
                            delivery.status === 'completada'
                              ? 'badge--approved'
                              : 'badge--pending'
                          }`}
                        >
                          {delivery.status === 'completada'
                            ? 'Completada'
                            : 'Pendiente de aceptación'}
                        </span>
                      </div>
                      <span className="table-secondary">
                        {eppDeliveryReasonLabel(delivery.delivery_reason)}
                        {delivery.receipt_number
                          ? ` · Comprobante ${delivery.receipt_number}`
                          : ''}
                      </span>
                      <ul className="delivery-history-items">
                        {(delivery.items ?? []).map((item) => (
                          <li key={`${delivery.id}-${item.epp_id}`}>
                            {item.epp_name} × {item.quantity}
                            {item.serial_number
                              ? ` · serial ${item.serial_number}`
                              : ''}
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
              )}
            </details>

            <label className="field">
              <span>Motivo de la entrega *</span>
              <select
                className="input"
                value={deliveryReason}
                onChange={(event) =>
                  setDeliveryReason(event.target.value as EppDeliveryReason | '')
                }
              >
                <option value="">Selecciona el motivo</option>
                {EPP_DELIVERY_REASONS.map((reason) => (
                  <option key={reason.value} value={reason.value}>
                    {reason.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="delivery-epp-list">
              {deliveryContext.epp_items.length === 0 && (
                <p className="table-secondary">
                  El cargo no tiene matriz de EPP configurada.
                </p>
              )}
              {deliveryContext.epp_items.map((item) => {
                const selected = selectedEppIds.includes(item.epp_id);
                const needsSerial = item.is_special || item.requires_serial;
                const unavailable = needsSerial
                  ? item.special_items.length === 0
                  : item.stock < 1;
                return (
                  <div
                    key={item.epp_id}
                    className={`delivery-epp-card${
                      selected ? ' delivery-epp-card--selected' : ''
                    }${unavailable ? ' delivery-epp-card--unavailable' : ''}`}
                  >
                    <label className="checkbox-field">
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={unavailable || !canManage}
                        onChange={() => toggleEpp(item.epp_id)}
                      />
                      <span>
                        <strong>{item.name}</strong>
                        <span className="table-secondary">
                          {item.code} · matriz {item.quantity} ·{' '}
                          {needsSerial
                            ? `${item.special_items.length} serial(es) disponible(s)`
                            : `stock ${item.stock}`}
                        </span>
                        <span className="table-secondary">
                          {item.is_required ? 'Obligatorio' : 'Opcional'}
                          {item.replacement_frequency_days
                            ? ` · reposición cada ${item.replacement_frequency_days} días`
                            : ''}
                          {item.is_returnable
                            ? ' · uniforme retornable al egreso'
                            : ''}
                        </span>
                        {lastDeliveryByEpp.get(item.epp_id) && (
                          <span className="delivery-last-delivery">
                            Última entrega:{' '}
                            {formatDate(
                              lastDeliveryByEpp.get(item.epp_id) ?? null,
                            )}
                          </span>
                        )}
                      </span>
                    </label>
                    {selected && !needsSerial && (
                      <label className="field">
                        <span>Cantidad a entregar</span>
                        <input
                          className="input"
                          type="number"
                          min={1}
                          max={item.stock}
                          step={1}
                          value={
                            itemQuantities[item.epp_id] ?? String(item.quantity)
                          }
                          onChange={(event) =>
                            setItemQuantities((prev) => ({
                              ...prev,
                              [item.epp_id]: event.target.value,
                            }))
                          }
                        />
                        <span className="field-hint">
                          Stock disponible: {item.stock}. Puedes ajustar la
                          cantidad de la matriz.
                        </span>
                      </label>
                    )}
                    {needsSerial && selected && (
                      <label className="field">
                        <span>Serial a entregar</span>
                        <select
                          className="input"
                          value={specialSelection[item.epp_id] ?? ''}
                          onChange={(event) =>
                            setSpecialSelection((prev) => ({
                              ...prev,
                              [item.epp_id]: event.target.value,
                            }))
                          }
                        >
                          <option value="">Selecciona…</option>
                          {item.special_items.map((special) => (
                            <option key={special.id} value={special.id}>
                              {special.serial_number}
                              {special.expiration_date
                                ? ` · vence ${special.expiration_date}`
                                : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {unavailable && (
                      <span className="table-secondary">
                        Sin stock o serial disponible para entregar.
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <details className="delivery-checklist-box">
              <summary>
                Checklist de capacitación
                <span
                  className={`badge ${
                    checklistCompleted ===
                    deliveryContext.checklist_template.length
                      ? 'badge--approved'
                      : 'badge--pending'
                  }`}
                >
                  {checklistCompleted}/
                  {deliveryContext.checklist_template.length}
                </span>
              </summary>
              <div className="delivery-checklist">
                {deliveryContext.checklist_template.map((item) => (
                  <label key={item.code} className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[item.code])}
                      onChange={(event) =>
                        setChecklist((prev) => ({
                          ...prev,
                          [item.code]: event.target.checked,
                        }))
                      }
                    />
                    <span>{item.description}</span>
                  </label>
                ))}
              </div>
            </details>

            {requiresEmoAck && (
              <label className="checkbox-field delivery-emo-ack">
                <input
                  type="checkbox"
                  checked={emoAcknowledged}
                  onChange={(event) =>
                    setEmoAcknowledged(event.target.checked)
                  }
                />
                <span>
                  Autorización expresa de SST: se entrega EPP pese a que el EMO
                  no está vigente, dejando trazabilidad de la decisión.
                </span>
              </label>
            )}

            {noApto && (
              <Alert tone="error">
                Último EMO NO APTO. La entrega está bloqueada hasta que SST
                autorice y actualice el concepto médico.
              </Alert>
            )}

            <div className="delivery-stage-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => goToStep(1)}
              >
                Atrás
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={noApto}
                onClick={continueFromEpp}
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 3 && deliveryContext && (
        <div className="delivery-stage">
          <div className="delivery-stage-card">
            <div className="delivery-stage-head">
              <div>
                <span className="eyebrow">Paso 3 de 3</span>
                <h3>Confirma la entrega</h3>
                <p>
                  Revisa el resumen. La firma puede ser ahora en este teléfono o
                  después desde el perfil del trabajador.
                </p>
              </div>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => goToStep(2)}
              >
                Editar EPP
              </button>
            </div>

            <div className="delivery-summary-grid">
              <div className="delivery-summary-item">
                <span>Trabajador</span>
                <strong>{deliveryContext.worker.employee_name}</strong>
              </div>
              <div className="delivery-summary-item">
                <span>Motivo</span>
                <strong>
                  {deliveryReason
                    ? eppDeliveryReasonLabel(deliveryReason)
                    : 'Pendiente'}
                </strong>
              </div>
              <div className="delivery-summary-item">
                <span>EPP</span>
                <strong>
                  {selectedItems.length} ítem(s) · {selectedUnits} unidad(es)
                </strong>
              </div>
              <div className="delivery-summary-item">
                <span>Capacitación</span>
                <strong>
                  {checklistCompleted}/
                  {deliveryContext.checklist_template.length}{' '}
                  completada(s)
                </strong>
              </div>
              <div className="delivery-summary-item">
                <span>EMO</span>
                <strong>
                  {requiresEmoAck
                    ? emoAcknowledged
                      ? 'Autorizado por SST'
                      : 'Pendiente de autorización'
                    : 'Vigente'}
                </strong>
              </div>
              <div className="delivery-summary-item">
                <span>Dispositivo</span>
                <strong>{deviceId}</strong>
              </div>
            </div>

            <div
              className="delivery-choice-grid"
              role="radiogroup"
              aria-label="Forma de aceptación de la entrega"
            >
              <label
                className={`delivery-choice${
                  !remoteAcceptance ? ' delivery-choice--active' : ''
                }`}
              >
                <input
                  type="radio"
                  name="acceptance-mode"
                  value="immediate"
                  checked={!remoteAcceptance}
                  onChange={() => {
                    setAcceptanceMode('immediate');
                    setError(null);
                  }}
                />
                <span>
                  <strong>Firmar ahora en este teléfono</strong>
                  <small>
                    El trabajador confirma con su usuario y contraseña. El
                    comprobante se genera de inmediato.
                  </small>
                </span>
              </label>
              <label
                className={`delivery-choice${
                  remoteAcceptance ? ' delivery-choice--active' : ''
                }`}
              >
                <input
                  type="radio"
                  name="acceptance-mode"
                  value="remote"
                  checked={remoteAcceptance}
                  onChange={() => {
                    setAcceptanceMode('remote');
                    setWorkerIdentifier('');
                    setWorkerPassword('');
                    setError(null);
                  }}
                />
                <span>
                  <strong>Aceptará desde su perfil</strong>
                  <small>
                    La entrega queda pendiente y el comprobante se genera cuando
                    el trabajador la acepta.
                  </small>
                </span>
              </label>
            </div>

            {!remoteAcceptance && (
              <div className="delivery-acceptance-form">
                <div className="form-grid form-grid--two">
                  <label className="field">
                    <span>Correo o documento del trabajador</span>
                    <input
                      className="input"
                      value={workerIdentifier}
                      onChange={(event) =>
                        setWorkerIdentifier(event.target.value)
                      }
                      autoComplete="off"
                      placeholder="Correo o número de documento"
                    />
                  </label>
                  <label className="field">
                    <span>Contraseña del trabajador</span>
                    <input
                      className="input"
                      type="password"
                      value={workerPassword}
                      onChange={(event) => setWorkerPassword(event.target.value)}
                      autoComplete="new-password"
                      placeholder="Contraseña personal"
                    />
                  </label>
                </div>
                <p className="table-secondary">
                  La contraseña solo valida la firma; no inicia sesión ni queda
                  guardada en el comprobante.
                </p>
              </div>
            )}

            {remoteAcceptance &&
              !deliveryContext.worker.has_user_account && (
                <Alert tone="warning">
                  Este colaborador no tiene usuario para aceptar desde Mi perfil.
                  Crea su acceso o elige la firma ahora en este teléfono.
                </Alert>
              )}

            <label className="field">
              <span>Observaciones de la entrega</span>
              <textarea
                className="input"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>

            <div className="delivery-stage-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => goToStep(2)}
              >
                Atrás
              </button>
              <button
                type="button"
                className="button button--primary delivery-submit"
                disabled={
                  !canManage ||
                  delivering ||
                  noApto ||
                  (remoteAcceptance &&
                    !deliveryContext.worker.has_user_account)
                }
                onClick={() => void submitDelivery()}
              >
                {delivering ? 'Registrando entrega…' : 'Registrar entrega'}
              </button>
            </div>
          </div>
        </div>
      )}

      <FullScreenView
        open={Boolean(receipt)}
        title={
          receipt
            ? `Comprobante ${receipt.receipt_number ?? ''}`.trim()
            : 'Comprobante'
        }
        eyebrow="SST · Entrega de EPP"
        wide
        onClose={() => setReceipt(null)}
      >
        {receipt && (
          <>
            <Alert tone="success">
              Entrega registrada y sellada con hash SHA-256. El inventario se
              descontó y el comprobante quedó en la hoja de vida del trabajador.
            </Alert>
            <div className="receipt-hash">
              <span className="eyebrow">Hash SHA-256</span>
              <code>{receipt.receipt_hash}</code>
            </div>
            <div className="row-actions" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className="button button--primary button--small"
                onClick={printReceipt}
              >
                Imprimir / guardar PDF
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={downloadReceipt}
              >
                Descargar HTML
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={resetTerminal}
              >
                Nueva entrega
              </button>
            </div>
            {receipt.receipt_html ? (
              <iframe
                className="receipt-preview"
                title={receipt.receipt_number ?? 'Comprobante de EPP'}
                sandbox=""
                srcDoc={receipt.receipt_html}
              />
            ) : (
              <pre className="receipt-json">
                {JSON.stringify(receipt.receipt_json, null, 2)}
              </pre>
            )}
          </>
        )}
      </FullScreenView>
    </section>
  );
}

function WorkerContextSummary({
  context,
  requiresEmoAck,
  noApto,
  hasRestrictions,
}: {
  context: EppDeliveryContext;
  requiresEmoAck: boolean;
  noApto: boolean;
  hasRestrictions: boolean;
}) {
  return (
    <div className="delivery-worker-summary">
      <div className="delivery-summary-badges">
        <span
          className={`badge ${
            noApto
              ? 'badge--self-non-compliant'
              : requiresEmoAck
                ? 'badge--pending'
                : 'badge--self-compliant'
          }`}
        >
          EMO{' '}
          {context.exam?.concept
            ? (CONCEPT_LABELS[context.exam.concept] ?? context.exam.concept)
            : 'sin examen'}
        </span>
        <span className="badge badge--sst">
          {context.profesiogram
            ? `Profesiograma v${context.profesiogram.version}`
            : 'Sin profesiograma'}
        </span>
        {hasRestrictions && (
          <span className="badge badge--pending">
            {context.restrictions.length} restricción(es)
          </span>
        )}
      </div>
      <p className="table-secondary">
        {context.exam
          ? `Último EMO: ${
              EXAM_LABELS[context.exam.exam_type] ?? context.exam.exam_type
            } · ${context.exam.performed_date ?? 'sin fecha'}`
          : 'Sin EMO finalizado'}
        {context.exam?.next_exam_date
          ? ` · Próximo: ${context.exam.next_exam_date}`
          : ' · Próximo examen sin programar'}
      </p>
      {hasRestrictions && (
        <p className="table-secondary">
          Restricciones:{' '}
          {context.restrictions
            .map((restriction) => restriction.description)
            .join(' · ')}
        </p>
      )}
      {requiresEmoAck && (
        <p className="delivery-warning">
          El EMO no está vigente. Deberás marcar la autorización expresa de SST
          en el paso 2.
        </p>
      )}
      {noApto && (
        <p className="delivery-warning">
          El último concepto es NO APTO: la entrega está bloqueada.
        </p>
      )}
    </div>
  );
}

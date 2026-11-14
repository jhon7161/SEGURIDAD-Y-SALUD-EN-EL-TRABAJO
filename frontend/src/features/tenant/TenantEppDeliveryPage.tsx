import { useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/Alert';
import {
  useCreateEppDeliveryMutation,
  useGetEppDeliveriesQuery,
  useGetEppDeliveryContextQuery,
  useGetEppReceiptQuery,
  useIdentifyEppBiometricMutation,
  useSearchEppWorkersQuery,
  useVerifyEppWorkerAcceptanceMutation,
  type EppBiometricIdentification,
  type EppDelivery,
  type EppDeliveryContext,
  type EppDeliveryReceipt,
} from '../api/tenantApi';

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

export function TenantEppDeliveryPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) && !context?.read_only;

  const [search, setSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [verification, setVerification] =
    useState<EppBiometricIdentification | null>(null);
  const [deviceId, setDeviceId] = useState('TERMINAL-SST-01');
  const [selectedEppIds, setSelectedEppIds] = useState<string[]>([]);
  const [specialSelection, setSpecialSelection] = useState<
    Record<string, string>
  >({});
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [emoAcknowledged, setEmoAcknowledged] = useState(false);
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<EppDeliveryReceipt | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [receiptDeliveryId, setReceiptDeliveryId] = useState<string | null>(null);
  const [workerIdentifier, setWorkerIdentifier] = useState('');
  const [workerPassword, setWorkerPassword] = useState('');
  const [workerAcceptance, setWorkerAcceptance] = useState<{
    method: 'password' | 'biometric';
    identifier?: string;
    password?: string;
    verificationId?: string;
    employeeName: string;
  } | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [acceptanceError, setAcceptanceError] = useState<string | null>(null);
  const [acceptanceNotice, setAcceptanceNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data: workersData } = useSearchEppWorkersQuery(
    { search: searchTerm },
    { skip: searchTerm.length < 2 },
  );
  const employees = workersData?.items ?? [];

  const {
    data: deliveryContext,
    isLoading: loadingContext,
    isError: contextError,
  } = useGetEppDeliveryContextQuery(selectedEmployeeId, {
    skip: !selectedEmployeeId,
  });

  const [identify, { isLoading: identifying }] =
    useIdentifyEppBiometricMutation();
  const [verifyWorkerAcceptance] = useVerifyEppWorkerAcceptanceMutation();
  const [createDelivery, { isLoading: delivering }] =
    useCreateEppDeliveryMutation();
  const { data: deliveriesData } = useGetEppDeliveriesQuery();
  const { data: fetchedReceipt } = useGetEppReceiptQuery(
    receiptDeliveryId ?? '',
    { skip: !receiptDeliveryId },
  );

  useEffect(() => {
    if (
      receiptDeliveryId &&
      fetchedReceipt &&
      fetchedReceipt.delivery_id === receiptDeliveryId
    ) {
      setReceipt(fetchedReceipt);
    }
  }, [fetchedReceipt, receiptDeliveryId]);

  useEffect(() => {
    if (!deliveryContext) return;
    const initial: string[] = [];
    const specials: Record<string, string> = {};
    for (const item of deliveryContext.epp_items) {
      if (item.is_special || item.requires_serial) {
        const available = item.special_items[0];
        if (available) {
          initial.push(item.epp_id);
          specials[item.epp_id] = available.id;
        }
      } else if (item.stock > 0) {
        initial.push(item.epp_id);
      }
    }
    setSelectedEppIds(initial);
    setSpecialSelection(specials);
    const checks: Record<string, boolean> = {};
    for (const item of deliveryContext.checklist_template) {
      checks[item.code] = true;
    }
    setChecklist(checks);
    setEmoAcknowledged(false);
    setNotes('');
    setError(null);
    setWorkerAcceptance(null);
    setWorkerIdentifier('');
    setWorkerPassword('');
    setAcceptanceError(null);
    setAcceptanceNotice(null);
  }, [deliveryContext]);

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

  function resetTerminal() {
    setVerification(null);
    setSelectedEmployeeId('');
    setSelectedEppIds([]);
    setSpecialSelection({});
    setChecklist({});
    setEmoAcknowledged(false);
    setNotes('');
    setIdempotencyKey(newIdempotencyKey());
    setError(null);
    setSuccess(null);
    setWorkerAcceptance(null);
    setWorkerIdentifier('');
    setWorkerPassword('');
    setAcceptanceError(null);
    setAcceptanceNotice(null);
  }

  async function runBiometric() {
    if (!selectedEmployeeId) {
      setError('Selecciona primero al trabajador.');
      return;
    }
    setError(null);
    setSuccess(null);
    try {
      const result = await identify({
        employee_id: selectedEmployeeId,
        device_id: deviceId.trim() || 'TERMINAL-SST-01',
        device_model: 'Lector biométrico (simulado)',
        app_version: 'OPTIMUS-terminal-1.0',
        provider: 'mock',
      }).unwrap();
      setVerification(result);
      setIdempotencyKey(newIdempotencyKey());
      setSuccess(
        `Identidad verificada: ${result.employee.employee_name}. Proveedor ${result.provider}${result.simulated ? ' (simulación)' : ''}.`,
      );
    } catch (err) {
      setVerification(null);
      setError(
        queryErrorMessage(err, 'No se pudo verificar la identidad del trabajador.'),
      );
    }
  }

  function toggleEpp(eppId: string) {
    setSelectedEppIds((prev) =>
      prev.includes(eppId)
        ? prev.filter((id) => id !== eppId)
        : [...prev, eppId],
    );
  }

  async function acceptWithPassword() {
    if (!deliveryContext) return;
    setAcceptanceError(null);
    setAcceptanceNotice(null);
    if (!workerIdentifier.trim() || !workerPassword) {
      setAcceptanceError(
        'El trabajador debe ingresar su correo o documento y su contraseña.',
      );
      return;
    }
    setAccepting(true);
    try {
      const result = await verifyWorkerAcceptance({
        employee_id: deliveryContext.worker.id,
        identifier: workerIdentifier.trim(),
        password: workerPassword,
      }).unwrap();
      setWorkerAcceptance({
        method: 'password',
        identifier: workerIdentifier.trim(),
        password: workerPassword,
        employeeName: result.employee_name,
      });
      setAcceptanceNotice(
        `Aceptación registrada por ${result.employee_name} con su usuario y contraseña. No se inició sesión.`,
      );
    } catch (acceptanceFailure) {
      setAcceptanceError(
        queryErrorMessage(
          acceptanceFailure,
          'No se pudo validar el usuario y la contraseña del trabajador.',
        ),
      );
    } finally {
      setAccepting(false);
    }
  }

  async function acceptWithBiometric() {
    if (!deliveryContext) return;
    setAcceptanceError(null);
    setAcceptanceNotice(null);
    setAccepting(true);
    try {
      const result = await identify({
        employee_id: deliveryContext.worker.id,
        device_id: deviceId.trim() || 'TERMINAL-SST-01',
        device_model: 'Lector biométrico (simulado)',
        app_version: 'OPTIMUS-terminal-1.0',
        provider: 'mock',
      }).unwrap();
      setWorkerAcceptance({
        method: 'biometric',
        verificationId: result.verification_id,
        employeeName: result.employee.employee_name,
      });
      setAcceptanceNotice(
        `Aceptación registrada con la huella de ${result.employee.employee_name}.${
          result.simulated ? ' Verificación simulada del lector.' : ''
        }`,
      );
    } catch (acceptanceFailure) {
      setAcceptanceError(
        queryErrorMessage(
          acceptanceFailure,
          'No se pudo registrar la aceptación con huella.',
        ),
      );
    } finally {
      setAccepting(false);
    }
  }

  async function submitDelivery() {
    if (!deliveryContext || !verification) return;
    setError(null);
    if (!workerAcceptance) {
      setError(
        'El trabajador debe aceptar la entrega con su usuario y contraseña o con su huella antes de generar el comprobante.',
      );
      return;
    }
    if (selectedItems.length === 0) {
      setError('Selecciona al menos un EPP para entregar.');
      return;
    }
    if (deliveryContext.checklist_template.some((item) => !checklist[item.code])) {
      setError(
        'Debes completar todo el checklist de capacitación antes de la entrega.',
      );
      return;
    }
    if (requiresEmoAck && !emoAcknowledged) {
      setError(
        'El EMO no está vigente. Marca la autorización expresa de SST para continuar.',
      );
      return;
    }
    for (const item of selectedItems) {
      if (item.is_special || item.requires_serial) {
        if (!specialSelection[item.epp_id]) {
          setError(`Selecciona el serial del EPP ${item.name}.`);
          return;
        }
      }
    }

    try {
      const result = await createDelivery({
        idempotency_key: idempotencyKey,
        employee_id: deliveryContext.worker.id,
        site_id: deliveryContext.worker.site_id,
        area_id: deliveryContext.worker.area_id,
        position_id: deliveryContext.worker.position_id,
        biometric_verification_id:
          workerAcceptance.method === 'biometric'
            ? workerAcceptance.verificationId ?? verification.verification_id
            : verification.verification_id,
        worker_acceptance:
          workerAcceptance.method === 'password'
            ? {
                method: 'password',
                identifier: workerAcceptance.identifier,
                password: workerAcceptance.password,
              }
            : {
                method: 'biometric',
                biometric_verification_id:
                  workerAcceptance.verificationId ??
                  verification.verification_id,
              },
        device_id: deviceId.trim() || null,
        app_version: 'OPTIMUS-terminal-1.0',
        emo_acknowledged: emoAcknowledged,
        notes: notes.trim() || null,
        items: selectedItems.map((item) => ({
          epp_id: item.epp_id,
          special_item_id:
            item.is_special || item.requires_serial
              ? specialSelection[item.epp_id]
              : null,
          quantity:
            item.is_special || item.requires_serial ? 1 : item.quantity,
        })),
        checklist: deliveryContext.checklist_template.map((item) => ({
          item_code: item.code,
          completed: Boolean(checklist[item.code]),
        })),
      }).unwrap();
      setReceipt(result);
      setSuccess(
        `Entrega registrada. Comprobante ${result.receipt_number} con hash SHA-256.`,
      );
      setIdempotencyKey(newIdempotencyKey());
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar la entrega de EPP.'));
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
    <section className="panel panel--module delivery-terminal">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Terminal de entrega</span>
          <h2>Entrega de EPP con identificación biométrica</h2>
          <p>
            Sesión administrativa, verificación de identidad, validación de EMO,
            checklist de capacitación, descuento de inventario y comprobante con
            hash SHA-256.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => setHistoryOpen(true)}
          >
            Historial de entregas
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={resetTerminal}
          >
            Nueva sesión
          </button>
        </div>
      </div>

      <div className="delivery-admin-bar">
        <span className="badge badge--sst">Sesión administrativa</span>
        <span className="table-secondary">
          Operador: {context?.user_id ?? 'Usuario SST'} · Dispositivo:
        </span>
        <input
          className="input input--compact"
          value={deviceId}
          onChange={(event) => setDeviceId(event.target.value)}
          aria-label="Identificador del dispositivo"
        />
        <span className="table-secondary">
          {context?.read_only
            ? 'Empresa en solo lectura: no se pueden registrar entregas.'
            : 'Los movimientos quedan auditados en OPTIMUS.'}
        </span>
      </div>

      {!canManage && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="warning">
            Se requiere el permiso <strong>sst.manage</strong> y una empresa
            habilitada para registrar entregas.
          </Alert>
        </div>
      )}
      {success && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <div className="delivery-grid">
        <div className="delivery-step">
          <div className="delivery-step-head">
            <span className="delivery-step-number">1</span>
            <div>
              <h3>Identificación del trabajador</h3>
              <p>Busca por nombre o documento y captura la huella.</p>
            </div>
          </div>

          <label className="field">
            <span>Buscar trabajador</span>
            <input
              className="input"
              placeholder="Nombre o documento"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              disabled={Boolean(verification)}
            />
          </label>

          {!verification && (
            <div className="delivery-worker-list">
              {employees.slice(0, 8).map((employee) => (
                <button
                  key={employee.id}
                  type="button"
                  className={`delivery-worker-card${selectedEmployeeId === employee.id ? ' delivery-worker-card--active' : ''}`}
                  onClick={() => {
                    setSelectedEmployeeId(employee.id);
                    setVerification(null);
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
              {employees.length === 0 && (
                <p className="table-secondary">
                  Escribe al menos dos caracteres para buscar colaboradores
                  activos.
                </p>
              )}
            </div>
          )}

          {selectedWorker && !verification && (
            <div className="delivery-biometric">
              <div>
                <strong>{selectedWorker.employee_name}</strong>
                <p className="table-secondary">
                  {selectedWorker.document_type}{' '}
                  {selectedWorker.document_number} ·{' '}
                  {selectedWorker.position_name ?? 'Sin cargo'}
                </p>
              </div>
              <button
                type="button"
                className="button button--primary"
                disabled={identifying || !canManage}
                onClick={() => void runBiometric()}
              >
                {identifying ? 'Capturando huella…' : 'Capturar huella y verificar'}
              </button>
              <p className="table-secondary delivery-hint">
                El proveedor biométrico actual es una simulación de terminal. La
                huella real requiere el SDK del lector y la app móvil nativa.
              </p>
            </div>
          )}

          {verification && (
            <div className="delivery-verified">
              <span className="delivery-verified-icon">✓</span>
              <div>
                <strong>{verification.employee.employee_name}</strong>
                <p className="table-secondary">
                  Documento {verification.employee.document_number} · verificación{' '}
                  {verification.verification_id.slice(0, 8)}… · proveedor{' '}
                  {verification.provider}
                  {verification.simulated ? ' (simulación)' : ''}
                </p>
              </div>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setVerification(null)}
              >
                Cambiar
              </button>
            </div>
          )}
        </div>

        <div className="delivery-step">
          <div className="delivery-step-head">
            <span className="delivery-step-number">2</span>
            <div>
              <h3>Contexto SST y EPP a entregar</h3>
              <p>
                EMO, restricciones, profesiograma y matriz de EPP del cargo.
              </p>
            </div>
          </div>

          {!verification && (
            <p className="table-secondary">
              Primero verifica la identidad del trabajador para cargar su
              contexto.
            </p>
          )}
          {verification && loadingContext && (
            <p className="table-secondary">Cargando contexto del trabajador…</p>
          )}
          {verification && contextError && (
            <Alert tone="error">
              No se pudo cargar el contexto del trabajador. Revisa que tenga sede,
              cargo y matriz de EPP.
            </Alert>
          )}

          {verification && deliveryContext && (
            <>
              <DeliveryContextSummary context={deliveryContext} />
              {deliveryContext.warnings.length > 0 && (
                <div className="delivery-warnings">
                  {deliveryContext.warnings.map((warning) => (
                    <Alert key={warning} tone="warning">
                      {warning}
                    </Alert>
                  ))}
                </div>
              )}
              {noApto && (
                <Alert tone="error">
                  Último EMO NO APTO. La entrega está bloqueada hasta que SST
                  autorice y actualice el concepto médico.
                </Alert>
              )}
              {hasRestrictions && (
                <Alert tone="info">
                  Restricciones activas:{' '}
                  {deliveryContext.restrictions
                    .map((restriction) => restriction.description)
                    .join(' · ')}
                </Alert>
              )}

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
                    : item.stock < item.quantity;
                  return (
                    <div
                      key={item.epp_id}
                      className={`delivery-epp-card${selected ? ' delivery-epp-card--selected' : ''}${unavailable ? ' delivery-epp-card--unavailable' : ''}`}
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
                            {item.code} · cantidad {item.quantity} ·{' '}
                            {needsSerial
                              ? `${item.special_items.length} serial(es) disponible(s)`
                              : `stock ${item.stock}`}
                          </span>
                        </span>
                      </label>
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
            </>
          )}
        </div>

        <div className="delivery-step">
          <div className="delivery-step-head">
            <span className="delivery-step-number">3</span>
            <div>
              <h3>Capacitación y cierre</h3>
              <p>
                Checklist obligatorio, autorización EMO si aplica y comprobante.
              </p>
            </div>
          </div>

          {!deliveryContext && (
            <p className="table-secondary">
              El checklist se habilita cuando el trabajador está identificado.
            </p>
          )}
          {deliveryContext && (
            <>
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

              <label className="field">
                <span>Observaciones de la entrega</span>
                <textarea
                  className="input"
                  rows={2}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </label>

              <div className="delivery-worker-acceptance">
                <div className="delivery-step-head">
                  <span className="delivery-step-number">4</span>
                  <div>
                    <h3>Aceptación del trabajador en el teléfono</h3>
                    <p>
                      Entrega el teléfono al trabajador. No inicia sesión:
                      acepta con su usuario y contraseña o con su huella, como
                      firma digital de la entrega.
                    </p>
                  </div>
                </div>
                {acceptanceNotice && (
                  <Alert tone="success">{acceptanceNotice}</Alert>
                )}
                {acceptanceError && (
                  <Alert tone="error">{acceptanceError}</Alert>
                )}
                {workerAcceptance ? (
                  <div className="delivery-verified">
                    <span className="delivery-verified-icon">✓</span>
                    <div>
                      <strong>{workerAcceptance.employeeName}</strong>
                      <p className="table-secondary">
                        Aceptación con{' '}
                        {workerAcceptance.method === 'password'
                          ? 'usuario y contraseña'
                          : 'huella'}{' '}
                        en el teléfono de SST. No se inició sesión.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => {
                        setWorkerAcceptance(null);
                        setAcceptanceNotice(null);
                        setWorkerPassword('');
                      }}
                    >
                      Cambiar
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost"
                        disabled={accepting || !canManage}
                        onClick={() => void acceptWithBiometric()}
                      >
                        {accepting
                          ? 'Capturando…'
                          : 'Aceptar con huella del trabajador'}
                      </button>
                    </div>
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
                          onChange={(event) =>
                            setWorkerPassword(event.target.value)
                          }
                          autoComplete="new-password"
                          placeholder="Contraseña personal"
                        />
                      </label>
                    </div>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--primary"
                        disabled={accepting || !canManage}
                        onClick={() => void acceptWithPassword()}
                      >
                        {accepting
                          ? 'Validando…'
                          : 'Aceptar con usuario y contraseña'}
                      </button>
                    </div>
                    <p className="table-secondary">
                      La contraseña solo se usa para validar la firma digital
                      del trabajador; no se inicia sesión ni se almacena en el
                      comprobante.
                    </p>
                  </>
                )}
              </div>

              <div className="delivery-summary">
                <span>{selectedItems.length} EPP seleccionados</span>
                <span>
                  {deliveryContext.checklist_template.filter(
                    (item) => checklist[item.code],
                  ).length}
                  /{deliveryContext.checklist_template.length} checklist
                </span>
                <span>
                  {requiresEmoAck
                    ? emoAcknowledged
                      ? 'EMO autorizado'
                      : 'EMO pendiente de autorización'
                    : 'EMO vigente'}
                </span>
              </div>

              <button
                type="button"
                className="button button--primary delivery-submit"
                disabled={
                  !canManage ||
                  delivering ||
                  !verification ||
                  !workerAcceptance ||
                  noApto ||
                  selectedItems.length === 0
                }
                onClick={() => void submitDelivery()}
              >
                {delivering
                  ? 'Registrando entrega…'
                  : 'Confirmar entrega y generar comprobante'}
              </button>
            </>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(receipt)}
        title={receipt ? `Comprobante ${receipt.receipt_number}` : 'Comprobante'}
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
                onClick={() => void printReceipt()}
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
            </div>
            {receipt.receipt_html ? (
              <iframe
                className="receipt-preview"
                title={receipt.receipt_number}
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
      </Modal>

      <Modal
        open={historyOpen}
        title="Historial de entregas de EPP"
        eyebrow="SST · Trazabilidad"
        wide
        onClose={() => setHistoryOpen(false)}
      >
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Comprobante</th>
                <th>Trabajador</th>
                <th>Fecha</th>
                <th>Ítems</th>
                <th>Aceptación</th>
                <th>Dispositivo</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {(deliveriesData?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <span className="table-secondary">
                      Aún no hay entregas registradas.
                    </span>
                  </td>
                </tr>
              )}
              {(deliveriesData?.items ?? []).map((delivery: EppDelivery) => (
                <tr key={delivery.id}>
                  <td>{delivery.receipt_number ?? '—'}</td>
                  <td>
                    <div className="table-primary">{delivery.employee_name}</div>
                    <div className="table-secondary">
                      {delivery.document_number} · {delivery.site_name}
                    </div>
                  </td>
                  <td>{delivery.delivered_at.slice(0, 16).replace('T', ' ')}</td>
                  <td>{delivery.item_count}</td>
                  <td>
                    {delivery.worker_acceptance_method
                      ? delivery.worker_acceptance_method === 'password'
                        ? 'Contraseña'
                        : delivery.worker_acceptance_method === 'biometric'
                          ? 'Huella'
                          : 'Asistida por SST'
                      : 'Sin registrar'}
                  </td>
                  <td>{delivery.device_id ?? '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => {
                        setReceiptDeliveryId(delivery.id);
                        setHistoryOpen(false);
                      }}
                    >
                      Ver comprobante
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    </section>
  );
}

function DeliveryContextSummary({ context }: { context: EppDeliveryContext }) {
  return (
    <div className="delivery-context">
      <div className="delivery-worker-head">
        <div>
          <strong>{context.worker.employee_name}</strong>
          <p className="table-secondary">
            {context.worker.document_number} ·{' '}
            {context.worker.position_name ?? 'Sin cargo'} ·{' '}
            {context.worker.area_name ?? 'Sin área'} ·{' '}
            {context.worker.site_name ?? 'Sin sede'}
          </p>
          <p className="table-secondary">
            Sexo: {context.worker.gender ?? 'Sin especificar'} · Tallas: camisa{' '}
            {context.worker.shirt_size ?? '—'} / pantalón{' '}
            {context.worker.pants_size ?? '—'} / botas{' '}
            {context.worker.boot_size ?? '—'}
          </p>
        </div>
        <span className="badge badge--sst">
          {context.profesiogram
            ? `Profesiograma v${context.profesiogram.version}`
            : 'Sin profesiograma'}
        </span>
      </div>
      <div className="detail-grid">
        <div>
          <dt>Último EMO</dt>
          <dd>
            {context.exam
              ? `${EXAM_LABELS[context.exam.exam_type] ?? context.exam.exam_type} · ${context.exam.performed_date ?? 'sin fecha'}`
              : 'Sin EMO finalizado'}
          </dd>
        </div>
        <div>
          <dt>Concepto</dt>
          <dd>
            {context.exam?.concept
              ? (CONCEPT_LABELS[context.exam.concept] ?? context.exam.concept)
              : '—'}
          </dd>
        </div>
        <div>
          <dt>Próximo examen</dt>
          <dd>{context.exam?.next_exam_date ?? 'Sin programar'}</dd>
        </div>
        <div>
          <dt>Restricciones</dt>
          <dd>
            {context.restrictions.length > 0
              ? `${context.restrictions.length} activa(s)`
              : 'Ninguna'}
          </dd>
        </div>
      </div>
    </div>
  );
}

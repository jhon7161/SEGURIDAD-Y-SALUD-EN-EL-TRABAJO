import { forwardRef, useCallback, useImperativeHandle, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import { formatDateOnly } from '../../lib/format';
import {
  useAssignCompanyArlContractMutation,
  useCreateUploadUrlMutation,
  useGetCompanyArlContractsQuery,
} from '../api/tenantApi';
import { uploadFileToSignedUrl } from './files';
import { OpenFileButton } from './OpenFileButton';

const ARL_PROVIDERS = [
  'ARL Sura',
  'ARL Positiva',
  'ARL Colmena',
  'ARL Bolívar',
  'AXA Colpatria ARL',
  'Seguros del Estado ARL',
  'ARL Liberty',
  'ARL Mapfre',
];

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface CompanyArlContractCardHandle {
  openForm: () => void;
}

interface CompanyArlContractCardProps {
  showStandardLink?: boolean;
  /** Oculta el botón interno cuando la acción se muestra en el encabezado. */
  hideAction?: boolean;
}

export const CompanyArlContractCard = forwardRef<
  CompanyArlContractCardHandle,
  CompanyArlContractCardProps
>(function CompanyArlContractCard(
  { showStandardLink = false, hideAction = false },
  ref,
) {
  const context = useAppSelector((state) => state.auth.context);
  const { data, isLoading, isError, refetch } = useGetCompanyArlContractsQuery(
    undefined,
    { refetchOnMountOrArgChange: true },
  );
  const [assignContract, { isLoading: saving }] =
    useAssignCompanyArlContractMutation();
  const [createUploadUrl, { isLoading: uploading }] =
    useCreateUploadUrlMutation();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    provider_name: '',
    contract_number: '',
    start_date: today(),
    notes: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canManage =
    !context?.read_only &&
    ((context?.permissions.includes('employee.update') ?? false) ||
      (context?.permissions.includes('sst.manage') ?? false));
  const current = data?.current ?? null;
  const retired = (data?.items ?? []).filter(
    (contract) => contract.status === 'retired',
  );

  const openForm = useCallback(() => {
    setForm({
      provider_name: '',
      contract_number: '',
      start_date: today(),
      notes: '',
    });
    setFile(null);
    setError(null);
    setNotice(null);
    setOpen(true);
  }, []);

  useImperativeHandle(ref, () => ({ openForm }), [openForm]);

  function closeForm() {
    setOpen(false);
    setError(null);
    setFile(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.provider_name.trim()) {
      setError('Escribe el nombre de la ARL con la que tiene contrato la empresa.');
      return;
    }
    if (!form.contract_number.trim()) {
      setError('Escribe el número de contrato de la empresa con la ARL.');
      return;
    }
    if (!form.start_date) {
      setError('Selecciona la fecha de inicio del contrato.');
      return;
    }
    if (file && file.type !== 'application/pdf') {
      setError('El contrato de la ARL debe ser un PDF.');
      return;
    }
    if (file && file.size > 10 * 1024 * 1024) {
      setError('El contrato supera el límite de 10 MB.');
      return;
    }
    try {
      let documentPath: string | null = null;
      if (file) {
        const upload = await createUploadUrl({
          purpose: 'standard_evidence',
          file_name: file.name,
          mime_type: 'application/pdf',
          size_bytes: file.size,
        }).unwrap();
        await uploadFileToSignedUrl(upload, file);
        documentPath = upload.path;
      }
      await assignContract({
        provider_name: form.provider_name.trim(),
        contract_number: form.contract_number.trim(),
        start_date: form.start_date,
        document_path: documentPath,
        document_name: file?.name ?? null,
        notes: form.notes.trim() || null,
      }).unwrap();
      setOpen(false);
      setFile(null);
      setNotice(
        'ARL de la empresa guardada. Si había un contrato anterior, quedó en el historial.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la ARL de la empresa.'));
    }
  }

  return (
    <section
      className="company-arl-card"
      id="arl"
      aria-labelledby="company-arl-title"
    >
      <div className="company-arl-card__head">
        <div>
          <span className="eyebrow">SST · 1.1.4</span>
          <h3 id="company-arl-title">ARL de la empresa</h3>
          <p>
            Registra la ARL con la que la empresa tiene el contrato. Es distinta
            de la ARL de cada trabajador y se conserva el historial de cambios.
          </p>
        </div>
        {canManage && !hideAction && (
          <button
            type="button"
            className="button button--primary button--small"
            onClick={openForm}
          >
            {current ? 'Cambiar ARL de la empresa' : 'Asignar ARL de la empresa'}
          </button>
        )}
      </div>

      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {isError && (
        <Alert tone="error">
          No se pudo cargar la ARL de la empresa.
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void refetch()}
          >
            Reintentar
          </button>
        </Alert>
      )}
      {isLoading && (
        <p className="table-secondary">Cargando ARL de la empresa…</p>
      )}

      {!isLoading && !current && (
        <Alert tone="warning">
          Aún no has registrado la ARL con la que la empresa tiene contrato.
          {canManage
            ? ' Usa el botón Asignar ARL a empresa para registrarla.'
            : ' Pide a SST o al administrador que la registre.'}
        </Alert>
      )}

      {current && (
        <div className="company-arl-current">
          <div>
            <span className="stat-label">ARL actual</span>
            <strong>{current.provider_name}</strong>
          </div>
          <div>
            <span className="stat-label">Contrato</span>
            <strong>{current.contract_number}</strong>
            {current.document_path && (
              <OpenFileButton
                bucket="sst-evidence"
                path={current.document_path}
                label="Ver contrato"
              />
            )}
          </div>
          <div>
            <span className="stat-label">Vigente desde</span>
            <strong>{formatDateOnly(current.start_date)}</strong>
          </div>
          <div>
            <span className="stat-label">Estado</span>
            <span className="badge badge--self-compliant">Vigente</span>
          </div>
        </div>
      )}

      {retired.length > 0 && (
        <details className="company-arl-history">
          <summary>Historial de ARL de la empresa ({retired.length})</summary>
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>ARL</th>
                  <th>Contrato</th>
                  <th>Inicio</th>
                  <th>Fin</th>
                  <th>Estado</th>
                  <th>Contrato PDF</th>
                </tr>
              </thead>
              <tbody>
                {retired.map((contract) => (
                  <tr key={contract.id}>
                    <td>
                      <strong>{contract.provider_name}</strong>
                    </td>
                    <td>{contract.contract_number}</td>
                    <td>{formatDateOnly(contract.start_date)}</td>
                    <td>{formatDateOnly(contract.end_date)}</td>
                    <td>
                      <span className="badge badge--self-partial">Retirada</span>
                    </td>
                    <td>
                      {contract.document_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={contract.document_path}
                          label="Ver contrato"
                        />
                      ) : (
                        <span className="table-secondary">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {showStandardLink && (
        <p className="company-arl-link">
          Este registro alimenta el estándar 1.1.4.{' '}
          <Link to="/app/sst?seccion=estandares&estandar=1.1.4&tab=registro#arl">
            Abrir estándar 1.1.4
          </Link>
        </p>
      )}

      <FullScreenView
        open={open}
        title={current ? 'Cambiar ARL de la empresa' : 'Asignar ARL de la empresa'}
        eyebrow="SST · 1.1.4 · Contrato de ARL"
        onClose={closeForm}
      >
        <form className="form-section" onSubmit={submit}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          {current && (
            <Alert tone="info">
              <strong>ARL actual:</strong> {current.provider_name} (contrato{' '}
              {current.contract_number}) desde{' '}
              {formatDateOnly(current.start_date)}. Al guardar, quedará retirada
              en el historial.
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>ARL con contrato con la empresa *</span>
              <input
                className="input"
                list="company-arl-providers"
                value={form.provider_name}
                onChange={(event) =>
                  setForm({ ...form, provider_name: event.target.value })
                }
                placeholder="Ej.: ARL Sura"
              />
              <datalist id="company-arl-providers">
                {ARL_PROVIDERS.map((provider) => (
                  <option key={provider} value={provider} />
                ))}
              </datalist>
            </label>
            <label className="field">
              <span>Número de contrato *</span>
              <input
                className="input"
                value={form.contract_number}
                onChange={(event) =>
                  setForm({ ...form, contract_number: event.target.value })
                }
                placeholder="Ej.: CT-ARL-2026-001"
              />
            </label>
            <label className="field">
              <span>Fecha de inicio del contrato *</span>
              <input
                className="input"
                type="date"
                value={form.start_date}
                onChange={(event) =>
                  setForm({ ...form, start_date: event.target.value })
                }
              />
            </label>
          </div>
          <label className="field">
            <span>Contrato PDF</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <span className="field-hint">
              Opcional. Se guarda como evidencia del contrato de la empresa con
              la ARL.
            </span>
          </label>
          <label className="field">
            <span>Observaciones</span>
            <textarea
              className="input"
              rows={3}
              value={form.notes}
              onChange={(event) =>
                setForm({ ...form, notes: event.target.value })
              }
              placeholder="Ej.: renovación anual, cambio de intermediario o número de póliza."
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={closeForm}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={saving || uploading}
            >
              {saving || uploading ? 'Guardando…' : 'Guardar ARL de la empresa'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
});

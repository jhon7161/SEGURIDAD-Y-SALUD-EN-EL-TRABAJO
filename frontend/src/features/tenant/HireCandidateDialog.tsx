import { useEffect, useState } from 'react';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { queryErrorMessage } from '../../lib/api';
import {
  useCreateUploadUrlMutation,
  useGetAreasQuery,
  useGetJobProfilesQuery,
  useGetPositionsQuery,
  useGetTenantSitesQuery,
  useHireApplicationMutation,
  type Application,
} from '../api/tenantApi';

interface HireCandidateDialogProps {
  open: boolean;
  application: Application | null;
  onClose: () => void;
  onHired: () => void;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function HireCandidateDialog({
  open,
  application,
  onClose,
  onHired,
}: HireCandidateDialogProps) {
  const { data: sitesData } = useGetTenantSitesQuery(undefined, {
    skip: !open,
  });
  const { data: areasData } = useGetAreasQuery(undefined, { skip: !open });
  const { data: positionsData } = useGetPositionsQuery(undefined, {
    skip: !open,
  });
  const { data: profilesData } = useGetJobProfilesQuery(undefined, {
    skip: !open,
  });
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [hire, { isLoading: hiring }] = useHireApplicationMutation();

  const [siteId, setSiteId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [jobProfileId, setJobProfileId] = useState('');
  const [contractType, setContractType] = useState('indefinido');
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState('');
  const [salary, setSalary] = useState('');
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open || !application) return;
    setSiteId(application.site_id ?? '');
    setAreaId(application.area_id ?? '');
    setPositionId(application.position_id ?? '');
    setJobProfileId(application.job_profile_id ?? '');
    setContractType('indefinido');
    setStartDate(today());
    setEndDate('');
    setSalary('');
    setContractFile(null);
    setError(null);
    setUploading(false);
  }, [open, application]);

  const positions = positionsData?.items ?? [];
  const profiles = profilesData ?? [];
  const requiresEndDate = contractType !== 'indefinido';

  function handlePositionChange(value: string) {
    setPositionId(value);
    const position = positions.find((item) => item.id === value);
    if (position?.job_profile_id) {
      setJobProfileId(position.job_profile_id);
    }
  }

  function handleContractTypeChange(value: string) {
    setContractType(value);
    if (value === 'indefinido') {
      setEndDate('');
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!application) return;
    if (!siteId) {
      setError('Selecciona la sede del colaborador.');
      return;
    }
    if (!positionId) {
      setError(
        'Selecciona el puesto de trabajo. Si el cargo es nuevo, primero debe existir en la estructura de cargos.',
      );
      return;
    }
    if (!application.document_number) {
      setError('El candidato no registró su documento en la postulación.');
      return;
    }
    if (!contractFile) {
      setError('Carga el PDF del contrato firmado antes de contratar.');
      return;
    }
    if (requiresEndDate && !endDate) {
      setError(
        'Este tipo de contrato exige fecha de terminación. El contrato indefinido no lleva fecha de fin.',
      );
      return;
    }
    if (requiresEndDate && endDate < startDate) {
      setError('La fecha de terminación no puede ser anterior a la de inicio.');
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const signed = await createUploadUrl({
        purpose: 'contract',
        file_name: contractFile.name,
        mime_type: 'application/pdf',
        size_bytes: contractFile.size,
      }).unwrap();
      const upload = await fetch(signed.signed_url, {
        method: 'PUT',
        body: contractFile,
        headers: { 'Content-Type': 'application/pdf' },
      });
      if (!upload.ok) throw new Error('No se pudo subir el contrato firmado');

      const fallbackName = application.full_name.split(' ');
      await hire({
        applicationId: application.id,
        employee: {
          site_id: siteId,
          area_id: areaId || null,
          position_id: positionId,
          job_profile_id: jobProfileId || null,
          document_type: application.document_type ?? 'CC',
          document_number: application.document_number,
          first_name:
            application.first_name ?? fallbackName[0] ?? application.full_name,
          last_name:
            application.last_name ?? fallbackName.slice(1).join(' ') ?? null,
          email: application.email,
          phone: application.phone,
          hire_date: startDate,
        },
        contract_type: contractType,
        contract_file_path: signed.path,
        start_date: startDate,
        end_date: requiresEndDate ? endDate || null : null,
        salary: salary ? Number(salary) : null,
      }).unwrap();

      onHired();
      onClose();
    } catch (submitError) {
      setError(
        queryErrorMessage(submitError, 'No se pudo contratar al candidato.'),
      );
    } finally {
      setUploading(false);
    }
  }

  const busy = hiring || uploading;

  return (
    <FullScreenView
      open={open}
      title="Contratar candidato seleccionado"
      eyebrow="Jurídica · Contratación"
      onClose={onClose}
      wide
    >
      <form className="form-section" onSubmit={handleSubmit}>
        {error && <Alert tone="error">{error}</Alert>}
        {application && (
          <Alert tone="info">
            <strong>{application.full_name}</strong> ·{' '}
            {application.document_type ?? 'DOC'}{' '}
            {application.document_number ?? 'sin documento'} ·{' '}
            {application.email} · {application.phone ?? 'sin teléfono'}
            <div className="form-note">
              Los datos se toman de la postulación. La contratación solo queda
              válida con el contrato firmado adjunto.
            </div>
          </Alert>
        )}
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Sede *</span>
            <select
              className="input"
              value={siteId}
              onChange={(event) => setSiteId(event.target.value)}
              required
            >
              <option value="">Selecciona…</option>
              {(sitesData?.items ?? []).map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={areaId}
              onChange={(event) => setAreaId(event.target.value)}
            >
              <option value="">Sin área</option>
              {(areasData?.items ?? []).map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Puesto de trabajo *</span>
            <select
              className="input"
              value={positionId}
              onChange={(event) => handlePositionChange(event.target.value)}
              required
            >
              <option value="">Selecciona…</option>
              {positions.map((position) => (
                <option key={position.id} value={position.id}>
                  {position.name}
                </option>
              ))}
            </select>
            <span className="field-hint">
              Si el cargo es nuevo, créalo primero en la estructura de cargos.
            </span>
          </label>
          <label className="field">
            <span>Perfil de cargo</span>
            <select
              className="input"
              value={jobProfileId}
              onChange={(event) => setJobProfileId(event.target.value)}
            >
              <option value="">Sin perfil</option>
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}
                </option>
              ))}
            </select>
            <span className="field-hint">
              Define los cursos, diplomas y certificados que habilitan turnos.
            </span>
          </label>
          <label className="field">
            <span>Tipo de contrato</span>
            <select
              className="input"
              value={contractType}
              onChange={(event) =>
                handleContractTypeChange(event.target.value)
              }
            >
              <option value="indefinido">Indefinido</option>
              <option value="fijo">Fijo</option>
              <option value="obra_labor">Obra o labor</option>
              <option value="aprendizaje">Aprendizaje</option>
              <option value="prestacion_servicios">Prestación de servicios</option>
              <option value="practicante">Practicante</option>
            </select>
            <span className="field-hint">
              {requiresEndDate
                ? 'Este tipo de contrato requiere fecha de terminación.'
                : 'El contrato indefinido no lleva fecha de terminación.'}
            </span>
          </label>
          <label className="field">
            <span>Fecha de inicio *</span>
            <input
              className="input"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              required
            />
          </label>
          {requiresEndDate && (
            <label className="field">
              <span>Fecha de terminación *</span>
              <input
                className="input"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                min={startDate}
                required
              />
            </label>
          )}
          <label className="field">
            <span>Salario (COP)</span>
            <input
              className="input"
              type="number"
              min="0"
              value={salary}
              onChange={(event) => setSalary(event.target.value)}
            />
          </label>
          <label className="field field--span-2">
            <span>Contrato firmado (PDF) *</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) =>
                setContractFile(event.target.files?.[0] ?? null)
              }
              required
            />
            <span className="field-hint">
              Obligatorio. Al contratar inicia el cronómetro del contrato y el
              proceso de afiliaciones e inducción.
            </span>
          </label>
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={busy}
          >
            Cancelar
          </button>
          <button type="submit" className="button button--primary" disabled={busy}>
            {busy ? 'Contratando…' : 'Contratar y continuar proceso'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}

import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import {
  useCompleteSstMissionMutation,
  type SstCampaignMission,
} from '../../api/tenantApi';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';
import { monthlyActivityDefinition } from './monthlyActivities';

interface MonthlyActivityDialogProps {
  open: boolean;
  mission: SstCampaignMission | null;
  onClose: () => void;
  onCompleted?: (mission: SstCampaignMission) => void;
}

export function MonthlyActivityDialog({
  open,
  mission,
  onClose,
  onCompleted,
}: MonthlyActivityDialogProps) {
  const [completeMission, { isLoading }] = useCompleteSstMissionMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const definition = mission ? monthlyActivityDefinition(mission.code) : null;
  const items = definition?.checklist ?? [
    { key: 'reviewed', label: 'Actividad revisada en el módulo' },
    { key: 'supports', label: 'Soportes del mes cargados' },
    { key: 'commitments', label: 'Compromisos y pendientes cerrados' },
  ];

  const allChecked = items.length > 0 && items.every((item) => checked[item.key]);
  const canSubmit =
    allChecked &&
    !isLoading &&
    (notes.trim().length >= 5 || Boolean(file));

  function toggle(key: string) {
    setChecked((current) => ({ ...current, [key]: !current[key] }));
  }

  async function submit() {
    if (!mission || !canSubmit) return;
    setError(null);
    try {
      let evidencePath: string | null = null;
      let evidenceName: string | null = null;
      if (file) {
        evidencePath = await uploadPdf(file);
        evidenceName = file.name;
      }
      await completeMission({
        id: mission.id,
        notes: notes.trim() || null,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        checklist: items.map((item) => ({
          key: item.key,
          label: item.label,
          completed: Boolean(checked[item.key]),
        })),
      }).unwrap();
      onCompleted?.(mission);
      onClose();
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'data' in err
          ? String(
              (err as { data?: { error?: { message?: string } } }).data?.error
                ?.message ?? 'No se pudo cerrar la actividad mensual.',
            )
          : err instanceof Error
            ? err.message
            : 'No se pudo cerrar la actividad mensual.';
      setError(message);
    }
  }

  if (!mission) return null;

  return (
    <FullScreenView
      open={open}
      title={mission.title}
      eyebrow="Ruta SST · Hacer · Cierre de actividad"
      onClose={onClose}
    >
      <div className="form-section monthly-dialog">
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <Alert tone="info" title="Qué estás cerrando">
          {definition?.intro ??
            'Marca el checklist y deja la nota o evidencia del mes. El cierre queda en la campaña, no reemplaza el registro del módulo.'}
        </Alert>
        {mission.action_path && (
          <Link
            to={mission.action_path}
            className="button button--ghost button--small"
          >
            Abrir módulo y revisar datos
          </Link>
        )}

        <div className="inspection-checklist">
          <div className="inspection-checklist__head">
            <h4>Checklist de {definition?.shortTitle ?? 'la actividad'}</h4>
            <p>
              Marca cada punto solo si ya lo verificaste en el módulo. No se
              puede cerrar con puntos pendientes.
            </p>
          </div>
          {items.map((item) => (
            <label key={item.key} className="monthly-checklist__item">
              <input
                type="checkbox"
                checked={Boolean(checked[item.key])}
                onChange={() => toggle(item.key)}
              />
              <span>
                <strong>{item.label}</strong>
                {item.hint && <small>{item.hint}</small>}
              </span>
            </label>
          ))}
        </div>

        <label className="field">
          <span>Nota de cierre *</span>
          <textarea
            className="input"
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Ej.: reunión realizada el 12/12, acta firmada y compromisos asignados."
          />
        </label>
        <p className="table-secondary monthly-dialog__hint">
          La nota o la evidencia es obligatoria. Si adjuntas un PDF, puedes
          dejar la nota con el resumen del cierre.
        </p>

        <input
          ref={fileRef}
          type="file"
          accept="application/pdf"
          className="sr-only"
          aria-label="Evidencia del cierre mensual"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <div className="row-actions">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => fileRef.current?.click()}
          >
            {file ? `Cambiar ${file.name}` : 'Adjuntar PDF del mes'}
          </button>
        </div>

        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={!canSubmit}
            onClick={() => void submit()}
          >
            {isLoading ? 'Guardando…' : 'Cerrar actividad del mes'}
          </button>
        </div>
      </div>
    </FullScreenView>
  );
}

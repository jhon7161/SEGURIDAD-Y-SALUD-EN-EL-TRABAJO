import { useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useCreateSstStandardEvidenceMutation,
  type SstResourceApprovalInput, type SstStandardWorkspaceResponse,
} from '../../../api/tenantApi';
import { todayIso } from '../standardUi';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';

type Props = {
  workspace: SstStandardWorkspaceResponse;
  busy: boolean;
  setUploading: (status: boolean) => void;
  confirm: (approval: SstResourceApprovalInput) => Promise<void>;
};

export function BudgetApprovalForm({ workspace, busy, setUploading, confirm }: Props) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [selected, setSelected] = useState('');
  const [registered, setRegistered] = useState<{ id: string; date: string; name: string } | null>(null);
  const [error, setError] = useState('');
  const [uploading, updateBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  const { uploadPdf } = useStandardEvidenceUpload();
  const [createEvidence] = useCreateSstStandardEvidenceMutation();
  const today = todayIso();
  const supports = workspace.evidence.filter(e =>
    e.standard_code === '1.1.3' && e.signed_date && e.signed_date <= today &&
    e.file_path && !e.verification_block && e.validity !== 'expired' &&
    (e.year ?? Number(e.signed_date.slice(0, 4))) === workspace.year
  ).map(e => ({ id: e.id, name: e.file_name || e.title, date: e.signed_date! }));
  // La respuesta del alta puede llegar antes que la recarga de la ficha.
  if (registered && !workspace.evidence.some(e => e.id === registered.id)) supports.push(registered);
  const support = supports.find(e => e.id === selected);
  const valid = !!name.trim() && !!date && date <= today;
  const canConfirm = valid && !file && !busy && support?.date === date;

  function choose(next: File | null) {
    setError('');
    setFile(next);
    setSelected('');
    uploaded.current = null;
  }

  async function upload() {
    if (busy || !file) return;
    setError('');
    if (!valid) return setError('Indica quién aprobó y la fecha de firma del documento antes de cargarlo.');
    if (file.type !== 'application/pdf') return setError('El soporte firmado debe ser un archivo PDF.');
    if (!file.size || file.size > 10 * 1024 * 1024) return setError('Selecciona un PDF no vacío de máximo 10 MB.');
    updateBusy(true);
    setUploading(true);
    try {
      // Un reintento de registro reutiliza el PDF subido mientras no cambie la selección.
      const path = uploaded.current?.file === file ? uploaded.current.path : await uploadPdf(file);
      uploaded.current = { file, path };
      const { id } = await createEvidence({
        standard_code: '1.1.3', year: workspace.year,
        title: ('Presupuesto SST ' + workspace.year + ' aprobado — ' + file.name).slice(0, 180),
        entity_name: name.trim(), file_path: path, file_name: file.name, signed_date: date,
      }).unwrap();
      setRegistered({ id, name: file.name, date });
      setSelected(id);
      setFile(null);
      uploaded.current = null;
      if (input.current) input.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : queryErrorMessage(err, 'No se pudo registrar el soporte.'));
    } finally {
      updateBusy(false);
      setUploading(false);
    }
  }

  return (
    <section className="form-section standard-budget-approval" aria-label="Aprobación del presupuesto">
      <h4>Soporte de la alta dirección</h4>
      <div className="form-grid form-grid--two">
        <label className="field">Aprobado por (alta dirección) *
          <input className="input" value={name} maxLength={200} disabled={busy}
            onChange={e => setName(e.target.value)} />
        </label>
        <label className="field">Fecha de aprobación *
          <input className="input" type="date" max={today} value={date} disabled={busy}
            onChange={e => setDate(e.target.value)} />
        </label>
        <label className="field">Usar evidencia ya cargada
          <select className="input" disabled={busy} value={selected} onChange={e => {
            const id = e.target.value;
            choose(null);
            if (input.current) input.current.value = '';
            setSelected(id);
            setDate(supports.find(item => item.id === id)?.date ?? date);
          }}>
            <option value="">Selecciona un documento firmado</option>
            {supports.map(item => <option key={item.id} value={item.id}>{item.name} · {item.date}</option>)}
          </select>
        </label>
        <label className="field">Soporte firmado de aprobación *
          <input ref={input} type="file" className="input" accept="application/pdf" disabled={busy}
            onChange={e => choose(e.target.files?.[0] ?? null)} />
        </label>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {registered && registered.id === selected && support && !error &&
        <Alert tone="success">Soporte cargado y seleccionado. Revisa los datos y confirma la aprobación.</Alert>}
      {selected && (!support || support.date !== date) &&
        <Alert tone="warning">Revisa la vigencia del soporte y su fecha de firma.</Alert>}
      <div className="row-actions">
        <button type="button" className="button button--ghost" onClick={() => void upload()} disabled={busy || !file}>
          {uploading ? 'Subiendo PDF…' : 'Cargar soporte firmado'}
        </button>
        <button type="button" className="button button--primary" disabled={!canConfirm}
          onClick={() => void confirm({ approved_by_name: name.trim(), approved_date: date, evidence_id: selected })}>
          Confirmar aprobación
        </button>
      </div>
    </section>
  );
}

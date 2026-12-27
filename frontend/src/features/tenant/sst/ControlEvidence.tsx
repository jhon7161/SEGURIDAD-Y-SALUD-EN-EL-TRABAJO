import { useState } from 'react';
import {
  type SstRiskControl,
  useUpdateRiskControlMutation,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';
import { queryErrorMessage } from '../../../lib/api';

export function ControlProof({ control }: { control: SstRiskControl }) {
  const date = control.verified_at && new Date(control.verified_at);
  return (
    <span style={{ display: 'block', whiteSpace: 'normal', marginBlock: 4 }}>
      {date && Number.isFinite(date.getTime()) ? (
        <small>
          Verificación ·{' '}
          {date.toLocaleDateString('es-CO', {
            timeZone: 'America/Bogota',
          })}{' '}
        </small>
      ) : ['verificado', 'cerrado'].includes(control.status) ? (
        <small>Sin fecha de verificación registrada · </small>
      ) : null}
      {control.evidence_path ? (
        <OpenFileButton
          bucket="sst-evidence"
          path={control.evidence_path}
          label="Ver evidencia PDF"
        />
      ) : (
        <small>Sin PDF adjunto</small>
      )}
    </span>
  );
}

export function ControlEvidence({ control }: { control: SstRiskControl }) {
  const { uploadPdf } = useStandardEvidenceUpload();
  const [patch] = useUpdateRiskControlMutation();
  const [busy, setBusy] = useState(false);
  const [file, select] = useState<File>();
  const [uploaded, remember] = useState('');
  const [error, fail] = useState('');
  const [saved, confirmSaved] = useState(false);
  const [open, toggle] = useState(false);
  async function submit() {
    if (!file || busy) return;
    if (
      file.type !== 'application/pdf' ||
      file.size === 0 ||
      file.size > 10485760
    ) {
      fail('Selecciona un PDF entre 1 byte y 10 MB.');
      return;
    }
    setBusy(true);
    fail('');
    try {
      const path = uploaded || (await uploadPdf(file));
      remember(path);
      const body = {
        evidence_path: path,
        expected_evidence_path: control.evidence_path ?? null,
        expected_status: control.status,
      };
      await patch({ id: control.id, body }).unwrap();
      remember('');
      select(undefined);
      toggle(false);
      confirmSaved(true);
    } catch (err) {
      fail(
        err instanceof Error
          ? err.message
          : queryErrorMessage(err, 'No se pudo asociar el PDF al control.'),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div style={{ whiteSpace: 'normal', marginTop: 6 }}>
      {!open ? (
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => {
            toggle(true);
            confirmSaved(false);
          }}
        >
          {control.evidence_path ? 'Cambiar PDF' : 'Adjuntar PDF'}
        </button>
      ) : (
        <fieldset
          disabled={busy}
          style={{ minWidth: 205, maxWidth: 290, padding: 6, border: 0 }}
        >
          <label className="field">
            Evidencia del control · PDF hasta 10 MB
            <input
              style={{ maxWidth: '100%' }}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                select(e.target.files?.[0]);
                remember('');
                fail('');
              }}
            />
          </label>
          <small>
            Visible para quienes consultan SST. Evita datos clínicos o
            personales. Adjuntar el archivo no verifica el control.
          </small>
          <button
            type="button"
            className="button button--primary button--small"
            disabled={!file}
            onClick={() => void submit()}
          >
            {busy
              ? 'Guardando…'
              : control.evidence_path
                ? 'Reemplazar evidencia'
                : 'Guardar evidencia'}
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              toggle(false);
              remember('');
              fail('');
              select(undefined);
            }}
          >
            Cancelar
          </button>
          {error && <p role="alert">{error}</p>}
        </fieldset>
      )}
      {saved && <small role="status">Evidencia guardada.</small>}
    </div>
  );
}

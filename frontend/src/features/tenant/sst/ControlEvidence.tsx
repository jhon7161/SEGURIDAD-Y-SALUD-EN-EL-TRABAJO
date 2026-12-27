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
  const [baseline, setBaseline] = useState<{
    path: string | null;
    status: string;
  }>();
  const [phase, setPhase] = useState('');
  const current = {
    path: control.evidence_path ?? null,
    status: control.status,
  };
  const changed =
    baseline &&
    (baseline.path !== current.path || baseline.status !== current.status);
  const attached = !!uploaded && current.path === uploaded;
  function reset() {
    setBaseline(undefined);
    select(undefined);
    remember('');
    fail('');
    setPhase('');
  }
  async function submit() {
    if (!file || busy || !baseline || changed || attached) return;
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
      if (!uploaded && !(await file.slice(0, 5).text()).startsWith('%PDF-')) {
        fail(
          'No se reconoce el encabezado PDF. Selecciona el documento original.',
        );
        return;
      }
      if (!uploaded) setPhase('Subiendo PDF…');
      const path = uploaded || (await uploadPdf(file));
      remember(path);
      setPhase('Vinculando al control…');
      const body = {
        evidence_path: path,
        expected_evidence_path: baseline.path,
        expected_status: baseline.status,
      };
      await patch({ id: control.id, body }).unwrap();
      reset();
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
      {!baseline ? (
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => {
            setBaseline(current);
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
          {attached ? (
            <p role="status">
              El PDF ya está vinculado. No necesitas volver a subirlo.
            </p>
          ) : changed ? (
            <div role="alert">
              El estado o la evidencia cambiaron. Revisa los datos actuales
              antes de continuar.
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  setBaseline(current);
                  fail('');
                }}
              >
                Usar la versión actual
              </button>
            </div>
          ) : null}
          <label className="field">
            Evidencia del control · PDF hasta 10 MB
            <input
              style={{ maxWidth: '100%' }}
              type="file"
              disabled={!!uploaded}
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
            disabled={!file || changed || attached}
            onClick={() => void submit()}
          >
            {busy
              ? phase || 'Validando…'
              : uploaded
                ? 'Reintentar vinculación'
                : control.evidence_path
                  ? 'Reemplazar evidencia'
                  : 'Guardar evidencia'}
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={reset}
          >
            {attached ? 'Cerrar' : 'Cancelar'}
          </button>
          {!busy && uploaded && !attached && (
            <small>
              El PDF se subió. Reintenta la vinculación aquí para evitar otra
              carga.
            </small>
          )}
          {!attached && !changed && error && <p role="alert">{error}</p>}
        </fieldset>
      )}
      {saved && <small role="status">Evidencia guardada.</small>}
    </div>
  );
}

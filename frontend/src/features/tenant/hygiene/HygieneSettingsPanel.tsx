import { useEffect, useState } from 'react';
import { queryErrorMessage } from '../../../lib/api';
import { Alert } from '../../../components/Alert';
import {
  useGetHygieneConfigQuery,
  useUpdateHygieneConfigMutation,
} from '../../api/tenantApi';

interface HygieneSettingsPanelProps {
  isCompanyAdmin: boolean;
}

export function HygieneSettingsPanel({
  isCompanyAdmin,
}: HygieneSettingsPanelProps) {
  const { data, isLoading } = useGetHygieneConfigQuery();
  const [updateConfig, { isLoading: saving }] =
    useUpdateHygieneConfigMutation();
  const [enabled, setEnabled] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (data?.items) {
      setEnabled(
        new Set(data.items.filter((item) => item.enabled).map((item) => item.code)),
      );
    }
  }, [data]);

  function toggle(code: string) {
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  async function save() {
    setError(null);
    setSuccess(null);
    try {
      await updateConfig({ enabled: [...enabled] }).unwrap();
      setSuccess(
        'Configuración guardada. Los formularios y el tablero se ajustaron a los factores seleccionados.',
      );
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo guardar la configuración.'),
      );
    }
  }

  const items = data?.items ?? [];
  const environmental = items.filter((item) => item.kind === 'environmental');
  const radiation = items.find((item) => item.code === 'radiation');

  return (
    <div className="form-section" style={{ padding: 16 }}>
      <Alert tone="info" title="Configuración por empresa">
        Solo el administrador de la empresa puede seleccionar los factores.
        Elige los que apliquen según la matriz de riesgos y la normativa. Una
        clínica puede activar radiaciones; una constructora puede activar
        vibración, sustancias peligrosas o ergonomía. Los datos históricos se
        conservan aunque un factor se desactive.
      </Alert>

      {!isCompanyAdmin && (
        <Alert tone="warning" title="Solo lectura">
          Tu rol puede consultar la configuración, pero solo el administrador
          de la empresa puede modificarla.
        </Alert>
      )}

      {success && (
        <Alert tone="success" onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}
      {error && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {isLoading ? (
        <p className="table-secondary">Cargando configuración…</p>
      ) : (
        <>
          <div className="form-section-heading">
            <h3>Factores ambientales</h3>
            <p>Mediciones higiénicas que se habilitan en el módulo.</p>
          </div>
          <div className="form-grid form-grid--two">
            {environmental.map((item) => (
              <label
                key={item.code}
                className="field checkbox-field checkbox-field--inline"
              >
                <input
                  type="checkbox"
                  checked={enabled.has(item.code)}
                  disabled={!isCompanyAdmin}
                  onChange={() => toggle(item.code)}
                />
                <span>
                  <strong>
                    {item.label} ({item.unit})
                  </strong>
                  <span
                    className="table-secondary"
                    style={{ display: 'block' }}
                  >
                    {item.description}
                  </span>
                  <span
                    className="table-secondary"
                    style={{ display: 'block', fontSize: 11 }}
                  >
                    {item.reference}
                  </span>
                </span>
              </label>
            ))}
          </div>

          {radiation && (
            <>
              <div className="form-section-heading">
                <h3>Control dosimétrico</h3>
                <p>
                  Actívalo solo si la empresa opera áreas con radiaciones
                  ionizantes: rayos X, arco en C, TAC, hemodinamia, medicina
                  nuclear o radioterapia.
                </p>
              </div>
              <label className="field checkbox-field checkbox-field--inline">
                <input
                  type="checkbox"
                  checked={enabled.has(radiation.code)}
                  disabled={!isCompanyAdmin}
                  onChange={() => toggle(radiation.code)}
                />
                <span>
                  <strong>
                    {radiation.label} ({radiation.unit})
                  </strong>
                  <span
                    className="table-secondary"
                    style={{ display: 'block' }}
                  >
                    {radiation.description}
                  </span>
                  <span
                    className="table-secondary"
                    style={{ display: 'block', fontSize: 11 }}
                  >
                    {radiation.reference}
                  </span>
                </span>
              </label>
            </>
          )}

          {isCompanyAdmin && (
            <div className="form-actions">
              <button
                type="button"
                className="button button--primary"
                onClick={() => void save()}
                disabled={saving}
              >
                {saving ? 'Guardando…' : 'Guardar configuración'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

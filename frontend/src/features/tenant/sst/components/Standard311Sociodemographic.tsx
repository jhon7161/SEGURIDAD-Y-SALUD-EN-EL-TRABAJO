import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import {
  useGetSociodemographicProfilesQuery,
  type SociodemographicField,
} from '../../../api/tenantApi';
import { StandardRecordMeta } from '../StandardRecordMeta';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';

const GENDER_LABELS: Record<string, string> = {
  M: 'Hombres',
  F: 'Mujeres',
  OTHER: 'Otro',
  UNSPECIFIED: 'Sin especificar',
};

const HEALTH_WORDS = ['medico', 'médico', 'enfermer', 'psicolog', 'salud'];

function countValues(
  items: Array<{ data: Record<string, unknown> }>,
  field: SociodemographicField,
): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const value = item.data[field.code];
    if (value === null || value === undefined || value === '') continue;
    const label =
      typeof value === 'boolean'
        ? value
          ? 'Sí'
          : 'No'
        : String(value);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

function Bars({
  data,
  total,
}: {
  data: Array<{ label: string; count: number }>;
  total: number;
}) {
  return (
    <div className="sociodemographic-bars">
      {data.length === 0 && (
        <p className="table-secondary">Sin respuestas registradas.</p>
      )}
      {data.map((item) => (
        <div key={item.label} className="sociodemographic-bar">
          <span>{item.label}</span>
          <div>
            <span
              style={{
                width: `${total > 0 ? Math.round((item.count / total) * 100) : 0}%`,
              }}
            />
          </div>
          <strong>{item.count}</strong>
        </div>
      ))}
    </div>
  );
}

export function Standard311Sociodemographic({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { data, isLoading, isError } = useGetSociodemographicProfilesQuery();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canEdit = canManage && workspace.can_edit;

  const items = data?.items ?? [];
  const fields = data?.fields ?? [];
  const summary = data?.summary;
  const total = summary?.total ?? items.length;
  const genderData = useMemo(
    () =>
      Object.entries(summary?.by_gender ?? {}).map(([key, value]) => ({
        label: GENDER_LABELS[key] ?? key,
        count: value,
      })),
    [summary?.by_gender],
  );
  const ageData = useMemo(
    () =>
      Object.entries(summary?.by_age ?? {}).map(([label, count]) => ({
        label,
        count,
      })),
    [summary?.by_age],
  );
  const customFields = fields.filter(
    (field) =>
      field.is_active &&
      (field.field_type === 'select' || field.field_type === 'boolean'),
  );
  const healthFields = fields.filter((field) =>
    HEALTH_WORDS.some((word) =>
      `${field.code} ${field.label}`.toLowerCase().includes(word),
    ),
  );
  const findings = [
    `Población caracterizada: ${total} trabajador(es); ${summary?.complete ?? 0} con perfil completo y ${summary?.pending ?? 0} pendientes.`,
    `Distribución por sexo: ${genderData.map((item) => `${item.label} ${item.count}`).join(', ') || 'sin datos'}.`,
    `Con discapacidad reportada: ${summary?.with_disability ?? 0}.`,
    healthFields.length > 0
      ? `Personal de salud: ${healthFields
          .map(
            (field) =>
              `${field.label}: ${countValues(items, field)
                .map((item) => `${item.label} ${item.count}`)
                .join(', ')}`,
          )
          .join('; ')}.`
      : 'No hay campos de personal de salud configurados.',
  ].join(' ');

  async function save(complete: boolean) {
    setError(null);
    setNotice(null);
    if (complete && total === 0) {
      setError('Aún no hay perfiles sociodemográficos para consolidar.');
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          diagnosis_year: new Date().getFullYear(),
          population: total,
          variables: fields.map((field) => field.label).join(', '),
          findings,
          matrix_summary: findings,
        },
        status: complete ? 'complete' : 'in_progress',
      });
      setNotice(
        complete
          ? 'Diagnóstico sociodemográfico guardado como completo.'
          : 'Diagnóstico guardado.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    }
  }

  return (
    <>
      <StandardRecordMeta
        form={form}
        canEdit={canEdit}
      />

      <section
        className="form-section standard-panel"
        aria-labelledby="standard-311-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-311-title">
            Descripción sociodemográfica y diagnóstico de condiciones de salud
          </h3>
          <p>
            Esta vista muestra datos agregados de la empresa, no la lista de
            trabajadores. Incluye sexo, rangos de edad, discapacidad y las
            variables que la empresa haya configurado.
          </p>
        </div>

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {isError && (
          <Alert tone="error">
            No se pudo cargar la caracterización sociodemográfica. Revisa el
            módulo de perfil sociodemográfico.
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            Necesitas el permiso sst.manage para guardar el diagnóstico.
          </Alert>
        )}

        <div className="sociodemographic-summary">
          <div>
            <span className="stat-label">Población caracterizada</span>
            <strong>{total}</strong>
          </div>
          <div>
            <span className="stat-label">Perfiles completos</span>
            <strong>{summary?.complete ?? 0}</strong>
          </div>
          <div>
            <span className="stat-label">Pendientes</span>
            <strong>{summary?.pending ?? 0}</strong>
          </div>
          <div>
            <span className="stat-label">Con discapacidad</span>
            <strong>{summary?.with_disability ?? 0}</strong>
          </div>
          <div>
            <span className="stat-label">Avance promedio</span>
            <strong>{summary?.average_completion ?? 0}%</strong>
          </div>
        </div>

        <div className="sociodemographic-grid">
          <section>
            <h4>Distribución por sexo</h4>
            <Bars data={genderData} total={total} />
          </section>
          <section>
            <h4>Rangos de edad</h4>
            <Bars data={ageData} total={total} />
          </section>
        </div>

        <div className="form-section-heading" style={{ marginTop: 18 }}>
          <h4>Variables configuradas por la empresa</h4>
          <p>
            Respuestas agregadas de los campos que la empresa creó para la
            caracterización. No se muestran nombres ni cédulas.
          </p>
        </div>
        {isLoading && <p className="table-secondary">Cargando respuestas…</p>}
        {!isLoading && customFields.length === 0 && (
          <Alert tone="info">
            La empresa aún no tiene variables de selección o sí/no. Configura
            los campos del perfil en el módulo de perfil sociodemográfico.
          </Alert>
        )}
        <div className="sociodemographic-grid">
          {customFields.map((field) => (
            <section key={field.id}>
              <h4>{field.label}</h4>
              <Bars data={countValues(items, field)} total={total} />
            </section>
          ))}
        </div>

        {healthFields.length > 0 && (
          <>
            <div className="form-section-heading" style={{ marginTop: 18 }}>
              <h4>Personal de salud y apoyo</h4>
              <p>
                Conteo de médicos, enfermeras u otro personal de salud según las
                variables configuradas.
              </p>
            </div>
            <div className="sociodemographic-grid">
              {healthFields.map((field) => (
                <section key={field.id}>
                  <h4>{field.label}</h4>
                  <Bars data={countValues(items, field)} total={total} />
                </section>
              ))}
            </div>
          </>
        )}

        <div className="standard-form-footer">
          <span className="table-secondary">{findings}</span>
          <div className="row-actions">
            <Link
              to="/app/sst/salud?seccion=sociodemografico"
              className="button button--ghost button--small"
            >
              Ver detalle y configurar campos
            </Link>
            {canEdit && (
              <>
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={form.saving}
                  data-standard-save="primary"
                  onClick={() => void save(false)}
                >
                  Guardar avance
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={form.saving}
                  data-standard-save="complete"
                  onClick={() => void save(true)}
                >
                  Guardar como completo
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />
    </>
  );
}

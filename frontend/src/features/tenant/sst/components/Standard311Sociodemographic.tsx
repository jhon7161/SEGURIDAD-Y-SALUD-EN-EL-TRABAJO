import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../../app/hooks';
import { Alert } from '../../../../components/Alert';
import { FullScreenView } from '../../../../components/FullScreenView';
import {
  useGetMySociodemographicQuery,
  useGetMyStabilityCasesQuery,
  useGetSociodemographicProfilesQuery,
  useGetStabilityCasesQuery,
  type SociodemographicField,
  type StabilityCase,
} from '../../../api/tenantApi';
import { SociodemographicForm } from '../../SociodemographicForm';
import { StabilityReportDialog } from '../../StabilityReportDialog';
import {
  LABOR_PROTECTION_FIELD_CODES,
  PROTECTION_CASE_LABELS,
  questionnaireProtectionGroups,
} from '../../sociodemographicProtection';
import { StandardRecordMeta } from '../StandardRecordMeta';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';

const GENDER_LABELS: Record<string, string> = {
  M: 'Hombres',
  F: 'Mujeres',
  OTHER: 'Otro',
  UNSPECIFIED: 'Sin especificar',
};

const HEALTH_WORDS = ['medico', 'médico', 'enfermer', 'psicolog'];

const ACTIVE_STABILITY_STATUSES = new Set([
  'reported',
  'under_review',
  'protected',
]);

const STABILITY_STATUS_LABELS: Record<string, string> = {
  reported: 'Reportado',
  under_review: 'En revisión',
  protected: 'Protegido',
  closed: 'Cerrado',
  rejected: 'Rechazado',
};

const VULNERABILITY_CASE_TYPES = [
  'enfermedad_laboral',
  'enfermedad_catastrofica',
  'cancer',
  'vih',
  'renal',
  'fuero_sindical',
  'victima_conflicto',
  'violencia_genero',
  'otro',
];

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

function activeStabilityCases(cases: StabilityCase[]): StabilityCase[] {
  return cases.filter((item) => ACTIVE_STABILITY_STATUSES.has(item.status));
}

function protectionGroupCounts(cases: StabilityCase[]) {
  const active = activeStabilityCases(cases);
  const count = (types: string[]) =>
    active.filter((item) => types.includes(item.case_type)).length;
  return {
    embarazo: count(['embarazo']),
    lactancia: count(['lactancia']),
    prepension: count(['prepensionado']),
    disability: count(['discapacidad']),
    vulnerability: count(VULNERABILITY_CASE_TYPES),
    people: new Set(active.map((item) => item.employee_id)).size,
    total: active.length,
    pendingReview: cases.filter((item) =>
      ['reported', 'under_review'].includes(item.status),
    ).length,
  };
}

export function Standard311Sociodemographic({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const context = useAppSelector((state) => state.auth.context);
  const canViewAggregate =
    context?.permissions.includes('employee.read') ?? false;
  const { data, isLoading, isError, refetch } =
    useGetSociodemographicProfilesQuery(undefined, {
      skip: !canViewAggregate,
    });
  const { data: stabilityData } = useGetStabilityCasesQuery(undefined, {
    skip: !canViewAggregate,
  });
  const isSelfEmployee = Boolean(context?.employee_id);
  const myProfileQuery = useGetMySociodemographicQuery(undefined, {
    skip: !isSelfEmployee,
  });
  const myStabilityQuery = useGetMyStabilityCasesQuery(undefined, {
    skip: !isSelfEmployee,
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selfNotice, setSelfNotice] = useState<string | null>(null);
  const [selfError, setSelfError] = useState<string | null>(null);
  const [selfReportOpen, setSelfReportOpen] = useState(false);
  const [stabilityReportOpen, setStabilityReportOpen] = useState(false);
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
  const healthFields = fields.filter(
    (field) =>
      !LABOR_PROTECTION_FIELD_CODES.has(field.code) &&
      HEALTH_WORDS.some((word) =>
        `${field.code} ${field.label}`.toLowerCase().includes(word),
      ),
  );
  const profileProtectionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      for (const group of questionnaireProtectionGroups(item.data)) {
        counts[group.code] = (counts[group.code] ?? 0) + 1;
      }
    }
    return counts;
  }, [items]);
  const stabilityCounts = stabilityData
    ? protectionGroupCounts(stabilityData.items)
    : null;
  const protectionCards = [
    {
      label: 'Embarazo',
      value:
        stabilityCounts?.embarazo ??
        profileProtectionCounts.embarazo ??
        0,
      hint: 'Fuero de maternidad',
    },
    {
      label: 'Lactancia',
      value:
        stabilityCounts?.lactancia ??
        profileProtectionCounts.lactancia ??
        0,
      hint: 'Periodo de lactancia',
    },
    {
      label: 'Pre-pensión / fuero de pensión',
      value:
        stabilityCounts?.prepension ??
        profileProtectionCounts.prepensionado ??
        0,
      hint: '≤ 3 años para pensionarse',
    },
    {
      label: 'Discapacidad',
      value:
        stabilityCounts?.disability ??
        profileProtectionCounts.discapacidad ??
        0,
      hint: 'Ajustes razonables',
    },
    {
      label: 'Grupos de vulnerabilidad',
      value:
        stabilityCounts?.vulnerability ??
        Object.entries(profileProtectionCounts)
          .filter(([code]) =>
            VULNERABILITY_CASE_TYPES.includes(code),
          )
          .reduce((sum, [, value]) => sum + value, 0),
      hint: 'Enfermedad laboral, fuero sindical, Violencia de género y otros',
    },
    {
      label: 'Estabilidad laboral reforzada',
      value:
        stabilityCounts?.people ??
        Object.values(profileProtectionCounts).reduce(
          (sum, value) => sum + value,
          0,
        ),
      hint: `${stabilityCounts?.total ?? 0} caso(s) activo(s) · ${
        stabilityCounts?.pendingReview ?? 0
      } por revisar`,
    },
  ];

  const findings = [
    `Población caracterizada: ${total} trabajador(es); ${summary?.complete ?? 0} con perfil completo y ${summary?.pending ?? 0} pendientes.`,
    `Distribución por sexo: ${genderData.map((item) => `${item.label} ${item.count}`).join(', ') || 'sin datos'}.`,
    `Con discapacidad reportada: ${summary?.with_disability ?? 0}.`,
    `Grupos de protección laboral: ${protectionCards
      .slice(0, 5)
      .map((card) => `${card.label}: ${card.value}`)
      .join('; ')}.`,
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
    if (isLoading || isError || !data) return setError('Espera a que se carguen los perfiles.');
    if (complete && total === 0) {
      setError('Aún no hay perfiles sociodemográficos para consolidar.');
      return;
    }
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          diagnosis_year: workspace.year,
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

  const myProfile = myProfileQuery.data;
  const myStabilityItems = myStabilityQuery.data?.items ?? [];
  const myActiveCases = activeStabilityCases(myStabilityItems);
  const myProfileGroups = myProfile
    ? questionnaireProtectionGroups(myProfile.data)
    : [];
  const myGroupChips =
    myActiveCases.length > 0
      ? myActiveCases.map((item) => ({
          label: PROTECTION_CASE_LABELS[item.case_type] ?? item.case_label,
          status: STABILITY_STATUS_LABELS[item.status] ?? item.status,
        }))
      : myProfileGroups.map((group) => ({
          label: group.label,
          status: 'Reportado',
        }));

  return (
    <>
      <StandardRecordMeta form={form} canEdit={canEdit} />

      <section
        className="form-section standard-panel"
        aria-labelledby="standard-311-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-311-title">
            Descripción sociodemográfica y diagnóstico de condiciones de salud
          </h3>
          <p>
            {canViewAggregate
              ? 'Esta vista muestra datos agregados de la empresa, no la lista de trabajadores. Incluye sexo, rangos de edad, discapacidad, grupos de protección y las variables que la empresa haya configurado.'
              : 'Consulta y diligencia tu reporte sociodemográfico y los grupos de protección laboral que te correspondan.'}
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
        {isError && canViewAggregate && (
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

        {isSelfEmployee && (
          <section
            className="standard-311-self"
            aria-labelledby="standard-311-self-title"
          >
            <div className="form-section-heading">
              <div>
                <h4 id="standard-311-self-title">
                  Mi reporte sociodemográfico
                </h4>
                <p>
                  Diligencia tu cuestionario según la norma. Si aún no existe tu
                  reporte, puedes crearlo aquí; tus respuestas de embarazo,
                  lactancia, pre-pensión (fuero de pensión), discapacidad,
                  vulnerabilidad o estabilidad laboral reforzada te ubican en el
                  grupo correspondiente.
                </p>
              </div>
              <div className="row-actions">
                {myProfile && (
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => setSelfReportOpen(true)}
                  >
                    {myProfile.updated_at
                      ? 'Actualizar mi reporte sociodemográfico'
                      : 'Realizar mi reporte sociodemográfico'}
                  </button>
                )}
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => setStabilityReportOpen(true)}
                >
                  Reportar situación de estabilidad
                </button>
              </div>
            </div>
            {selfNotice && (
              <Alert tone="success" onClose={() => setSelfNotice(null)}>
                {selfNotice}
              </Alert>
            )}
            {selfError && (
              <Alert tone="error" onClose={() => setSelfError(null)}>
                {selfError}
              </Alert>
            )}
            {myProfileQuery.isLoading && (
              <p className="table-secondary">Cargando tu reporte…</p>
            )}
            {myProfileQuery.isError && (
              <Alert tone="warning">
                No se pudo cargar tu reporte sociodemográfico. Verifica que tu
                usuario esté vinculado a un colaborador de la empresa.
              </Alert>
            )}
            {myProfile && (
              <>
                {!myProfile.updated_at ? (
                  <Alert tone="info">
                    Aún no existe tu reporte sociodemográfico. Realiza el
                    cuestionario para que la empresa te incluya en los grupos de
                    embarazo, lactancia, pre-pensión, vulnerabilidad o
                    estabilidad laboral reforzada cuando aplique.
                  </Alert>
                ) : myProfile.completion_pct < 100 ? (
                  <Alert tone="warning">
                    Tu reporte sociodemográfico está incompleto (
                    {myProfile.completion_pct}%). Completa los datos pendientes
                    para actualizar tu caracterización.
                  </Alert>
                ) : (
                  <p className="table-secondary">
                    Tu reporte sociodemográfico está completo (
                    {myProfile.completion_pct}%).
                  </p>
                )}
                <div className="standard-311-self__groups">
                  <span className="sst-doc-meta-label">
                    Mis grupos de protección
                  </span>
                  {myStabilityQuery.isLoading && !myProfile ? (
                    <span className="table-secondary">Cargando…</span>
                  ) : myGroupChips.length === 0 ? (
                    <span className="table-secondary">
                      Sin grupos de protección reportados. Si tienes embarazo,
                      lactancia, pre-pensión, discapacidad u otra situación de
                      vulnerabilidad, repórtalo en tu cuestionario.
                    </span>
                  ) : (
                    <div className="row-actions">
                      {myGroupChips.map((group) => (
                        <span
                          key={`${group.label}-${group.status}`}
                          className="badge badge--self-partial"
                        >
                          {group.label} · {group.status}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {canViewAggregate && (
          <>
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
          <div>
            <h4>Grupos de protección y estabilidad laboral</h4>
            <p>
              Trabajadores activos en embarazo, lactancia, pre-pensión o fuero
              de pensión, discapacidad, grupos de vulnerabilidad y estabilidad
              laboral reforzada. El detalle nominal está reservado para
              Talento Humano y SST.
            </p>
          </div>
        </div>
        <div className="standard-311-groups">
          {protectionCards.map((card) => (
            <article key={card.label}>
              <span className="stat-label">{card.label}</span>
              <strong>{card.value}</strong>
              <span className="table-secondary">{card.hint}</span>
            </article>
          ))}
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
          </>
        )}

        {!canViewAggregate && !isSelfEmployee && (
          <Alert tone="info">
            Tu rol no tiene acceso al tablero agregado de caracterización
            sociodemográfica.
          </Alert>
        )}
      </section>

      {isSelfEmployee && myProfile && (
        <FullScreenView
          open={selfReportOpen}
          title="Mi reporte sociodemográfico"
          eyebrow={myProfile.employee_name}
          onClose={() => setSelfReportOpen(false)}
          wide
        >
          <SociodemographicForm
            profile={myProfile}
            fields={myProfile.fields}
            canEdit={!context?.read_only}
            onSaved={() => {
              setSelfReportOpen(false);
              setSelfError(null);
              setSelfNotice(
                'Tu reporte sociodemográfico se guardó y actualizó tus grupos de protección.',
              );
              void myProfileQuery.refetch();
              void myStabilityQuery.refetch();
              void refetch();
            }}
            onError={setSelfError}
          />
        </FullScreenView>
      )}

      {isSelfEmployee && (
        <StabilityReportDialog
          open={stabilityReportOpen}
          mode="self"
          onClose={() => setStabilityReportOpen(false)}
          onSaved={() => {
            setStabilityReportOpen(false);
            setSelfError(null);
            setSelfNotice('Reporte de estabilidad guardado.');
            void myStabilityQuery.refetch();
            void myProfileQuery.refetch();
            void refetch();
          }}
        />
      )}
    </>
  );
}

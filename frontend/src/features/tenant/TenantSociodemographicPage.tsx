import { useMemo, useState } from 'react';
import { readYear } from './sst/prevention';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { SociodemographicForm } from './SociodemographicForm';
import { SociodemographicFieldsDialog } from './SociodemographicFieldsDialog';
import {
  useGetAreasQuery,
  useGetPositionsQuery,
  useGetSociodemographicProfilesQuery,
  useGetTenantSitesQuery,
  type SociodemographicProfile,
} from '../api/tenantApi';

const GENDER_LABELS: Record<string, string> = {
  M: 'Masculino',
  F: 'Femenino',
  OTHER: 'Otro',
  UNSPECIFIED: 'Sin especificar',
};

function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const date = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const month = now.getUTCMonth() - date.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < date.getUTCDate())) age -= 1;
  return age;
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
        .join(','),
    )
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function TenantSociodemographicPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState(params.get('site') ?? '');
  const [areaFilter, setAreaFilter] = useState(params.get('area') ?? '');
  const [positionFilter, setPositionFilter] = useState(params.get('position') ?? '');
  const [genderFilter, setGenderFilter] = useState('');
  const [completionFilter, setCompletionFilter] = useState<
    'all' | 'complete' | 'pending'
  >('all');
  const [editing, setEditing] = useState<SociodemographicProfile | null>(null);
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const coverage = new URLSearchParams({
    seccion: 'sve', vista: 'cobertura', year: String(readYear(params.toString())),
  });
  if (siteFilter) coverage.set('site', siteFilter);
  if (areaFilter) coverage.set('area', areaFilter);
  if (positionFilter) coverage.set('position', positionFilter);

  const { currentData: data, isFetching: isLoading, refetch } = useGetSociodemographicProfilesQuery({
    search: search.trim() || undefined,
    site_id: siteFilter || undefined,
    area_id: areaFilter || undefined,
    position_id: positionFilter || undefined,
    gender: genderFilter || undefined,
    completion: completionFilter,
  });
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const { data: positionsData } = useGetPositionsQuery();

  const items = data?.items ?? [];
  const fields = data?.fields ?? [];
  const summary = data?.summary;
  const sites = sitesData?.items ?? [];
  const areas = areasData?.items ?? [];
  const positions = positionsData?.items ?? [];
  const canEdit =
    (context?.permissions.includes('employee.update') ?? false) &&
    !context?.read_only;

  const genderCounts = useMemo(
    () =>
      Object.entries(summary?.by_gender ?? {}).map(([key, value]) => ({
        key,
        label: GENDER_LABELS[key] ?? key,
        value,
      })),
    [summary],
  );
  const ageCounts = useMemo(
    () => Object.entries(summary?.by_age ?? {}),
    [summary],
  );
  const siteCounts = useMemo(
    () =>
      Object.entries(summary?.by_site ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 6),
    [summary],
  );

  function exportList() {
    const header = [
      'Colaborador',
      'Documento',
      'Sexo',
      'Cargo',
      'Área',
      'Sede',
      'Fecha de nacimiento',
      'Edad',
      'Teléfono',
      'Ciudad',
      'Departamento',
      'Camisa',
      'Pantalón',
      'Botas',
      'Avance del perfil',
      ...fields.map((field) => field.label),
    ];
    const rows = items.map((item) => [
      item.employee_name,
      item.document_number,
      GENDER_LABELS[item.gender ?? 'UNSPECIFIED'] ?? item.gender ?? '',
      item.position_name ?? '',
      item.area_name ?? '',
      item.site_name,
      item.birth_date ?? '',
      ageFromBirthDate(item.birth_date)?.toString() ?? '',
      item.phone ?? '',
      item.city ?? '',
      item.department ?? '',
      item.shirt_size ?? '',
      item.pants_size ?? '',
      item.boot_size ?? '',
      `${item.completion_pct}%`,
      ...fields.map((field) => {
        const value = item.data[field.code];
        if (typeof value === 'boolean') return value ? 'Sí' : 'No';
        return value === null || value === undefined ? '' : String(value);
      }),
    ]);
    downloadCsv(
      `perfil-sociodemografico-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows],
    );
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Talento humano · Caracterización</span>
          <h2>Perfil sociodemográfico y tallas</h2>
          <p>
            Caracteriza a los colaboradores y consulta los indicadores del
            perfil. Las tallas se diligencian aquí; la lista operativa de
            dotación está en EPP. Los campos son configurables para cada empresa.
          </p>
        </div>
        <div className="row-actions">
          {context?.permissions.includes('sst.medical.read') && context.permissions.includes('sst.read') && (
            <Link to={'/app/sst/salud?' + coverage} className="button button--primary button--small">
              Peligros y cobertura SVE
            </Link>
          )}
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={exportList}
          >
            Exportar listado
          </button>
          {canEdit && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => setFieldsOpen(true)}
            >
              Configurar campos
            </button>
          )}
        </div>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Colaboradores activos</span>
          <strong className="stat-value">{summary?.total ?? 0}</strong>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Perfil completo</span>
          <strong className="stat-value">
            {summary?.complete ?? 0}
            <small style={{ fontSize: 12, marginLeft: 4 }}>
              / {summary?.total ?? 0}
            </small>
          </strong>
          <span className="stat-hint">
            Promedio {summary?.average_completion ?? 0}%
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Con tallas</span>
          <strong className="stat-value">{summary?.with_sizes ?? 0}</strong>
          <span className="stat-hint">Listos para dotación / EPP</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Con discapacidad</span>
          <strong className="stat-value">{summary?.with_disability ?? 0}</strong>
          <span className="stat-hint">Reportada en el perfil</span>
        </article>
      </div>

      <div className="form-section">
        <div className="socio-indicators">
          <div>
            <h3>Distribución por sexo</h3>
            {genderCounts.map((item) => {
              const total = summary?.total || 1;
              const pct = Math.round((item.value / total) * 100);
              return (
                <div className="socio-indicator" key={item.key}>
                  <span>{item.label}</span>
                  <div className="socio-indicator-track">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <strong>{item.value}</strong>
                </div>
              );
            })}
          </div>
          <div>
            <h3>Distribución por edad</h3>
            {ageCounts.map(([label, value]) => {
              const total = summary?.total || 1;
              const pct = Math.round((value / total) * 100);
              return (
                <div className="socio-indicator" key={label}>
                  <span>{label.replace('_', ' ')}</span>
                  <div className="socio-indicator-track">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <strong>{value}</strong>
                </div>
              );
            })}
          </div>
          <div>
            <h3>Por sede</h3>
            {siteCounts.map(([label, value]) => {
              const total = summary?.total || 1;
              const pct = Math.round((value / total) * 100);
              return (
                <div className="socio-indicator" key={label}>
                  <span>{label}</span>
                  <div className="socio-indicator-track">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <strong>{value}</strong>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="form-section">
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Buscar</span>
            <input
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre o documento"
            />
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteFilter}
              onChange={(event) => setSiteFilter(event.target.value)}
            >
              <option value="">Todas las sedes</option>
              {sites.map((site) => (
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
              value={areaFilter}
              onChange={(event) => setAreaFilter(event.target.value)}
            >
              <option value="">Todas las áreas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Cargo</span>
            <select
              className="input"
              value={positionFilter}
              onChange={(event) => setPositionFilter(event.target.value)}
            >
              <option value="">Todos los cargos</option>
              {positions.map((position) => (
                <option key={position.id} value={position.id}>
                  {position.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sexo</span>
            <select
              className="input"
              value={genderFilter}
              onChange={(event) => setGenderFilter(event.target.value)}
            >
              <option value="">Todos</option>
              <option value="F">Femenino</option>
              <option value="M">Masculino</option>
              <option value="OTHER">Otro</option>
              <option value="UNSPECIFIED">Sin especificar</option>
            </select>
          </label>
          <label className="field">
            <span>Estado del perfil</span>
            <select
              className="input"
              value={completionFilter}
              onChange={(event) =>
                setCompletionFilter(
                  event.target.value as 'all' | 'complete' | 'pending',
                )
              }
            >
              <option value="all">Todos</option>
              <option value="complete">Completos</option>
              <option value="pending">Pendientes</option>
            </select>
          </label>
        </div>
      </div>

      <div className="form-section">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Sexo</th>
                <th>Cargo</th>
                <th>Sede / área</th>
                <th>Edad</th>
                <th>Perfil</th>
                <th>Tallas</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    Cargando perfiles…
                  </td>
                </tr>
              )}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay colaboradores para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {items.map((item) => (
                <tr key={item.employee_id}>
                  <td>
                    <div className="table-primary">{item.employee_name}</div>
                    <div className="table-secondary">{item.document_number}</div>
                  </td>
                  <td>{GENDER_LABELS[item.gender ?? 'UNSPECIFIED'] ?? item.gender}</td>
                  <td>{item.position_name ?? 'Sin cargo'}</td>
                  <td>
                    <div>{item.site_name}</div>
                    <div className="table-secondary">
                      {item.area_name ?? 'Sin área'}
                    </div>
                  </td>
                  <td>{ageFromBirthDate(item.birth_date) ?? '—'}</td>
                  <td>
                    <span
                      className={
                        item.completion_pct === 100
                          ? 'badge badge--self-compliant'
                          : 'badge badge--self-partial'
                      }
                    >
                      {item.completion_pct}%
                    </span>
                  </td>
                  <td>
                    <div className="table-primary">
                      {item.shirt_size ?? '—'} / {item.pants_size ?? '—'} /{' '}
                      {item.boot_size ?? '—'}
                    </div>
                    <div className="table-secondary">Camisa / pantalón / botas</div>
                  </td>
                  <td className="table-actions">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => setEditing(item)}
                      >
                        {canEdit ? 'Editar perfil' : 'Ver perfil'}
                      </button>
                      <Link
                        to={`/app/colaboradores?seccion=estabilidad&employee_id=${item.employee_id}`}
                        className="button button--ghost button--small"
                      >
                        Estabilidad
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <FullScreenView
        open={Boolean(editing)}
        title="Perfil sociodemográfico"
        eyebrow={editing?.employee_name}
        onClose={() => setEditing(null)}
        wide
      >
        {editing && (
          <SociodemographicForm
            employeeId={editing.employee_id}
            profile={editing}
            fields={fields.length > 0 ? fields : editing.fields}
            canEdit={canEdit}
            onSaved={(updated) => {
              setEditing(updated);
              void refetch();
            }}
            onError={setError}
          />
        )}
      </FullScreenView>

      <SociodemographicFieldsDialog
        open={fieldsOpen}
        onClose={() => setFieldsOpen(false)}
      />
    </section>
  );
}

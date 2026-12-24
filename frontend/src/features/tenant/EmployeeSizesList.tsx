import { useState } from 'react';
import { Alert } from '../../components/Alert';
import {
  useGetAreasQuery,
  useGetEmployeeSizesQuery,
  useGetPositionsQuery,
  useGetTenantSitesQuery,
} from '../api/tenantApi';

const GENDER_LABELS: Record<string, string> = {
  M: 'Masculino',
  F: 'Femenino',
  OTHER: 'Otro',
  UNSPECIFIED: 'Sin especificar',
};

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

/**
 * Lista operativa de tallas para dotación y EPP. Se reutiliza en la página
 * independiente y en la pestaña de EPP para no duplicar filtros ni exportación.
 */
export function EmployeeSizesList() {
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useGetEmployeeSizesQuery({
    search: search.trim() || undefined,
    site_id: siteFilter || undefined,
    area_id: areaFilter || undefined,
    position_id: positionFilter || undefined,
    gender: genderFilter || undefined,
  });
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const { data: positionsData } = useGetPositionsQuery();
  const items = data?.items ?? [];
  const sites = sitesData?.items ?? [];
  const areas = areasData?.items ?? [];
  const positions = positionsData?.items ?? [];

  function exportList() {
    downloadCsv(
      `lista-tallas-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        [
          'Colaborador',
          'Documento',
          'Sexo',
          'Cargo',
          'Área',
          'Sede',
          'Camisa',
          'Pantalón',
          'Botas',
          'Tallas completas',
        ],
        ...items.map((item) => [
          item.employee_name,
          item.document_number,
          GENDER_LABELS[item.gender ?? 'UNSPECIFIED'] ?? item.gender ?? '',
          item.position_name ?? '',
          item.area_name ?? '',
          item.site_name,
          item.shirt_size ?? '',
          item.pants_size ?? '',
          item.boot_size ?? '',
          item.sizes_complete ? 'Sí' : 'No',
        ]),
      ],
    );
  }

  return (
    <>
      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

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
          <div className="field" style={{ alignSelf: 'end' }}>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={exportList}
            >
              Exportar CSV
            </button>
          </div>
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
                <th>Área / sede</th>
                <th>Camisa</th>
                <th>Pantalón</th>
                <th>Botas</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    Cargando lista de tallas…
                  </td>
                </tr>
              )}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay colaboradores activos para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {items.map((item) => (
                <tr key={item.employee_id}>
                  <td>
                    <div className="table-primary">{item.employee_name}</div>
                    <div className="table-secondary">{item.document_number}</div>
                  </td>
                  <td>
                    {GENDER_LABELS[item.gender ?? 'UNSPECIFIED'] ?? item.gender}
                  </td>
                  <td>{item.position_name ?? 'Sin cargo'}</td>
                  <td>
                    <div>{item.area_name ?? 'Sin área'}</div>
                    <div className="table-secondary">{item.site_name}</div>
                  </td>
                  <td>{item.shirt_size ?? '—'}</td>
                  <td>{item.pants_size ?? '—'}</td>
                  <td>{item.boot_size ?? '—'}</td>
                  <td>
                    <span
                      className={
                        item.sizes_complete
                          ? 'badge badge--self-compliant'
                          : 'badge badge--self-partial'
                      }
                    >
                      {item.sizes_complete ? 'Completas' : 'Pendientes'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

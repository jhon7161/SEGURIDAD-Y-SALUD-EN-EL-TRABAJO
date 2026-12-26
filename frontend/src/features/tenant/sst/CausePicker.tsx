import { useState } from 'react';
import { useGetRiskMatrixQuery } from '../../api/tenantApi';
import { useAnnualThreats } from './AnnualReviews';
import type { CauseLink } from './eventIndex';
export function CausePicker({
  tenant,
  date,
  site,
  links,
  onChange,
}: {
  tenant: string;
  date: string;
  site: string;
  links: CauseLink[];
  onChange: (value: CauseLink[]) => void;
}) {
  const [search, setSearch] = useState('');
  const year = date.slice(0, 4);
  const matrix = useGetRiskMatrixQuery({});
  const threats = useAnnualThreats(
    { tenant, year: Number(year) },
    { skip: !tenant || !year },
  );
  const options: CauseLink[] = [
    ...(matrix.currentData?.assessments ?? []).map((r) => ({
      key: 'risk:' + r.id,
      label: [
        r.hazard_name,
        r.task,
        r.site_name,
        r.area_name,
        r.position_name,
        r.process,
        r.evaluation_date,
      ]
        .filter(Boolean)
        .join(' · '),
      hazardId: r.hazard_id,
      hazard: r.hazard_name,
      siteId: r.site_id || '',
      site: r.site_name || '',
      area: r.area_name || '',
      position: r.position_name || '',
      process: r.process || '',
    })),
    ...(matrix.currentData?.hazards ?? []).map((h) => ({
      key: 'hazard:' + h.id,
      label: h.name,
    })),
    ...(threats.currentData?.history ?? [])
      .filter((r) => r.data.kind === 'threat')
      .map((r) => ({
        key: 'threat:' + r.id,
        label: [r.data.title, r.data.siteName, year]
          .filter(Boolean)
          .join(' · '),
        siteId: String(r.data.site || ''),
        site: String(r.data.siteName || ''),
        year,
      })),
  ].filter(
    (x) =>
      (!site || !('siteId' in x) || !x.siteId || x.siteId === site) &&
      !links.some((l) => l.key === x.key) &&
      x.label.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <fieldset
      style={{
        gridColumn: '1 / -1',
        minWidth: 0,
        border: '1px solid #94a3b855',
        borderRadius: 12,
      }}
    >
      <legend>Causas vinculadas al evento</legend>
      <p>
        Selecciona solo relaciones documentadas. Cada valoración incluye su
        peligro. Para filtrar por área, cargo o proceso, selecciona la
        valoración.
      </p>
      <input
        className="input"
        aria-label="Buscar causa"
        placeholder="Buscar por peligro, tarea o amenaza"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select
        aria-label="Vincular causa"
        className="input"
        style={{ width: '100%' }}
        value=""
        onChange={(e) => {
          const item = options.find((x) => x.key === e.target.value);
          if (item) {
            onChange([...links, item]);
            setSearch('');
          }
        }}
      >
        <option value="">Agregar vínculo…</option>
        {Object.entries({
          risk: 'Riesgo valorado',
          hazard: 'Peligro sin valoración específica',
          threat: 'Amenaza de la vigencia',
        }).map(([key, label]) => (
          <optgroup key={key} label={label}>
            {options
              .filter((x) => x.key.startsWith(key + ':'))
              .map((x) => (
                <option key={x.key} value={x.key}>
                  {x.label}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      {!year && <small>Indica la fecha para consultar amenazas.</small>}
      {(matrix.isError || threats.isError) && (
        <p role="alert">
          No se pudo consultar{' '}
          {matrix.isError ? 'la matriz' : 'el registro de amenazas'}. Los
          vínculos guardados se conservan.
        </p>
      )}
      {links.map((x) => (
        <p key={x.key}>
          {x.label}{' '}
          <button
            className="btn"
            type="button"
            onClick={() => onChange(links.filter((l) => l.key !== x.key))}
          >
            Quitar
          </button>
        </p>
      ))}
    </fieldset>
  );
}

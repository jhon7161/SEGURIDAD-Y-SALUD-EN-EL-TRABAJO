import type { SstManagementRecord as Event } from '../../api/tenantApi';
export type CauseLink = {
  key: string;
  label: string;
  association?: string;
  hazardId?: string;
  hazard?: string;
  siteId?: string;
  site?: string;
  area?: string;
  position?: string;
  process?: string;
  year?: string;
};
export function linksOf(metadata: Record<string, unknown>): CauseLink[] {
  const raw = metadata.event_links;
  return Array.isArray(raw)
    ? raw.filter(
        (x) =>
          x &&
          typeof x.key === 'string' &&
          /^(risk|hazard|threat):[^: ]+$/.test(x.key) &&
          typeof x.label === 'string' &&
          Object.values(x).every((v) => typeof v === 'string'),
      )
    : [];
}
export function dateOf(e: Event) {
  return (e.start_date || String(e.metadata.report_date || e.created_at)).slice(
    0,
    10,
  );
}
export const dimensions = {
  site: 'Sede',
  area: 'Área',
  position: 'Cargo',
  process: 'Proceso',
};
export type Filters = Partial<Record<keyof typeof dimensions, string>>;
export function buildIndex(
  records: Event[],
  year: string,
  filters: Filters = {},
) {
  const groups = new Map<string, { label: string; records: Event[] }>();
  const seen = new Set<string>();
  const options: Record<string, Set<string>> = {
    site: new Set(),
    area: new Set(),
    position: new Set(),
    process: new Set(),
  };
  const years = new Set<string>();
  let pending = 0;
  for (const e of records) {
    if (
      e.record_type !== 'atel' ||
      e.status === 'cancelled' ||
      seen.has(e.id) ||
      !['AT', 'EL', 'Incidente'].includes(String(e.metadata?.event_type))
    )
      continue;
    seen.add(e.id);
    const y = dateOf(e).slice(0, 4);
    years.add(y);
    const links = linksOf(e.metadata);
    if (!year || year === y) {
      if (!links.length) pending++;
    }
    const keys = new Set<string>();
    function add(key: string, label: string) {
      if (keys.has(key)) return;
      keys.add(key);
      const group = groups.get(key) ?? { label, records: [] as Event[] };
      group.records.push(e);
      groups.set(key, group);
    }
    for (const link of links) {
      const info = { ...link, site: e.site_name || link.site };
      const fields = Object.keys(dimensions) as (keyof Filters)[];
      for (const k of fields) if (info[k]) options[k].add(info[k]!);
      if (
        (year && year !== y) ||
        fields.some((k) => filters[k] && info[k] !== filters[k])
      )
        continue;
      add(link.key, link.label);
      if (link.key.startsWith('risk:') && link.hazardId)
        add('hazard:' + link.hazardId, link.hazard || link.label);
    }
  }
  return { groups, pending, options, years };
}
export function matches(e: Event, type: string) {
  return type === 'Mortal'
    ? e.metadata.severity === 'Mortal' &&
        ['AT', 'EL'].includes(String(e.metadata?.event_type))
    : e.metadata.event_type === type;
}

export function atelPlanUrl(eventId: string, year: string) {
  return (
    '/app/sst?' +
    new URLSearchParams({
      seccion: 'estandares',
      estandar: '7.1.3',
      tab: 'registro',
      year,
      investigacionAtel: eventId,
    })
  );
}

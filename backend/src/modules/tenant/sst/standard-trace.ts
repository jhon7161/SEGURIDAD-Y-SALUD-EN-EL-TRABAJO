import type { PoolClient } from 'pg';

// El destino de consulta es independiente de la regla que acredita el estándar.
const destinations: Array<[string, string, string, string?]> = [
  [
    '1.1.1 1.1.2 1.1.3 2.2.1 2.4.1',
    'Diseño y plan anual',
    '/app/sst?seccion=diseno',
  ],
  ['1.1.4', 'Afiliaciones', '/app/afiliaciones', 'employee.read'],
  ['1.1.5 4.1.3', 'Peligros y exposición', '/app/sst/riesgos?seccion=gtc45'],
  ['1.1.6 1.1.7 6.1.4', 'COPASST', '/app/comites?seccion=copasst'],
  ['1.1.8', 'Convivencia laboral', '/app/comites?seccion=convivencia'],
  ['1.2.1 1.2.3', 'Plan de capacitación', '/app/sst?seccion=diseno'],
  [
    '1.2.2',
    'Inducción y reinducción',
    '/app/sst/personas/induccion',
    'sst.manage',
  ],
  ['2.1.1', 'Política del SG-SST', '/app/sst/direccion?seccion=politica'],
  ['2.3.1', 'Autoevaluación', '/app/sst?seccion=mapa'],
  [
    '2.5.1 2.9.1 2.10.1 2.11.1',
    'Planes y registros de gestión',
    '/app/sst/mejora?standard={code}',
  ],
  ['2.6.1', 'Rendición de cuentas', '/app/sst/direccion/rendicion'],
  ['2.7.1', 'Matriz legal', '/app/sst?seccion=revision&tipo=legal'],
  ['2.8.1', 'Comunicación', '/app/sst/comunicacion'],
  [
    '3.1.1',
    'Perfil sociodemográfico',
    '/app/sst/salud?seccion=sociodemografico',
    'sst.medical.read',
  ],
  [
    '3.1.2',
    'Vigilancia epidemiológica',
    '/app/sst/salud?seccion=sve',
    'sst.medical.read',
  ],
  ['3.1.3', 'Profesiograma', '/app/sst/salud?seccion=profesiograma'],
  ['3.1.4 3.1.5', 'Exámenes ocupacionales', '/app/sst/salud?seccion=emo'],
  [
    '3.1.6',
    'Reubicaciones',
    '/app/sst/salud?seccion=reubicaciones',
    'sst.medical.read',
  ],
  ['3.1.7 3.1.8 3.1.9', 'Entorno saludable', '/app/sst/salud?seccion=entorno'],
  [
    '3.2.1 3.2.2 3.2.3 7.1.3',
    'Accidentes y enfermedades laborales',
    '/app/sst/eventos',
  ],
  [
    '3.3.1 3.3.2 3.3.3 3.3.4 3.3.5 3.3.6',
    'Mediciones e indicadores',
    '/app/sst?seccion=mediciones',
  ],
  [
    '4.1.1 4.1.2 4.2.1 4.2.2',
    'Matriz de peligros y controles',
    '/app/sst/riesgos?seccion=gtc45',
  ],
  ['4.1.4', 'Higiene ocupacional', '/app/sst/riesgos?seccion=higiene'],
  [
    '4.2.3 4.2.5',
    'Procedimientos y mantenimiento',
    '/app/sst?seccion=estandares&estandar={code}&tab=registro',
  ],
  ['4.2.4', 'Inspecciones', '/app/sst/inspecciones'],
  ['4.2.6', 'Entrega y control de EPP', '/app/sst/operacion/epp'],
  ['5.1.1 5.1.2', 'Emergencias y brigadas', '/app/sst/emergencias'],
  ['6.1.1', 'Indicadores del ciclo', '/app/sst?seccion=ciclo'],
  ['6.1.2 6.1.3', 'Auditoría y revisión', '/app/sst?seccion=auditoria'],
  [
    '7.1.1 7.1.2 7.1.4',
    'Acciones de mejora',
    '/app/sst/mejora?standard={code}',
  ],
];
const registry = new Map<
  string,
  { label: string; path: string; permission?: string }
>();
for (const [codes, label, path, permission] of destinations) {
  for (const code of codes.split(' ')) {
    if (registry.has(code)) throw new Error('Destino duplicado para ' + code);
    registry.set(code, { label, path, permission });
  }
}
export function operationalDestination(code: string, year: number) {
  const target = registry.get(code);
  if (!target) return null;
  const path = target.path.replace('{code}', encodeURIComponent(code));
  return {
    label: target.label,
    permission: target.permission,
    href: path + (path.includes('?') ? '&' : '?') + 'year=' + year,
  };
}
type Kind = 'legal' | 'threat' | 'residual';
export interface TraceRow {
  kind: Kind;
  standard: string | null;
  verified: boolean;
  due: string | null;
  scope: string | null;
}
export const codePattern = /^\d+\.\d+\.\d+$/;
export function linkedCodes(input: string | null) {
  return [...new Set(input?.match(/\b\d+\.\d+\.\d+\b/g) ?? [])];
}
export async function loadReviewTrace(
  client: PoolClient,
  tenantId: string,
  year: number,
) {
  return (
    await client.query<TraceRow>(
      `SELECT DISTINCT ON (entry_id) kind,payload->>'standard' AS standard,
          (payload->'verified'='true'::jsonb) AS verified, payload->>'due' AS due, payload->>'scope' AS scope
     FROM sst.annual_reviews
    WHERE tenant_id=$1 AND year=$2 ORDER BY entry_id,revision DESC`,
      [tenantId, year],
    )
  ).rows;
}
const labels = {
  legal: 'Matriz legal',
  threat: 'Amenazas',
  residual: 'Riesgo residual',
};
function count(
  kind: Kind,
  year: number,
  today: string,
  rows: TraceRow[],
  code?: string,
) {
  const pending = rows.filter(
    (r) => !r.verified || (r.kind === 'legal' && r.scope === 'pending'),
  );
  return {
    kind,
    label: labels[kind],
    total: rows.length,
    pending: pending.length,
    overdue: pending.filter((r) => r.due && r.due < today).length,
    link:
      `/app/sst?seccion=revision&year=${year}&tipo=${kind}` +
      (code ? '&codigo=' + code : ''),
  };
}
export function reviewTrace(rows: TraceRow[], year: number, today: string) {
  const groups: Record<Kind, TraceRow[]> = {
    legal: [],
    threat: [],
    residual: [],
  };
  const byCode = new Map<string, TraceRow[]>();
  for (const row of rows) {
    groups[row.kind].push(row);
    if (row.kind === 'legal')
      for (const code of linkedCodes(row.standard)) {
        if (!byCode.has(code)) byCode.set(code, []);
        byCode.get(code)!.push(row);
      }
  }
  const legal = count('legal', year, today, groups.legal);
  const threat = count('threat', year, today, groups.threat);
  const residual = count('residual', year, today, groups.residual);
  return {
    pending: [legal, threat, residual].filter((r) => r.pending > 0),
    forCode(code: string) {
      const entries = [
        code === '2.7.1'
          ? legal
          : count('legal', year, today, byCode.get(code) ?? [], code),
      ];
      if (code === '5.1.1') entries.push(threat);
      if (code === '4.2.1' || code === '4.2.2') entries.push(residual);
      return entries;
    },
  };
}

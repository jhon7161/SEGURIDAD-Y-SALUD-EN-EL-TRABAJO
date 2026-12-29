export interface ActivitySource {
  source: string;
  source_ref: string;
}

/**
 * Compatibilidad con actividades creadas antes de guardar `source`/`source_ref`:
 * el prefijo histórico del identificador sigue determinando su origen.
 */
export function activitySourceOf(item: {
  id?: unknown;
  source?: unknown;
  source_ref?: unknown;
}): ActivitySource | null {
  const id = typeof item.id === 'string' ? item.id : '';
  const explicit =
    typeof item.source === 'string' && item.source.trim()
      ? item.source.trim()
      : '';
  const ref =
    typeof item.source_ref === 'string' && item.source_ref.trim()
      ? item.source_ref.trim()
      : '';
  const inferred = id ? inferActivitySource(id) : null;
  const source = explicit || inferred?.source || '';
  const sourceRef = ref || inferred?.source_ref || '';
  return source && sourceRef ? { source, source_ref: sourceRef } : null;
}

export function inferActivitySource(id: string): ActivitySource | null {
  const patterns: Array<[RegExp, string]> = [
    [/^(?:plan|training)-inspection-(.+)$/, 'inspection'],
    [/^(?:plan|training)-control-(.+)$/, 'control'],
    [/^(?:plan|training)-atel-(.+)$/, 'atel'],
    [/^(?:plan|training)-sve-(.+)$/, 'sve'],
    [/^(?:plan|training)-epi-(.+)$/, 'epi'],
    [/^(?:plan|training)-guide-(.+)$/, 'guide'],
    [/^legal-(.+)$/, 'legal'],
  ];
  const threat = /^(?:plan|training)-threat-(.+)-([a-z]+)$/.exec(id);
  if (threat) {
    return {
      source: 'threat',
      source_ref: ['people', 'resources', 'processes'].includes(threat[2]!)
        ? threat[1]!
        : threat[1]! + '-' + threat[2]!,
    };
  }
  for (const [pattern, source] of patterns) {
    const match = pattern.exec(id);
    if (match) return { source, source_ref: match[1]! };
  }
  return null;
}

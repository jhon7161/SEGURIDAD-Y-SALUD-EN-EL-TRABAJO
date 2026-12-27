import type { Item } from './guideApi';

const levels = [
  'Eliminación',
  'Sustitución',
  'Ingeniería',
  'Administrativo',
  'EPP',
];
const factors: Record<string, string> = {
  'FIS-01': 'noise',
  'FIS-02': 'illumination',
  'FIS-03': 'temperature',
  'FIS-04': 'vibration',
  'FIS-06': 'non_ionizing',
};
export function draftFor(item: Item) {
  const controls = Array.isArray(item.controls) ? item.controls : [];
  const source =
    item.steps?.trim() ||
    controls
      .flatMap((v, i) =>
        typeof v === 'string' && v.trim()
          ? [(levels[i] ?? 'Control') + ': ' + v.trim()]
          : [],
      )
      .join('\n');
  const rows = [
    ...new Set(
      source
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(
          (s) =>
            s.length >= 3 &&
            !/^(?:[^:]+:\s*)?(?:no aplica|n\/a|pendiente|sin definir|ninguno|-)?[.]?$/i.test(
              s,
            ),
        ),
    ),
  ];
  const code = item.item_code.replace(/^PREV-/, '').split(':')[0];
  const topic = item.label.trim();
  const admin = rows
    .find((s) => /^administrativos?:/i.test(s))
    ?.replace(/^[^:]+:\s*/, '');
  const training = 'Prevención de riesgos · ' + topic;
  const detail = admin
    ? ' · ' + admin
    : ' · Aplicación y verificación de controles';
  const inspection = rows.flatMap((s) => {
    const check = 'Verificar en campo y documentar · ' + s;
    return check.length <= 240 ? [check] : [];
  });
  return {
    source,
    training:
      training.length + detail.length <= 260
        ? training + detail
        : training.slice(0, 260),
    inspection: inspection.slice(0, 20),
    omitted: rows.length - Math.min(inspection.length, 20),
    factor: factors[code],
    ppe: rows.filter((s) => /^epp:/i.test(s)).join(' · '),
  };
}

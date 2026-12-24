export const LABOR_PROTECTION_FIELD_CODES = new Set([
  'pregnancy',
  'pregnancy_due_date',
  'breastfeeding',
  'prepensionado',
  'pension_expected_date',
  'vulnerability_group',
  'stability_protection',
  'disability',
  'disability_type',
  'allergies',
  'health_conditions',
]);

export const VULNERABILITY_GROUP_OPTIONS = [
  'Ninguno',
  'Discapacidad',
  'Enfermedad laboral',
  'Enfermedad catastrófica o ruinosa',
  'Cáncer',
  'VIH / SIDA',
  'Enfermedad renal crónica',
  'Fuero sindical',
  'Víctima del conflicto armado',
  'Violencia de género',
  'Otro',
];

export const PROTECTION_CASE_LABELS: Record<string, string> = {
  embarazo: 'Embarazo',
  lactancia: 'Lactancia materna',
  prepensionado: 'Pre-pensión / fuero de pensión',
  discapacidad: 'Discapacidad',
  enfermedad_laboral: 'Enfermedad laboral',
  enfermedad_catastrofica: 'Enfermedad catastrófica o ruinosa',
  cancer: 'Cáncer',
  vih: 'VIH / SIDA',
  renal: 'Enfermedad renal crónica',
  fuero_sindical: 'Fuero sindical',
  victima_conflicto: 'Víctima del conflicto armado',
  violencia_genero: 'Violencia de género',
  otro: 'Otra situación de estabilidad laboral reforzada',
};

export function normalizeQuestionnaireKey(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function isQuestionnaireYes(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'string') {
    const text = normalizeQuestionnaireKey(value);
    return text === 'true' || text === '1' || text === 'si' || text === 'yes';
  }
  return false;
}

export function vulnerabilityCaseType(value: unknown): string | null {
  const key = normalizeQuestionnaireKey(value);
  if (!key || key === 'ninguno') return null;
  if (key === 'discapacidad') return 'discapacidad';
  if (key === 'enfermedad laboral') return 'enfermedad_laboral';
  if (key === 'enfermedad catastrofica o ruinosa') {
    return 'enfermedad_catastrofica';
  }
  if (key === 'cancer') return 'cancer';
  if (key === 'vih / sida') return 'vih';
  if (key === 'enfermedad renal cronica') return 'renal';
  if (key === 'fuero sindical') return 'fuero_sindical';
  if (key === 'victima del conflicto armado') return 'victima_conflicto';
  if (key === 'violencia de genero') return 'violencia_genero';
  if (key === 'otro') return 'otro';
  return null;
}

export function questionnaireProtectionGroups(
  data: Record<string, unknown>,
): Array<{ code: string; label: string }> {
  const groups: string[] = [];
  const add = (code: string | null) => {
    if (code && !groups.includes(code)) groups.push(code);
  };
  if (isQuestionnaireYes(data.pregnancy)) add('embarazo');
  if (isQuestionnaireYes(data.breastfeeding)) add('lactancia');
  if (isQuestionnaireYes(data.prepensionado)) add('prepensionado');
  if (isQuestionnaireYes(data.disability)) add('discapacidad');
  add(vulnerabilityCaseType(data.vulnerability_group));
  if (isQuestionnaireYes(data.stability_protection)) add('otro');
  return groups.map((code) => ({
    code,
    label: PROTECTION_CASE_LABELS[code] ?? code,
  }));
}

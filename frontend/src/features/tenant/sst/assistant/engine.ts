import { currentYear as colombiaYear } from '../../../../lib/year';
import {
  INDICATOR_CATALOG,
  indicatorCatalogKey,
  type SstIndicatorCatalogItem,
} from '../indicatorCatalog';
import {
  formatIndicator,
  formatIndicatorByCode,
  usesRatePer100k,
} from '../indicatorData';
import {
  SST_LEGAL_ALERTS,
  SST_LEGAL_CATALOG,
  SST_LEGAL_GLOSSARY,
  SST_LEGAL_OBLIGATIONS,
  SST_LEGAL_STATUS_LABELS,
  formatSstLegalDate,
  legalNormUrl,
  type SstLegalAlert,
  type SstLegalCatalogItem,
  type SstLegalGlossaryTerm,
  type SstLegalObligation,
} from '../sstLegalCatalog';
import { statusForLimit } from '../indicatorSync';
import { standardLegalReferences } from '../standardLegalBasis';
import { STANDARD_BY_CODE, STANDARD_DEFINITIONS } from '../standardDefinitions.generated';
import { STANDARD_GUIDANCE_BY_CODE } from '../standardGuidance.generated';
import {
  APP_FAQS,
  APP_MODULES,
  findModuleForPath,
  type AppFaqGuide,
  type AppModuleGuide,
} from './appKnowledge';
import { HR_KNOWLEDGE, type HrKnowledgeTopic } from './hrKnowledge';
import {
  LEGAL_DEEP_DIVES,
  LEGAL_TOPICS,
  type LegalTopic,
} from './legalKnowledge';
import {
  ASSESSMENT_STATUS_LABELS,
  type AssistantAnswer,
  type AssistantCompanyContext,
  type AssistantContextInput,
  type AssistantLink,
  type AssistantSection,
  type AssistantSource,
} from './types';

/* -------------------------------------------------------------------------- */
/* Normalización, tokens y sinónimos                                          */
/* -------------------------------------------------------------------------- */

const STOPWORDS = new Set(
  [
    'a', 'al', 'algo', 'algun', 'alguna', 'algunas', 'alguno', 'algunos',
    'ante', 'aqui', 'ahi', 'alli', 'asi', 'actualmente', 'ahora', 'ante',
    'bajo', 'bastante', 'bien', 'bueno', 'cada', 'casi', 'cierto', 'como',
    'comoquiera', 'con', 'contra', 'cual', 'cuales', 'cualquier', 'cuando',
    'cuanto', 'cuanta', 'cuantos', 'cuantas', 'de', 'del', 'desde', 'donde',
    'adonde', 'durante', 'e', 'el', 'ella', 'ellas', 'ello', 'ellos', 'en',
    'entre', 'era', 'eran', 'eres', 'es', 'esa', 'esas', 'ese', 'eso', 'esos',
    'esta', 'estaba', 'estaban', 'estado', 'estan', 'estar', 'estas', 'este',
    'esto', 'estos', 'estoy', 'fue', 'fueron', 'fui', 'ha', 'haber', 'habia',
    'han', 'has', 'hasta', 'hay', 'haya', 'he', 'hemos', 'la', 'las', 'le',
    'les', 'lo', 'los', 'mas', 'me', 'mi', 'mis', 'misma', 'mismo', 'mucha',
    'mucho', 'muy', 'nada', 'ni', 'no', 'nos', 'nosotros', 'nuestra',
    'nuestras', 'nuestro', 'nuestros', 'o', 'os', 'otra', 'otras', 'otro',
    'otros', 'para', 'pero', 'poco', 'por', 'porque', 'que', 'quien',
    'quienes', 'se', 'sea', 'segun', 'ser', 'si', 'sin', 'sobre', 'solo',
    'sola', 'somos', 'son', 'soy', 'su', 'sus', 'tal', 'tambien', 'tampoco',
    'te', 'teneis', 'tenemos', 'tener', 'tengo', 'ti', 'tiene', 'tienen',
    'toda', 'todas', 'todo', 'todos', 'tu', 'tus', 'un', 'una', 'unas',
    'uno', 'unos', 'usted', 'ustedes', 'va', 'vamos', 'van', 'vas', 'ver',
    'y', 'ya', 'yo', 'favor', 'dime', 'explicame', 'ensename', 'quiero',
    'saber', 'necesito', 'puedo', 'puede', 'pueden', 'podemos', 'debo',
    'debe', 'deben', 'debemos', 'hacer', 'hago', 'hace', 'hacen', 'hacemos',
    'funciona', 'funcionan', 'funcionamiento', 'exactamente', 'paso', 'pasos',
    'app', 'aplicacion', 'plataforma', 'optimus', 'vamostio', 'sistema',
    'colombia', 'colombiano', 'colombiana', 'favor', 'ayuda', 'ayudame',
    'tema', 'respecto', 'acerca', 'sobre', 'res', 'favor', 'dame', 'indica',
    'indicame', 'muestra', 'muestrame', 'explica', 'decir', 'diga', 'dime',
    'aplicar', 'aplica', 'aplican', 'sirve', 'sirven', 'significa',
    'actual', 'actualmente', 'empresa', 'empresas', 'organizacion',
    'calcula', 'calcular', 'calculo', 'calcularse', 'calculan',
  ].map((word) => word),
);

const LOW_VALUE_TOKENS = new Set(['sst', 'sg', 'sgsst', 'general', 'basico', 'basica']);

const SYNONYMS: Record<string, string[]> = {
  registrar: ['registro', 'registra', 'crear', 'crea', 'nuevo', 'nueva', 'agregar', 'agrega', 'cargar', 'subir', 'guardar', 'anadir'],
  registro: ['registrar', 'registra', 'crear', 'nuevo', 'nueva', 'agregar', 'cargar', 'subir', 'guardar', 'anadir'],
  crear: ['registrar', 'registro', 'nuevo', 'nueva', 'agregar', 'anadir'],
  agregar: ['registrar', 'crear', 'nuevo', 'nueva', 'cargar', 'subir', 'anadir'],
  subir: ['cargar', 'adjuntar', 'registrar', 'evidencia', 'archivo', 'pdf'],
  cargar: ['subir', 'adjuntar', 'registrar', 'evidencia', 'archivo'],
  adjuntar: ['subir', 'cargar', 'evidencia', 'archivo', 'pdf'],
  evidencia: ['soporte', 'archivo', 'pdf', 'adjuntar', 'documento'],
  soporte: ['evidencia', 'archivo', 'pdf', 'documento'],
  archivo: ['evidencia', 'soporte', 'pdf', 'documento'],
  documento: ['evidencia', 'soporte', 'archivo', 'pdf'],
  descargar: ['exportar', 'csv', 'pdf', 'reporte', 'imprimir'],
  exportar: ['descargar', 'csv', 'pdf', 'reporte', 'imprimir'],
  imprimir: ['pdf', 'formato', 'exportar', 'descargar'],
  configurar: ['configuracion', 'ajustar', 'parametrizar', 'crear'],
  norma: ['normativa', 'legal', 'ley', 'decreto', 'resolucion', 'circular', 'juridico'],
  normativa: ['norma', 'legal', 'ley', 'decreto', 'resolucion', 'circular'],
  legal: ['norma', 'normativa', 'ley', 'decreto', 'resolucion', 'juridico'],
  requisito: ['requisitos', 'exige', 'exigencia', 'obligacion', 'obligaciones'],
  requisitos: ['requisito', 'exige', 'exigencia', 'obligacion', 'obligaciones'],
  exige: ['exigencia', 'requisito', 'requisitos', 'obligacion', 'obligaciones', 'requiere'],
  exigen: ['exigencia', 'requisito', 'requisitos', 'obligacion', 'obligaciones'],
  obligacion: ['obligaciones', 'deber', 'requisito', 'exige', 'responsabilidad'],
  obligaciones: ['obligacion', 'deber', 'requisitos', 'exige', 'responsabilidad'],
  indicador: ['indicadores', 'formula', 'meta', 'resultado', 'medicion'],
  indicadores: ['indicador', 'formula', 'meta', 'resultado', 'medicion'],
  formula: ['calculo', 'indicador', 'frecuencia', 'severidad', 'prevalencia', 'incidencia', 'ausentismo'],
  prevalencia: ['existentes', 'existente', 'enfermedad', 'laboral', '100000', 'tasa'],
  incidencia: ['nuevos', 'nuevo', 'nueva', 'enfermedad', 'laboral', '100000', 'tasa'],
  ausentismo: ['ausencia', 'incapacidad', 'incapacidades', 'dias', 'programados'],
  ausencia: ['ausentismo', 'incapacidad', 'dias'],
  accidentalidad: ['accidente', 'accidentes', 'frecuencia', 'severidad', 'at'],
  accidente: ['accidentes', 'at', 'atel', 'accidentalidad', 'siniestro'],
  accidentes: ['accidente', 'at', 'atel', 'accidentalidad'],
  at: ['accidente', 'accidentes', 'atel', 'accidentalidad'],
  atel: ['accidente', 'accidentes', 'enfermedad', 'laboral', 'incidente', 'at'],
  incidente: ['incidentes', 'atel', 'accidente', 'evento'],
  enfermedad: ['enfermedades', 'laboral', 'diagnostico'],
  enfermedades: ['enfermedad', 'laboral', 'diagnostico'],
  epp: ['equipo', 'equipos', 'proteccion', 'personal', 'dotacion', 'elemento', 'elementos'],
  emo: ['examen', 'examenes', 'medico', 'medicos', 'ocupacional', 'ocupacionales', 'aptitud', 'evaluacion'],
  examen: ['examenes', 'emo', 'evaluacion', 'medico', 'ocupacional'],
  examenes: ['examen', 'emo', 'evaluaciones', 'medicos', 'ocupacionales'],
  arl: ['riesgos', 'laborales', 'afiliacion', 'accidente', 'accidentes'],
  eps: ['salud', 'incapacidad', 'licencia'],
  copasst: ['comite', 'paritario', 'seguridad', 'salud', 'trabajo', 'vigia'],
  ccl: ['comite', 'convivencia', 'laboral', 'cocla'],
  cocla: ['ccl', 'comite', 'convivencia', 'laboral'],
  sve: ['vigilancia', 'epidemiologica', 'programa', 'psicosocial'],
  psicosocial: ['bateria', 'estres', 'salud', 'mental', '2764', 'riesgo'],
  capacitacion: ['capacitaciones', 'curso', 'cursos', 'formacion', 'entrenamiento', 'induccion', 'reinduccion'],
  capacitaciones: ['capacitacion', 'cursos', 'formacion', 'entrenamiento'],
  curso: ['cursos', 'capacitacion', 'formacion', 'induccion', 'reinduccion'],
  induccion: ['reinduccion', 'curso', 'capacitacion', 'entrenamiento'],
  reinduccion: ['induccion', 'curso', 'capacitacion'],
  politica: ['acuse', 'publicar', 'divulgacion', 'politicas'],
  publicar: ['publicacion', 'divulgar', 'politica', 'acuse'],
  vacaciones: ['vacacion', 'licencia', 'permiso', 'descanso'],
  licencia: ['licencias', 'permiso', 'incapacidad', 'vacaciones', 'maternidad', 'paternidad'],
  licencias: ['licencia', 'permiso', 'incapacidad', 'vacaciones'],
  permiso: ['permisos', 'licencia', 'novedad'],
  incapacidad: ['incapacidades', 'licencia', 'ausencia', 'eps', 'arl', 'ausentismo', 'novedad'],
  incapacidades: ['incapacidad', 'licencia', 'ausencia', 'eps', 'arl', 'ausentismo'],
  contrato: ['contratos', 'vinculacion', 'contratacion', 'laboral'],
  contratos: ['contrato', 'vinculacion', 'contratacion'],
  vinculacion: ['contrato', 'onboarding', 'ingreso', 'contratacion'],
  nomina: ['salario', 'salarios', 'pagos', 'liquidacion', 'prestaciones'],
  salario: ['nomina', 'sueldo', 'remuneracion', 'pagos'],
  despido: ['terminacion', 'retiro', 'indemnizacion', 'fuero', 'renuncia'],
  terminacion: ['despido', 'retiro', 'indemnizacion', 'liquidacion', 'renuncia'],
  acoso: ['hostigamiento', 'convivencia', 'laboral', 'sexual'],
  matriz: ['matrices', 'gtc45', 'peligros', 'riesgos', 'legal'],
  riesgo: ['riesgos', 'peligro', 'peligros', 'valoracion'],
  riesgos: ['riesgo', 'peligros', 'valoracion', 'matriz'],
  peligro: ['peligros', 'riesgo', 'riesgos', 'valoracion'],
  emergencia: ['emergencias', 'simulacro', 'simulacros', 'brigada', 'evacuacion'],
  emergencias: ['emergencia', 'simulacro', 'simulacros', 'brigada', 'evacuacion'],
  inspeccion: ['inspecciones', 'hallazgo', 'hallazgos', 'checklist', 'ronda'],
  inspecciones: ['inspeccion', 'hallazgos', 'checklist', 'ronda'],
  turno: ['turnos', 'cuadro', 'programacion', 'jornada'],
  turnos: ['turno', 'cuadro', 'programacion', 'jornada'],
  plan: ['planear', 'programa', 'cronograma', 'anual'],
  formato: ['0312', 'pdf', 'oficial', 'imprimir', 'formulario'],
  trabajador: ['trabajadores', 'colaborador', 'colaboradores', 'empleado', 'empleados', 'personal'],
  trabajadores: ['trabajador', 'colaboradores', 'empleados', 'personal'],
  colaborador: ['colaboradores', 'trabajador', 'empleado', 'personal'],
  colaboradores: ['colaborador', 'trabajadores', 'empleados', 'personal'],
  empleado: ['empleado', 'trabajador', 'colaborador', 'personal'],
  empleados: ['empleados', 'trabajadores', 'colaboradores', 'personal'],
  comite: ['comites', 'copasst', 'ccl', 'cocla', 'convivencia'],
  comites: ['comite', 'copasst', 'ccl', 'convivencia'],
  convivencia: ['ccl', 'cocla', 'comite', 'acoso'],
  auditoria: ['auditor', 'auditorias', 'hallazgo', 'recomendacion', 'ministerio'],
  implementar: ['implementacion', 'ruta', 'fases', 'planear', 'hacer', 'verificar', 'actuar'],
  fases: ['fase', 'planear', 'hacer', 'verificar', 'actuar', 'ruta'],
  brecha: ['brechas', 'diagnostico', 'pendiente', 'pendientes', 'falta', 'accion'],
  brechas: ['brecha', 'diagnostico', 'pendientes', 'faltantes', 'accion'],
  diagnostico: ['brechas', 'estado', 'resumen', 'pendientes', 'alertas'],
  alerta: ['alertas', 'vencimiento', 'vencimientos', 'pendiente'],
  alertas: ['alerta', 'vencimientos', 'pendientes'],
  vencimiento: ['vencimientos', 'alerta', 'alertas', 'fecha'],
  vencimientos: ['vencimiento', 'alertas', 'fecha'],
  persona: ['personas', 'colaborador', 'trabajador', 'talento', 'humano'],
  talento: ['humano', 'personas', 'rrhh', 'nomina'],
  humano: ['talento', 'personas', 'rrhh'],
  rrhh: ['talento', 'humano', 'personas'],
  privacidad: ['datos', 'confidencialidad', 'personales', 'sensibles'],
  confidencialidad: ['privacidad', 'datos', 'historia', 'clinica', 'reserva'],
  historia: ['clinica', 'ocupacional', 'custodia', 'emo'],
  clinica: ['historia', 'medica', 'ocupacional', 'emo'],
  custodia: ['historia', 'clinica', 'archivo', 'retencion', 'conservacion'],
  asigno: ['asignar', 'turno', 'turnos', 'programar'],
  asignar: ['asigno', 'turno', 'turnos', 'programar'],
  programo: ['programar', 'turno', 'turnos'],
  programar: ['programo', 'turno', 'turnos', 'agendar'],
  reporto: ['reportar', 'novedad', 'reporte', 'registrar'],
  reportar: ['reporto', 'reporte', 'registrar', 'novedad'],
  entrego: ['entregar', 'entrega'],
  entregar: ['entrego', 'entrega'],
  creo: ['crear', 'nuevo', 'nueva'],
  lleno: ['llenar', 'diligenciar', 'completar'],
  llenar: ['lleno', 'diligenciar', 'completar'],
  diligencio: ['diligenciar', 'llenar', 'completar'],
  diligenciar: ['diligencio', 'llenar', 'completar'],
  abro: ['abrir', 'entrar'],
  abrir: ['abro', 'entrar'],
  veo: ['ver', 'consultar', 'revisar', 'revisa', 'consulta', 'mira', 'mirar'],
  ver: ['veo', 'consultar', 'revisar', 'revisa', 'consulta', 'mirar'],
  consulto: ['consultar', 'revisar', 'revisa', 'ver', 'mirar'],
  interpretar: ['interpreta', 'interpretacion', 'significado'],
  interpreta: ['interpretar', 'interpretacion'],
  // Gemelos de siglas y errores de escritura frecuentes.
  copast: ['copasst', 'comite'],
  conbivencia: ['convivencia', 'ccl'],
  capasitacion: ['capacitacion', 'curso'],
  nominaa: ['nomina'],
  evaluacion: ['evaluaciones', 'examen', 'emo', 'autoevaluacion'],
  autoevaluacion: ['evaluacion', 'mapa', 'phva', '0312', 'estandares'],
};

/** Minúsculas, sin tildes y sin puntuación de signos. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function normalizePhrase(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stem(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ces') && token.length > 5) return `${token.slice(0, -3)}z`;
  if (token.endsWith('es') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('s') && token.length > 3) return token.slice(0, -1);
  return token;
}

function rawTokenize(text: string): string[] {
  const normalized = normalizeText(text)
    .replace(/(\d)\.(\d{3})\b/g, '$1$2')
    .replace(/(\d),(\d{3})\b/g, '$1$2');
  return normalized
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0)
    .filter((token) => token.length > 1 || /\d/.test(token));
}

export function contentTokens(text: string): string[] {
  const withoutCodes = text.replace(/\b[1-7]\.\d\.\d{1,2}\b/g, ' ');
  const tokens = rawTokenize(withoutCodes).filter((token) => !STOPWORDS.has(token));
  const withoutLowValue = tokens.filter((token) => !LOW_VALUE_TOKENS.has(token));
  return withoutLowValue.length > 0 ? withoutLowValue : tokens;
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function variantsForToken(token: string): string[] {
  const base = [token, stem(token)];
  const synonyms = [
    ...(SYNONYMS[token] ?? []),
    ...(SYNONYMS[stem(token)] ?? []),
  ];
  const all = [...base, ...synonyms].filter((item) => item && !STOPWORDS.has(item));
  const expanded: string[] = [];
  for (const item of all) {
    expanded.push(item);
    const itemStem = stem(item);
    if (itemStem !== item && !STOPWORDS.has(itemStem)) expanded.push(itemStem);
  }
  return unique(expanded);
}

/* -------------------------------------------------------------------------- */
/* Detección de entidades                                                     */
/* -------------------------------------------------------------------------- */

interface NormRef {
  type: 'ley' | 'decreto' | 'resolucion' | 'circular' | 'acuerdo';
  number: string;
  year?: string;
  key: string;
  shortKey: string;
  label: string;
}

function detectNormRefs(text: string): NormRef[] {
  const normalized = normalizeText(text);
  const re =
    /\b(decreto\s+ley|decretos?|ley|res(?:olucion)?\.?|circular|acuerdo)\s*(?:no\.?\s*|numero\s*)?0*(\d{1,6})(?:\s*(?:de|\/|-)\s*(\d{4}))?/g;
  const refs: NormRef[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(normalized))) {
    const rawType = match[1]!.replace(/\./g, '').replace(/\s+/g, ' ').trim();
    let type: NormRef['type'];
    if (rawType.startsWith('res')) type = 'resolucion';
    else if (rawType.startsWith('circular')) type = 'circular';
    else if (rawType.startsWith('ley')) type = 'ley';
    else if (rawType.startsWith('acuerdo')) type = 'acuerdo';
    else type = 'decreto';
    const number = String(Number(match[2]));
    if (!number || number === 'NaN') continue;
    const year = match[3];
    refs.push({
      type,
      number,
      year,
      shortKey: `${type}-${number}`,
      key: `${type}-${number}${year ? `-${year}` : ''}`,
      label: `${rawType} ${number}${year ? ` de ${year}` : ''}`,
    });
  }
  return dedupeNormRefs(refs);
}

function dedupeNormRefs(refs: NormRef[]): NormRef[] {
  const seen = new Set<string>();
  return refs.filter((ref) => {
    if (seen.has(ref.key)) return false;
    seen.add(ref.key);
    return true;
  });
}

function normKeysOfText(text: string): Set<string> {
  const refs = detectNormRefs(text);
  const keys = new Set<string>();
  for (const ref of refs) {
    keys.add(ref.type === 'decreto' ? `decreto-${ref.number}` : ref.key.replace(/-\d{4}$/, ''));
    if (ref.year) keys.add(ref.key);
  }
  return keys;
}

function standardCodesInText(text: string): string[] {
  const matches = text.match(/\b[1-7]\.\d\.\d{1,2}\b/g) ?? [];
  return unique(matches.filter((code) => STANDARD_BY_CODE.has(code)));
}

function normMatchesRef(normKeys: Set<string>, ref: NormRef): boolean {
  if (normKeys.has(ref.key)) return true;
  if (!ref.year && normKeys.has(ref.shortKey)) return true;
  if (!ref.year) {
    for (const key of normKeys) {
      if (key.startsWith(`${ref.shortKey}-`)) return true;
    }
  }
  return false;
}

/* -------------------------------------------------------------------------- */
/* Índice de conocimiento                                                     */
/* -------------------------------------------------------------------------- */

type DocKind =
  | 'standard'
  | 'norm'
  | 'legal-topic'
  | 'alert'
  | 'hr'
  | 'module'
  | 'faq'
  | 'indicator'
  | 'glossary'
  | 'obligation';

interface SearchDoc {
  id: string;
  kind: DocKind;
  title: string;
  subtitle: string;
  titleNorm: string;
  titleTokens: Set<string>;
  keywordTokens: Set<string>;
  allRaw: Set<string>;
  allStems: Set<string>;
  keywordPhrase: string;
  bodyPhrase: string;
  normKeys: Set<string>;
  standardCode?: string;
  priority: number;
  payload: unknown;
}

interface DocInput {
  id: string;
  kind: DocKind;
  title: string;
  subtitle: string;
  body: string;
  keywords?: string[];
  aliases?: string[];
  normText?: string;
  standardCode?: string;
  priority: number;
  payload: unknown;
}

function tokensWithVariants(text: string): { raw: Set<string>; stems: Set<string> } {
  const tokens = rawTokenize(text);
  const raw = new Set<string>();
  const stems = new Set<string>();
  for (const token of tokens) {
    raw.add(token);
    stems.add(stem(token));
  }
  return { raw, stems };
}

function makeDoc(input: DocInput): SearchDoc {
  const aliases = input.aliases ?? [];
  const keywords = input.keywords ?? [];
  const keywordText = [...aliases, ...keywords].join(' ');
  const allText = [
    input.title,
    input.subtitle,
    keywordText,
    input.body,
    input.standardCode ?? '',
    input.normText ?? '',
  ].join(' ');
  const titleVariants = tokensWithVariants(input.title);
  const keywordVariants = tokensWithVariants(keywordText);
  const allVariants = tokensWithVariants(allText);
  return {
    id: input.id,
    kind: input.kind,
    title: input.title,
    subtitle: input.subtitle,
    titleNorm: normalizePhrase(input.title),
    titleTokens: new Set([...titleVariants.raw, ...titleVariants.stems]),
    keywordTokens: new Set([...keywordVariants.raw, ...keywordVariants.stems]),
    allRaw: allVariants.raw,
    allStems: allVariants.stems,
    keywordPhrase: normalizePhrase(keywordText),
    bodyPhrase: normalizePhrase(input.body),
    normKeys: input.normText ? normKeysOfText(input.normText) : new Set(),
    standardCode: input.standardCode,
    priority: input.priority,
    payload: input.payload,
  };
}

let cachedIndex: SearchDoc[] | null = null;

function buildIndex(): SearchDoc[] {
  if (cachedIndex) return cachedIndex;
  const docs: SearchDoc[] = [];

  // 1. Estándares mínimos (60) con su guía funcional.
  for (const definition of STANDARD_DEFINITIONS) {
    const guidance = STANDARD_GUIDANCE_BY_CODE.get(definition.code);
    const legal = standardLegalReferences(definition.code);
    const body = [
      definition.title,
      definition.group,
      guidance?.purpose ?? '',
      guidance?.verificationCriteria ?? '',
      ...(guidance?.steps ?? []),
      ...(guidance?.evidence ?? []),
      ...(guidance?.commonMistakes ?? []),
      ...(guidance?.auditQuestions ?? []),
      guidance?.responsible ?? '',
      guidance?.frequency ?? '',
      ...(guidance?.requiredFields ?? []),
      ...legal,
      `estandar ${definition.code}`,
    ].join(' ');
    docs.push(
      makeDoc({
        id: `standard:${definition.code}`,
        kind: 'standard',
        title: `${definition.code} · ${definition.title}`,
        subtitle: `Estándar mínimo · ${definition.group} · Resolución 0312 de 2019`,
        body,
        keywords: [
          'estandar',
          definition.code,
          definition.group,
          ...(guidance?.purpose ? contentTokens(guidance.purpose).slice(0, 10) : []),
        ],
        normText: 'Resolución 0312 de 2019',
        standardCode: definition.code,
        priority: 1.2,
        payload: { definition, guidance, legal },
      }),
    );
  }

  // 2. Catálogo legal vigente.
  for (const item of SST_LEGAL_CATALOG) {
    const deep = LEGAL_DEEP_DIVES[item.id];
    const statusLabel = SST_LEGAL_STATUS_LABELS[item.status];
    const body = [
      item.id,
      item.norm,
      item.article,
      item.requirement,
      item.appliesTo,
      item.responsible,
      item.evidence,
      item.note ?? '',
      statusLabel,
      ...(item.tags ?? []),
      ...(deep?.keyPoints ?? []),
      ...(deep?.actions ?? []),
      `norma legal ${item.norm} ${item.article}`,
    ].join(' ');
    docs.push(
      makeDoc({
        id: `norm:${item.id}`,
        kind: 'norm',
        title: item.norm,
        subtitle: `${item.article} · ${statusLabel}`,
        body,
        keywords: [
          'norma',
          'legal',
          'vigente',
          item.norm,
          item.article,
          ...(item.tags ?? []),
          ...(deep?.keyPoints ?? []),
          ...(deep?.actions ?? []),
        ],
        aliases: [item.id.replace(/-/g, ' ')],
        normText: item.norm,
        priority: 1.25,
        payload: item,
      }),
    );
  }

  // 3. Fichas normativas ampliadas (incluye normas derogadas y novedades).
  for (const topic of LEGAL_TOPICS) {
    docs.push(
      makeDoc({
        id: `legal-topic:${topic.id}`,
        kind: 'legal-topic',
        title: topic.title,
        subtitle: `${topic.article} · ${topic.statusLabel}`,
        body: [
          topic.norm,
          topic.article,
          topic.summary,
          topic.appliesTo,
          topic.responsible,
          topic.evidence,
          ...topic.keyPoints,
          ...topic.actions,
          topic.note ?? '',
        ].join(' '),
        keywords: [
          'norma',
          'legal',
          topic.norm,
          ...topic.keywords,
          ...topic.aliases,
        ],
        aliases: topic.aliases,
        normText: topic.norm,
        priority: topic.isHistorical ? 1.0 : 1.2,
        payload: topic,
      }),
    );
  }

  // 4. Alertas de novedad.
  for (const alert of SST_LEGAL_ALERTS) {
    docs.push(
      makeDoc({
        id: `alert:${alert.id}`,
        kind: 'alert',
        title: alert.title,
        subtitle: `Alerta normativa · ${formatSstLegalDate(alert.date)}`,
        body: [alert.summary, alert.norm, alert.action ?? ''].join(' '),
        keywords: ['alerta', 'novedad', 'norma', alert.norm, alert.title, ...contentTokens(alert.summary)],
        aliases: [alert.id.replace(/-/g, ' ')],
        normText: alert.norm,
        priority: 1.05,
        payload: alert,
      }),
    );
  }

  // 5. Talento humano.
  for (const topic of HR_KNOWLEDGE) {
    docs.push(
      makeDoc({
        id: `hr:${topic.id}`,
        kind: 'hr',
        title: topic.title,
        subtitle: 'Talento humano · normativa laboral y seguridad social',
        body: [
          topic.summary,
          ...topic.keyPoints,
          ...topic.appSteps,
          topic.legalBasis,
          topic.note ?? '',
          `talento humano rrhh ${topic.title}`,
        ].join(' '),
        keywords: [
          'talento',
          'humano',
          'rrhh',
          'laboral',
          ...topic.keywords,
          ...topic.aliases,
        ],
        aliases: topic.aliases,
        normText: topic.legalBasis,
        priority: 1.15,
        payload: topic,
      }),
    );
  }

  // 6. Módulos reales de la app.
  for (const module of APP_MODULES) {
    docs.push(
      makeDoc({
        id: `module:${module.id}`,
        kind: 'module',
        title: module.title,
        subtitle: `Módulo de la app · ${module.group} · ${module.route}`,
        body: [
          module.purpose,
          ...module.steps,
          ...(module.dataNeeded ?? []),
          ...(module.commonMistakes ?? []),
          module.permissions ?? '',
          ...(module.standards ?? []),
          ...(module.keywords ?? []),
          ...module.aliases,
          module.route,
          'modulo pantalla ruta app',
        ].join(' '),
        keywords: [
          'modulo',
          'pantalla',
          'ruta',
          'app',
          'como',
          'donde',
          ...(module.keywords ?? []),
          ...module.aliases,
        ],
        aliases: module.aliases,
        priority: 1.05,
        payload: module,
      }),
    );
  }

  // 7. Preguntas frecuentes de uso de la app.
  for (const faq of APP_FAQS) {
    docs.push(
      makeDoc({
        id: `faq:${faq.id}`,
        kind: 'faq',
        title: faq.question,
        subtitle: 'Cómo se hace en la app',
        body: [
          faq.answer,
          ...(faq.steps ?? []),
          faq.note ?? '',
          ...(faq.keywords ?? []),
          'pregunta frecuente como hacer app',
        ].join(' '),
        keywords: ['faq', 'como', 'donde', 'app', ...(faq.keywords ?? [])],
        aliases: faq.keywords ?? [],
        priority: 1.2,
        payload: faq,
      }),
    );
  }

  // 8. Indicadores (estructura, proceso, resultados oficiales y complementarios).
  for (const item of INDICATOR_CATALOG) {
    const code = item.standardCode ?? item.linkStandardCode ?? '6.1.1';
    const familyLabel =
      item.family === 'estructura'
        ? 'Estructura'
        : item.family === 'proceso'
          ? 'Proceso'
          : item.official
            ? 'Resultado mínimo obligatorio'
            : 'Resultado complementario';
    docs.push(
      makeDoc({
        id: `indicator:${indicatorCatalogKey(item)}`,
        kind: 'indicator',
        title: `Indicador: ${item.indicator}`,
        subtitle: `${familyLabel} · ${item.period}`,
        body: [
          item.indicator,
          item.definition,
          item.formula,
          item.goal,
          item.period,
          item.threshold,
          item.source,
          item.interpretation,
          item.responsible,
          item.audience,
          item.analysis,
          code,
          item.sourceStandardCodes?.join(' ') ?? '',
        ].join(' '),
        keywords: [
          'indicador',
          'indicadores',
          'formula',
          'calculo',
          'meta',
          'resultado',
          familyLabel,
          item.indicator,
          ...contentTokens(item.definition).slice(0, 12),
          ...(item.sourceStandardCodes ?? []),
          item.standardCode ?? '',
          item.linkStandardCode ?? '',
        ],
        aliases: [item.indicator, code],
        priority: item.official ? 1.35 : 1.1,
        payload: item,
      }),
    );
  }

  // 9. Glosario legal.
  for (const term of SST_LEGAL_GLOSSARY) {
    docs.push(
      makeDoc({
        id: `glossary:${term.id}`,
        kind: 'glossary',
        title: term.term,
        subtitle: `Glosario · ${term.article}`,
        body: [
          term.term,
          term.definition,
          term.article,
          ...(term.relatedStandards ?? []),
          'que es significa definicion glosario',
        ].join(' '),
        keywords: ['glosario', 'definicion', 'que es', 'significa', term.term, ...contentTokens(term.definition).slice(0, 10)],
        aliases: [term.id.replace(/-/g, ' ')],
        normText: 'Decreto 1072 de 2015',
        priority: 0.95,
        payload: term,
      }),
    );
  }

  // 10. Obligaciones del Capítulo 6 del Decreto 1072.
  for (const obligation of SST_LEGAL_OBLIGATIONS) {
    docs.push(
      makeDoc({
        id: `obligation:${obligation.id}`,
        kind: 'obligation',
        title: obligation.title,
        subtitle: `${obligation.article} · Decreto 1072 de 2015`,
        body: [
          obligation.title,
          obligation.requirement,
          ...obligation.standardCodes,
          'obligacion obligaciones deberes decreto 1072',
        ].join(' '),
        keywords: ['obligacion', 'obligaciones', 'deber', 'decreto', '1072', ...contentTokens(obligation.title)],
        aliases: [obligation.article, obligation.id.replace(/-/g, ' ')],
        normText: 'Decreto 1072 de 2015',
        priority: 0.9,
        payload: obligation,
      }),
    );
  }

  cachedIndex = docs;
  return docs;
}

/* -------------------------------------------------------------------------- */
/* Intención de la consulta                                                   */
/* -------------------------------------------------------------------------- */

type Intent =
  | 'help'
  | 'diagnosis'
  | 'standard'
  | 'indicator'
  | 'howto'
  | 'norm'
  | 'hr'
  | 'general';

interface ParsedQuery {
  raw: string;
  normalized: string;
  tokens: string[];
  tokenVariants: Map<string, string[]>;
  standardCodes: string[];
  normRefs: NormRef[];
  intent: Intent;
  isIndicatorOverview: boolean;
}

function parseQuery(raw: string): ParsedQuery {
  const normalized = normalizePhrase(raw);
  const standardCodes = standardCodesInText(raw);
  const normRefs = detectNormRefs(raw);
  const tokens = unique(contentTokens(raw)).slice(0, 24);
  const tokenVariants = new Map<string, string[]>();
  for (const token of tokens) tokenVariants.set(token, variantsForToken(token));

  const pureGreeting =
    /^(hola|buen(os|as) (dias|tardes|noches)|hey|gracias|muchas gracias|listo|perfecto|ayuda|help|socorro)[\s!,.?]*$/.test(
      normalized,
    );
  const asksCapabilities =
    /\b(que puedes hacer|que sabes hacer|como funcionas|quien eres|que eres|para que sirves|tus capacidades|capacidades|ayuda general|que es esta app|que es esta aplicacion|ayudame a usar la app|necesito ayuda con la app|guia rapida|empezar a usar|como te uso|como usar el asistente)\b/.test(
      normalized,
    ) ||
    /^(como funciona (la app|optimus|vamostio|esta app)|como funciona el asistente)[\s!,.?]*$/.test(
      normalized,
    );

  const asksDiagnosis =
    /\b(brechas?|diagnostico|como vamos|como va el sg-sst|como va el sgsst|como va mi empresa|que falta|que debo hacer|prioridades?|puntos? criticos?|estado del sg-sst|estado del sgsst|estado de mi empresa|mis alertas|alertas y vencimientos|que alertas tengo|cuales son mis alertas|resumen del sg-sst|resumen de mi empresa|recomiendas|recomendacion|siguiente paso|en que estamos|como estamos)\b/.test(
      normalized,
    );

  const indicatorNameHints =
    /\b(prevalencia|incidencia|ausentismo|frecuencia de accidentalidad|severidad de accidentalidad|mortalidad por accidente|accidentalidad|indicador|indicadores|formula|formulas|por cada 100000)\b/.test(
      normalized,
    );
  const asksIndicatorNavigation =
    /\b(donde|como)\b.*\b(ver|veo|vemos|consulto|consulta|consultar|reviso|revisar|miro|mirar|encuentro|estan|funcionan|comparar|comparo)\b.*\b(indicator|indicador|indicadores)\b/.test(
      normalized,
    ) ||
    /\b(indicator|indicador|indicadores)\b.*\b(donde|modulo|pantalla|seccion)\b/.test(
      normalized,
    );
  const isIndicatorOverview =
    /\b(indicadores|indicador)\b/.test(normalized) &&
    /\b(minimos|obligatorios|articulo 30|debo medir|debo reportar|que medir|que indicadores|cuales son los indicadores|cuales indicadores|como se calculan|como calcular|que indicadores hay|lista de indicadores|indicadores de resultado|indicadores del sg-sst|indicadores del sgsst)\b/.test(
      normalized,
    );
  const asksIndicator =
    indicatorNameHints && !asksIndicatorNavigation && !/\b(no|sin)\s+indicador/.test(normalized);

  const hasExplicitNorm = normRefs.length > 0 || /\b(resolucion|decreto|circular|articulo)\s+\d/.test(normalized);
  const asksLegal =
    hasExplicitNorm ||
    /\b(normas?|normativas?|legal|leyes?|decretos?|resoluciones?|circulares?|articulos?|vigente|vigentes|derogad[oa]s?|obligacion|obligaciones|exige|exigen|exigencia|plazos?|sancion|sanciones|multas?|base legal|fundamento|juridico|juridica)\b/.test(
      normalized,
    );
  const asksHowto =
    /\b(como (se |puedo |debo )?(hago|registro|registrar|creo|crear|agrego|agregar|subo|subir|cargo|cargar|descargo|descargar|exporto|exportar|configuro|configurar|uso|usar|funciona|se hace|se registra|se calcula|se crea|se exporta|se imprime|se configura|se conforma|se elige|se cambia|llegar|llego|encuentro|abro|abrir|lleno|llenar|diligencio|diligenciar|reporto|reportar|aplico|aplicar|entrego|entregar|asigno|asignar|programo|programar|interpretar|interpreta)|donde (se |puedo |debo )?(registro|registrar|creo|crear|agrego|agregar|subo|subir|cargo|cargar|descargo|descargar|exporto|exportar|configuro|configurar|uso|usar|esta|estan|queda|quedan|encuentro|veo|ver|abro|abrir|hago|reporto|entrego|aplico|asigno)|paso a paso|tutorial|en que modulo|en que pantalla|en que parte|que boton|boton para|ruta de la app|funcionamiento de|como funciona|como hago|como registro|como creo|como agrego|como subo|como cargo|como exporto|como descargo|como configuro|como se hace|como se registra)\b/.test(
      normalized,
    ) ||
    (/\b(registrar|crear|agregar|subir|cargar|exportar|configurar|descargar|reportar|entregar)\b/.test(normalized) &&
      /\b(en la app|en optimus|en vamostio|en el sistema|en la plataforma|en el modulo|en la pantalla|puedo|debo)\b/.test(normalized));

  const asksHr =
    /\b(contrato|contratos|vinculacion|periodo de prueba|seguridad social|arl|eps|pension|caja de compensacion|jornada|horas extras|recargos|jornada nocturna|maternidad|paternidad|lactancia|salas amigas|vacaciones|licencia|licencias|permiso|permisos|luto|calamidad|acoso laboral|acoso sexual|convivencia laboral|teletrabajo|trabajo en casa|trabajo remoto|desconexion|riesgo psicosocial|psicosocial|salud mental|discapacidad|inclusion|estabilidad laboral|fuero|proteccion de datos|datos personales|historia clinica|confidencialidad|despido|terminacion|indemnizacion|renuncia|preaviso|liquidacion|prestaciones|prima|cesantias|nomina|salario|curso de 50 horas|licencia sst|responsable del sg-sst|capacitacion sst|rrhh|talento humano)\b/.test(
      normalized,
    );

  let intent: Intent = 'general';
  if (
    pureGreeting ||
    asksCapabilities ||
    (normalized.length === 0 && raw.trim().length === 0)
  ) {
    intent = 'help';
  } else if (standardCodes.length > 0) {
    intent = 'standard';
  } else if (asksDiagnosis) {
    intent = 'diagnosis';
  } else if (isIndicatorOverview || asksIndicator) {
    intent = 'indicator';
  } else if (hasExplicitNorm) {
    intent = 'norm';
  } else if (asksHowto) {
    intent = 'howto';
  } else if (asksLegal) {
    intent = 'norm';
  } else if (asksHr) {
    intent = 'hr';
  }

  return {
    raw,
    normalized,
    tokens,
    tokenVariants,
    standardCodes,
    normRefs,
    intent,
    isIndicatorOverview,
  };
}

/* -------------------------------------------------------------------------- */
/* Búsqueda y ranking                                                         */
/* -------------------------------------------------------------------------- */

interface ScoredDoc {
  doc: SearchDoc;
  score: number;
  coverage: number;
}

function tokenMatchScore(
  doc: SearchDoc,
  variants: string[],
  isSynonym: boolean,
): number {
  let best = 0;
  for (const variant of variants) {
    const stemmed = stem(variant);
    const inTitle = doc.titleTokens.has(variant) || doc.titleTokens.has(stemmed);
    const inKeywords = doc.keywordTokens.has(variant) || doc.keywordTokens.has(stemmed);
    const inBody = doc.allRaw.has(variant) || doc.allStems.has(stemmed);
    let score = 0;
    if (inTitle) score = 7;
    else if (inKeywords) score = 5.5;
    else if (inBody) score = 2.2;
    if (score > 0 && isSynonym) score *= 0.62;
    if (score > best) best = score;
  }
  return best;
}

function kindBoost(kind: DocKind, intent: Intent, pathname: string): number {
  const inSstRoute = pathname.startsWith('/app/sst');
  switch (intent) {
    case 'howto':
      if (kind === 'faq') return inSstRoute ? 5.5 : 4.5;
      if (kind === 'module') return inSstRoute ? 4.5 : 4;
      if (kind === 'norm') return 1.0;
      if (kind === 'hr') return 0.8;
      return 0;
    case 'norm':
      if (kind === 'norm') return 5.5;
      if (kind === 'legal-topic') return 5;
      if (kind === 'alert') return 3.5;
      if (kind === 'hr') return 1.5;
      if (kind === 'indicator') return 0.5;
      return 0;
    case 'indicator':
      if (kind === 'indicator') return 7;
      if (kind === 'glossary') return 0.8;
      if (kind === 'module') return 0.6;
      if (kind === 'faq') return 0.4;
      return 0;
    case 'hr':
      if (kind === 'hr') return 6.5;
      if (kind === 'module') return 1.2;
      if (kind === 'faq') return 0.8;
      if (kind === 'norm') return 0.6;
      return 0;
    case 'standard':
      if (kind === 'standard') return 10;
      return 0;
    case 'general':
      if (kind === 'glossary') return 1.4;
      if (kind === 'indicator') return 0.8;
      if (kind === 'norm') return 0.5;
      return 0;
    default:
      return 0;
  }
}

function searchDocs(query: ParsedQuery, pathname: string): ScoredDoc[] {
  const docs = buildIndex();
  const queryPhrase = query.normalized;
  const scored: ScoredDoc[] = [];

  for (const doc of docs) {
    let score = doc.priority;
    let matchedTokens = 0;

    for (const token of query.tokens) {
      const variants = query.tokenVariants.get(token) ?? [token];
      const direct = tokenMatchScore(doc, [token, stem(token)], false);
      const synonyms = variants.filter((variant) => variant !== token && variant !== stem(token));
      const viaSynonym = synonyms.length > 0 ? tokenMatchScore(doc, synonyms, true) : 0;
      const best = Math.max(direct, viaSynonym);
      if (best > 0) {
        matchedTokens += 1;
        score += best;
      }
    }

    const coverage = query.tokens.length > 0 ? matchedTokens / query.tokens.length : 0;
    if (query.tokens.length > 0 && matchedTokens === 0) {
      // Solo puede entrar por código de estándar, norma explícita o frase exacta.
      score = 0;
    } else {
      score *= 0.35 + Math.pow(coverage, 1.35);
    }

    if (queryPhrase.length >= 8) {
      if (
        doc.titleNorm.includes(queryPhrase) ||
        (doc.titleNorm.length >= 10 && queryPhrase.includes(doc.titleNorm))
      ) {
        score += 14;
      } else if (doc.keywordPhrase.includes(queryPhrase) && queryPhrase.length >= 8) {
        score += 5;
      } else if (doc.bodyPhrase.includes(queryPhrase) && queryPhrase.length >= 14) {
        score += 3;
      }
    }

    if (doc.standardCode && query.standardCodes.includes(doc.standardCode)) {
      score += 60;
    }

    if (query.normRefs.length > 0) {
      for (const ref of query.normRefs) {
        if (normMatchesRef(doc.normKeys, ref)) score += 30;
      }
    }

    // Si la pregunta menciona un número de norma que no está en normKeys pero sí
    // en el texto (por ejemplo una norma pendiente de verificar), los tokens
    // numéricos y la frase se encargan de recuperar la alerta o ficha.
    score += kindBoost(doc.kind, query.intent, pathname);

    if (score > 0) scored.push({ doc, score, coverage });
  }

  return scored.sort((a, b) => b.score - a.score || b.coverage - a.coverage || a.doc.title.localeCompare(b.doc.title, 'es'));
}

/* -------------------------------------------------------------------------- */
/* Utilidades de formato y enlaces                                            */
/* -------------------------------------------------------------------------- */

function currentYear(context?: AssistantCompanyContext | null): number {
  return context?.year ?? colombiaYear;
}

function standardHref(code: string, year: number, tab: 'registro' | 'guia' = 'registro'): string {
  return `/app/sst/cumplimiento/estandares/${code}?year=${year}&tab=${tab}`;
}

function standardLink(code: string, year: number, label?: string): AssistantLink {
  const definition = STANDARD_BY_CODE.get(code);
  return {
    label: label ?? `Abrir ${code} · ${definition?.title ?? 'Estándar'}`,
    to: standardHref(code, year, 'registro'),
  };
}

function dedupeLinks(links: AssistantLink[]): AssistantLink[] {
  const seen = new Set<string>();
  const result: AssistantLink[] = [];
  for (const link of links) {
    if (seen.has(link.to)) continue;
    seen.add(link.to);
    result.push(link);
  }
  return result;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function statusLabel(status: string): string {
  return ASSESSMENT_STATUS_LABELS[status as keyof typeof ASSESSMENT_STATUS_LABELS] ?? status;
}

function ratingLabel(rating: string | null | undefined): string {
  if (rating === 'critico') return 'Crítico';
  if (rating === 'moderadamente_aceptable') return 'Moderadamente aceptable';
  if (rating === 'aceptable') return 'Aceptable';
  return 'Sin calificar';
}

function sourceFromCatalogItem(item: SstLegalCatalogItem): AssistantSource {
  return {
    label: item.sourceLabel,
    url: legalNormUrl(item),
    note: `${item.norm} · ${item.article}`,
  };
}

function sourceDecreto1072(): AssistantSource {
  return {
    label: 'Gestor Normativo - Función Pública',
    url: 'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173',
    note: 'Decreto 1072 de 2015, Capítulo 6 del Título 4 de la Parte 2 del Libro 2',
  };
}

function sourceRes0312(): AssistantSource {
  return {
    label: 'Régimen Legal de Bogotá - Resolución 0312 de 2019',
    url: 'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    note: 'Estándares mínimos del SG-SST, artículos 27, 28 y 30',
  };
}

function itemForCode(
  context: AssistantCompanyContext | null | undefined,
  code: string,
) {
  if (!context?.enabled || !context.assessment) return null;
  return context.assessment.items.find((item) => item.code === code) ?? null;
}

function buildCompanyStandardsSection(
  codes: string[],
  context: AssistantCompanyContext | null | undefined,
  options?: { max?: number; title?: string },
): AssistantSection | null {
  if (!context?.enabled) return null;
  const max = options?.max ?? 5;
  if (context.isLoading && !context.assessment) {
    return {
      key: 'empresa',
      title: options?.title ?? 'Estado en tu empresa',
      body: 'Cargando el estado de la autoevaluación…',
      tone: 'info',
    };
  }
  if (!context.assessment) return null;
  const year = currentYear(context);
  const byCode = new Map(
    context.assessment.items.map((item) => [item.code, item]),
  );
  const related = unique(codes)
    .map((code) => byCode.get(code))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  if (related.length === 0) return null;

  const visible = related.slice(0, max);
  const bullets = visible.map((item) => {
    const details: string[] = [statusLabel(item.status)];
    if (item.score > 0 || item.weight > 0) {
      details.push(`${item.score.toFixed(2)} / ${item.weight.toFixed(2)} pts`);
    }
    if (item.due_date) details.push(`vence ${item.due_date}`);
    if (item.responsible) details.push(item.responsible);
    return `${item.code} · ${item.title}: ${details.join(' · ')}`;
  });
  if (related.length > visible.length) {
    bullets.push(`Y ${related.length - visible.length} estándar(es) más relacionado(s).`);
  }
  const hasGap = visible.some(
    (item) => item.status === 'non_compliant' || item.status === 'partial',
  );
  const hasNonCompliant = visible.some((item) => item.status === 'non_compliant');
  const tone: AssistantSection['tone'] = hasNonCompliant
    ? 'warning'
    : hasGap
      ? 'warning'
      : visible.every((item) => item.status === 'compliant' || item.status === 'not_applicable')
        ? 'success'
        : 'neutral';
  return {
    key: 'empresa',
    title: options?.title ?? `Estado en tu empresa · autoevaluación ${year}`,
    body: `${related.length} estándar(es) relacionado(s) en tu autoevaluación ${year}.`,
    bullets,
    note: hasGap
      ? 'Prioriza los estándares en «No cumple» o «Parcial» y registra la acción en el plan 7.1.4.'
      : undefined,
    links: visible.map((item) => standardLink(item.code, year)),
    tone,
  };
}

function formatGoalValue(value: number, code: string | undefined): string {
  return code && usesRatePer100k(code)
    ? formatIndicatorByCode(code, value)
    : formatIndicator(value);
}

function rowForIndicator(
  item: SstIndicatorCatalogItem,
  context: AssistantCompanyContext | null | undefined,
) {
  if (!context?.indicatorRows?.length) return null;
  const target = normalizePhrase(item.indicator);
  const exact = context.indicatorRows.find(
    (row) => normalizePhrase(row.indicator) === target,
  );
  if (exact) return exact;
  return (
    context.indicatorRows.find(
      (row) =>
        normalizePhrase(row.indicator).includes(target) ||
        target.includes(normalizePhrase(row.indicator)),
    ) ?? null
  );
}

function indicatorSourceLinks(
  item: SstIndicatorCatalogItem,
  year: number,
): AssistantLink[] {
  const links: AssistantLink[] = [
    {
      label: 'Abrir Mediciones',
      to: `/app/sst/cumplimiento/mediciones?year=${year}`,
      description: 'Resultados, metas, análisis y población adicional.',
    },
  ];
  const code = item.standardCode ?? item.linkStandardCode;
  if (code && STANDARD_BY_CODE.has(code)) {
    links.push(standardLink(code, year));
  }
  if (item.official) {
    links.push({
      label: 'Abrir indicadores 6.1.1',
      to: standardHref('6.1.1', year, 'registro'),
      description: 'Ficha técnica de indicadores.',
    });
    if (/frecuencia|severidad|mortalidad|accidentalidad/i.test(item.indicator)) {
      links.push({
        label: 'Planificación y registro de AT / EL',
        to: '/app/sst/mejora?type=atel',
        description: 'Fuente de los eventos de accidentalidad.',
      });
    }
    if (/ausentismo/i.test(item.indicator)) {
      links.push({
        label: 'Novedades e incapacidades',
        to: '/app/novedades',
        description: 'Incapacidades ARL/EPS aprobadas.',
      });
      links.push({
        label: 'Cuadro de turnos',
        to: '/app/turnos',
        description: 'Días programados y trabajadores del mes.',
      });
    }
    if (/prevalencia|incidencia/i.test(item.indicator)) {
      links.push({
        label: 'EMO y recomendaciones',
        to: '/app/sst/salud/emo',
        description: 'Soporte de vigilancia de la salud.',
      });
      links.push({
        label: 'Eventos EL en Planes y mejora',
        to: '/app/sst/mejora?type=atel',
        description: 'Casos nuevos y existentes de enfermedad laboral.',
      });
    }
  } else if (code && STANDARD_BY_CODE.has(code)) {
    const path = STANDARD_BY_CODE.get(code)?.modulePath;
    if (path && path !== standardHref(code, year)) {
      links.push({ label: `Módulo fuente de ${code}`, to: path });
    }
  }
  return dedupeLinks(links);
}

/* -------------------------------------------------------------------------- */
/* Respuestas                                                                 */
/* -------------------------------------------------------------------------- */

function buildHelpAnswer(pathname: string, context?: AssistantCompanyContext | null): AssistantAnswer {
  const activeModule = findModuleForPath(pathname);
  const year = currentYear(context);
  const sections: AssistantSection[] = [
    {
      key: 'capacidades',
      title: 'Qué puedo hacer',
      tone: 'info',
      bullets: [
        'Explicarte qué exige una norma vigente de SST o Talento Humano, con artículo, responsable, evidencia y fuente oficial.',
        'Decirte exactamente cómo se hace algo en la app: ruta, pasos, botones, permisos y errores frecuentes.',
        'Explicar cómo se calculan los indicadores del artículo 30 y los complementarios, y mostrarte el resultado actual.',
        'Diagnosticar brechas de tu empresa con la autoevaluación, el plan anual, los controles, las acciones, la auditoría y los indicadores.',
        'Aclarar términos del glosario y advertir qué normas están derogadas o pendientes de verificar.',
      ],
    },
    {
      key: 'ejemplos',
      title: 'Ejemplos de preguntas',
      steps: [
        '¿Cómo registro una capacitación?',
        '¿Qué exige la Resolución 1843 de 2025?',
        '¿Cómo se calcula la prevalencia de enfermedad laboral?',
        '¿Qué brechas tengo y cuál debería cerrar primero?',
        '¿Cómo funciona la entrega de EPP?',
        '¿Cuál es la diferencia entre COPASST y Comité de Convivencia?',
      ],
      links: dedupeLinks([
        { label: 'Mapa PHVA', to: `/app/sst/cumplimiento/mapa?year=${year}`, description: 'Autoevaluación 0312.' },
        { label: 'Mediciones', to: `/app/sst/cumplimiento/mediciones?year=${year}`, description: 'Indicadores y población adicional.' },
        { label: 'Planes y mejora', to: '/app/sst/mejora', description: 'Capacitaciones, AT/EL, acciones y más.' },
        { label: 'Matriz legal 2.7.1', to: standardHref('2.7.1', year), description: 'Catálogo normativo vigente.' },
      ]),
    },
    {
      key: 'contexto',
      title: 'Contexto y límites',
      body:
        'Funciono con una base de conocimiento local y datos agregados de la empresa. No tengo proveedor de IA externo ni envío información clínica o personal a terceros. No hago diagnósticos médicos ni reemplazo al médico laboral, al abogado laboralista o al asesor SST con licencia.',
    },
    {
      key: 'ubicacion',
      title: 'Dónde estás',
      body: activeModule
        ? `Estás en «${activeModule.title}» (${pathname}). Puedo explicarte esa pantalla o responder cualquier consulta de SST y Talento Humano.`
        : `Estás en ${pathname}. Puedo ayudarte con cualquier módulo SST o de Talento Humano.`,
    },
  ];
  return {
    id: makeId('ans'),
    kind: 'help',
    eyebrow: 'Asistente SST · local',
    title: 'Así te puedo ayudar',
    summary:
      'Combino normativa vigente de SST y Talento Humano con el funcionamiento real de la app y tus datos agregados de empresa.',
    sections,
    sources: [sourceRes0312(), sourceDecreto1072()],
    suggestions: [
      '¿Cómo vamos en el SG-SST?',
      '¿Cómo registro una capacitación?',
      '¿Qué exige la Resolución 1843 de 2025?',
      '¿Cómo se calcula la prevalencia de enfermedad laboral?',
    ],
    confidence: 'alta',
  };
}

function buildIndicatorOverviewAnswer(
  _query: ParsedQuery,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const year = currentYear(context);
  const official = INDICATOR_CATALOG.filter((item) => item.official);
  const bullets = official.map((item) => {
    const code = item.standardCode ?? '3.3.x';
    return `${code} · ${item.indicator}: ${item.formula}. Meta: ${formatGoalValue(item.goal, code)} (${item.period.toLowerCase()}).`;
  });
  const sections: AssistantSection[] = [
    {
      key: 'lista',
      title: 'Indicadores mínimos del artículo 30',
      body:
        'La Resolución 0312 de 2019 exige seis indicadores de resultado. La app los calcula en vivo con los eventos AT/EL, el número de trabajadores, las incapacidades y los días programados.',
      bullets,
      tone: 'info',
    },
    {
      key: 'como',
      title: 'Dónde consultarlos en la app',
      steps: [
        'Abre /app/sst/cumplimiento/mediciones y elige el año.',
        'Revisa las tarjetas de resultado 3.3.1 a 3.3.6; usa «Periodo mensual» para los mensuales (3.3.1, 3.3.2 y 3.3.6).',
        'Completa la población adicional si tienes independientes, cooperados, estudiantes, trabajadores en misión o contratistas.',
        'Registra los eventos AT/EL en Planes y mejora y aprueba incapacidades en Novedades para que los indicadores tengan datos.',
      ],
      links: dedupeLinks([
        { label: 'Abrir Mediciones', to: `/app/sst/cumplimiento/mediciones?year=${year}` },
        { label: 'Abrir indicadores 6.1.1', to: standardHref('6.1.1', year) },
        { label: 'Planificación AT / EL', to: '/app/sst/mejora?type=atel' },
        { label: 'Novedades', to: '/app/novedades' },
      ]),
    },
  ];
  const company = buildIndicatorCompanySection(context, official);
  if (company) sections.push(company);
  const suggestions = [
    '¿Cómo se calcula la prevalencia de enfermedad laboral?',
    '¿Cómo se calcula el ausentismo por causa médica?',
    '¿Por qué un indicador aparece sin datos?',
    '¿Cómo registro la población adicional?',
  ];
  return {
    id: makeId('ans'),
    kind: 'indicator',
    eyebrow: 'Indicadores · Artículo 30 de la Resolución 0312 de 2019',
    title: 'Indicadores mínimos del SG-SST',
    summary:
      'Son seis indicadores obligatorios de resultado: frecuencia y severidad de accidentalidad, mortalidad, prevalencia e incidencia de enfermedad laboral y ausentismo por causa médica.',
    sections,
    sources: [sourceRes0312(), sourceDecreto1072()],
    suggestions,
    confidence: 'alta',
  };
}

function buildIndicatorCompanySection(
  context: AssistantCompanyContext | null | undefined,
  items: SstIndicatorCatalogItem[],
): AssistantSection | null {
  if (!context?.enabled) return null;
  if (context.indicatorsLoading) {
    return {
      key: 'empresa',
      title: 'Resultados actuales de tu empresa',
      body: 'Cargando los indicadores de la empresa…',
      tone: 'info',
    };
  }
  if (context.indicatorRows.length === 0) return null;
  const bullets: string[] = [];
  for (const item of items) {
    const row = rowForIndicator(item, context);
    if (!row) continue;
    const code = row.code || item.standardCode || item.linkStandardCode;
    if (row.periodUnavailable || row.result == null) {
      bullets.push(
        `${item.indicator}: por consolidar${row.detail ? ` (${row.detail})` : ''}.`,
      );
    } else {
      const value = formatGoalValue(row.result, code);
      const effectiveGoal = item.official ? item.goal : (row.goal ?? item.goal);
      const effectiveStatus = item.official
        ? statusForLimit(row.result, item.goal)
        : row.status;
      const goal = formatGoalValue(effectiveGoal, code);
      bullets.push(
        `${item.indicator}: ${value} · meta ${goal} · ${statusLabel(effectiveStatus)}.${row.detail ? ` ${row.detail}.` : ''}`,
      );
    }
  }
  if (bullets.length === 0) return null;
  const year = currentYear(context);
  return {
    key: 'empresa',
    title: `Resultados actuales de tu empresa · ${year}`,
    bullets,
    links: dedupeLinks([
      { label: 'Abrir Mediciones', to: `/app/sst/cumplimiento/mediciones?year=${year}` },
      {
        label: 'Abrir población adicional',
        to: `/app/sst/cumplimiento/mediciones?year=${year}`,
      },
    ]),
    tone: 'info',
  };
}

function buildStandardAnswer(
  code: string,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const definition = STANDARD_BY_CODE.get(code);
  if (!definition) {
    return buildFallbackAnswer(
      `No encontré el estándar ${code}. Los códigos válidos tienen el formato 1.1.1 a 7.1.4.`,
    );
  }
  const guidance = STANDARD_GUIDANCE_BY_CODE.get(code);
  const year = currentYear(context);
  const item = itemForCode(context, code);
  const legal = unique(standardLegalReferences(code));
  const sections: AssistantSection[] = [];

  if (guidance) {
    sections.push({
      key: 'exige',
      title: 'Qué exige y cómo se verifica',
      body: guidance.verificationCriteria,
      bullets: [
        `Responsable: ${guidance.responsible}`,
        `Frecuencia: ${guidance.frequency}`,
        ...(guidance.requiredFields.length > 0
          ? [`Campos obligatorios: ${guidance.requiredFields.join(', ')}.`]
          : []),
      ],
      tone: 'info',
    });
    sections.push({
      key: 'pasos',
      title: 'Pasos recomendados',
      steps: guidance.steps.slice(0, 5),
    });
    sections.push({
      key: 'evidencia',
      title: 'Evidencia esperada',
      bullets: guidance.evidence.slice(0, 8),
      note: 'Adjunta los soportes en la pestaña «Registro y evidencias» del estándar.',
    });
  } else {
    sections.push({
      key: 'exige',
      title: 'Qué exige',
      body: definition.title,
    });
  }

  if (context?.enabled) {
    if (item) {
      const tone: AssistantSection['tone'] =
        item.status === 'compliant'
          ? 'success'
          : item.status === 'not_applicable'
            ? 'neutral'
            : item.status === 'pending'
              ? 'info'
              : 'warning';
      const bullets = [
        `Estado: ${statusLabel(item.status)}`,
        `Puntaje: ${item.score.toFixed(2)} / ${item.weight.toFixed(2)} puntos`,
      ];
      if (item.responsible) bullets.push(`Responsable registrado: ${item.responsible}`);
      if (item.due_date) bullets.push(`Fecha compromiso: ${item.due_date}`);
      if (item.evidence) bullets.push(`Evidencia registrada: ${item.evidence}`);
      if (item.notes) bullets.push(`Observaciones: ${item.notes}`);
      sections.push({
        key: 'empresa',
        title: `En tu empresa · autoevaluación ${year}`,
        bullets,
        note:
          item.status === 'non_compliant' || item.status === 'partial'
            ? 'Este estándar está en una brecha. Regístralo en el plan de mejoramiento 7.1.4 y adjunta la evidencia de cierre.'
            : item.status === 'pending'
              ? 'Aún está pendiente. Complétalo antes de finalizar la autoevaluación.'
              : undefined,
        links: dedupeLinks([
          standardLink(code, year, 'Abrir Registro y evidencias'),
          {
            label: `Ver guía del estándar ${code}`,
            to: standardHref(code, year, 'guia'),
          },
          {
            label: 'Plan de mejoramiento 7.1.4',
            to: standardHref('7.1.4', year),
            description: 'Registra la acción si hay brecha.',
          },
        ]),
        tone,
      });
    } else if (!context.isLoading) {
      sections.push({
        key: 'empresa',
        title: `En tu empresa · autoevaluación ${year}`,
        body:
          'No encontré este estándar en la autoevaluación del año seleccionado. Puede no aplicar al plan de tu empresa o corresponder a otro año.',
        links: [{ label: 'Abrir Mapa PHVA', to: `/app/sst/cumplimiento/mapa?year=${year}` }],
        tone: 'info',
      });
    }
  }

  if (legal.length > 0) {
    sections.push({
      key: 'legal',
      title: 'Base legal',
      bullets: legal.slice(0, 9),
      note:
        'La ficha completa y el catálogo vigente están en el estándar 2.7.1 (Matriz legal).',
      links: [
        {
          label: 'Abrir Matriz legal 2.7.1',
          to: standardHref('2.7.1', year),
          description: 'Catálogo normativo y alertas de vigencia.',
        },
      ],
    });
  }

  if (guidance && guidance.commonMistakes.length > 0) {
    sections.push({
      key: 'errores',
      title: 'Errores frecuentes',
      bullets: guidance.commonMistakes.slice(0, 4),
    });
  }

  const currentIndex = STANDARD_DEFINITIONS.findIndex((entry) => entry.code === code);
  const next = currentIndex >= 0 ? STANDARD_DEFINITIONS[currentIndex + 1] : undefined;
  const suggestions = [
    `¿Cómo registro evidencia del estándar ${code}?`,
    '¿Cómo vamos en el SG-SST?',
  ];
  if (next) suggestions.push(`¿Qué exige el estándar ${next.code}?`);
  suggestions.push('¿Qué normas están derogadas?');

  return {
    id: makeId('ans'),
    kind: 'standard',
    eyebrow: `Estándar mínimo · Resolución 0312 de 2019 · ${definition.group}`,
    title: `${code} · ${definition.title}`,
    summary: guidance?.purpose ?? definition.title,
    sections,
    sources: [sourceRes0312(), sourceDecreto1072()],
    suggestions,
    confidence: 'alta',
  };
}

function buildNormAnswer(
  item: SstLegalCatalogItem,
  _query: ParsedQuery,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const year = currentYear(context);
  const deep = LEGAL_DEEP_DIVES[item.id];
  const statusLabelText =
    item.status === 'vigente'
      ? 'Vigente'
      : item.status === 'vigente_modificada'
        ? 'Vigente, modificada'
        : 'Guía técnica';
  const sections: AssistantSection[] = [
    {
      key: 'ficha',
      title: 'Ficha normativa',
      bullets: [
        `Norma: ${item.norm}`,
        `Artículo / alcance: ${item.article}`,
        `Estado: ${statusLabelText}`,
        `Aplica a: ${item.appliesTo}`,
        `Responsable: ${item.responsible}`,
        `Evidencia: ${item.evidence}`,
        ...(item.note ? [`Nota de vigencia: ${item.note}`] : []),
      ],
      tone: 'info',
    },
  ];

  if (deep) {
    sections.push({
      key: 'claves',
      title: 'Puntos clave',
      bullets: deep.keyPoints,
    });
  }

  const standards = unique([
    ...(item.tags?.includes('EMO') && item.id === 'resolucion-1843-2025'
      ? ['3.1.3', '3.1.4', '3.1.5', '3.1.6']
      : []),
    ...(deep?.extraStandards ?? []),
    ...(item.id === 'resolucion-0312-2019'
      ? INDICATOR_CATALOG.filter((indicator) => indicator.official).map(
          (indicator) => indicator.standardCode ?? '',
        )
      : []),
    ...(item.id === 'decreto-1072-2015'
      ? ['2.1.1', '2.4.1', '2.5.1', '2.7.1', '6.1.1']
      : []),
    ...(item.id === 'decreto-768-2022' ? ['1.1.4'] : []),
    ...(item.id === 'decreto-1252-2021' || item.id === 'resolucion-40595-2022'
      ? ['2.4.1', '2.7.1']
      : []),
    ...(item.id === 'resolucion-3461-2025' ? ['1.1.8', '1.1.2'] : []),
    ...(item.id === 'decreto-728-2025' ? ['2.4.1', '4.1.1', '3.1.7'] : []),
    ...(item.id === 'resolucion-2764-2022' ? ['3.1.4', '4.1.1'] : []),
    ...(item.id === 'decreto-1477-2014' ? ['3.2.1', '3.2.3'] : []),
    ...(item.id === 'decreto-472-2015' ? ['3.2.1', '3.2.2'] : []),
    ...(item.id === 'resolucion-1401-2007' ? ['3.2.2', '3.2.3', '7.1.3'] : []),
    ...(item.id === 'resolucion-156-2005' ? ['3.2.1'] : []),
    ...(item.id === 'resolucion-4272-2021' ? ['4.1.1', '4.2.1'] : []),
    ...(item.id === 'resolucion-0491-2020' ? ['4.1.1', '4.2.1'] : []),
    ...(item.id === 'resolucion-40284-2026' ? ['4.1.1', '4.2.3'] : []),
    ...(item.id === 'decreto-2642-2022' ? ['2.7.1'] : []),
    ...(item.id === 'decreto-2090-2003' ? ['1.1.5'] : []),
    ...(item.id === 'resolucion-482-2018' ? ['4.1.4', '3.1.4'] : []),
    ...(item.id === 'resolucion-2413-1979' ? ['4.1.1', '4.2.1'] : []),
    ...(item.id === 'ley-1562-2012' ? ['1.1.4', '3.2.1', '3.2.2'] : []),
    ...(item.id === 'gtc-45-2012' ? ['4.1.1', '4.1.2', '4.1.3'] : []),
    ...(item.id === 'resolucion-2013-1986' ? ['1.1.6', '1.1.7'] : []),
    ...(item.id === 'decreto-1040-2026' || item.id === 'decreto-405-2025' || item.id === 'ley-2365-2024'
      ? ['1.1.8', '1.1.2']
      : []),
    ...(item.id === 'ley-2466-2025' ? ['1.1.8', '1.1.2'] : []),
  ]).filter((codeValue) => codeValue && STANDARD_BY_CODE.has(codeValue));

  const actionSteps = deep?.actions ?? [];
  const appLinks: AssistantLink[] = [];
  if (item.id === 'resolucion-0312-2019') {
    appLinks.push(
      { label: 'Abrir Mapa PHVA', to: `/app/sst/cumplimiento/mapa?year=${year}` },
      { label: 'Abrir Mediciones', to: `/app/sst/cumplimiento/mediciones?year=${year}` },
    );
  } else if (item.id === 'decreto-1072-2015') {
    appLinks.push(
      { label: 'Abrir Ruta SST', to: '/app/sst/ruta' },
      { label: 'Abrir Mapa PHVA', to: `/app/sst/cumplimiento/mapa?year=${year}` },
    );
  } else if (item.id === 'resolucion-1843-2025') {
    appLinks.push(
      { label: 'Abrir módulo EMO', to: '/app/sst/salud/emo' },
      { label: 'Abrir Profesiograma', to: '/app/sst/salud/profesiograma' },
      { label: 'Abrir Reubicaciones', to: '/app/sst/salud/reubicaciones' },
    );
  } else if (item.id === 'decreto-728-2025' || item.id === 'resolucion-2764-2022') {
    appLinks.push(
      { label: 'Abrir batería psicosocial', to: '/app/sst/salud/sve?program=psicosocial' },
      { label: 'Abrir Entorno saludable', to: '/app/sst/entorno-saludable' },
    );
  } else if (item.id === 'decreto-1252-2021' || item.id === 'resolucion-40595-2022') {
    appLinks.push({
      label: 'Abrir Requisitos condicionales (PESV)',
      to: `/app/sst/cumplimiento/condicionales?year=${year}`,
    });
  } else if (item.id === 'decreto-768-2022') {
    appLinks.push({
      label: 'Abrir Actividad económica',
      to: '/app/sst/direccion/actividad-economica',
    });
  } else if (
    item.id === 'resolucion-3461-2025' ||
    item.id === 'ley-1010-2006' ||
    item.id === 'ley-2365-2024' ||
    item.id === 'decreto-405-2025' ||
    item.id === 'decreto-1040-2026'
  ) {
    appLinks.push(
      { label: 'Abrir Comités y elecciones', to: '/app/sst/personas/comites' },
      { label: 'Abrir Plan de mejoramiento 7.1.4', to: standardHref('7.1.4', year) },
    );
  } else if (item.id === 'ley-2466-2025') {
    appLinks.push(
      { label: 'Abrir Turnos', to: '/app/turnos' },
      { label: 'Abrir Nómina', to: '/app/nomina' },
      { label: 'Abrir Comités', to: '/app/sst/personas/comites' },
    );
  }

  if (actionSteps.length > 0) {
    sections.push({
      key: 'acciones',
      title: 'Qué hacer en la app',
      steps: actionSteps,
    });
  }
  if (appLinks.length > 0 || standards.length > 0) {
    const links = dedupeLinks([
      ...appLinks,
      ...standards.slice(0, 5).map((codeValue) => standardLink(codeValue, year)),
    ]);
    if (links.length > 0 || actionSteps.length === 0) {
      sections.push({
        key: 'app',
        title: 'Dónde gestionarlo en la app',
        body:
          actionSteps.length > 0
            ? 'Rutas relacionadas con esta norma:'
            : 'Revisa los estándares relacionados y registra allí la evidencia. El catálogo completo está en la matriz legal 2.7.1.',
        links: dedupeLinks([
          ...links,
          { label: 'Abrir Matriz legal 2.7.1', to: standardHref('2.7.1', year) },
        ]),
      });
    }
  } else {
    sections.push({
      key: 'app',
      title: 'Dónde gestionarlo en la app',
      body:
        'Revisa la matriz legal 2.7.1 para ubicar los estándares relacionados y registra allí la evidencia.',
      links: [{ label: 'Abrir Matriz legal 2.7.1', to: standardHref('2.7.1', year) }],
    });
  }

  if (standards.length > 0) {
    const company = buildCompanyStandardsSection(standards, context, { max: 5 });
    if (company) sections.push(company);
  }

  if (item.id === 'resolucion-0312-2019') {
    const company = buildIndicatorCompanySection(
      context,
      INDICATOR_CATALOG.filter((indicator) => indicator.official),
    );
    if (company) sections.push(company);
  }

  const suggestions: string[] = [];
  if (standards[0]) suggestions.push(`¿Qué exige el estándar ${standards[0]}?`);
  if (standards[0]) suggestions.push(`¿Cómo registro evidencia del estándar ${standards[0]}?`);
  if (item.id === 'resolucion-1843-2025') {
    suggestions.push('¿Qué normas están derogadas?');
    suggestions.push('¿Cómo registro un EMO?');
  } else if (item.id === 'decreto-1252-2021' || item.id === 'resolucion-40595-2022') {
    suggestions.push('¿Cómo registro el PESV?');
    suggestions.push('¿Qué normas están derogadas?');
  } else {
    suggestions.push('¿Cuáles son las novedades normativas 2025-2026?');
  }
  if (suggestions.length < 3) suggestions.push('¿Cómo vamos en el SG-SST?');

  return {
    id: makeId('ans'),
    kind: 'norm',
    eyebrow:
      item.status === 'guia'
        ? 'Guía técnica'
        : `Norma vigente · catálogo revisado ${formatSstLegalDate('2026-12-21')}`,
    title: item.norm,
    summary: item.requirement,
    sections: dedupeSections(sections),
    sources: [sourceFromCatalogItem(item)],
    suggestions: unique(suggestions).slice(0, 4),
    confidence: 'alta',
    disclaimer:
      'Verifica la vigencia y el texto oficial antes de una decisión jurídica o de una visita de inspección. Esta ficha no reemplaza al asesor jurídico.',
  };
}

function buildLegalTopicAnswer(
  topic: LegalTopic,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const year = currentYear(context);
  const sections: AssistantSection[] = [
    {
      key: 'ficha',
      title: topic.isHistorical ? 'Qué pasó con estas normas' : 'Ficha normativa',
      bullets: [
        `Norma: ${topic.norm}`,
        `Alcance: ${topic.article}`,
        `Estado: ${topic.statusLabel}`,
        `Aplica a: ${topic.appliesTo}`,
        `Responsable: ${topic.responsible}`,
        `Evidencia: ${topic.evidence}`,
        ...(topic.note ? [`Nota: ${topic.note}`] : []),
      ],
      tone: topic.isHistorical ? 'warning' : 'info',
    },
    {
      key: 'claves',
      title: 'Puntos clave',
      bullets: topic.keyPoints,
    },
    {
      key: 'acciones',
      title: 'Qué hacer en la app',
      steps: topic.actions,
      links: dedupeLinks([
        ...topic.standardCodes.slice(0, 5).map((code) => standardLink(code, year)),
        { label: 'Abrir Matriz legal 2.7.1', to: standardHref('2.7.1', year) },
      ]),
    },
  ];

  if (topic.id === 'topic-reporte-atel') {
    sections.push({
      key: 'empresa',
      title: 'Dónde registrarlo',
      body:
        'Usa «Nuevo registro» de tipo AT / EL en Planes y mejora. Los campos de evento, severidad, días y causas alimentan los indicadores 3.3.1 a 3.3.6.',
      links: [
        { label: 'Registrar AT / EL', to: '/app/sst/mejora?new=1&type=atel' },
        { label: 'Abrir Mediciones', to: `/app/sst/cumplimiento/mediciones?year=${year}` },
        { label: 'Abrir estándar 3.2.1', to: standardHref('3.2.1', year) },
      ],
    });
  } else if (topic.id === 'topic-circular-027-2026') {
    sections.push({
      key: 'empresa',
      title: 'Cómo prepararte',
      steps: [
        'Revisa que la autoevaluación del año esté finalizada y coincida con el formato oficial.',
        'Exporta el formato oficial 0312 y el plan de mejoramiento si tu resultado es crítico o moderadamente aceptable.',
        'Verifica el radicado en sgrl.mintrabajo.gov.co y guárdalo como evidencia en el estándar 6.1.1 o 7.1.4.',
      ],
      links: [
        { label: 'Abrir Mapa PHVA', to: `/app/sst/cumplimiento/mapa?year=${year}` },
        { label: 'Abrir Plan de mejoramiento 7.1.4', to: standardHref('7.1.4', year) },
      ],
    });
  } else if (topic.id === 'topic-novedades-2025-2026') {
    sections.push({
      key: 'empresa',
      title: 'Dónde ver cada cambio',
      links: [
        { label: 'EMO · Resolución 1843 de 2025', to: '/app/sst/salud/emo' },
        { label: 'Comités · Resolución 3461 de 2025', to: '/app/sst/personas/comites' },
        { label: 'PESV · Requisitos condicionales', to: `/app/sst/cumplimiento/condicionales?year=${year}` },
        { label: 'Matriz legal 2.7.1', to: standardHref('2.7.1', year) },
      ],
    });
  }

  const company = buildCompanyStandardsSection(topic.standardCodes, context, { max: 5 });
  if (company) sections.push(company);

  const suggestions = topic.isHistorical
    ? [
        '¿Qué exige la Resolución 1843 de 2025?',
        '¿Qué norma regula el Comité de Convivencia Laboral?',
        '¿Cómo registro un accidente de trabajo?',
        '¿Cuáles son las novedades normativas 2025-2026?',
      ]
    : topic.id === 'topic-reporte-atel'
      ? [
          '¿Cómo registro un accidente de trabajo?',
          '¿Cómo se calcula la frecuencia de accidentalidad?',
          '¿Qué es un incidente de trabajo?',
          '¿Cómo vamos en el SG-SST?',
        ]
      : topic.id === 'topic-circular-027-2026'
        ? [
            '¿Cómo exporto el formato oficial 0312?',
            '¿Cómo vamos en el SG-SST?',
            '¿Cómo creo una acción de mejora?',
          ]
        : [
            '¿Qué exige la Resolución 1843 de 2025?',
            '¿Qué norma regula el Comité de Convivencia Laboral?',
            '¿Cuáles son las obligaciones del empleador en SST?',
            '¿Qué normas están derogadas?',
          ];

  return {
    id: makeId('ans'),
    kind: topic.isHistorical ? 'alert' : 'norm',
    eyebrow: topic.isHistorical
      ? 'Control de vigencia · normas derogadas o reemplazadas'
      : 'Normativa SST · ficha ampliada',
    title: topic.title,
    summary: topic.summary,
    sections: dedupeSections(sections),
    sources: [
      {
        label: topic.sourceLabel,
        url: topic.officialUrl,
        note: topic.norm,
      },
    ],
    suggestions: unique(suggestions).slice(0, 4),
    confidence: 'alta',
    disclaimer:
      'Verifica siempre el texto oficial y la vigencia en el Diario Oficial o Gestor Normativo antes de aplicar la norma.',
  };
}

function buildAlertAnswer(
  alert: SstLegalAlert,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const year = currentYear(context);
  const sections: AssistantSection[] = [
    {
      key: 'detalle',
      title: 'Detalle de la alerta',
      bullets: [
        `Fecha: ${formatSstLegalDate(alert.date)}`,
        `Norma: ${alert.norm}`,
        `Resumen: ${alert.summary}`,
        ...(alert.action ? [`Acción sugerida: ${alert.action}`] : []),
      ],
      tone: alert.severity === 'critical' ? 'warning' : 'info',
    },
  ];
  const matchedCatalog = SST_LEGAL_CATALOG.find((item) => {
    const keys = normKeysOfText(alert.norm);
    const itemKeys = normKeysOfText(item.norm);
    for (const key of keys) if (itemKeys.has(key)) return true;
    return false;
  });
  if (matchedCatalog) {
    sections.push(
      {
        key: 'ficha',
        title: 'Qué exige la norma',
        bullets: [
          `Artículo / alcance: ${matchedCatalog.article}`,
          `Requisito: ${matchedCatalog.requirement}`,
          `Responsable: ${matchedCatalog.responsible}`,
          `Evidencia: ${matchedCatalog.evidence}`,
          ...(matchedCatalog.note ? [`Nota: ${matchedCatalog.note}`] : []),
        ],
      },
    );
  }
  const standardCodes = standardCodesInText(alert.summary + ' ' + (alert.action ?? ''));
  const relatedStandards = unique([
    ...standardCodes,
    ...(/EMO|médic|medic/i.test(alert.title + alert.summary) ? ['3.1.4', '3.1.5'] : []),
    ...(/Convivencia|acoso|violencia/i.test(alert.title + alert.summary) ? ['1.1.8', '1.1.2'] : []),
    ...(/PESV|vial/i.test(alert.title + alert.summary) ? ['2.4.1', '2.7.1'] : []),
    ...(/psicosocial/i.test(alert.title + alert.summary) ? ['4.1.1'] : []),
    ...(/alturas/i.test(alert.title + alert.summary) ? ['4.1.1'] : []),
  ]).filter((code) => STANDARD_BY_CODE.has(code));
  if (relatedStandards.length > 0) {
    sections.push({
      key: 'app',
      title: 'Dónde gestionarlo',
      links: dedupeLinks([
        ...relatedStandards.map((code) => standardLink(code, year)),
        { label: 'Abrir Matriz legal 2.7.1', to: standardHref('2.7.1', year) },
      ]),
    });
  }
  return {
    id: makeId('ans'),
    kind: 'alert',
    eyebrow: 'Alerta normativa',
    title: alert.title,
    summary: alert.summary,
    sections,
    sources: [
      {
        label: 'Fuente oficial',
        url: alert.sourceUrl,
        note: alert.norm,
      },
    ],
    suggestions: [
      matchedCatalog ? `¿Qué exige ${matchedCatalog.norm}?` : '¿Cuáles son las novedades normativas 2025-2026?',
      '¿Qué normas están derogadas?',
      '¿Cómo vamos en el SG-SST?',
    ],
    confidence: 'alta',
  };
}

const HR_SUGGESTIONS: Record<string, string[]> = {
  'hr-contrato-trabajo': [
    '¿Cómo registro un colaborador?',
    '¿Cómo funciona la vinculación?',
    '¿Cómo afilio a un empleado a la ARL?',
  ],
  'hr-seguridad-social': [
    '¿Cómo afilio a un colaborador a la ARL?',
    '¿Cómo funciona la actividad económica?',
    '¿Qué exige el estándar 1.1.4?',
  ],
  'hr-jornada': [
    '¿Cómo asigno turnos?',
    '¿Cómo creo un periodo de nómina?',
    '¿Cómo afectan los turnos a los indicadores?',
  ],
  'hr-maternidad-paternidad': [
    '¿Cómo reporto una incapacidad?',
    '¿Qué es la estabilidad laboral reforzada?',
    '¿Cómo funciona la licencia de maternidad?',
  ],
  'hr-licencias-permisos': [
    '¿Cómo reporto una incapacidad?',
    '¿Cómo afectan las incapacidades al ausentismo?',
    '¿Cómo creo un periodo de nómina?',
  ],
  'hr-acoso-laboral': [
    '¿Cómo se conforma el Comité de Convivencia Laboral?',
    '¿Cuál es la diferencia entre acoso laboral y acoso sexual?',
    '¿Qué norma regula el Comité de Convivencia Laboral?',
  ],
  'hr-acoso-sexual': [
    '¿Cuál es la diferencia entre COPASST y Comité de Convivencia?',
    '¿Qué exige la Ley 2365 de 2024?',
    '¿Cómo reporto un caso?',
  ],
  'hr-teletrabajo': [
    '¿Cómo evalúo los riesgos del teletrabajo?',
    '¿Dónde registro una capacitación?',
    '¿Cómo reporto una novedad?',
  ],
  'hr-riesgo-psicosocial': [
    '¿Cómo registro la batería de riesgo psicosocial?',
    '¿Qué exige la Resolución 2764 de 2022?',
    '¿Qué actividades de bienestar puedo registrar?',
  ],
  'hr-inclusion-discapacidad': [
    '¿Cómo aplico una reubicación laboral?',
    '¿Cómo registro recomendaciones y restricciones?',
    '¿Qué es la estabilidad laboral reforzada?',
  ],
  'hr-proteccion-datos': [
    '¿Quién puede ver el detalle clínico del EMO?',
    '¿Cómo registro un EMO?',
    '¿Qué exige la Resolución 1843 de 2025?',
  ],
  'hr-terminacion': [
    '¿Cómo consulto la estabilidad laboral?',
    '¿Cómo liquido la nómina?',
    '¿Dónde registro un contrato?',
  ],
  'hr-prestaciones-nomina': [
    '¿Cómo creo un periodo de nómina?',
    '¿Cómo afectan las incapacidades a la nómina?',
    '¿Cómo asigno turnos?',
  ],
  'hr-capacitacion-sst': [
    '¿Cómo creo un curso de inducción?',
    '¿Cómo registro una capacitación?',
    '¿Qué exige el estándar 1.2.3?',
  ],
};

function buildHrAnswer(
  topic: HrKnowledgeTopic,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const sections: AssistantSection[] = [
    {
      key: 'claves',
      title: 'Puntos clave',
      bullets: topic.keyPoints,
    },
    {
      key: 'app',
      title: 'Cómo se hace en la app',
      steps: topic.appSteps,
      links: dedupeLinks([
        { label: topic.routeLabel, to: topic.route },
        ...(topic.extraLinks ?? []).map((link) => ({
          label: link.label,
          to: link.to,
          description: link.description,
        })),
      ]),
    },
    {
      key: 'legal',
      title: 'Base legal',
      bullets: [topic.legalBasis, ...(topic.note ? [topic.note] : [])],
    },
  ];
  const company = buildCompanyStandardsSection(topic.standards ?? [], context, { max: 4 });
  if (company) sections.push(company);

  return {
    id: makeId('ans'),
    kind: 'hr',
    eyebrow: 'Talento humano · normativa laboral y seguridad social',
    title: topic.title,
    summary: topic.summary,
    sections: dedupeSections(sections),
    sources: [
      {
        label: topic.sourceLabel,
        url: topic.officialUrl,
        note: topic.legalBasis,
      },
    ],
    suggestions: HR_SUGGESTIONS[topic.id] ?? [
      '¿Cuáles son las novedades normativas 2025-2026?',
      '¿Cómo vamos en el SG-SST?',
      '¿Qué normas están derogadas?',
    ],
    confidence: 'alta',
    disclaimer:
      'Orientación de Talento Humano y SST. No reemplaza la revisión del abogado laboralista ni del médico laboral; confirma la norma vigente y el caso concreto.',
  };
}

function buildIndicatorAnswer(
  item: SstIndicatorCatalogItem,
  _query: ParsedQuery,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const year = currentYear(context);
  const code = item.standardCode ?? item.linkStandardCode ?? '6.1.1';
  const company = context?.enabled ? context : null;
  const row = company ? rowForIndicator(item, company) : null;
  const official = Boolean(item.official);
  const familyLabel =
    item.family === 'estructura'
      ? 'Estructura · artículo 2.2.4.6.20 del Decreto 1072 de 2015'
      : item.family === 'proceso'
        ? 'Proceso · artículo 2.2.4.6.21 del Decreto 1072 de 2015'
        : official
          ? 'Resultado mínimo obligatorio · artículo 30 de la Resolución 0312 de 2019'
          : 'Resultado complementario · artículo 2.2.4.6.22 del Decreto 1072 de 2015';
  const goalText = formatGoalValue(item.goal, code);
  const sections: AssistantSection[] = [
    {
      key: 'formula',
      title: 'Fórmula, meta y fuente',
      bullets: [
        `Definición: ${item.definition}`,
        `Fórmula: ${item.formula}`,
        `Meta: ${goalText} · ${item.threshold}`,
        `Periodicidad: ${item.period}`,
        `Responsable: ${item.responsible}`,
        `Fuente: ${item.source}`,
      ],
      tone: 'info',
    },
  ];

  const howSteps: string[] =
    item.family === 'estructura'
      ? [
          `El resultado se calcula con el estado de los estándares ${(item.sourceStandardCodes ?? [code]).join(', ')} en la autoevaluación.`,
          'Cambia el estado de esos estándares en el Mapa PHVA; el indicador se actualiza automáticamente.',
          'Abre el estándar o el indicador 6.1.1 para revisar el análisis y la meta.',
        ]
      : item.family === 'proceso'
        ? [
            `El resultado se calcula en vivo con la fuente indicada: ${item.source}`,
            `Revisa el módulo fuente o el estándar ${code} y completa los registros que falten.`,
            `El indicador se sincroniza con el estándar ${code} y con 6.1.1; allí puedes ajustar meta y análisis.`,
          ]
        : official
          ? [
              'Registra los eventos AT/EL en Planes y mejora (tipo AT/EL); el análisis estadístico 3.2.3 no cuenta como evento.',
              'Verifica el número de trabajadores de la autoevaluación y la población adicional en Mediciones.',
              'Completa incapacidades aprobadas en Novedades y el cuadro de turnos para días programados y trabajadores del mes.',
              'Abre Mediciones, elige el año y el periodo; para prevalencia e incidencia el resultado se expresa por cada 100.000 trabajadores.',
              'La fila se sincroniza con el estándar 6.1.1; allí puedes ajustar meta y análisis.',
            ]
          : [
              `El resultado se calcula en vivo con la fuente: ${item.source}`,
              `Completa los registros del estándar ${code} o del módulo fuente.`,
              'Si no hay datos suficientes, la app muestra «Por consolidar» o «Sin datos» en lugar de inventar un resultado.',
            ];
  sections.push({
    key: 'como',
    title: 'Cómo se calcula en la app',
    steps: howSteps,
    links: indicatorSourceLinks(item, year),
  });

  if (company) {
    if (company.indicatorsLoading) {
      sections.push({
        key: 'empresa',
        title: 'Resultado actual',
        body:
          'Cargando los indicadores de tu empresa… Vuelve a preguntar en unos segundos o abre Mediciones para ver el resultado actualizado.',
        links: indicatorSourceLinks(item, year),
        tone: 'info',
      });
    } else if (!row) {
      sections.push({
        key: 'empresa',
        title: 'Resultado actual',
        body:
          'No encontré este indicador entre las filas calculadas. Abre Mediciones para revisar si la fuente tiene datos o si el indicador es personalizado.',
        links: [{ label: 'Abrir Mediciones', to: `/app/sst/cumplimiento/mediciones?year=${year}` }],
        tone: 'info',
      });
    } else if (row.periodUnavailable) {
      sections.push({
        key: 'empresa',
        title: 'Resultado actual',
        body: `Sin apertura mensual para el periodo seleccionado. ${row.detail ?? ''} Este indicador es anual: usa «Todo el año» en Mediciones.`,
        links: indicatorSourceLinks(item, year),
        tone: 'info',
      });
    } else if (row.result == null) {
      sections.push({
        key: 'empresa',
        title: `Resultado actual · ${year}`,
        body:
          `Por consolidar: aún no hay datos suficientes para calcular «${item.indicator}».` +
          (row.detail ? ` ${row.detail}.` : ''),
        links: indicatorSourceLinks(item, year),
        tone: 'info',
      });
    } else {
      const rowCode = row.code || code;
      const value = formatGoalValue(row.result, rowCode);
      const effectiveGoal = item.official ? item.goal : (row.goal ?? item.goal);
      const effectiveStatus = item.official
        ? statusForLimit(row.result, item.goal)
        : row.status;
      const rowGoal = formatGoalValue(effectiveGoal, rowCode);
      const rowTone: AssistantSection['tone'] =
        effectiveStatus === 'compliant'
          ? 'success'
          : effectiveStatus === 'pending'
            ? 'info'
            : 'warning';
      sections.push({
        key: 'empresa',
        title: `Resultado actual · ${year}`,
        body: `${value} · meta ${rowGoal} · ${statusLabel(effectiveStatus)}`,
        bullets: [
          ...(row.detail ? [row.detail] : []),
          `Fórmula aplicada: ${item.official ? item.formula : row.formula || item.formula}`,
          ...(item.official
            ? [`Umbral oficial del artículo 30: ${item.threshold}`]
            : []),
        ],
        links: indicatorSourceLinks(item, year),
        tone: rowTone,
      });
    }
  }
  if (context && !company) {
    sections.push({
      key: 'empresa',
      title: 'Resultado actual',
      body:
        'Para ver el resultado de tu empresa necesitas el permiso sst.read. Puedes abrir Mediciones si tu rol lo permite.',
    });
  }

  sections.push({
    key: 'interpretacion',
    title: 'Cómo interpretarlo',
    body: item.interpretation,
    note: `Umbral: ${item.threshold}`,
  });

  const suggestions = item.official
    ? /prevalencia|incidencia/i.test(item.indicator)
      ? [
          '¿Por qué un indicador aparece sin datos?',
          '¿Cómo registro la población adicional?',
          '¿Cómo se calcula el ausentismo por causa médica?',
          '¿Cómo vamos en el SG-SST?',
        ]
      : /ausentismo/i.test(item.indicator)
        ? [
            '¿Cómo registro una incapacidad?',
            '¿Cómo funciona el periodo mensual en Mediciones?',
            '¿Cómo se calcula la prevalencia de enfermedad laboral?',
            '¿Cómo vamos en el SG-SST?',
          ]
        : [
            '¿Cómo registro un accidente de trabajo?',
            '¿Qué es un incidente de trabajo?',
            '¿Cómo se calcula la severidad de accidentalidad?',
            '¿Cómo vamos en el SG-SST?',
          ]
    : [
        `¿Qué exige el estándar ${code}?`,
        '¿Cómo se calculan los indicadores mínimos?',
        '¿Por qué un indicador aparece sin datos?',
        '¿Cómo vamos en el SG-SST?',
      ];

  return {
    id: makeId('ans'),
    kind: 'indicator',
    eyebrow: `Indicadores · ${familyLabel}`,
    title: item.indicator,
    summary: item.definition,
    sections: dedupeSections(sections),
    sources: official
      ? [
          sourceRes0312(),
          {
            label: 'Decreto 1072 de 2015',
            url: 'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173',
            note: 'Artículos 2.2.4.6.19 a 2.2.4.6.22',
          },
        ]
      : [sourceDecreto1072()],
    suggestions: unique(suggestions).slice(0, 4),
    confidence: 'alta',
    disclaimer:
      'El resultado se calcula con los datos registrados en la app. Verifica las fuentes antes de reportarlo a la ARL o al Ministerio del Trabajo.',
  };
}

function buildGlossaryAnswer(
  term: SstLegalGlossaryTerm,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const year = currentYear(context);
  const sections: AssistantSection[] = [
    {
      key: 'definicion',
      title: 'Definición',
      body: term.definition,
    },
    {
      key: 'origen',
      title: 'Dónde se ubica',
      bullets: [`Fuente: ${term.article}`, ...(term.relatedStandards?.length ? [`Estándares relacionados: ${term.relatedStandards.join(', ')}`] : [])],
      links: (term.relatedStandards ?? []).slice(0, 4).map((code) => standardLink(code, year)),
    },
  ];
  const company = buildCompanyStandardsSection(term.relatedStandards ?? [], context, { max: 4 });
  if (company) sections.push(company);
  return {
    id: makeId('ans'),
    kind: 'glossary',
    eyebrow: 'Glosario del SG-SST',
    title: term.term,
    summary: term.definition,
    sections,
    sources: [sourceDecreto1072()],
    suggestions: term.relatedStandards?.[0]
      ? [
          `¿Qué exige el estándar ${term.relatedStandards[0]}?`,
          '¿Cómo vamos en el SG-SST?',
          '¿Qué normas están derogadas?',
        ]
      : ['¿Qué es el SG-SST?', '¿Qué normas están derogadas?'],
    confidence: 'alta',
  };
}

function buildObligationAnswer(
  obligation: SstLegalObligation,
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const year = currentYear(context);
  const sections: AssistantSection[] = [
    {
      key: 'exige',
      title: 'Qué exige',
      body: obligation.requirement,
    },
    {
      key: 'estandares',
      title: 'Estándares relacionados',
      bullets: obligation.standardCodes.map((code) => {
        const def = STANDARD_BY_CODE.get(code);
        return def ? `${code} · ${def.title}` : code;
      }),
      links: dedupeLinks([
        ...obligation.standardCodes.slice(0, 6).map((code) => standardLink(code, year)),
        { label: 'Abrir Ruta SST', to: '/app/sst/ruta' },
      ]),
    },
  ];
  const company = buildCompanyStandardsSection(obligation.standardCodes, context, { max: 6 });
  if (company) sections.push(company);
  return {
    id: makeId('ans'),
    kind: 'norm',
    eyebrow: `Decreto 1072 de 2015 · ${obligation.article}`,
    title: obligation.title,
    summary: obligation.requirement,
    sections,
    sources: [sourceDecreto1072()],
    suggestions: [
      obligation.standardCodes[0] ? `¿Qué exige el estándar ${obligation.standardCodes[0]}?` : '¿Cómo vamos en el SG-SST?',
      '¿Cómo funciona la Ruta SST?',
      '¿Cuáles son las obligaciones del empleador en SST?',
    ],
    confidence: 'alta',
  };
}

function contextualCompanySectionForModule(
  guide: AppModuleGuide,
  context: AssistantCompanyContext | null | undefined,
): AssistantSection | null {
  if (!context?.enabled || !context.assessment) return null;
  const year = currentYear(context);
  const assessment = context.assessment.assessment;
  const summary = context.assessment.summary;
  if (guide.id === 'mapa-phva') {
    return {
      key: 'empresa',
      title: `Tu autoevaluación ${year}`,
      body: `${summary.compliance_pct.toFixed(2)} % · ${ratingLabel(summary.rating)} · ${summary.total} estándares aplicables.`,
      bullets: [
        `Cumplen ${summary.compliant} · parciales ${summary.partial} · no cumplen ${summary.non_compliant} · pendientes ${summary.pending} · no aplica ${summary.not_applicable}.`,
        `Población base: ${assessment.worker_count} trabajadores.`,
        ...(context.attention
          ? [
              `Plan anual: ${context.attention.plan.pending} pendientes, ${context.attention.plan.overdue} vencidas.`,
              `Acciones abiertas: ${context.attention.actions.open}; vencidas: ${context.attention.actions.overdue}.`,
            ]
          : []),
      ],
      note:
        summary.non_compliant > 0 || summary.partial > 0
          ? 'Tienes brechas abiertas. Pregúntame «¿qué brechas tengo?» para ver el detalle.'
          : undefined,
      links: [{ label: 'Abrir Ciclo SG-SST', to: `/app/sst?seccion=ciclo&year=${year}` }],
      tone: summary.non_compliant > 0 ? 'warning' : summary.partial > 0 ? 'warning' : 'success',
    };
  }
  if (guide.id === 'mediciones') {
    return buildIndicatorCompanySection(
      context,
      INDICATOR_CATALOG.filter((item) => item.official),
    );
  }
  if (guide.id === 'planes-mejora' && context.attention) {
    return {
      key: 'empresa',
      title: `Tus registros de gestión · ${year}`,
      bullets: [
        `Acciones de mejora abiertas: ${context.attention.actions.open}; vencidas: ${context.attention.actions.overdue}; completadas: ${context.attention.actions.completed}.`,
        `Plan Anual: ${context.attention.plan.pending} actividades pendientes; ${context.attention.plan.overdue} vencidas.`,
        `Controles de riesgo pendientes: ${context.attention.risks.pendingControls}; verificados: ${context.attention.risks.verifiedControls}.`,
      ],
      links: [
        { label: 'Abrir Ciclo SG-SST', to: `/app/sst?seccion=ciclo&year=${year}` },
        { label: 'Abrir Plan de mejoramiento 7.1.4', to: standardHref('7.1.4', year) },
      ],
      tone: context.attention.actions.overdue > 0 ? 'warning' : 'info',
    };
  }
  if (guide.standards?.length) {
    return buildCompanyStandardsSection(guide.standards, context, { max: 4 });
  }
  return null;
}

function buildModuleAnswer(
  guide: AppModuleGuide,
  contextInput: AssistantContextInput,
): AssistantAnswer {
  const context = contextInput.context;
  const year = currentYear(context);
  const sections: AssistantSection[] = [
    {
      key: 'ruta',
      title: 'Ruta y permisos',
      bullets: [
        `Ruta exacta: ${guide.route}`,
        `Permisos: ${guide.permissions ?? 'según tu rol y los permisos configurados en /app/roles.'}`,
        ...(guide.standards?.length ? [`Estándares relacionados: ${guide.standards.join(', ')}.`] : []),
      ],
      tone: 'info',
    },
    {
      key: 'pasos',
      title: 'Paso a paso',
      steps: guide.steps,
    },
  ];
  const company = contextualCompanySectionForModule(guide, context);
  if (company) sections.push(company);
  if (guide.dataNeeded?.length) {
    sections.push({
      key: 'datos',
      title: 'Datos que necesitas',
      bullets: guide.dataNeeded,
    });
  }
  if (guide.commonMistakes?.length) {
    sections.push({
      key: 'errores',
      title: 'Errores frecuentes',
      bullets: guide.commonMistakes,
    });
  }
  if (guide.standards?.length) {
    const legalRefs = unique(
      guide.standards.slice(0, 2).flatMap((code) => standardLegalReferences(code)),
    ).slice(0, 5);
    sections.push({
      key: 'legal',
      title: 'Base legal y estándares',
      bullets: [
        ...guide.standards.slice(0, 4).map((code) => {
          const def = STANDARD_BY_CODE.get(code);
          return def ? `${code} · ${def.title}` : code;
        }),
        ...legalRefs,
      ],
      links: dedupeLinks([
        ...guide.standards.slice(0, 4).map((code) => standardLink(code, year)),
        { label: 'Abrir Matriz legal 2.7.1', to: standardHref('2.7.1', year) },
      ]),
    });
  }
  const links = dedupeLinks([
    {
      label: `Abrir ${guide.title}`,
      to: guide.route,
      description: guide.purpose,
    },
    ...(guide.relatedRoutes ?? []),
  ]);
  sections.push({
    key: 'enlaces',
    title: 'Abrir en la app',
    links,
  });

  return {
    id: makeId('ans'),
    kind: 'howto',
    eyebrow: `Cómo funciona la app · ${guide.group}`,
    title: guide.title,
    summary: guide.purpose,
    sections: dedupeSections(sections),
    sources:
      guide.standards?.length || guide.id === 'mapa-phva' || guide.id === 'mediciones'
        ? [sourceRes0312(), sourceDecreto1072()]
        : [],
    suggestions: unique([
      ...(guide.contextualQuestions ?? []),
      ...(guide.standards?.[0]
        ? [
            `¿Qué exige el estándar ${guide.standards[0]}?`,
            `¿Cómo registro evidencia del estándar ${guide.standards[0]}?`,
          ]
        : []),
      '¿Cómo vamos en el SG-SST?',
    ]).slice(0, 4),
    confidence: 'alta',
  };
}

function buildFaqAnswer(
  faq: AppFaqGuide,
  contextInput: AssistantContextInput,
): AssistantAnswer {
  const context = contextInput.context;
  const year = currentYear(context);
  const sections: AssistantSection[] = [
    {
      key: 'respuesta',
      title: 'Respuesta corta',
      body: faq.answer,
    },
  ];
  if (faq.steps?.length) {
    sections.push({
      key: 'pasos',
      title: 'Paso a paso',
      steps: faq.steps,
    });
  }
  const company = buildCompanyStandardsSection(faq.standards ?? [], context, { max: 4 });
  if (company) sections.push(company);
  const links = dedupeLinks([
    ...(faq.route
      ? [{ label: faq.routeLabel ?? 'Abrir en la app', to: faq.route, description: faq.question }]
      : []),
    ...(faq.extraLinks ?? []),
    ...(faq.standards ?? []).slice(0, 4).map((code) => standardLink(code, year)),
    { label: 'Abrir Matriz legal 2.7.1', to: standardHref('2.7.1', year) },
  ]);
  sections.push({
    key: 'enlaces',
    title: 'Abrir en la app',
    links,
  });
  if (faq.standards?.length) {
    const legalRefs = unique(
      faq.standards.slice(0, 2).flatMap((code) => standardLegalReferences(code)),
    ).slice(0, 6);
    sections.push({
      key: 'legal',
      title: 'Base legal',
      bullets: [
        ...faq.standards.slice(0, 4).map((code) => {
          const def = STANDARD_BY_CODE.get(code);
          return def ? `${code} · ${def.title}` : code;
        }),
        ...legalRefs,
      ],
    });
  }
  if (faq.note) {
    sections.push({
      key: 'nota',
      title: 'Ten en cuenta',
      body: faq.note,
      tone: 'warning',
    });
  }
  return {
    id: makeId('ans'),
    kind: 'howto',
    eyebrow: 'Cómo funciona la app · pregunta frecuente',
    title: faq.question,
    summary: faq.answer,
    sections: dedupeSections(sections),
    sources: faq.standards?.length ? [sourceRes0312(), sourceDecreto1072()] : [],
    suggestions: unique([
      ...(faq.standards?.[0]
        ? [`¿Qué exige el estándar ${faq.standards[0]}?`, `¿Cómo registro evidencia del estándar ${faq.standards[0]}?`]
        : []),
      '¿Cómo vamos en el SG-SST?',
      '¿Qué puedes hacer?',
    ]).slice(0, 4),
    confidence: 'alta',
  };
}

function topOfficialIndicatorBullets(
  context: AssistantCompanyContext,
): string[] {
  const official = INDICATOR_CATALOG.filter((item) => item.official);
  const bullets: string[] = [];
  const year = currentYear(context);
  for (const item of official) {
    const row = rowForIndicator(item, context);
    if (!row) continue;
    const code = row.code || item.standardCode;
    if (row.result == null) {
      bullets.push(`${item.indicator}: por consolidar.`);
    } else {
      bullets.push(
        `${item.indicator}: ${formatGoalValue(row.result, code)} (${statusLabel(row.status)}).`,
      );
    }
  }
  if (bullets.length === 0) {
    return [`Sin resultados calculados para ${year}. Revisa Mediciones y completa las fuentes.`];
  }
  return bullets;
}

function buildDiagnosisAnswer(
  context: AssistantCompanyContext | null | undefined,
): AssistantAnswer {
  const year = currentYear(context);
  if (!context || !context.enabled) {
    return {
      id: makeId('ans'),
      kind: 'diagnosis',
      eyebrow: 'Diagnóstico de tu empresa',
      title: 'Necesito permiso para leer los datos de tu empresa',
      summary:
        'Tu usuario no tiene permiso sst.read o está en una vista sin acceso a los datos agregados de la empresa.',
      sections: [
        {
          key: 'alternativa',
          title: 'Qué puedes hacer',
          bullets: [
            'Si eres colaborador, puedes consultar la política, tu inducción, tus novedades y reportar casos.',
            'Si necesitas el diagnóstico de la empresa, pide a un administrador el permiso sst.read.',
            'Mientras tanto, puedo explicarte cualquier norma o cómo funciona un módulo.',
          ],
          links: dedupeLinks([
            { label: 'Abrir Mapa PHVA', to: `/app/sst/cumplimiento/mapa?year=${year}` },
            { label: 'Política del SG-SST', to: '/app/sst/direccion/politica' },
            { label: 'Mi espacio', to: '/app/mi-perfil' },
          ]),
        },
      ],
      sources: [],
      suggestions: [
        '¿Cómo funciona la app?',
        '¿Qué exige el estándar 4.1.1?',
        '¿Qué normas están derogadas?',
        '¿Qué puedes hacer?',
      ],
      confidence: 'alta',
    };
  }

  if (context.isLoading && !context.assessment) {
    return {
      id: makeId('ans'),
      kind: 'diagnosis',
      eyebrow: 'Diagnóstico de tu empresa',
      title: 'Estoy cargando tu autoevaluación e indicadores',
      summary:
        'En unos segundos tendré el resumen de cumplimiento, brechas, alertas e indicadores. Vuelve a preguntar «¿cómo vamos?» cuando termine la carga.',
      sections: [],
      sources: [sourceRes0312()],
      suggestions: ['¿Cómo vamos en el SG-SST?', '¿Qué brechas tengo?', '¿Qué puedes hacer?'],
      confidence: 'media',
    };
  }

  if (!context.assessment) {
    return {
      id: makeId('ans'),
      kind: 'diagnosis',
      eyebrow: 'Diagnóstico de tu empresa',
      title: `No encontré la autoevaluación de ${year}`,
      summary:
        'No pude cargar la autoevaluación del año seleccionado. Puede que aún no exista o que la consulta haya fallado.',
      sections: [
        {
          key: 'siguiente',
          title: 'Qué hacer',
          steps: [
            'Abre el Mapa PHVA y verifica que exista la autoevaluación del año.',
            'Completa o actualiza los estándares aplicables.',
            'Vuelve a preguntarme «¿cómo vamos?».',
          ],
          links: [
            { label: 'Abrir Mapa PHVA', to: `/app/sst/cumplimiento/mapa?year=${year}` },
            { label: 'Abrir Mediciones', to: `/app/sst/cumplimiento/mediciones?year=${year}` },
          ],
        },
      ],
      sources: [sourceRes0312()],
      suggestions: ['¿Cómo funciona la autoevaluación?', '¿Qué puedo hacer?'],
      confidence: 'media',
    };
  }

  const { assessment, summary, items } = context.assessment;
  const attention = context.attention;
  const byStatus = (status: string) => items.filter((item) => item.status === status);
  const nonCompliant = byStatus('non_compliant');
  const partial = byStatus('partial');
  const pending = byStatus('pending');
  const gaps = [...nonCompliant, ...partial];
  const externalPopulation =
    assessment.independent_worker_count +
    assessment.cooperative_worker_count +
    assessment.student_worker_count +
    assessment.mission_worker_count +
    assessment.contractor_worker_count;
  const rating = ratingLabel(summary.rating);

  const sections: AssistantSection[] = [
    {
      key: 'panorama',
      title: `Panorama general · autoevaluación ${year}`,
      body: `${summary.compliance_pct.toFixed(2)} % de cumplimiento · ${rating}`,
      bullets: [
        `Estándares aplicables: ${summary.total} · Cumplen ${summary.compliant} · Parciales ${summary.partial} · No cumplen ${summary.non_compliant} · Pendientes ${summary.pending} · No aplica ${summary.not_applicable}.`,
        `Población: ${assessment.worker_count} trabajadores base${externalPopulation > 0 ? ` + ${externalPopulation} de población adicional` : ''}.`,
        `Nivel de riesgo de la empresa: ${assessment.risk_level}. Plan aplicable: ${assessment.standard_set === 'large_60' ? '60 estándares' : assessment.standard_set === 'medium_21' ? '21 estándares' : '7 estándares'}.`,
      ],
      tone:
        summary.non_compliant > 0
          ? 'warning'
          : summary.partial > 0
            ? 'warning'
            : 'success',
    },
  ];

  if (gaps.length > 0 || pending.length > 0) {
    const priorityItems = [...gaps, ...pending];
    sections.push({
      key: 'brechas',
      title: 'Brechas prioritarias',
      body:
        gaps.length > 0
          ? `Tienes ${nonCompliant.length} estándar(es) en «No cumple», ${partial.length} en «Parcial» y ${pending.length} pendientes.`
          : `No tienes estándares en «No cumple» o «Parcial», pero faltan ${pending.length} por completar.`,
      bullets: priorityItems.slice(0, 8).map((item) => {
        const details = [statusLabel(item.status), `peso ${item.weight.toFixed(2)}`];
        if (item.responsible) details.push(item.responsible);
        if (item.due_date) details.push(`vence ${item.due_date}`);
        return `${item.code} · ${item.title} — ${details.join(' · ')}`;
      }),
      note:
        priorityItems.length > 8
          ? `Y ${priorityItems.length - 8} estándar(es) más para revisar en el Mapa PHVA.`
          : undefined,
      links: priorityItems.slice(0, 6).map((item) => standardLink(item.code, year)),
      tone: 'warning',
    });
  } else {
    sections.push({
      key: 'brechas',
      title: 'Brechas prioritarias',
      body:
        'No tienes estándares en «No cumple», «Parcial» o pendientes en la autoevaluación. Mantén las evidencias actualizadas y revisa las alertas.',
      links: [{ label: 'Abrir Mapa PHVA', to: `/app/sst/cumplimiento/mapa?year=${year}` }],
      tone: 'success',
    });
  }

  if (attention) {
    const alertBullets = [
      `Plan Anual de Trabajo: ${attention.plan.pending} actividades pendientes (${attention.plan.overdue} vencidas, ${attention.plan.upcoming} próximas a vencer).`,
      `Acciones de mejora: ${attention.actions.open} abiertas (${attention.actions.overdue} vencidas), ${attention.actions.completed} completadas.`,
      `Riesgos: ${attention.risks.assessments} evaluados, ${attention.risks.critical} críticos/importantes (${attention.risks.criticalPending} críticos sin control), ${attention.risks.pendingControls} controles pendientes.`,
      `Auditoría: ${attention.audit.audited} estándares evaluados, ${attention.audit.noConformes} no conformes, ${attention.audit.observations} con observaciones, ${attention.audit.openRecommendations} recomendaciones abiertas.`,
      `Capacitación: ${attention.courses.pending} pendientes de ${attention.courses.total}; Documentos: ${attention.documents.withoutPdf} sin PDF de ${attention.documents.requirements}.`,
      `Revisión por la dirección: ${attention.review.status ? statusLabel(attention.review.status) : 'sin registrar'}${attention.review.dueDate ? ` · fecha ${attention.review.dueDate}` : ''}.`,
    ];
    const topAlerts = attention.alerts.slice(0, 4);
    sections.push({
      key: 'alertas',
      title: 'Plazos, controles y alertas',
      bullets: alertBullets,
      ...(topAlerts.length > 0
        ? {
            links: dedupeLinks([
              { label: 'Abrir Ciclo y alertas', to: `/app/sst?seccion=ciclo&year=${year}` },
              { label: 'Abrir Plan de mejoramiento 7.1.4', to: standardHref('7.1.4', year) },
              { label: 'Abrir Plan Anual 2.4.1', to: standardHref('2.4.1', year) },
            ]),
          }
        : {
            links: [
              { label: 'Abrir Ciclo y alertas', to: `/app/sst?seccion=ciclo&year=${year}` },
            ],
          }),
      note:
        topAlerts.length > 0
          ? `Alertas más urgentes: ${topAlerts
              .map((alert) => `${alert.title} (${alert.severity === 'overdue' ? 'vencida' : alert.severity === 'soon' ? 'próxima' : 'pendiente'})`)
              .join('; ')}.`
          : undefined,
      tone:
        attention.alertCounts.overdue > 0 || gaps.length > 0
          ? 'warning'
          : 'info',
    });
  }

  if (context.indicatorRows.length > 0) {
    sections.push({
      key: 'indicadores',
      title: `Indicadores del período · ${year}`,
      bullets: topOfficialIndicatorBullets(context),
      links: [
        {
          label: 'Abrir Mediciones',
          to: `/app/sst/cumplimiento/mediciones?year=${year}`,
          description: 'Resultados completos, metas y población adicional.',
        },
      ],
      note: context.indicatorsLoading
        ? 'Los indicadores aún se están actualizando; vuelve a consultar en unos segundos.'
        : undefined,
      tone: 'info',
    });
  } else if (context.indicatorsLoading) {
    sections.push({
      key: 'indicadores',
      title: `Indicadores del período · ${year}`,
      body: 'Cargando indicadores…',
      tone: 'info',
    });
  }

  const firstPriority = nonCompliant[0] ?? partial[0] ?? pending[0];
  const nextSteps: string[] = [];
  const nextLinks: AssistantLink[] = [];
  if (firstPriority) {
    nextSteps.push(
      `Empieza por el estándar ${firstPriority.code} · ${firstPriority.title} (${statusLabel(firstPriority.status)}): revisa qué exige y registra la evidencia o la acción de mejora.`,
    );
    nextLinks.push(standardLink(firstPriority.code, year, `Abrir ${firstPriority.code} · ${firstPriority.title}`));
  }
  if (attention && (attention.actions.overdue > 0 || attention.plan.overdue > 0)) {
    nextSteps.push(
      `Revisa las alertas vencidas: ${attention.actions.overdue} acción(es) y ${attention.plan.overdue} actividad(es) del plan anual.`,
    );
    nextLinks.push(
      { label: 'Abrir Plan de mejoramiento 7.1.4', to: standardHref('7.1.4', year) },
      { label: 'Abrir Plan Anual 2.4.1', to: standardHref('2.4.1', year) },
    );
  }
  nextSteps.push(
    'Si el resultado es crítico o moderadamente aceptable, formula el plan de mejoramiento y reporta avances a la ARL según el artículo 28 de la Resolución 0312 de 2019.',
  );
  nextLinks.push({ label: 'Abrir Ciclo SG-SST', to: `/app/sst?seccion=ciclo&year=${year}` });
  sections.push({
    key: 'siguiente',
    title: 'Siguiente paso recomendado',
    steps: nextSteps,
    links: dedupeLinks(nextLinks),
  });

  const suggestions: string[] = [];
  if (firstPriority) {
    suggestions.push(`¿Qué exige el estándar ${firstPriority.code}?`);
    suggestions.push(`¿Cómo registro evidencia del estándar ${firstPriority.code}?`);
  }
  suggestions.push('¿Cómo se calcula la prevalencia de enfermedad laboral?');
  suggestions.push('¿Cómo creo una acción de mejora?');

  return {
    id: makeId('ans'),
    kind: 'diagnosis',
    eyebrow: `Diagnóstico agregado · autoevaluación ${year}`,
    title: `Cómo va el SG-SST de tu empresa en ${year}`,
    summary:
      `Cumplimiento ${summary.compliance_pct.toFixed(2)} % (${rating}). ` +
      (gaps.length > 0
        ? `Hay ${nonCompliant.length} estándar(es) en «No cumple» y ${partial.length} en «Parcial»: hay brechas por cerrar.`
        : pending.length > 0
          ? `No hay brechas en «No cumple» o «Parcial», pero faltan ${pending.length} estándares por completar.`
          : 'No hay brechas abiertas en la autoevaluación.'),
    sections: dedupeSections(sections),
    sources: [sourceRes0312(), sourceDecreto1072()],
    suggestions: unique(suggestions).slice(0, 4),
    confidence: 'alta',
    disclaimer:
      'El diagnóstico usa datos agregados de la empresa y no incluye información clínica individual. Verifica las causas con el responsable del SG-SST antes de decidir acciones.',
  };
}

function buildFallbackAnswer(message?: string): AssistantAnswer {
  return {
    id: makeId('ans'),
    kind: 'fallback',
    eyebrow: 'Asistente SST · base local',
    title: 'No encontré una respuesta verificada para eso',
    summary:
      message ??
      'Prefiero decírtelo antes que inventar. Puedo ayudarte con normativa SST y de Talento Humano, funcionamiento de la app, indicadores y diagnóstico de tu empresa.',
    sections: [
      {
        key: 'sugerencias',
        title: 'Prueba preguntando por',
        bullets: [
          'Una norma o un tema: «¿Qué exige la Resolución 1843 de 2025?», «¿Qué normas están derogadas?».',
          'Un procedimiento de la app: «¿Cómo registro un accidente de trabajo?», «¿Cómo funciona la entrega de EPP?».',
          'Un indicador: «¿Cómo se calcula la prevalencia?», «¿Por qué un indicador aparece sin datos?».',
          'Tu empresa: «¿Cómo vamos en el SG-SST?», «¿Qué brechas tengo?».',
        ],
        links: dedupeLinks([
          { label: 'Abrir Mapa PHVA', to: '/app/sst/cumplimiento/mapa' },
          { label: 'Abrir Mediciones', to: '/app/sst/cumplimiento/mediciones' },
          { label: 'Abrir Planes y mejora', to: '/app/sst/mejora' },
        ]),
      },
    ],
    sources: [],
    suggestions: [
      '¿Qué puedes hacer?',
      '¿Qué exige el estándar 4.1.1?',
      '¿Cómo registro una capacitación?',
      '¿Qué normas están derogadas?',
    ],
    confidence: 'baja',
  };
}

function dedupeSections(sections: AssistantSection[]): AssistantSection[] {
  const seen = new Set<string>();
  return sections.filter((section) => {
    if (seen.has(section.key)) return false;
    seen.add(section.key);
    return true;
  });
}

/* -------------------------------------------------------------------------- */
/* Clasificación de resultados y punto de entrada                             */
/* -------------------------------------------------------------------------- */

function isConfident(scored: ScoredDoc[], query: ParsedQuery): boolean {
  if (scored.length === 0) return false;
  if (query.standardCodes.length > 0) {
    return scored.some(
      (item) => item.doc.kind === 'standard' && query.standardCodes.includes(item.doc.standardCode ?? ''),
    );
  }
  if (query.normRefs.length > 0) {
    const normMatched = scored.some(
      (item) =>
        ['norm', 'legal-topic', 'alert', 'hr'].includes(item.doc.kind) &&
        query.normRefs.some((ref) => normMatchesRef(item.doc.normKeys, ref)),
    );
    if (normMatched) return true;
  }
  const top = scored[0]!;
  // Una pregunta con varios términos debe cubrir al menos la mitad.
  const minCoverage = query.tokens.length >= 4 ? 0.45 : 0.5;
  return top.score >= 7 && top.coverage >= minCoverage;
}

export function answerQuestion(
  rawQuestion: string,
  contextInput: AssistantContextInput,
): AssistantAnswer {
  const question = rawQuestion.trim();
  if (!question) return buildHelpAnswer(contextInput.pathname, contextInput.context);
  const query = parseQuery(question);
  const context = contextInput.context ?? null;

  if (query.intent === 'help') {
    return buildHelpAnswer(contextInput.pathname, context);
  }
  if (query.intent === 'diagnosis') {
    return buildDiagnosisAnswer(context);
  }
  if (query.intent === 'standard') {
    return buildStandardAnswer(query.standardCodes[0]!, context);
  }
  if (query.intent === 'indicator' && query.isIndicatorOverview) {
    return buildIndicatorOverviewAnswer(query, context);
  }

  const scored = searchDocs(query, contextInput.pathname);
  if (!isConfident(scored, query)) {
    return buildFallbackAnswer();
  }

  const top = scored[0]!;
  const doc = top.doc;

  // Si la intención era indicador pero el mejor resultado es un indicador, renderízalo.
  if (doc.kind === 'indicator') {
    return buildIndicatorAnswer(doc.payload as SstIndicatorCatalogItem, query, context);
  }
  if (doc.kind === 'standard') {
    return buildStandardAnswer(doc.standardCode ?? (doc.payload as { definition: { code: string } }).definition.code, context);
  }
  if (doc.kind === 'norm') {
    return buildNormAnswer(doc.payload as SstLegalCatalogItem, query, context);
  }
  if (doc.kind === 'legal-topic') {
    return buildLegalTopicAnswer(doc.payload as LegalTopic, context);
  }
  if (doc.kind === 'alert') {
    return buildAlertAnswer(doc.payload as SstLegalAlert, context);
  }
  if (doc.kind === 'hr') {
    return buildHrAnswer(doc.payload as HrKnowledgeTopic, context);
  }
  if (doc.kind === 'module') {
    return buildModuleAnswer(doc.payload as AppModuleGuide, contextInput);
  }
  if (doc.kind === 'faq') {
    return buildFaqAnswer(doc.payload as AppFaqGuide, contextInput);
  }
  if (doc.kind === 'glossary') {
    return buildGlossaryAnswer(doc.payload as SstLegalGlossaryTerm, context);
  }
  if (doc.kind === 'obligation') {
    return buildObligationAnswer(doc.payload as SstLegalObligation, context);
  }

  // Si la intención era normativa pero el mejor resultado es una ficha de app,
  // se muestra la ficha de app con su base legal; si no, fallback.
  if (query.intent === 'indicator') {
    const bestIndicator = scored.find((item) => item.doc.kind === 'indicator');
    if (bestIndicator) {
      return buildIndicatorAnswer(
        bestIndicator.doc.payload as SstIndicatorCatalogItem,
        query,
        context,
      );
    }
  }

  return buildFallbackAnswer();
}

/** Preguntas sugeridas para un indicador o estándar detectado en la ruta. */
export function suggestedQuestionsForContext(
  pathname: string,
  context?: AssistantCompanyContext | null,
): string[] {
  const module = findModuleForPath(pathname);
  if (module?.contextualQuestions?.length) return module.contextualQuestions;
  if (context?.assessment) {
    const firstGap = context.assessment.items.find(
      (item) => item.status === 'non_compliant' || item.status === 'partial',
    );
    if (firstGap) {
      return [
        `¿Qué exige el estándar ${firstGap.code}?`,
        '¿Cómo vamos en el SG-SST?',
        '¿Cómo se calcula la prevalencia de enfermedad laboral?',
      ];
    }
  }
  return [
    '¿Cómo vamos en el SG-SST?',
    '¿Cómo registro una capacitación?',
    '¿Qué exige la Resolución 1843 de 2025?',
    '¿Cómo se calcula la prevalencia de enfermedad laboral?',
  ];
}

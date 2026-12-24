import {
  INDICATOR_CATALOG,
  type SstIndicatorFamilyKey,
} from './indicatorCatalog';

export type SstIndicatorFamilyId = SstIndicatorFamilyKey;

export interface SstIndicatorFamily {
  id: SstIndicatorFamilyId;
  label: string;
  definition: string;
  count: number;
  href: string;
}

/**
 * Estándares de referencia que históricamente alimentaban la lectura inicial
 * de estructura. La batería completa se define en INDICATOR_CATALOG a partir
 * de los 11 aspectos del artículo 2.2.4.6.20 del Decreto 1072 de 2015.
 */
export const STRUCTURE_STANDARD_CODES = [
  '1.1.1',
  '1.1.3',
  '1.2.3',
  '1.1.6',
  '2.5.1',
];

export const RESULT_STANDARD_CODES = [
  '3.3.1',
  '3.3.2',
  '3.3.3',
  '3.3.4',
  '3.3.5',
  '3.3.6',
];

// El catálogo de 6.1.1 es la única fuente de definiciones: aquí solo se filtra.
export const STRUCTURE_INDICATORS = INDICATOR_CATALOG.filter(
  (item) => item.family === 'estructura',
);

export const PROCESS_INDICATORS = INDICATOR_CATALOG.filter(
  (item) => item.family === 'proceso',
);

export const RESULT_INDICATORS = INDICATOR_CATALOG.filter(
  (item) => item.family === 'resultado',
);

export const OFFICIAL_RESULT_INDICATORS = RESULT_INDICATORS.filter(
  (item) => item.official,
);

export const ADDITIONAL_RESULT_INDICATORS = RESULT_INDICATORS.filter(
  (item) => !item.official,
);

export const BASE_INDICATOR_COUNT = INDICATOR_CATALOG.length;

/**
 * Clasifica una fila guardada en 6.1.1. Las filas anteriores a la ampliación
 * no traen la columna `family`, por lo que se conserva la compatibilidad con
 * los tipos Norma, Proceso y Propio.
 */
export function familyFromCells(
  cells: Record<string, unknown> | null | undefined,
): SstIndicatorFamilyId {
  const rawFamily =
    typeof cells?.family === 'string' ? cells.family.trim().toLowerCase() : '';
  if (
    rawFamily === 'estructura' ||
    rawFamily === 'proceso' ||
    rawFamily === 'resultado'
  ) {
    return rawFamily;
  }
  const rawType =
    typeof cells?.type === 'string' ? cells.type.trim().toLowerCase() : '';
  if (rawType === 'estructura') return 'estructura';
  if (rawType === 'norma' || rawType === 'resultado') return 'resultado';
  return 'proceso';
}

export function familyLabelFromKey(
  family: SstIndicatorFamilyId,
): 'Estructura' | 'Proceso' | 'Resultado' {
  if (family === 'estructura') return 'Estructura';
  if (family === 'proceso') return 'Proceso';
  return 'Resultado';
}

export const SST_INDICATOR_FAMILIES: SstIndicatorFamily[] = [
  {
    id: 'estructura',
    label: 'Estructura',
    definition:
      'Disponibilidad y acceso a recursos, políticas y organización del SG-SST (11 aspectos del Decreto 1072).',
    count: STRUCTURE_INDICATORS.length,
    href: '/app/sst?seccion=mediciones#estructura',
  },
  {
    id: 'proceso',
    label: 'Proceso',
    definition:
      'Grado de desarrollo e implementación de las actividades del SG-SST (12 aspectos del Decreto 1072).',
    count: PROCESS_INDICATORS.length,
    href: '/app/sst?seccion=mediciones#proceso',
  },
  {
    id: 'resultado',
    label: 'Resultado',
    definition:
      'Cambios en accidentalidad, enfermedad laboral y ausentismo (6 mínimos de la Resolución 0312) y demás resultados del Decreto 1072.',
    count: RESULT_INDICATORS.length,
    href: '/app/sst?seccion=mediciones#resultado',
  },
];

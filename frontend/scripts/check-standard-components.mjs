import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const sstDir = join(root, 'src/features/tenant/sst');
const definitionsSource = readFileSync(
  join(sstDir, 'standardDefinitions.generated.ts'),
  'utf8',
);
const marker = 'export const STANDARD_DEFINITIONS: StandardDefinition[] = ';
const markerIndex = definitionsSource.indexOf(marker);
if (markerIndex < 0) throw new Error('No se encontraron las definiciones.');
const start = markerIndex + marker.length;
const end = definitionsSource.indexOf('\n];', start);
const definitions = JSON.parse(definitionsSource.slice(start, end + 2));

if (definitions.length !== 60) {
  throw new Error(`Se esperaban 60 estándares y hay ${definitions.length}.`);
}

const codes = definitions.map((definition) => definition.code);
if (new Set(codes).size !== 60) {
  throw new Error('Los códigos de estándar no son únicos.');
}

const registrySource = readFileSync(
  join(sstDir, 'standardComponents.generated.tsx'),
  'utf8',
);
const registryCodes = Array.from(
  registrySource.matchAll(/'(\d+\.\d+\.\d+)': lazy\(/g),
  (match) => match[1],
);
if (new Set(registryCodes).size !== 60) {
  throw new Error(
    `El registro standardComponents tiene ${new Set(registryCodes).size} códigos únicos.`,
  );
}
const missing = codes.filter((code) => !registryCodes.includes(code));
const extra = registryCodes.filter((code) => !codes.includes(code));
if (missing.length > 0) {
  throw new Error(`Estándares sin componente registrado: ${missing.join(', ')}`);
}
if (extra.length > 0) {
  throw new Error(`Componentes sin estándar: ${extra.join(', ')}`);
}

const guidanceSource = readFileSync(
  join(sstDir, 'standardGuidance.generated.ts'),
  'utf8',
);
const guidanceMarker = 'export const STANDARD_GUIDANCE: StandardGuidance[] = ';
const guidanceStart = guidanceSource.indexOf(guidanceMarker);
if (guidanceStart < 0) throw new Error('No se encontró la guía por estándar.');
const guidanceJsonStart = guidanceStart + guidanceMarker.length;
const guidanceJsonEnd = guidanceSource.indexOf('\n];', guidanceJsonStart);
const guidance = JSON.parse(
  guidanceSource.slice(guidanceJsonStart, guidanceJsonEnd + 2),
);
if (guidance.length !== 60) {
  throw new Error(`La guía debe tener 60 estándares y tiene ${guidance.length}.`);
}
const guidanceCodes = new Set(guidance.map((item) => item.code));
for (const definition of definitions) {
  const item = guidance.find((entry) => entry.code === definition.code);
  if (!item) {
    throw new Error(`Falta la guía del estándar ${definition.code}.`);
  }
  if (item.steps.length < 4 || item.evidence.length < 3) {
    throw new Error(`La guía de ${definition.code} no tiene pasos o evidencia suficiente.`);
  }
  if (!item.responsible || !item.frequency || item.auditQuestions.length < 3) {
    throw new Error(`La guía de ${definition.code} está incompleta.`);
  }
}
if (guidanceCodes.size !== 60) {
  throw new Error('Los códigos de la guía no son únicos.');
}
if (!guidanceSource.includes('SST_IMPLEMENTATION_PATH')) {
  throw new Error('Falta la ruta general de implementación del SG-SST.');
}

const specials = {
  '1.1.1': 'Standard111Responsible',
  '1.1.3': 'Standard113Resources',
  '1.1.5': 'Standard115HighRisk',
};

for (const definition of definitions) {
  const component = specials[definition.code] ?? definition.componentKey;
  const file = join(sstDir, 'components', `${component}.tsx`);
  if (!existsSync(file)) {
    throw new Error(`No existe el componente ${component} para ${definition.code}.`);
  }
  if (!registrySource.includes(`import('./components/${component}')`)) {
    throw new Error(`El registro no carga ${component} para ${definition.code}.`);
  }
}

for (const [code, component] of Object.entries(specials)) {
  const definition = definitions.find((item) => item.code === code);
  if (!definition || definition.workspaceType === 'record') {
    throw new Error(`El estándar especial ${code} no está configurado.`);
  }
  if (definition.componentKey !== component) {
    throw new Error(
      `El componente de ${code} no coincide: ${definition.componentKey} vs ${component}.`,
    );
  }
}

console.log(
  `Cobertura OK: ${definitions.length} estándares y ${registryCodes.length} componentes dedicados.`,
);

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

function listFiles(dir, predicate) {
  const result = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...listFiles(abs, predicate));
    else if (predicate(abs, entry.name)) result.push(abs);
  }
  return result;
}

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

const workspaceFile = join(sstDir, 'SstStandardsWorkspacePage.tsx');
if (!existsSync(workspaceFile)) {
  throw new Error('No existe el espacio único de estándares (SstStandardsWorkspacePage).');
}
const workspaceSource = readFileSync(workspaceFile, 'utf8');
for (const token of [
  'useGetSstSelfAssessmentQuery',
  'SstStandardsNavBar',
  'StandardWorkspace',
  'SstStandardsMapPage',
]) {
  if (!workspaceSource.includes(token)) {
    throw new Error(`El espacio de estándares no usa ${token}.`);
  }
}
const navBarFile = join(sstDir, 'SstStandardsNavBar.tsx');
if (!existsSync(navBarFile)) {
  throw new Error('No existe la botonera de estándares (SstStandardsNavBar).');
}
const navBarSource = readFileSync(navBarFile, 'utf8');
for (const token of ['sst-nav__component', 'onSelectComponent', 'onSelectStandard']) {
  if (!navBarSource.includes(token)) {
    throw new Error(`La botonera de estándares no usa ${token}.`);
  }
}
const progressFile = join(sstDir, 'sstComponentProgress.ts');
if (!existsSync(progressFile)) {
  throw new Error('No existe el cálculo de avance por componente (sstComponentProgress).');
}
const progressSource = readFileSync(progressFile, 'utf8');
for (const token of ['SST_COMPONENTS', 'computeSstComponentProgress', 'componentForStandard']) {
  if (!progressSource.includes(token)) {
    throw new Error(`El avance por componente no usa ${token}.`);
  }
}
const catalogFile = join(
  root,
  'src/features/tenant/sst/sstComponentsCatalog.ts',
);
if (!existsSync(catalogFile)) {
  throw new Error('No existe el catálogo de componentes del SG-SST.');
}
const catalogSource = readFileSync(catalogFile, 'utf8');
for (const componentId of ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']) {
  if (!catalogSource.includes(`id: '${componentId}'`)) {
    throw new Error(`Falta el componente ${componentId} en el catálogo del SG-SST.`);
  }
}
if (!catalogSource.includes('validateSstComponentsCatalog')) {
  throw new Error('El catálogo de componentes no incluye su validación de integridad.');
}

const compactCssFile = join(root, 'src/styles/sst-standard-compact.css');
if (!existsSync(compactCssFile)) {
  throw new Error('No existe el CSS de la ficha compacta (sst-standard-compact.css).');
}
const compactCssSource = readFileSync(compactCssFile, 'utf8');
for (const token of [
  '.standard-concrete',
  '.standard-meta',
  '.example-manager--compact',
  '.standard-matrix-toolbar',
]) {
  if (!compactCssSource.includes(token)) {
    throw new Error(`La ficha compacta no define ${token}.`);
  }
}
for (const file of ['StandardConcreteSummary.tsx', 'StandardRecordMeta.tsx']) {
  if (!existsSync(join(sstDir, file))) {
    throw new Error(`Falta ${file} en la ficha del estándar.`);
  }
}
const responsible111Source = readFileSync(
  join(sstDir, 'components/Standard111Responsible.tsx'),
  'utf8',
);
for (const token of ['Responsable vigente del SG-SST']) {
  if (!responsible111Source.includes(token)) {
    throw new Error(`1.1.1 no muestra ${token}.`);
  }
}
const concreteSummarySource = readFileSync(
  join(sstDir, 'StandardConcreteSummary.tsx'),
  'utf8',
);
for (const token of ['standard-evidence-button', 'onOpenEvidence']) {
  if (!concreteSummarySource.includes(token)) {
    throw new Error(`La franja concreta no ofrece ${token}.`);
  }
}
const recordMetaSource = readFileSync(
  join(sstDir, 'StandardRecordMeta.tsx'),
  'utf8',
);
for (const forbidden of ['StandardResponsiblePicker', 'showResponsible', 'Responsable del estándar']) {
  if (recordMetaSource.includes(forbidden)) {
    throw new Error(`Los datos del estándar no deben pedir responsable (${forbidden}).`);
  }
}
const responsibilities112Source = readFileSync(
  join(sstDir, 'components/Standard112Responsibilities.tsx'),
  'utf8',
);
for (const token of [
  'SST_ECOSYSTEM_RACI_ROWS',
  'SST_ECOSYSTEM_RACI_ROLES',
  'responsibility-raci-table',
  'responsibility-raci-holder',
  'Asignar responsabilidad',
]) {
  if (!responsibilities112Source.includes(token)) {
    throw new Error(`1.1.2 no usa ${token} en la matriz RACI.`);
  }
}
for (const forbidden of ['responsibility-people', 'Obligaciones del empleador']) {
  if (responsibilities112Source.includes(forbidden)) {
    throw new Error(`1.1.2 debe concentrar todo en una sola matriz (sobra ${forbidden}).`);
  }
}
const workspacePageSource = readFileSync(
  join(sstDir, 'StandardWorkspacePage.tsx'),
  'utf8',
);
if (!workspacePageSource.includes('Standard112LegalSections')) {
  throw new Error('La pestaña Guía no muestra las obligaciones legales de 1.1.2.');
}
for (const token of [
  'StandardEvidencePanel',
  'onOpenEvidence',
  'Agregar evidencia del estándar',
]) {
  if (!workspacePageSource.includes(token)) {
    throw new Error(`El espacio del estándar no usa ${token} para la evidencia superior.`);
  }
}
const resources113Source = readFileSync(
  join(sstDir, 'components/Standard113Resources.tsx'),
  'utf8',
);
for (const token of [
  'standard-expense-toolbar',
  'expense-quick-form',
  'Agregar gasto',
]) {
  if (!resources113Source.includes(token)) {
    throw new Error(`1.1.3 no usa ${token} en su matriz de gastos.`);
  }
}
for (const forbidden of [
  'Responsable, soporte y notas',
  'Responsable del presupuesto',
  'Notas del presupuesto',
]) {
  if (resources113Source.includes(forbidden)) {
    throw new Error(`1.1.3 debe omitir el campo opcional duplicado (${forbidden}).`);
  }
}
const affiliations114Source = readFileSync(
  join(sstDir, 'components/Standard114Affiliations.tsx'),
  'utf8',
);
for (const token of ['standard-114-summary']) {
  if (!affiliations114Source.includes(token)) {
    throw new Error(`1.1.4 no usa ${token} en su ficha concreta.`);
  }
}
for (const forbidden of ['StandardRecordMeta', 'Responsable del estándar']) {
  if (affiliations114Source.includes(forbidden)) {
    throw new Error(`1.1.4 no debe mostrar ${forbidden}.`);
  }
}
for (const file of listFiles(
  join(sstDir, 'components'),
  (_, name) => name.endsWith('.tsx'),
)) {
  if (readFileSync(file, 'utf8').includes('StandardSupportPanels')) {
    throw new Error(`La evidencia de ${file} debe abrirse desde el botón superior del estándar.`);
  }
}
const courses123Source = readFileSync(
  join(sstDir, 'components/Standard123.tsx'),
  'utf8',
);
for (const token of ['standard-courses', 'Aprobación SST', 'Revisión SST']) {
  if (!courses123Source.includes(token)) {
    throw new Error(`1.2.3 no concentra su matriz con ${token}.`);
  }
}
if (courses123Source.includes('StandardMatrixRecord')) {
  throw new Error('1.2.3 debe mostrar una sola matriz, sin StandardMatrixRecord.');
}
const annualPlanSource = readFileSync(
  join(sstDir, 'components/Standard241.tsx'),
  'utf8',
);
for (const token of [
  'annual-plan-matrix',
  'annual-plan-quick-form',
  'Agregar a la matriz',
  'Cronograma',
]) {
  if (!annualPlanSource.includes(token)) {
    throw new Error(`2.4.1 no usa ${token} en la matriz superior del plan.`);
  }
}
const archive251Source = readFileSync(
  join(sstDir, 'components/Standard251.tsx'),
  'utf8',
);
for (const token of [
  'standard-251-documents',
  'SstDocumentaryDocumentGrid',
  'SstDocumentarySummary',
  'buildDocumentaryDocumentRows',
]) {
  if (!archive251Source.includes(token)) {
    throw new Error(`2.5.1 no muestra los documentos mínimos con ${token}.`);
  }
}
const committeeRecordSource = readFileSync(
  join(sstDir, 'components/StandardCommitteeRecord.tsx'),
  'utf8',
);
for (const token of [
  'CommitteeActivitiesPanel',
  'Capacitación, funcionamiento y evaluación',
]) {
  if (!committeeRecordSource.includes(token)) {
    throw new Error(`1.1.8 no muestra la operación del comité con ${token}.`);
  }
}
const activitiesPanelSource = readFileSync(
  join(sstDir, '../committees/CommitteeActivitiesPanel.tsx'),
  'utf8',
);
if (!activitiesPanelSource.includes('Evaluación del funcionamiento del comité')) {
  throw new Error('La operación del comité no muestra la evaluación del funcionamiento.');
}
const highRisk115Source = readFileSync(
  join(sstDir, 'components/Standard115HighRisk.tsx'),
  'utf8',
);
for (const token of [
  'standard-risk-matrix',
  'Matriz de trabajadores de alto riesgo',
  'Ver detalle por trabajador',
]) {
  if (!highRisk115Source.includes(token)) {
    throw new Error(`1.1.5 no usa ${token} en la matriz de trabajadores.`);
  }
}
const socio311Source = readFileSync(
  join(sstDir, 'components/Standard311Sociodemographic.tsx'),
  'utf8',
);
for (const token of [
  'standard-311-self',
  'standard-311-groups',
  'Mi reporte sociodemográfico',
  'SociodemographicForm',
  'questionnaireProtectionGroups',
]) {
  if (!socio311Source.includes(token)) {
    throw new Error(`3.1.1 no usa ${token} en el reporte sociodemográfico.`);
  }
}
const socioFormSource = readFileSync(
  join(sstDir, '../SociodemographicForm.tsx'),
  'utf8',
);
for (const token of [
  'LABOR_PROTECTION_FIELD_CODES',
  'Condiciones de salud, embarazo, lactancia y protección laboral',
]) {
  if (!socioFormSource.includes(token)) {
    throw new Error(`El cuestionario sociodemográfico no usa ${token}.`);
  }
}
const legal271Source = readFileSync(
  join(sstDir, 'components/Standard271.tsx'),
  'utf8',
);
for (const token of ['splitHeader', 'SstLegalCatalogPanel']) {
  if (!legal271Source.includes(token)) {
    throw new Error(`2.7.1 no organiza el normograma con ${token}.`);
  }
}
const custody315Source = readFileSync(
  join(sstDir, 'components/Standard315.tsx'),
  'utf8',
);
for (const token of [
  'standard-315-registration',
  'IPS encargada, contrato y custodia',
  'ips_name',
  'contract_number',
  'custodian',
  'Custodia en EMO',
  'renderTopContent',
]) {
  if (!custody315Source.includes(token)) {
    throw new Error(`3.1.5 no registra IPS, contrato y custodia con ${token}.`);
  }
}
const restrictions316Source = readFileSync(
  join(sstDir, 'components/Standard316Restrictions.tsx'),
  'utf8',
);
for (const token of [
  'Próximo examen',
  'Es restricción',
  'Una restricción no implica reubicación',
  'recommendations_count: items.length',
  'implemented_count: null',
  'relativeExamLabel',
  'useGetEmoExamsQuery',
]) {
  if (!restrictions316Source.includes(token)) {
    throw new Error(`3.1.6 no muestra restricciones y próximo examen con ${token}.`);
  }
}
const methodology411Source = readFileSync(
  join(sstDir, 'components/Standard411.tsx'),
  'utf8',
);
for (const token of [
  'TenantRisksPage embedded',
  'Metodología de identificación de peligros',
  'delete basePayload.matrix_rows',
]) {
  if (!methodology411Source.includes(token)) {
    throw new Error(`4.1.1 no integra la matriz GTC 45 con ${token}.`);
  }
}
const participation412Source = readFileSync(
  join(sstDir, 'components/Standard412.tsx'),
  'utf8',
);
for (const token of [
  'Participantes en la identificación de peligros',
  'Abrir matriz GTC 45',
  'estándar 4.1.1',
]) {
  if (!participation412Source.includes(token)) {
    throw new Error(`4.1.2 no muestra la participación con ${token}.`);
  }
}
if (participation412Source.includes('TenantRisksPage')) {
  throw new Error('4.1.2 no debe repetir la matriz GTC 45.');
}
const consolidatedIndicatorsSource = readFileSync(
  join(sstDir, 'IndicatorConsolidatedMatrix.tsx'),
  'utf8',
);
for (const token of [
  'Matriz consolidada por mes',
  'Incapacidad común (EPS)',
  'Incapacidad laboral (ARL)',
  'Total',
]) {
  if (!consolidatedIndicatorsSource.includes(token)) {
    throw new Error(`La matriz consolidada de indicadores no usa ${token}.`);
  }
}
if (!workspacePageSource.includes('SstLegalReferencePanels')) {
  throw new Error(
    'La pestaña Guía debe mostrar el mapa de obligaciones y las definiciones de 2.7.1.',
  );
}
const gridSource = readFileSync(
  join(sstDir, 'matrices/FlexibleMatrixGrid.tsx'),
  'utf8',
);
for (const token of ['essentialColumns', 'visibleColumns', 'compactColumns']) {
  if (!gridSource.includes(token)) {
    throw new Error(`La matriz flexible no usa ${token} para columnas esenciales.`);
  }
}

console.log(
  `Cobertura OK: ${definitions.length} estándares, ${registryCodes.length} componentes dedicados, 10 componentes de gestión y botonera persistente.`,
);

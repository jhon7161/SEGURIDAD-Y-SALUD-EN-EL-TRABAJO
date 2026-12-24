/**
 * Carga los catálogos y bases de conocimiento reales del frontend para el
 * exportador `export-app-machine.mjs`. Lo ejecuta `tsx` (backend/node_modules)
 * y escribe un único JSON por stdout para que el generador lo incorpore.
 */
import { APP_FAQS, APP_MODULES } from '../src/features/tenant/sst/assistant/appKnowledge';
import { HR_KNOWLEDGE } from '../src/features/tenant/sst/assistant/hrKnowledge';
import {
  LEGAL_DEEP_DIVES,
  LEGAL_TOPICS,
} from '../src/features/tenant/sst/assistant/legalKnowledge';
import { INDICATOR_CATALOG, indicatorCatalogKey, indicatorFamilyLabel } from '../src/features/tenant/sst/indicatorCatalog';
import { SST_INDICATOR_FAMILIES } from '../src/features/tenant/sst/indicatorFamilies';
import {
  CONSERVATION_LEGAL_NOTES,
  REQUIRED_DOCUMENTS,
  REQUIRED_DOCUMENTS_PARAGRAPHS,
  RETENTION_20_YEARS,
} from '../src/features/tenant/sst/documentaryRequirements';
import {
  SST_COMPONENTS,
  SST_SHARED_STANDARD_LINKS,
} from '../src/features/tenant/sst/sstComponentsCatalog';
import { SST_DOMAINS } from '../src/features/tenant/sst/sstDomains';
import {
  SST_LEGAL_ALERTS,
  SST_LEGAL_CATALOG_NORMS,
  SST_LEGAL_CATALOG_REVIEWED_AT,
  SST_LEGAL_CATEGORIES,
  SST_LEGAL_CATEGORY_LABELS,
  SST_LEGAL_GLOSSARY,
  SST_LEGAL_GLOSSARY_GROUPS,
  SST_LEGAL_GLOSSARY_GROUP_LABELS,
  SST_LEGAL_OBLIGATIONS,
  SST_LEGAL_OBLIGATION_PHASES,
  SST_LEGAL_SOURCES,
  SST_LEGAL_STATUS_LABELS,
} from '../src/features/tenant/sst/sstLegalCatalog';
import { SST_ROLE_PROFILES } from '../src/features/tenant/sst/sstRoleResponsibilities';
import { standardLegalReferences } from '../src/features/tenant/sst/standardLegalBasis';
import {
  STANDARD_DEFINITIONS,
} from '../src/features/tenant/sst/standardDefinitions.generated';
import {
  SST_IMPLEMENTATION_PATH,
  STANDARD_GUIDANCE_BY_CODE,
} from '../src/features/tenant/sst/standardGuidance.generated';
import { OFFICIAL_STANDARDS_CATALOG } from '../src/features/tenant/sst/standardOfficialCatalog';

const officialByCode = new Map(
  OFFICIAL_STANDARDS_CATALOG.map((item) => [item.code, item]),
);

const standards = STANDARD_DEFINITIONS.map((definition) => {
  const official = officialByCode.get(definition.code);
  const guidance = STANDARD_GUIDANCE_BY_CODE.get(definition.code);
  return {
    code: definition.code,
    title: definition.title,
    group: definition.group,
    phase: definition.phase,
    workspaceType: definition.workspaceType,
    componentKey: definition.componentKey,
    modulePath: definition.modulePath,
    autoRule: definition.autoRule,
    fields: definition.fields,
    requiredFields: definition.requiredFields,
    evidenceKind: definition.evidenceKind,
    officialValue: official ?? null,
    guidance: guidance ?? null,
    legalReferences: standardLegalReferences(definition.code),
    applicableSets: official
      ? {
          small: official.small,
          medium: official.medium,
          large: official.large,
          weight: official.weight,
          groupKey: official.groupKey,
        }
      : null,
  };
});

const indicators = INDICATOR_CATALOG.map((item) => ({
  key: indicatorCatalogKey(item),
  ...item,
  familyLabel: indicatorFamilyLabel(item.family),
}));

const payload = {
  meta: {
    app: 'VAMOSTIO',
    generatedFrom: 'frontend/src/features/tenant/sst/**',
    reviewedAt: SST_LEGAL_CATALOG_REVIEWED_AT,
  },
  sst: {
    standards,
    implementationPath: SST_IMPLEMENTATION_PATH,
    components: SST_COMPONENTS,
    sharedStandardLinks: SST_SHARED_STANDARD_LINKS,
    domains: SST_DOMAINS.map((domain) => ({
      id: domain.id,
      title: domain.title,
      description: domain.description,
      icon: domain.icon,
      links: domain.links,
      standards: domain.standards,
    })),
    roleProfiles: SST_ROLE_PROFILES,
    indicators: {
      catalog: indicators,
      families: SST_INDICATOR_FAMILIES,
      officialMinimumCount: indicators.filter((item) => item.official).length,
      complementaryResultCount: indicators.filter(
        (item) => item.family === 'resultado' && !item.official,
      ).length,
    },
    legal: {
      reviewedAt: SST_LEGAL_CATALOG_REVIEWED_AT,
      categories: SST_LEGAL_CATEGORIES,
      categoryLabels: SST_LEGAL_CATEGORY_LABELS,
      statusLabels: SST_LEGAL_STATUS_LABELS,
      sources: SST_LEGAL_SOURCES,
      catalog: SST_LEGAL_CATALOG_NORMS,
      alerts: SST_LEGAL_ALERTS,
      glossaryGroups: SST_LEGAL_GLOSSARY_GROUPS,
      glossaryGroupLabels: SST_LEGAL_GLOSSARY_GROUP_LABELS,
      glossary: SST_LEGAL_GLOSSARY,
      obligations: SST_LEGAL_OBLIGATIONS,
      obligationPhases: SST_LEGAL_OBLIGATION_PHASES,
      deepDives: LEGAL_DEEP_DIVES,
      topics: LEGAL_TOPICS,
    },
    documentaryRequirements: {
      requiredDocuments: REQUIRED_DOCUMENTS,
      retention20Years: RETENTION_20_YEARS,
      requiredDocumentsParagraphs: REQUIRED_DOCUMENTS_PARAGRAPHS,
      conservationLegalNotes: CONSERVATION_LEGAL_NOTES,
    },
    assistant: {
      modules: APP_MODULES,
      faqs: APP_FAQS,
      hrTopics: HR_KNOWLEDGE,
      legalTopics: LEGAL_TOPICS,
    },
  },
  humanTalent: {
    topics: HR_KNOWLEDGE,
  },
};

process.stdout.write(JSON.stringify(payload));

import type {
  SstSelfAssessmentItem,
  SstSelfAssessmentItemStatus,
  SstStandardEvidence,
} from '../../api/tenantApi';
import { REQUIRED_DOCUMENTS } from './documentaryRequirements';
import { aggregateAssessmentStatus } from './indicatorSync';

export interface DocumentaryDocumentRow {
  requirement: (typeof REQUIRED_DOCUMENTS)[number];
  status: SstSelfAssessmentItemStatus;
  sources: Array<{
    code: string;
    title: string;
    support: string;
  }>;
  evidence: SstStandardEvidence[];
}

export function documentStandardHref(
  code: string,
  year: number,
  section: string,
): string {
  const params = new URLSearchParams({
    year: String(year),
    tab: 'registro',
    section,
  });
  return `/app/sst?seccion=estandares&estandar=${code}&${params.toString()}`;
}

export function buildDocumentaryDocumentRows(
  items: SstSelfAssessmentItem[],
  evidenceItems: SstStandardEvidence[],
): DocumentaryDocumentRow[] {
  const byCode = new Map(items.map((item) => [item.code, item]));
  const files = evidenceItems.filter((item) => Boolean(item.file_path));
  return REQUIRED_DOCUMENTS.map((requirement) => {
    const sourceItems = requirement.standardCodes
      .map((code) => byCode.get(code))
      .filter((item): item is SstSelfAssessmentItem => Boolean(item));
    const status =
      sourceItems.length > 0
        ? aggregateAssessmentStatus(sourceItems.map((item) => item.status))
        : 'pending';
    return {
      requirement,
      status,
      sources: requirement.standardCodes.map((code) => {
        const item = byCode.get(code);
        const support = item
          ? item.evidence?.trim() || item.auto_detail?.summary?.trim() || ''
          : '';
        return {
          code,
          title: item?.title ?? code,
          support,
        };
      }),
      evidence: files.filter((evidence) =>
        requirement.standardCodes.includes(evidence.standard_code) ||
        evidence.related_standard_codes?.some(code => requirement.standardCodes.includes(code)),
      ),
    };
  });
}

export function documentaryStatusCounts(
  rows: DocumentaryDocumentRow[],
): Record<SstSelfAssessmentItemStatus, number> {
  const result: Record<SstSelfAssessmentItemStatus, number> = {
    compliant: 0,
    partial: 0,
    non_compliant: 0,
    pending: 0,
    not_applicable: 0,
  };
  for (const row of rows) result[row.status] += 1;
  return result;
}

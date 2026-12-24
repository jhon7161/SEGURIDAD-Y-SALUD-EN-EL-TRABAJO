import type {
  SstSelfAssessmentItem,
  SstSelfAssessmentResponse,
} from '../../../api/tenantApi';
import type { SyncedIndicatorRow } from '../indicatorSync';
import type { SstDashboardAttention } from '../useSstDashboardAttention';

export type AssistantAnswerKind =
  | 'help'
  | 'diagnosis'
  | 'howto'
  | 'standard'
  | 'norm'
  | 'hr'
  | 'indicator'
  | 'glossary'
  | 'alert'
  | 'fallback';

export type AssistantSectionTone = 'neutral' | 'info' | 'success' | 'warning';

export interface AssistantLink {
  label: string;
  to: string;
  description?: string;
}

export interface AssistantSource {
  label: string;
  url?: string;
  note?: string;
}

export interface AssistantSection {
  key: string;
  title: string;
  body?: string;
  bullets?: string[];
  steps?: string[];
  links?: AssistantLink[];
  note?: string;
  tone?: AssistantSectionTone;
}

export interface AssistantAnswer {
  id: string;
  kind: AssistantAnswerKind;
  eyebrow: string;
  title: string;
  summary?: string;
  sections: AssistantSection[];
  sources: AssistantSource[];
  suggestions: string[];
  confidence: 'alta' | 'media' | 'baja';
  disclaimer?: string;
}

export interface AssistantUserMessage {
  id: string;
  role: 'user';
  text: string;
  at: string;
}

export interface AssistantBotMessage {
  id: string;
  role: 'assistant';
  answer: AssistantAnswer;
  at: string;
}

export type AssistantMessage = AssistantUserMessage | AssistantBotMessage;

export interface AssistantCompanyContext {
  /** El usuario tiene permiso para consultar datos agregados de la empresa. */
  enabled: boolean;
  isLoading: boolean;
  isError: boolean;
  year: number;
  companyName?: string;
  assessment?: SstSelfAssessmentResponse | null;
  attention?: SstDashboardAttention | null;
  indicatorRows: SyncedIndicatorRow[];
  indicatorsLoading: boolean;
}

export interface AssistantContextInput {
  pathname: string;
  search?: string;
  context?: AssistantCompanyContext | null;
}

export const ASSESSMENT_STATUS_LABELS: Record<
  SstSelfAssessmentItem['status'],
  string
> = {
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  pending: 'Pendiente',
  not_applicable: 'No aplica',
};

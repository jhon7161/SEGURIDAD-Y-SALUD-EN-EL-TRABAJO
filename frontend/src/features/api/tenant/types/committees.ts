export type CommitteeType = 'copasst' | 'convivencia';
export type CommitteeStatus =
  | 'draft'
  | 'nominations'
  | 'voting'
  | 'closed'
  | 'conformed'
  | 'cancelled';
export type CommitteeParty = 'employer' | 'worker';
export type CommitteeSeat = 'principal' | 'alternate';
export type CommitteeRole = 'president' | 'secretary' | 'member' | 'alternate';
export type CommitteeCandidateStatus =
  | 'nominated'
  | 'approved'
  | 'rejected'
  | 'withdrawn';

export interface CommitteeSeatsInfo {
  required: boolean;
  mode: 'legal' | 'voluntary' | 'vigia';
  principalsPerParty: number;
  alternatesPerParty: number;
  legalBasis: string;
  notice: string;
}

export interface CommitteeCandidate {
  id: string;
  employee_id: string;
  party: CommitteeParty;
  status: CommitteeCandidateStatus;
  photo_path: string | null;
  photo_file_name: string | null;
  photo_url: string | null;
  bio: string | null;
  motivation: string | null;
  votes_count: number;
  created_at: string;
  eligibility_declared: boolean;
  employee_name: string;
  document_number: string;
  position_name: string | null;
  area_name: string | null;
}

export interface CommitteeMember {
  id: string;
  employee_id: string;
  party: CommitteeParty;
  seat: CommitteeSeat;
  role: CommitteeRole;
  employee_name: string;
  document_number: string;
  position_name: string | null;
}

export interface CommitteeAct {
  id: string;
  act_number: string;
  act_type: string;
  act_date: string;
  title: string;
  content: string;
  file_path: string | null;
  file_name: string | null;
  file_url: string | null;
  integrity_hash: string | null;
  created_at: string;
}

export interface CommitteeMeetingAttendee {
  meeting_id: string;
  employee_id: string;
  attended: boolean;
  absence_reason: string | null;
  employee_name: string;
  party: CommitteeParty | null;
  seat: CommitteeSeat | null;
  role: CommitteeRole | null;
}

export interface CommitteeMeeting {
  id: string;
  act_id: string | null;
  act_number: string | null;
  meeting_date: string;
  start_time: string | null;
  end_time: string | null;
  place: string | null;
  meeting_type?: 'ordinary' | 'extraordinary';
  agenda: string;
  topics: string | null;
  conclusions: string | null;
  status: 'scheduled' | 'held' | 'cancelled';
  created_at: string;
  attendees: CommitteeMeetingAttendee[];
}

export interface CommitteeTraining {
  id: string;
  training_date: string;
  topic: string;
  trainer: string | null;
  modality: 'presencial' | 'virtual' | 'mixta';
  duration_hours: number;
  participant_count: number;
  evidence_path: string | null;
  evidence_file_name: string | null;
  notes: string | null;
  created_at: string;
}

export interface CommitteeInspection {
  id: string;
  inspection_date: string;
  scope: string;
  inspector_name: string | null;
  findings: string;
  risks_identified: string | null;
  recommendations: string | null;
  follow_up_date: string | null;
  status: 'open' | 'closed';
  evidence_path: string | null;
  evidence_file_name: string | null;
  created_at: string;
}

export interface CommitteeComplianceRequirement {
  code: string;
  label: string;
  legal_basis: string;
  status: 'complete' | 'partial' | 'pending';
  detail: string;
}

export interface CommitteeCompliance {
  meeting_frequency: 'monthly' | 'quarterly';
  meeting_frequency_label: string;
  meeting_legal_basis: string;
  meeting_requirement: string;
  expected_meetings: number;
  held_meetings: number;
  meetings_with_act: number;
  trainings_count: number;
  inspections_count: number;
  meeting_compliance_pct: number;
  last_meeting_date: string | null;
  next_meeting_date: string | null;
  period_ended: boolean;
  requirements: CommitteeComplianceRequirement[];
}

export interface CommitteeElection {
  id: string;
  nominations_open_at: string | null;
  nominations_close_at: string | null;
  voting_open_at: string | null;
  voting_close_at: string | null;
  voter_roll_count: number;
  votes_cast: number;
  turnout_pct: number;
  results: Record<string, unknown> | null;
}

export interface CommitteeMyStatus {
  employee_id: string;
  candidate: CommitteeCandidate | null;
  membership: CommitteeMember | null;
  has_voted: boolean;
  can_nominate: boolean;
  can_vote: boolean;
}

export interface Committee {
  id: string;
  type: CommitteeType;
  type_label: string;
  short_label: string;
  year: number;
  period_start: string;
  period_end: string;
  status: CommitteeStatus;
  worker_count: number;
  principals_per_party: number;
  alternates_per_party: number;
  legal_mode: 'legal' | 'voluntary' | 'vigia';
  legal_basis: string;
  legal_notice: string;
  notes: string | null;
  created_at: string;
  election: CommitteeElection | null;
  candidates: CommitteeCandidate[];
  members: CommitteeMember[];
  acts: CommitteeAct[];
  meetings: CommitteeMeeting[];
  trainings: CommitteeTraining[];
  inspections: CommitteeInspection[];
  compliance: CommitteeCompliance;
  voting_evidence: {
    integrity_hash: string | null;
    votes_cast: number;
    voter_roll_count: number;
    turnout_pct: number;
    participation: Array<{
      employee_id: string;
      employee_name: string;
      voted_at: string;
    }>;
  } | null;
  my: CommitteeMyStatus | null;
  permissions: { can_manage: boolean; can_read: boolean };
}

export interface CommitteesResponse {
  year: number;
  worker_count: number;
  voter_readiness: {
    active_workers: number;
    with_account: number;
    without_account: number;
    without_account_workers: Array<{ id: string; employee_name: string }>;
  };
  seats: {
    copasst: CommitteeSeatsInfo;
    convivencia: CommitteeSeatsInfo;
  };
  items: Committee[];
  permissions: { can_manage: boolean; can_read: boolean };
  my_employee_id: string | null;
}

export interface CreateCommitteeInput {
  type: CommitteeType;
  year: number;
  period_start?: string;
  period_end?: string;
  force_voluntary?: boolean;
  notes?: string | null;
}

export interface CreateCommitteeCandidateInput {
  employee_id?: string;
  photo_path?: string | null;
  photo_file_name?: string | null;
  bio?: string | null;
  motivation?: string | null;
  eligibility_declared?: boolean;
}

export interface ConformCommitteeInput {
  employer_members: Array<{ employee_id: string; seat: CommitteeSeat }>;
  president_employee_id: string;
  secretary_employee_id: string;
  act_date?: string;
  notes?: string | null;
}

export interface CreateCommitteeMeetingInput {
  meeting_date: string;
  start_time?: string | null;
  end_time?: string | null;
  place?: string | null;
  meeting_type?: 'ordinary' | 'extraordinary';
  agenda: string;
  topics?: string | null;
  conclusions?: string | null;
  status?: 'scheduled' | 'held';
  attendee_employee_ids?: string[];
}

export interface UpdateCommitteeMeetingInput
  extends Omit<Partial<CreateCommitteeMeetingInput>, 'status'> {
  status?: 'scheduled' | 'held' | 'cancelled';
}

export interface CreateCommitteeTrainingInput {
  training_date: string;
  topic: string;
  trainer?: string | null;
  modality?: 'presencial' | 'virtual' | 'mixta';
  duration_hours?: number;
  participant_count?: number;
  evidence_path?: string | null;
  evidence_file_name?: string | null;
  notes?: string | null;
}

export interface CreateCommitteeInspectionInput {
  inspection_date: string;
  scope: string;
  inspector_name?: string | null;
  findings: string;
  risks_identified?: string | null;
  recommendations?: string | null;
  follow_up_date?: string | null;
  status?: 'open' | 'closed';
  evidence_path?: string | null;
  evidence_file_name?: string | null;
}

/* -------------------------------------------------------------------------- */
/* Cumplimiento anual, PESV y convivencia laboral                             */
/* -------------------------------------------------------------------------- */

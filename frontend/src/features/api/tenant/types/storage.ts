export type StorageBucket =
  | 'job-profiles'
  | 'employee-documents'
  | 'sst-evidence';

export interface CreateUploadUrlInput {
  purpose:
    | 'job_profile_pdf'
    | 'requirement'
    | 'employee_request'
    | 'affiliation_certificate'
    | 'employee_photo'
    | 'induction_material'
    | 'contract'
    | 'compliance'
    | 'emo_candidate'
    | 'relocation'
    | 'area_evidence'
    | 'committee_candidate_photo'
    | 'committee_act'
    | 'committee_training_evidence'
    | 'committee_inspection_evidence'
    | 'standard_evidence'
    | 'course_evidence'
    | 'stability_support'
    | 'recruitment_evidence'
    | 'emergency_evidence'
    | 'epp_photo'
    | 'case_evidence'
    | 'compliance_evidence'
    | 'pesv_evidence';
  file_name: string;
  mime_type: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';
  size_bytes: number;
  requirement_id?: string;
  employee_id?: string;
  candidate_id?: string;
  course_id?: string;
  area_id?: string;
  application_id?: string;
  committee_id?: string;
  instance_id?: string;
  target_type?: 'plan' | 'brigade' | 'member' | 'drill';
  target_id?: string;
}

export interface SignedUploadUrl {
  bucket: StorageBucket;
  path: string;
  token: string;
  signed_url: string;
  expires_in: number;
}

export interface CreateDownloadUrlInput {
  bucket: StorageBucket;
  path: string;
  expires_in?: number;
}

export interface SignedDownloadUrl {
  signed_url: string;
  expires_in: number;
}

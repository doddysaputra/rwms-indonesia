export type UserRole =
  | 'SUPER_ADMIN'
  | 'DIREKSI'
  | 'GM_OPERATIONAL'
  | 'HR_MANAGER'
  | 'OPS_MANAGER'
  | 'BRANCH_HEAD'
  | 'RECRUITER'
  | 'ADMIN_CABANG'
  | 'CLIENT_VIEWER'
  | 'APPLICANT';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  branch_id: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  min_pool_quota: number;
  ideal_pool_quota: number;
  is_active: boolean;
}

export interface Position {
  id: string;
  code: string;
  title: string;
  category: string;
  requires_license: boolean;
  required_license_type: string | null;
  min_samapta_score: number;
}

export interface JobVacancy {
  id: string;
  code: string;
  title: string;
  branch_id: string;
  position_id: string;
  quota: number;
  description: string | null;
  requirements: string | null;
  salary_range: string | null;
  status: 'DRAFT' | 'OPEN' | 'CLOSED';
  deadline: string | null;
  created_at: string;
  branches?: { name: string; city: string };
  positions?: { title: string; category: string };
}

export interface Applicant {
  id: string;
  user_id: string | null;
  vacancy_id: string | null;
  branch_id: string;
  position_id: string;
  nik: string;
  full_name: string;
  email: string;
  phone: string;
  education: string | null;
  experience_years: number;
  ktp_path: string | null;
  skck_path: string | null;
  ijazah_path: string | null;
  certificate_path: string | null;
  screening_status:
    | 'SUBMITTED'
    | 'DOCUMENT_VERIFIED'
    | 'SAMAPTA_SCHEDULED'
    | 'PASSED'
    | 'REJECTED'
    | 'PROMOTED';
  screening_notes: string | null;
  created_at: string;
  branches?: { name: string };
  positions?: { title: string };
}

export interface Candidate {
  id: string;
  candidate_code: string;
  applicant_id: string | null;
  branch_id: string;
  position_id: string;
  nik: string;
  full_name: string;
  phone: string;
  email: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  samapta_score: number;
  readiness_status: 'READY' | 'RESERVED' | 'DEPLOYED' | 'INACTIVE' | 'BLACKLISTED';
  notes: string | null;
  created_at: string;
  branches?: { id: string; code: string; name: string; min_pool_quota: number; ideal_pool_quota: number };
  positions?: { id: string; code: string; title: string; required_license_type: string | null };
  candidate_licenses?: CandidateLicense[];
}

export interface CandidateLicense {
  id: string;
  candidate_id: string;
  license_type: string;
  license_number: string;
  issued_by: string | null;
  issue_date: string | null;
  expiry_date: string;
  verification_status: 'PENDING' | 'VERIFIED' | 'EXPIRED' | 'REJECTED';
  document_path: string | null;
  candidates?: { full_name: string; candidate_code: string };
}

export interface Client {
  id: string;
  code: string;
  name: string;
  sector: string;
  pic_name: string | null;
  pic_phone: string | null;
}

export interface JobOrder {
  id: string;
  jo_number: string;
  client_id: string;
  branch_id: string;
  position_id: string;
  required_headcount: number;
  reserved_count: number;
  placed_count: number;
  target_start_date: string;
  contract_duration_months: number;
  required_license: string | null;
  status: 'OPEN' | 'PARTIAL_RESERVED' | 'FULFILLED' | 'CANCELLED';
  notes: string | null;
  clients?: { name: string; sector: string };
  branches?: { name: string };
  positions?: { title: string };
}

export interface CandidateReservation {
  id: string;
  job_order_id: string;
  candidate_id: string;
  reserved_at: string;
  expires_at: string;
  status: 'ACTIVE' | 'CONVERTED' | 'RELEASED' | 'EXPIRED';
  notes: string | null;
  job_orders?: { jo_number: string; clients?: { name: string }; positions?: { title: string } };
  candidates?: { candidate_code: string; full_name: string; phone: string };
}

export interface Placement {
  id: string;
  placement_code: string;
  job_order_id: string;
  candidate_id: string;
  branch_id: string;
  site_location: string;
  deployment_date: string;
  status: 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'TERMINATED';
  candidates?: { candidate_code: string; full_name: string; phone: string };
  job_orders?: { jo_number: string; clients?: { name: string } };
  branches?: { name: string };
}

export interface PkwtContract {
  id: string;
  pkwt_number: string;
  placement_id: string;
  candidate_id: string;
  start_date: string;
  end_date: string;
  base_salary: number;
  allowance_total: number;
  status: 'DRAFT' | 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'RENEWED' | 'TERMINATED';
  candidates?: { candidate_code: string; full_name: string };
  placements?: { site_location: string; job_orders?: { clients?: { name: string } } };
}

export interface WorkforceMonitoringLog {
  id: string;
  placement_id: string;
  candidate_id: string;
  log_date: string;
  category: 'ATTENDANCE' | 'INSPECTION' | 'DISCIPLINE' | 'CLIENT_FEEDBACK' | 'REPLACEMENT_REQ';
  severity: 'NORMAL' | 'WARNING' | 'CRITICAL';
  summary: string;
  action_taken: string | null;
  created_at: string;
  candidates?: { candidate_code: string; full_name: string };
  placements?: { site_location: string };
}

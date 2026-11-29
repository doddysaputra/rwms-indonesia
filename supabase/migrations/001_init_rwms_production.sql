-- ============================================================================
-- RWMS INDONESIA - PRODUCTION DATABASE SCHEMA (001)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Master Provinsi
CREATE TABLE IF NOT EXISTS public.provinces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(10) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Master Cabang / Area Operasional
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  province_id UUID REFERENCES public.provinces(id) ON DELETE SET NULL,
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  city VARCHAR(100) NOT NULL,
  min_pool_quota INT NOT NULL DEFAULT 10,
  ideal_pool_quota INT NOT NULL DEFAULT 15,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Master Jabatan / Posisi Tenaga Kerja
CREATE TABLE IF NOT EXISTS public.positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(30) UNIQUE NOT NULL,
  title VARCHAR(120) NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'SECURITY', -- SECURITY, DRIVER, CLEANING, ADMIN, TEKNISI
  requires_license BOOLEAN NOT NULL DEFAULT FALSE,
  required_license_type VARCHAR(50),
  min_samapta_score NUMERIC(5,2) NOT NULL DEFAULT 70.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Profil Pengguna & RBAC (10 Role Operasional)
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  phone VARCHAR(30),
  role VARCHAR(40) NOT NULL DEFAULT 'APPLICANT' CHECK (
    role IN (
      'SUPER_ADMIN',
      'DIREKSI',
      'GM_OPERATIONAL',
      'HR_MANAGER',
      'OPS_MANAGER',
      'BRANCH_HEAD',
      'RECRUITER',
      'ADMIN_CABANG',
      'CLIENT_VIEWER',
      'APPLICANT'
    )
  ),
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Lowongan Kerja (Job Vacancies)
CREATE TABLE IF NOT EXISTS public.job_vacancies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(30) UNIQUE NOT NULL,
  title VARCHAR(150) NOT NULL,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE RESTRICT,
  quota INT NOT NULL DEFAULT 10,
  description TEXT,
  requirements TEXT,
  salary_range VARCHAR(100),
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED')),
  deadline DATE,
  created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Pelamar Publik (Applicants)
CREATE TABLE IF NOT EXISTS public.applicants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  vacancy_id UUID REFERENCES public.job_vacancies(id) ON DELETE SET NULL,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE RESTRICT,
  nik VARCHAR(20) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  birth_date DATE,
  address TEXT,
  education VARCHAR(50),
  experience_years INT NOT NULL DEFAULT 0,
  ktp_path TEXT,
  skck_path TEXT,
  ijazah_path TEXT,
  certificate_path TEXT,
  screening_status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED' CHECK (
    screening_status IN ('SUBMITTED', 'DOCUMENT_VERIFIED', 'SAMAPTA_SCHEDULED', 'PASSED', 'REJECTED', 'PROMOTED')
  ),
  screening_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Penilaian Tes Samapta & Psikotes
CREATE TABLE IF NOT EXISTS public.samapta_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
  run_12min_meters INT DEFAULT 0,
  pushup_count INT DEFAULT 0,
  situp_count INT DEFAULT 0,
  pullup_count INT DEFAULT 0,
  shuttle_run_sec NUMERIC(5,2) DEFAULT 0,
  total_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  result VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (result IN ('PENDING', 'PASSED', 'FAILED')),
  assessor_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Kandidat Talent Pool (Candidates)
CREATE TABLE IF NOT EXISTS public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_code VARCHAR(30) UNIQUE NOT NULL,
  applicant_id UUID UNIQUE REFERENCES public.applicants(id) ON DELETE SET NULL,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE RESTRICT,
  nik VARCHAR(20) UNIQUE NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(150),
  height_cm INT,
  weight_kg INT,
  samapta_score NUMERIC(5,2) DEFAULT 0,
  readiness_status VARCHAR(30) NOT NULL DEFAULT 'READY' CHECK (
    readiness_status IN ('READY', 'RESERVED', 'DEPLOYED', 'INACTIVE', 'BLACKLISTED')
  ),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Lisensi & Sertifikasi Kandidat (Gada Pratama/Madya/Utama, SIM A/B1/B2/C)
CREATE TABLE IF NOT EXISTS public.candidate_licenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  license_type VARCHAR(50) NOT NULL, -- GADA_PRATAMA, GADA_MADYA, GADA_UTAMA, SIM_A, SIM_B1, SIM_B2, SIM_C, K3_UMUM
  license_number VARCHAR(80) NOT NULL,
  issued_by VARCHAR(120),
  issue_date DATE,
  expiry_date DATE NOT NULL,
  verification_status VARCHAR(25) NOT NULL DEFAULT 'PENDING' CHECK (
    verification_status IN ('PENDING', 'VERIFIED', 'EXPIRED', 'REJECTED')
  ),
  document_path TEXT,
  verified_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Klien / Mitra Pengguna Jasa
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  sector VARCHAR(50) NOT NULL DEFAULT 'SWASTA', -- PEMERINTAH, BUMN, SWASTA
  pic_name VARCHAR(120),
  pic_phone VARCHAR(30),
  address TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Permintaan Tenaga Kerja Klien (Job Orders)
CREATE TABLE IF NOT EXISTS public.job_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jo_number VARCHAR(40) UNIQUE NOT NULL,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE RESTRICT,
  required_headcount INT NOT NULL CHECK (required_headcount > 0),
  reserved_count INT NOT NULL DEFAULT 0,
  placed_count INT NOT NULL DEFAULT 0,
  target_start_date DATE NOT NULL,
  contract_duration_months INT NOT NULL DEFAULT 12,
  required_license VARCHAR(50),
  status VARCHAR(25) NOT NULL DEFAULT 'OPEN' CHECK (
    status IN ('OPEN', 'PARTIAL_RESERVED', 'FULFILLED', 'CANCELLED')
  ),
  notes TEXT,
  created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Reservasi Kandidat untuk Job Order
CREATE TABLE IF NOT EXISTS public.candidate_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_order_id UUID NOT NULL REFERENCES public.job_orders(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE RESTRICT,
  reserved_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  reserved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  status VARCHAR(25) NOT NULL DEFAULT 'ACTIVE' CHECK (
    status IN ('ACTIVE', 'CONVERTED', 'RELEASED', 'EXPIRED')
  ),
  notes TEXT,
  UNIQUE(job_order_id, candidate_id)
);

-- 13. Penempatan Tenaga Kerja (Placements)
CREATE TABLE IF NOT EXISTS public.placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placement_code VARCHAR(40) UNIQUE NOT NULL,
  job_order_id UUID NOT NULL REFERENCES public.job_orders(id) ON DELETE RESTRICT,
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  site_location VARCHAR(150) NOT NULL,
  deployment_date DATE NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'ACTIVE' CHECK (
    status IN ('SCHEDULED', 'ACTIVE', 'COMPLETED', 'TERMINATED')
  ),
  approved_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Kontrak Kerja Waktu Tertentu (PKWT)
CREATE TABLE IF NOT EXISTS public.pkwt_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pkwt_number VARCHAR(50) UNIQUE NOT NULL,
  placement_id UUID NOT NULL REFERENCES public.placements(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  base_salary NUMERIC(14,2) NOT NULL DEFAULT 0,
  allowance_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  status VARCHAR(25) NOT NULL DEFAULT 'ACTIVE' CHECK (
    status IN ('DRAFT', 'ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'RENEWED', 'TERMINATED')
  ),
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Monitoring Kinerja & Kehadiran Tenaga Kerja Aktif
CREATE TABLE IF NOT EXISTS public.workforce_monitoring_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placement_id UUID NOT NULL REFERENCES public.placements(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category VARCHAR(30) NOT NULL CHECK (
    category IN ('ATTENDANCE', 'INSPECTION', 'DISCIPLINE', 'CLIENT_FEEDBACK', 'REPLACEMENT_REQ')
  ),
  severity VARCHAR(20) NOT NULL DEFAULT 'NORMAL' CHECK (severity IN ('NORMAL', 'WARNING', 'CRITICAL')),
  summary TEXT NOT NULL,
  action_taken TEXT,
  recorded_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Kuota & Target Kesiapan Cabang (Snapshot / Konfigurasi)
CREATE TABLE IF NOT EXISTS public.branch_readiness_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE CASCADE,
  min_ready INT NOT NULL DEFAULT 10,
  ideal_ready INT NOT NULL DEFAULT 15,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(branch_id, position_id)
);

-- 17. Audit Trail Sistem
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  entity_table VARCHAR(60) NOT NULL,
  entity_id UUID,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- SEED MASTER DATA AWAL (IDEMPOTENT)
-- ============================================================================
INSERT INTO public.provinces (code, name) VALUES
  ('JB', 'Jawa Barat'),
  ('JK', 'DKI Jakarta'),
  ('BT', 'Banten'),
  ('JT', 'Jawa Tengah'),
  ('KS', 'Kalimantan Selatan'),
  ('KT', 'Kalimantan Timur')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.branches (province_id, code, name, city, min_pool_quota, ideal_pool_quota)
SELECT p.id, b.code, b.name, b.city, 10, 15
FROM (VALUES
  ('JB', 'CAB-DPK', 'Regional Jabodetabek — Depok', 'Depok'),
  ('BT', 'CAB-SRG', 'Cabang Banten — Serang', 'Serang'),
  ('JT', 'CAB-PML', 'Regional Jawa Tengah — Pemalang', 'Pemalang'),
  ('KS', 'CAB-BJM', 'Regional Kalimantan Selatan — Banjarmasin', 'Banjarmasin'),
  ('KT', 'CAB-BPN', 'Regional Kalimantan Timur — Balikpapan', 'Balikpapan')
) AS b(prov_code, code, name, city)
JOIN public.provinces p ON p.code = b.prov_code
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.positions (code, title, category, requires_license, required_license_type, min_samapta_score) VALUES
  ('SEC-GP', 'Satpam / Security Guard (Gada Pratama)', 'SECURITY', TRUE, 'GADA_PRATAMA', 75.00),
  ('SEC-GM', 'Komandan Regu / Danru (Gada Madya)', 'SECURITY', TRUE, 'GADA_MADYA', 80.00),
  ('DRV-OPS', 'Driver Operasional & Logistik (SIM B1)', 'DRIVER', TRUE, 'SIM_B1', 70.00),
  ('CS-FAC', 'Cleaning Service & Facility Care', 'CLEANING', FALSE, NULL, 65.00),
  ('ADM-SITE', 'Admin Operasional Site', 'ADMIN', FALSE, NULL, 65.00)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.clients (code, name, sector, pic_name, pic_phone, address) VALUES
  ('CL-KEJATI', 'Kejaksaan Tinggi & Negeri Wilayah', 'PEMERINTAH', 'Kepala Bagian Umum', '021-7720110', 'Depok & Jabodetabek'),
  ('CL-RSUD', 'RSUD Regional Terpadu', 'PEMERINTAH', 'Kasubag Rumah Tangga', '0254-200123', 'Serang, Banten'),
  ('CL-EVSHOW', 'Showroom & Gudang Kendaraan Listrik Nasional', 'SWASTA', 'Facility Operations Lead', '021-5098871', 'Tangerang & Jakarta')
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- RWMS INDONESIA - PT. BANI ISMAIL INDONESIA
-- Migration: 004_bii_full_upgrade.sql
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. FUNGSI UTILITAS UMUM (BULAN ROMAWI, UPDATED_AT, CEK ROLE ADMIN)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.to_roman_month(p_month INTEGER)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN CASE p_month
    WHEN 1  THEN 'I'
    WHEN 2  THEN 'II'
    WHEN 3  THEN 'III'
    WHEN 4  THEN 'IV'
    WHEN 5  THEN 'V'
    WHEN 6  THEN 'VI'
    WHEN 7  THEN 'VII'
    WHEN 8  THEN 'VIII'
    WHEN 9  THEN 'IX'
    WHEN 10 THEN 'X'
    WHEN 11 THEN 'XI'
    WHEN 12 THEN 'XII'
    ELSE 'I'
  END;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles
    WHERE id = auth.uid()
      AND is_active = TRUE
      AND role IN ('ADMIN', 'SUPER_ADMIN')
  );
$$;

-- ----------------------------------------------------------------------------
-- 1. PERLUASAN TABEL `candidates` (DATA DIRI TENAGA KERJA & KELENGKAPAN)
-- ----------------------------------------------------------------------------

CREATE SEQUENCE IF NOT EXISTS public.candidate_nip_seq
  START WITH 1
  INCREMENT BY 1
  NO MINVALUE
  NO MAXVALUE
  CACHE 1;

ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS nip VARCHAR(30),
  ADD COLUMN IF NOT EXISTS pasfoto_url TEXT,
  ADD COLUMN IF NOT EXISTS gender VARCHAR(15),
  ADD COLUMN IF NOT EXISTS birth_place VARCHAR(100),
  ADD COLUMN IF NOT EXISTS birth_date DATE,
  ADD COLUMN IF NOT EXISTS ktp_number VARCHAR(16),
  ADD COLUMN IF NOT EXISTS ktp_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS kk_number VARCHAR(16),
  ADD COLUMN IF NOT EXISTS kk_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS religion VARCHAR(20),
  ADD COLUMN IF NOT EXISTS last_education VARCHAR(20),
  ADD COLUMN IF NOT EXISTS ijazah_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS phone_number VARCHAR(20),
  ADD COLUMN IF NOT EXISTS email VARCHAR(150),
  ADD COLUMN IF NOT EXISTS mother_maiden_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS ktp_address_detail TEXT,
  ADD COLUMN IF NOT EXISTS ktp_province VARCHAR(100),
  ADD COLUMN IF NOT EXISTS ktp_city VARCHAR(100),
  ADD COLUMN IF NOT EXISTS ktp_district VARCHAR(100),
  ADD COLUMN IF NOT EXISTS ktp_subdistrict VARCHAR(100),
  ADD COLUMN IF NOT EXISTS ktp_postal_code VARCHAR(10),
  ADD COLUMN IF NOT EXISTS domicile_address_detail TEXT,
  ADD COLUMN IF NOT EXISTS domicile_province VARCHAR(100),
  ADD COLUMN IF NOT EXISTS domicile_city VARCHAR(100),
  ADD COLUMN IF NOT EXISTS domicile_district VARCHAR(100),
  ADD COLUMN IF NOT EXISTS domicile_subdistrict VARCHAR(100),
  ADD COLUMN IF NOT EXISTS domicile_postal_code VARCHAR(10),
  ADD COLUMN IF NOT EXISTS marital_status VARCHAR(20),
  ADD COLUMN IF NOT EXISTS height_cm INTEGER,
  ADD COLUMN IF NOT EXISTS weight_kg INTEGER,
  ADD COLUMN IF NOT EXISTS bpjs_kes_number VARCHAR(30),
  ADD COLUMN IF NOT EXISTS bpjs_kes_status VARCHAR(20),
  ADD COLUMN IF NOT EXISTS bpjs_kes_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS bpjs_tk_number VARCHAR(30),
  ADD COLUMN IF NOT EXISTS bpjs_tk_status VARCHAR(20),
  ADD COLUMN IF NOT EXISTS bpjs_tk_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS sim_number VARCHAR(30),
  ADD COLUMN IF NOT EXISTS sim_type VARCHAR(5),
  ADD COLUMN IF NOT EXISTS sim_status VARCHAR(15),
  ADD COLUMN IF NOT EXISTS sim_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS skck_number VARCHAR(50),
  ADD COLUMN IF NOT EXISTS skck_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS uniform_size VARCHAR(10),
  ADD COLUMN IF NOT EXISTS pants_size VARCHAR(20),
  ADD COLUMN IF NOT EXISTS shoe_size VARCHAR(5),
  ADD COLUMN IF NOT EXISTS medical_cert_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT,
  ADD COLUMN IF NOT EXISTS instagram_url TEXT,
  ADD COLUMN IF NOT EXISTS facebook_url TEXT,
  ADD COLUMN IF NOT EXISTS tiktok_url TEXT,
  ADD COLUMN IF NOT EXISTS registration_date TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS join_date DATE,
  ADD COLUMN IF NOT EXISTS end_date DATE;

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS candidates_nip_unique;
ALTER TABLE public.candidates ADD CONSTRAINT candidates_nip_unique UNIQUE (nip);

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_gender;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_gender
  CHECK (gender IS NULL OR gender IN ('LAKI-LAKI', 'PEREMPUAN'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_ktp_numeric;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_ktp_numeric
  CHECK (ktp_number IS NULL OR ktp_number = '' OR ktp_number ~ '^[0-9]+$');

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_kk_numeric;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_kk_numeric
  CHECK (kk_number IS NULL OR kk_number = '' OR kk_number ~ '^[0-9]+$');

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_religion;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_religion
  CHECK (religion IS NULL OR religion IN ('ISLAM', 'KRISTEN', 'HINDU', 'BUDDHA', 'KONGHUCU'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_last_education;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_last_education
  CHECK (last_education IS NULL OR last_education IN ('SD', 'SMP', 'SMA/SEDERAJAT', 'D1', 'D3', 'D4', 'S1', 'S2', 'S3'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_phone_numeric;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_phone_numeric
  CHECK (phone_number IS NULL OR phone_number = '' OR phone_number ~ '^[0-9]+$');

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_marital_status;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_marital_status
  CHECK (marital_status IS NULL OR marital_status IN ('BELUM MENIKAH', 'MENIKAH', 'CERAI'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_bpjs_kes_numeric;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_bpjs_kes_numeric
  CHECK (bpjs_kes_number IS NULL OR bpjs_kes_number = '' OR bpjs_kes_number ~ '^[0-9]+$');

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_bpjs_kes_status;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_bpjs_kes_status
  CHECK (bpjs_kes_status IS NULL OR bpjs_kes_status IN ('AKTIF', 'TIDAK AKTIF', 'BELUM PUNYA'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_bpjs_tk_numeric;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_bpjs_tk_numeric
  CHECK (bpjs_tk_number IS NULL OR bpjs_tk_number = '' OR bpjs_tk_number ~ '^[0-9]+$');

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_bpjs_tk_status;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_bpjs_tk_status
  CHECK (bpjs_tk_status IS NULL OR bpjs_tk_status IN ('AKTIF', 'TIDAK AKTIF', 'BELUM PUNYA'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_sim_numeric;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_sim_numeric
  CHECK (sim_number IS NULL OR sim_number = '' OR sim_number ~ '^[0-9]+$');

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_sim_type;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_sim_type
  CHECK (sim_type IS NULL OR sim_type IN ('A', 'B1', 'B2', 'C'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_sim_status;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_sim_status
  CHECK (sim_status IS NULL OR sim_status IN ('AKTIF', 'TIDAK AKTIF'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_uniform_size;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_uniform_size
  CHECK (uniform_size IS NULL OR uniform_size IN ('XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_pants_size;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_pants_size
  CHECK (pants_size IS NULL OR pants_size IN ('XS (25-26)', 'S (27-28)', 'M (29-30)', 'L (31-32)', 'XL (33-34)', '2XL (35-36)', '3XL (37-38)', '4XL (39-40)', '5XL (41-42)'));

ALTER TABLE public.candidates DROP CONSTRAINT IF EXISTS chk_candidates_shoe_size;
ALTER TABLE public.candidates ADD CONSTRAINT chk_candidates_shoe_size
  CHECK (shoe_size IS NULL OR shoe_size IN ('35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'));

CREATE OR REPLACE FUNCTION public.handle_candidates_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_period TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.registration_date IS NULL THEN
      NEW.registration_date := NOW();
    END IF;

    IF NEW.nip IS NULL OR BTRIM(NEW.nip) = '' THEN
      v_period := TO_CHAR(NEW.registration_date AT TIME ZONE 'Asia/Jakarta', 'YYYYMM');
      NEW.nip := 'BII-' || v_period || '-' || LPAD(nextval('public.candidate_nip_seq')::TEXT, 4, '0');
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.nip IS NULL OR BTRIM(NEW.nip) = '' THEN
      NEW.nip := OLD.nip;
    END IF;

    IF OLD.end_date IS DISTINCT FROM NEW.end_date THEN
      IF auth.uid() IS NOT NULL AND NOT public.is_admin_or_super_admin() THEN
        RAISE EXCEPTION 'Akses ditolak: Hanya ADMIN atau SUPER_ADMIN yang dapat mengubah End Date tenaga kerja.';
      END IF;
    END IF;
  END IF;

  IF NEW.birth_place IS NOT NULL THEN
    NEW.birth_place := UPPER(BTRIM(NEW.birth_place));
  END IF;

  IF NEW.mother_maiden_name IS NOT NULL THEN
    NEW.mother_maiden_name := UPPER(BTRIM(NEW.mother_maiden_name));
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_candidates_before_write ON public.candidates;
CREATE TRIGGER trg_candidates_before_write
  BEFORE INSERT OR UPDATE ON public.candidates
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_candidates_before_write();

UPDATE public.candidates
SET nip = 'BII-' || TO_CHAR(COALESCE(registration_date, created_at, NOW()) AT TIME ZONE 'Asia/Jakarta', 'YYYYMM') || '-' || LPAD(nextval('public.candidate_nip_seq')::TEXT, 4, '0')
WHERE nip IS NULL OR BTRIM(nip) = '';

CREATE INDEX IF NOT EXISTS idx_candidates_nip ON public.candidates(nip);
CREATE INDEX IF NOT EXISTS idx_candidates_ktp_number ON public.candidates(ktp_number);

-- ----------------------------------------------------------------------------
-- 2. TABEL BARU `employee_bank_accounts` (MODUL REKENING)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.employee_bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  bank_or_ewallet_name VARCHAR(100) NOT NULL,
  account_number VARCHAR(50) NOT NULL,
  account_holder_name VARCHAR(150) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_bank_account_number_numeric CHECK (account_number ~ '^[0-9]+$')
);

CREATE OR REPLACE FUNCTION public.handle_bank_account_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.account_holder_name := UPPER(BTRIM(NEW.account_holder_name));
  NEW.account_number := BTRIM(NEW.account_number);
  NEW.bank_or_ewallet_name := BTRIM(NEW.bank_or_ewallet_name);
  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bank_account_before_write ON public.employee_bank_accounts;
CREATE TRIGGER trg_bank_account_before_write
  BEFORE INSERT OR UPDATE ON public.employee_bank_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_bank_account_before_write();

CREATE INDEX IF NOT EXISTS idx_employee_bank_accounts_candidate_id
  ON public.employee_bank_accounts(candidate_id);

-- ----------------------------------------------------------------------------
-- 3. TABEL BARU `satpam_kta_records` (MODUL KARTU TANDA ANGGOTA SATPAM)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.satpam_kta_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  kta_number VARCHAR(50) NOT NULL,
  satpam_ijazah_number VARCHAR(50) NOT NULL,
  kta_expiry_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_satpam_kta_number_numeric CHECK (kta_number ~ '^[0-9]+$'),
  CONSTRAINT chk_satpam_ijazah_number_numeric CHECK (satpam_ijazah_number ~ '^[0-9]+$')
);

DROP TRIGGER IF EXISTS trg_satpam_kta_updated_at ON public.satpam_kta_records;
CREATE TRIGGER trg_satpam_kta_updated_at
  BEFORE UPDATE ON public.satpam_kta_records
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_satpam_kta_records_candidate_id
  ON public.satpam_kta_records(candidate_id);

DROP VIEW IF EXISTS public.v_satpam_kta_records;
CREATE VIEW public.v_satpam_kta_records AS
SELECT
  k.id,
  k.candidate_id,
  c.nip,
  c.full_name,
  k.kta_number,
  k.satpam_ijazah_number,
  k.kta_expiry_date,
  CASE
    WHEN k.kta_expiry_date < (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE THEN 'TIDAK AKTIF'
    ELSE 'AKTIF'
  END AS kta_status,
  k.created_at,
  k.updated_at
FROM public.satpam_kta_records k
JOIN public.candidates c ON c.id = k.candidate_id;

ALTER VIEW public.v_satpam_kta_records SET (security_invoker = true);
REVOKE ALL ON public.v_satpam_kta_records FROM anon;
GRANT SELECT ON public.v_satpam_kta_records TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. TABEL BARU `client_users` & `client_sites` (MODUL DATABASE USER)
-- ----------------------------------------------------------------------------

CREATE SEQUENCE IF NOT EXISTS public.client_user_code_seq
  START WITH 1
  INCREMENT BY 1
  NO MINVALUE
  NO MAXVALUE
  CACHE 1;

CREATE TABLE IF NOT EXISTS public.client_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_code VARCHAR(30) UNIQUE NOT NULL,
  user_name VARCHAR(150) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_client_users_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND (NEW.user_code IS NULL OR BTRIM(NEW.user_code) = '') THEN
    NEW.user_code := 'USR-' || LPAD(nextval('public.client_user_code_seq')::TEXT, 3, '0');
  END IF;
  NEW.user_name := BTRIM(NEW.user_name);
  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_client_users_before_write ON public.client_users;
CREATE TRIGGER trg_client_users_before_write
  BEFORE INSERT OR UPDATE ON public.client_users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_client_users_before_write();

CREATE TABLE IF NOT EXISTS public.client_sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id UUID NOT NULL REFERENCES public.client_users(id) ON DELETE CASCADE,
  province_id UUID REFERENCES public.provinces(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  site_name VARCHAR(200) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_client_sites_updated_at ON public.client_sites;
CREATE TRIGGER trg_client_sites_updated_at
  BEFORE UPDATE ON public.client_sites
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_client_sites_user_id ON public.client_sites(client_user_id);
CREATE INDEX IF NOT EXISTS idx_client_sites_province_id ON public.client_sites(province_id);
CREATE INDEX IF NOT EXISTS idx_client_sites_branch_id ON public.client_sites(branch_id);

-- ----------------------------------------------------------------------------
-- 5. PERLUASAN `placements` & `pkwt_contracts` (MODUL PKWT & SURAT TUGAS)
-- ----------------------------------------------------------------------------

CREATE SEQUENCE IF NOT EXISTS public.pkwt_number_seq
  START WITH 1
  INCREMENT BY 1
  NO MINVALUE
  NO MAXVALUE
  CACHE 1;

CREATE SEQUENCE IF NOT EXISTS public.surat_tugas_number_seq
  START WITH 1
  INCREMENT BY 1
  NO MINVALUE
  NO MAXVALUE
  CACHE 1;

ALTER TABLE public.placements
  ADD COLUMN IF NOT EXISTS client_user_id UUID REFERENCES public.client_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS client_site_id UUID REFERENCES public.client_sites(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS surat_tugas_number VARCHAR(60),
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS end_date DATE,
  ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'ACTIVE';

ALTER TABLE public.placements DROP CONSTRAINT IF EXISTS placements_surat_tugas_number_unique;
ALTER TABLE public.placements ADD CONSTRAINT placements_surat_tugas_number_unique UNIQUE (surat_tugas_number);

ALTER TABLE public.pkwt_contracts
  ADD COLUMN IF NOT EXISTS pkwt_number VARCHAR(60),
  ADD COLUMN IF NOT EXISTS placement_id UUID REFERENCES public.placements(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS candidate_id UUID REFERENCES public.candidates(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS client_user_id UUID REFERENCES public.client_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS client_site_id UUID REFERENCES public.client_sites(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS surat_tugas_number VARCHAR(60),
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS end_date DATE,
  ADD COLUMN IF NOT EXISTS issued_date DATE DEFAULT (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE;

ALTER TABLE public.pkwt_contracts DROP CONSTRAINT IF EXISTS pkwt_contracts_pkwt_number_unique;
ALTER TABLE public.pkwt_contracts ADD CONSTRAINT pkwt_contracts_pkwt_number_unique UNIQUE (pkwt_number);

CREATE OR REPLACE FUNCTION public.handle_placements_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE;
  v_roman TEXT;
  v_year TEXT;
BEGIN
  IF COALESCE(UPPER(NEW.status), 'ACTIVE') IN ('ACTIVE', 'AKTIF', 'PLACED', 'PENEMPATAN', 'ON_DUTY') THEN
    IF NEW.surat_tugas_number IS NULL OR BTRIM(NEW.surat_tugas_number) = '' THEN
      v_roman := public.to_roman_month(EXTRACT(MONTH FROM v_today)::INTEGER);
      v_year  := EXTRACT(YEAR FROM v_today)::TEXT;
      NEW.surat_tugas_number := LPAD(nextval('public.surat_tugas_number_seq')::TEXT, 3, '0') || '/ST/BII/' || v_roman || '/' || v_year;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_placements_before_write ON public.placements;
CREATE TRIGGER trg_placements_before_write
  BEFORE INSERT OR UPDATE ON public.placements
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_placements_before_write();

CREATE OR REPLACE FUNCTION public.handle_placements_after_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.candidate_id IS NOT NULL
     AND COALESCE(UPPER(NEW.status), 'ACTIVE') IN ('ACTIVE', 'AKTIF', 'PLACED', 'PENEMPATAN', 'ON_DUTY') THEN
    UPDATE public.candidates
    SET join_date = COALESCE(join_date, NEW.start_date, (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE)
    WHERE id = NEW.candidate_id
      AND join_date IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_placements_after_write ON public.placements;
CREATE TRIGGER trg_placements_after_write
  AFTER INSERT OR UPDATE ON public.placements
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_placements_after_write();

CREATE OR REPLACE FUNCTION public.handle_pkwt_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_issue_date DATE;
  v_roman TEXT;
  v_year TEXT;
  v_placement RECORD;
BEGIN
  v_issue_date := COALESCE(NEW.issued_date, (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE);
  NEW.issued_date := v_issue_date;

  IF NEW.placement_id IS NOT NULL THEN
    SELECT
      candidate_id,
      client_user_id,
      client_site_id,
      start_date,
      end_date,
      surat_tugas_number
    INTO v_placement
    FROM public.placements
    WHERE id = NEW.placement_id;

    IF FOUND THEN
      NEW.candidate_id       := COALESCE(NEW.candidate_id, v_placement.candidate_id);
      NEW.client_user_id     := COALESCE(NEW.client_user_id, v_placement.client_user_id);
      NEW.client_site_id     := COALESCE(NEW.client_site_id, v_placement.client_site_id);
      NEW.start_date         := COALESCE(NEW.start_date, v_placement.start_date);
      NEW.end_date           := COALESCE(NEW.end_date, v_placement.end_date);
      NEW.surat_tugas_number := COALESCE(NEW.surat_tugas_number, v_placement.surat_tugas_number);
    END IF;
  END IF;

  IF NEW.pkwt_number IS NULL OR BTRIM(NEW.pkwt_number) = '' THEN
    v_roman := public.to_roman_month(EXTRACT(MONTH FROM v_issue_date)::INTEGER);
    v_year  := EXTRACT(YEAR FROM v_issue_date)::TEXT;
    NEW.pkwt_number := LPAD(nextval('public.pkwt_number_seq')::TEXT, 3, '0') || '/PKWT/BII/' || v_roman || '/' || v_year;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_pkwt_before_insert ON public.pkwt_contracts;
CREATE TRIGGER trg_pkwt_before_insert
  BEFORE INSERT ON public.pkwt_contracts
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_pkwt_before_insert();

CREATE INDEX IF NOT EXISTS idx_pkwt_contracts_candidate_id ON public.pkwt_contracts(candidate_id);
CREATE INDEX IF NOT EXISTS idx_pkwt_contracts_placement_id ON public.pkwt_contracts(placement_id);
CREATE INDEX IF NOT EXISTS idx_pkwt_contracts_client_user_id ON public.pkwt_contracts(client_user_id);
CREATE INDEX IF NOT EXISTS idx_pkwt_contracts_client_site_id ON public.pkwt_contracts(client_site_id);

-- ----------------------------------------------------------------------------
-- 6. LENGKAPI DATA MASTER 38 PROVINSI INDONESIA & CABANG OPERASIONAL
-- ----------------------------------------------------------------------------

ALTER TABLE public.provinces
  ADD COLUMN IF NOT EXISTS code VARCHAR(10),
  ADD COLUMN IF NOT EXISTS region VARCHAR(50);

ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS code VARCHAR(20),
  ADD COLUMN IF NOT EXISTS province_id UUID REFERENCES public.provinces(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS city VARCHAR(100),
  ADD COLUMN IF NOT EXISTS min_talent_pool_quota INTEGER DEFAULT 10,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

WITH master_provinces(p_code, p_name, p_region) AS (
  VALUES
    ('11', 'Aceh', 'Sumatera'),
    ('12', 'Sumatera Utara', 'Sumatera'),
    ('13', 'Sumatera Barat', 'Sumatera'),
    ('14', 'Riau', 'Sumatera'),
    ('15', 'Jambi', 'Sumatera'),
    ('16', 'Sumatera Selatan', 'Sumatera'),
    ('17', 'Bengkulu', 'Sumatera'),
    ('18', 'Lampung', 'Sumatera'),
    ('19', 'Kepulauan Bangka Belitung', 'Sumatera'),
    ('21', 'Kepulauan Riau', 'Sumatera'),
    ('31', 'DKI Jakarta', 'Jawa'),
    ('32', 'Jawa Barat', 'Jawa'),
    ('33', 'Jawa Tengah', 'Jawa'),
    ('34', 'DI Yogyakarta', 'Jawa'),
    ('35', 'Jawa Timur', 'Jawa'),
    ('36', 'Banten', 'Jawa'),
    ('51', 'Bali', 'Bali & Nusa Tenggara'),
    ('52', 'Nusa Tenggara Barat', 'Bali & Nusa Tenggara'),
    ('53', 'Nusa Tenggara Timur', 'Bali & Nusa Tenggara'),
    ('61', 'Kalimantan Barat', 'Kalimantan'),
    ('62', 'Kalimantan Tengah', 'Kalimantan'),
    ('63', 'Kalimantan Selatan', 'Kalimantan'),
    ('64', 'Kalimantan Timur', 'Kalimantan'),
    ('65', 'Kalimantan Utara', 'Kalimantan'),
    ('71', 'Sulawesi Utara', 'Sulawesi'),
    ('72', 'Sulawesi Tengah', 'Sulawesi'),
    ('73', 'Sulawesi Selatan', 'Sulawesi'),
    ('74', 'Sulawesi Tenggara', 'Sulawesi'),
    ('75', 'Gorontalo', 'Sulawesi'),
    ('76', 'Sulawesi Barat', 'Sulawesi'),
    ('81', 'Maluku', 'Maluku'),
    ('82', 'Maluku Utara', 'Maluku'),
    ('91', 'Papua', 'Papua'),
    ('92', 'Papua Barat', 'Papua'),
    ('93', 'Papua Selatan', 'Papua'),
    ('94', 'Papua Tengah', 'Papua'),
    ('95', 'Papua Pegunungan', 'Papua'),
    ('96', 'Papua Barat Daya', 'Papua')
)
INSERT INTO public.provinces (code, name, region)
SELECT mp.p_code, mp.p_name, mp.p_region
FROM master_provinces mp
WHERE NOT EXISTS (
  SELECT 1
  FROM public.provinces p
  WHERE LOWER(p.name) = LOWER(mp.p_name)
     OR (p.code IS NOT NULL AND p.code = mp.p_code)
)
ON CONFLICT DO NOTHING;

WITH master_provinces(p_code, p_name, p_region) AS (
  VALUES
    ('11', 'Aceh', 'Sumatera'),
    ('12', 'Sumatera Utara', 'Sumatera'),
    ('13', 'Sumatera Barat', 'Sumatera'),
    ('14', 'Riau', 'Sumatera'),
    ('15', 'Jambi', 'Sumatera'),
    ('16', 'Sumatera Selatan', 'Sumatera'),
    ('17', 'Bengkulu', 'Sumatera'),
    ('18', 'Lampung', 'Sumatera'),
    ('19', 'Kepulauan Bangka Belitung', 'Sumatera'),
    ('21', 'Kepulauan Riau', 'Sumatera'),
    ('31', 'DKI Jakarta', 'Jawa'),
    ('32', 'Jawa Barat', 'Jawa'),
    ('33', 'Jawa Tengah', 'Jawa'),
    ('34', 'DI Yogyakarta', 'Jawa'),
    ('35', 'Jawa Timur', 'Jawa'),
    ('36', 'Banten', 'Jawa'),
    ('51', 'Bali', 'Bali & Nusa Tenggara'),
    ('52', 'Nusa Tenggara Barat', 'Bali & Nusa Tenggara'),
    ('53', 'Nusa Tenggara Timur', 'Bali & Nusa Tenggara'),
    ('61', 'Kalimantan Barat', 'Kalimantan'),
    ('62', 'Kalimantan Tengah', 'Kalimantan'),
    ('63', 'Kalimantan Selatan', 'Kalimantan'),
    ('64', 'Kalimantan Timur', 'Kalimantan'),
    ('65', 'Kalimantan Utara', 'Kalimantan'),
    ('71', 'Sulawesi Utara', 'Sulawesi'),
    ('72', 'Sulawesi Tengah', 'Sulawesi'),
    ('73', 'Sulawesi Selatan', 'Sulawesi'),
    ('74', 'Sulawesi Tenggara', 'Sulawesi'),
    ('75', 'Gorontalo', 'Sulawesi'),
    ('76', 'Sulawesi Barat', 'Sulawesi'),
    ('81', 'Maluku', 'Maluku'),
    ('82', 'Maluku Utara', 'Maluku'),
    ('91', 'Papua', 'Papua'),
    ('92', 'Papua Barat', 'Papua'),
    ('93', 'Papua Selatan', 'Papua'),
    ('94', 'Papua Tengah', 'Papua'),
    ('95', 'Papua Pegunungan', 'Papua'),
    ('96', 'Papua Barat Daya', 'Papua')
)
UPDATE public.provinces p
SET code = COALESCE(p.code, mp.p_code),
    region = COALESCE(p.region, mp.p_region)
FROM master_provinces mp
WHERE LOWER(p.name) = LOWER(mp.p_name);

WITH master_branches(b_code, b_name, p_name, b_city) AS (
  VALUES
    ('CAB-JKT-PST', 'Cabang Jakarta Pusat', 'DKI Jakarta', 'Jakarta Pusat'),
    ('CAB-JKT-SLT', 'Cabang Jakarta Selatan', 'DKI Jakarta', 'Jakarta Selatan'),
    ('CAB-JKT-TMR', 'Cabang Jakarta Timur', 'DKI Jakarta', 'Jakarta Timur'),
    ('CAB-JKT-BRT', 'Cabang Jakarta Barat', 'DKI Jakarta', 'Jakarta Barat'),
    ('CAB-JKT-UTR', 'Cabang Jakarta Utara', 'DKI Jakarta', 'Jakarta Utara'),
    ('CAB-DPK',     'Cabang Depok', 'Jawa Barat', 'Kota Depok'),
    ('CAB-BKS',     'Cabang Bekasi & Cikarang', 'Jawa Barat', 'Kabupaten Bekasi'),
    ('CAB-BGR',     'Cabang Bogor', 'Jawa Barat', 'Kabupaten Bogor'),
    ('CAB-KRW',     'Cabang Karawang & Purwakarta', 'Jawa Barat', 'Kabupaten Karawang'),
    ('CAB-BDG',     'Cabang Bandung Raya', 'Jawa Barat', 'Kota Bandung'),
    ('CAB-IDM',     'Cabang Indramayu & Cirebon', 'Jawa Barat', 'Kabupaten Indramayu'),
    ('CAB-SKB',     'Cabang Sukabumi', 'Jawa Barat', 'Kabupaten Sukabumi'),
    ('CAB-TGR',     'Cabang Tangerang Raya', 'Banten', 'Kabupaten Tangerang'),
    ('CAB-SRG',     'Cabang Serang & Cilegon', 'Banten', 'Kota Serang'),
    ('CAB-PDG',     'Cabang Pandeglang & Lebak', 'Banten', 'Kabupaten Pandeglang'),
    ('CAB-PML',     'Cabang Pemalang & Pekalongan', 'Jawa Tengah', 'Kabupaten Pemalang'),
    ('CAB-SMG',     'Cabang Semarang', 'Jawa Tengah', 'Kota Semarang'),
    ('CAB-SLO',     'Cabang Surakarta', 'Jawa Tengah', 'Kota Surakarta'),
    ('CAB-YGY',     'Cabang Yogyakarta', 'DI Yogyakarta', 'Kota Yogyakarta'),
    ('CAB-SBY',     'Cabang Surabaya & Sidoarjo', 'Jawa Timur', 'Kota Surabaya'),
    ('CAB-MLG',     'Cabang Malang', 'Jawa Timur', 'Kota Malang'),
    ('CAB-MDN',     'Cabang Medan', 'Sumatera Utara', 'Kota Medan'),
    ('CAB-PKU',     'Cabang Pekanbaru', 'Riau', 'Kota Pekanbaru'),
    ('CAB-BTM',     'Cabang Batam', 'Kepulauan Riau', 'Kota Batam'),
    ('CAB-PLG',     'Cabang Palembang', 'Sumatera Selatan', 'Kota Palembang'),
    ('CAB-LPG',     'Cabang Bandar Lampung', 'Lampung', 'Kota Bandar Lampung'),
    ('CAB-BJM',     'Cabang Banjarmasin & Banjar', 'Kalimantan Selatan', 'Kota Banjarmasin'),
    ('CAB-BRB',     'Cabang Hulu Sungai (Barabai & Kandangan)', 'Kalimantan Selatan', 'Kabupaten Hulu Sungai Tengah'),
    ('CAB-TNB',     'Cabang Tanah Bumbu & Tanah Laut', 'Kalimantan Selatan', 'Kabupaten Tanah Bumbu'),
    ('CAB-BPN',     'Cabang Balikpapan', 'Kalimantan Timur', 'Kota Balikpapan'),
    ('CAB-SMD',     'Cabang Samarinda & Kutai', 'Kalimantan Timur', 'Kota Samarinda'),
    ('CAB-PTK',     'Cabang Pontianak', 'Kalimantan Barat', 'Kota Pontianak'),
    ('CAB-MKS',     'Cabang Makassar', 'Sulawesi Selatan', 'Kota Makassar'),
    ('CAB-MND',     'Cabang Manado', 'Sulawesi Utara', 'Kota Manado'),
    ('CAB-DPS',     'Cabang Denpasar', 'Bali', 'Kota Denpasar'),
    ('CAB-MTR',     'Cabang Mataram', 'Nusa Tenggara Barat', 'Kota Mataram'),
    ('CAB-AMB',     'Cabang Ambon', 'Maluku', 'Kota Ambon'),
    ('CAB-TTE',     'Cabang Ternate & Kepulauan Sula', 'Maluku Utara', 'Kota Ternate'),
    ('CAB-JYP',     'Cabang Jayapura', 'Papua', 'Kota Jayapura')
)
INSERT INTO public.branches (code, name, province_id, city, min_talent_pool_quota, is_active)
SELECT
  mb.b_code,
  mb.b_name,
  p.id,
  mb.b_city,
  10,
  TRUE
FROM master_branches mb
LEFT JOIN public.provinces p ON LOWER(p.name) = LOWER(mb.p_name)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.branches b
  WHERE (b.code IS NOT NULL AND b.code = mb.b_code)
     OR LOWER(b.name) = LOWER(mb.b_name)
)
ON CONFLICT DO NOTHING;

WITH master_branches(b_code, b_name, p_name, b_city) AS (
  VALUES
    ('CAB-JKT-PST', 'Cabang Jakarta Pusat', 'DKI Jakarta', 'Jakarta Pusat'),
    ('CAB-JKT-SLT', 'Cabang Jakarta Selatan', 'DKI Jakarta', 'Jakarta Selatan'),
    ('CAB-JKT-TMR', 'Cabang Jakarta Timur', 'DKI Jakarta', 'Jakarta Timur'),
    ('CAB-JKT-BRT', 'Cabang Jakarta Barat', 'DKI Jakarta', 'Jakarta Barat'),
    ('CAB-JKT-UTR', 'Cabang Jakarta Utara', 'DKI Jakarta', 'Jakarta Utara'),
    ('CAB-DPK',     'Cabang Depok', 'Jawa Barat', 'Kota Depok'),
    ('CAB-BKS',     'Cabang Bekasi & Cikarang', 'Jawa Barat', 'Kabupaten Bekasi'),
    ('CAB-BGR',     'Cabang Bogor', 'Jawa Barat', 'Kabupaten Bogor'),
    ('CAB-KRW',     'Cabang Karawang & Purwakarta', 'Jawa Barat', 'Kabupaten Karawang'),
    ('CAB-BDG',     'Cabang Bandung Raya', 'Jawa Barat', 'Kota Bandung'),
    ('CAB-IDM',     'Cabang Indramayu & Cirebon', 'Jawa Barat', 'Kabupaten Indramayu'),
    ('CAB-SKB',     'Cabang Sukabumi', 'Jawa Barat', 'Kabupaten Sukabumi'),
    ('CAB-TGR',     'Cabang Tangerang Raya', 'Banten', 'Kabupaten Tangerang'),
    ('CAB-SRG',     'Cabang Serang & Cilegon', 'Banten', 'Kota Serang'),
    ('CAB-PDG',     'Cabang Pandeglang & Lebak', 'Banten', 'Kabupaten Pandeglang'),
    ('CAB-PML',     'Cabang Pemalang & Pekalongan', 'Jawa Tengah', 'Kabupaten Pemalang'),
    ('CAB-SMG',     'Cabang Semarang', 'Jawa Tengah', 'Kota Semarang'),
    ('CAB-SLO',     'Cabang Surakarta', 'Jawa Tengah', 'Kota Surakarta'),
    ('CAB-YGY',     'Cabang Yogyakarta', 'DI Yogyakarta', 'Kota Yogyakarta'),
    ('CAB-SBY',     'Cabang Surabaya & Sidoarjo', 'Jawa Timur', 'Kota Surabaya'),
    ('CAB-MLG',     'Cabang Malang', 'Jawa Timur', 'Kota Malang'),
    ('CAB-MDN',     'Cabang Medan', 'Sumatera Utara', 'Kota Medan'),
    ('CAB-PKU',     'Cabang Pekanbaru', 'Riau', 'Kota Pekanbaru'),
    ('CAB-BTM',     'Cabang Batam', 'Kepulauan Riau', 'Kota Batam'),
    ('CAB-PLG',     'Cabang Palembang', 'Sumatera Selatan', 'Kota Palembang'),
    ('CAB-LPG',     'Cabang Bandar Lampung', 'Lampung', 'Kota Bandar Lampung'),
    ('CAB-BJM',     'Cabang Banjarmasin & Banjar', 'Kalimantan Selatan', 'Kota Banjarmasin'),
    ('CAB-BRB',     'Cabang Hulu Sungai (Barabai & Kandangan)', 'Kalimantan Selatan', 'Kabupaten Hulu Sungai Tengah'),
    ('CAB-TNB',     'Cabang Tanah Bumbu & Tanah Laut', 'Kalimantan Selatan', 'Kabupaten Tanah Bumbu'),
    ('CAB-BPN',     'Cabang Balikpapan', 'Kalimantan Timur', 'Kota Balikpapan'),
    ('CAB-SMD',     'Cabang Samarinda & Kutai', 'Kalimantan Timur', 'Kota Samarinda'),
    ('CAB-PTK',     'Cabang Pontianak', 'Kalimantan Barat', 'Kota Pontianak'),
    ('CAB-MKS',     'Cabang Makassar', 'Sulawesi Selatan', 'Kota Makassar'),
    ('CAB-MND',     'Cabang Manado', 'Sulawesi Utara', 'Kota Manado'),
    ('CAB-DPS',     'Cabang Denpasar', 'Bali', 'Kota Denpasar'),
    ('CAB-MTR',     'Cabang Mataram', 'Nusa Tenggara Barat', 'Kota Mataram'),
    ('CAB-AMB',     'Cabang Ambon', 'Maluku', 'Kota Ambon'),
    ('CAB-TTE',     'Cabang Ternate & Kepulauan Sula', 'Maluku Utara', 'Kota Ternate'),
    ('CAB-JYP',     'Cabang Jayapura', 'Papua', 'Kota Jayapura')
)
UPDATE public.branches b
SET province_id = COALESCE(b.province_id, p.id),
    city = COALESCE(b.city, mb.b_city),
    is_active = TRUE
FROM master_branches mb
LEFT JOIN public.provinces p ON LOWER(p.name) = LOWER(mb.p_name)
WHERE (b.code IS NOT NULL AND b.code = mb.b_code)
   OR LOWER(b.name) = LOWER(mb.b_name);

-- ----------------------------------------------------------------------------
-- 7. KEBIJAKAN ROW-LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.employee_bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satpam_kta_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_sites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_bank_accounts" ON public.employee_bank_accounts;
CREATE POLICY "admin_full_access_bank_accounts"
  ON public.employee_bank_accounts
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS "staff_read_bank_accounts" ON public.employee_bank_accounts;
CREATE POLICY "staff_read_bank_accounts"
  ON public.employee_bank_accounts
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "admin_full_access_satpam_kta" ON public.satpam_kta_records;
CREATE POLICY "admin_full_access_satpam_kta"
  ON public.satpam_kta_records
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS "staff_read_satpam_kta" ON public.satpam_kta_records;
CREATE POLICY "staff_read_satpam_kta"
  ON public.satpam_kta_records
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "admin_full_access_client_users" ON public.client_users;
CREATE POLICY "admin_full_access_client_users"
  ON public.client_users
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS "authenticated_read_client_users" ON public.client_users;
CREATE POLICY "authenticated_read_client_users"
  ON public.client_users
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "admin_full_access_client_sites" ON public.client_sites;
CREATE POLICY "admin_full_access_client_sites"
  ON public.client_sites
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS "authenticated_read_client_sites" ON public.client_sites;
CREATE POLICY "authenticated_read_client_sites"
  ON public.client_sites
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "admin_full_access_candidates_bii" ON public.candidates;
CREATE POLICY "admin_full_access_candidates_bii"
  ON public.candidates
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS "admin_full_access_placements_bii" ON public.placements;
CREATE POLICY "admin_full_access_placements_bii"
  ON public.placements
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS "admin_full_access_pkwt_bii" ON public.pkwt_contracts;
CREATE POLICY "admin_full_access_pkwt_bii"
  ON public.pkwt_contracts
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS "admin_full_access_provinces_bii" ON public.provinces;
CREATE POLICY "admin_full_access_provinces_bii"
  ON public.provinces
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

DROP POLICY IF EXISTS "admin_full_access_branches_bii" ON public.branches;
CREATE POLICY "admin_full_access_branches_bii"
  ON public.branches
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super_admin())
  WITH CHECK (public.is_admin_or_super_admin());

COMMIT;

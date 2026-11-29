-- ============================================================================
-- RWMS INDONESIA - ROW LEVEL SECURITY (RLS) POLICIES (002)
-- ============================================================================

-- Helper function: ambil role user saat ini
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.user_profiles WHERE id = auth.uid() AND is_active = TRUE),
    'ANON'
  );
$$;

-- Helper function: cek apakah user adalah staf internal aktif
CREATE OR REPLACE FUNCTION public.is_internal_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid()
      AND is_active = TRUE
      AND role IN (
        'SUPER_ADMIN', 'DIREKSI', 'GM_OPERATIONAL',
        'HR_MANAGER', 'OPS_MANAGER', 'BRANCH_HEAD',
        'RECRUITER', 'ADMIN_CABANG'
      )
  );
$$;

-- Aktifkan RLS pada seluruh tabel
ALTER TABLE public.provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_vacancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.samapta_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pkwt_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workforce_monitoring_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_readiness_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Master Data (Provinces, Branches, Positions): dapat dibaca publik/authenticated untuk portal & health check
DROP POLICY IF EXISTS "public_read_provinces" ON public.provinces;
CREATE POLICY "public_read_provinces" ON public.provinces FOR SELECT USING (true);

DROP POLICY IF EXISTS "public_read_branches" ON public.branches;
CREATE POLICY "public_read_branches" ON public.branches FOR SELECT USING (true);

DROP POLICY IF EXISTS "public_read_positions" ON public.positions;
CREATE POLICY "public_read_positions" ON public.positions FOR SELECT USING (true);

-- User Profiles
DROP POLICY IF EXISTS "users_read_own_or_staff_all" ON public.user_profiles;
CREATE POLICY "users_read_own_or_staff_all" ON public.user_profiles
  FOR SELECT USING (id = auth.uid() OR public.is_internal_staff());

DROP POLICY IF EXISTS "users_insert_self" ON public.user_profiles;
CREATE POLICY "users_insert_self" ON public.user_profiles
  FOR INSERT WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "users_update_self_or_admin" ON public.user_profiles;
CREATE POLICY "users_update_self_or_admin" ON public.user_profiles
  FOR UPDATE USING (
    id = auth.uid() OR public.current_user_role() IN ('SUPER_ADMIN', 'HR_MANAGER', 'GM_OPERATIONAL')
  );

-- Job Vacancies: lowongan OPEN terbaca publik, CRUD penuh untuk staf internal
DROP POLICY IF EXISTS "vacancies_select_policy" ON public.job_vacancies;
CREATE POLICY "vacancies_select_policy" ON public.job_vacancies
  FOR SELECT USING (status = 'OPEN' OR public.is_internal_staff());

DROP POLICY IF EXISTS "vacancies_staff_manage" ON public.job_vacancies;
CREATE POLICY "vacancies_staff_manage" ON public.job_vacancies
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Applicants: pelamar melihat & mengirim lamarannya sendiri; staf internal mengelola semua
DROP POLICY IF EXISTS "applicants_select_policy" ON public.applicants;
CREATE POLICY "applicants_select_policy" ON public.applicants
  FOR SELECT USING (user_id = auth.uid() OR public.is_internal_staff());

DROP POLICY IF EXISTS "applicants_insert_policy" ON public.applicants;
CREATE POLICY "applicants_insert_policy" ON public.applicants
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "applicants_update_policy" ON public.applicants;
CREATE POLICY "applicants_update_policy" ON public.applicants
  FOR UPDATE USING (user_id = auth.uid() OR public.is_internal_staff());

-- Samapta Assessments
DROP POLICY IF EXISTS "samapta_staff_all" ON public.samapta_assessments;
CREATE POLICY "samapta_staff_all" ON public.samapta_assessments
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Candidates
DROP POLICY IF EXISTS "candidates_staff_all" ON public.candidates;
CREATE POLICY "candidates_staff_all" ON public.candidates
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Candidate Licenses
DROP POLICY IF EXISTS "licenses_staff_all" ON public.candidate_licenses;
CREATE POLICY "licenses_staff_all" ON public.candidate_licenses
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Clients
DROP POLICY IF EXISTS "clients_staff_all" ON public.clients;
CREATE POLICY "clients_staff_all" ON public.clients
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Job Orders
DROP POLICY IF EXISTS "job_orders_staff_all" ON public.job_orders;
CREATE POLICY "job_orders_staff_all" ON public.job_orders
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Candidate Reservations
DROP POLICY IF EXISTS "reservations_staff_all" ON public.candidate_reservations;
CREATE POLICY "reservations_staff_all" ON public.candidate_reservations
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Placements
DROP POLICY IF EXISTS "placements_staff_all" ON public.placements;
CREATE POLICY "placements_staff_all" ON public.placements
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- PKWT Contracts
DROP POLICY IF EXISTS "pkwt_staff_all" ON public.pkwt_contracts;
CREATE POLICY "pkwt_staff_all" ON public.pkwt_contracts
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Workforce Monitoring Logs
DROP POLICY IF EXISTS "monitoring_staff_all" ON public.workforce_monitoring_logs;
CREATE POLICY "monitoring_staff_all" ON public.workforce_monitoring_logs
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Branch Readiness Targets
DROP POLICY IF EXISTS "targets_staff_all" ON public.branch_readiness_targets;
CREATE POLICY "targets_staff_all" ON public.branch_readiness_targets
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (public.is_internal_staff());

-- Audit Logs
DROP POLICY IF EXISTS "audit_staff_read_insert" ON public.audit_logs;
CREATE POLICY "audit_staff_read_insert" ON public.audit_logs
  FOR ALL USING (public.is_internal_staff()) WITH CHECK (auth.uid() IS NOT NULL);

-- Trigger otomatis buat profil saat user baru mendaftar via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'APPLICANT')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

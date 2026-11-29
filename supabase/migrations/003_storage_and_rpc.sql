-- ============================================================================
-- RWMS INDONESIA - PRIVATE STORAGE & ATOMIC RPC TRANSACTIONS (003)
-- ============================================================================

-- 1. Bucket Privat untuk Dokumen Pelamar & Kandidat
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'private-applicant-docs',
  'private-applicant-docs',
  FALSE,
  5242880, -- 5 MB
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Kebijakan Storage: pelamar hanya bisa mengakses foldernya sendiri (<user_id>/...), staf internal akses semua
DROP POLICY IF EXISTS "applicant_docs_upload_own" ON storage.objects;
CREATE POLICY "applicant_docs_upload_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'private-applicant-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "applicant_docs_read_own_or_staff" ON storage.objects;
CREATE POLICY "applicant_docs_read_own_or_staff" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'private-applicant-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_internal_staff()
    )
  );

-- 2. RPC Atomik: Reservasi Kandidat ke Job Order (Mencegah Double-Booking)
CREATE OR REPLACE FUNCTION public.reserve_candidate_atomic(
  p_job_order_id UUID,
  p_candidate_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_candidate_status TEXT;
  v_jo_status TEXT;
  v_req_headcount INT;
  v_res_count INT;
  v_reservation_id UUID;
BEGIN
  IF NOT public.is_internal_staff() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya staf internal yang dapat melakukan reservasi.';
  END IF;

  -- Lock baris kandidat
  SELECT readiness_status INTO v_candidate_status
  FROM public.candidates
  WHERE id = p_candidate_id
  FOR UPDATE;

  IF v_candidate_status IS NULL THEN
    RAISE EXCEPTION 'Kandidat tidak ditemukan.';
  END IF;

  IF v_candidate_status <> 'READY' THEN
    RAISE EXCEPTION 'Kandidat tidak berstatus READY (status saat ini: %).', v_candidate_status;
  END IF;

  -- Lock baris job order
  SELECT status, required_headcount, reserved_count
  INTO v_jo_status, v_req_headcount, v_res_count
  FROM public.job_orders
  WHERE id = p_job_order_id
  FOR UPDATE;

  IF v_jo_status IS NULL THEN
    RAISE EXCEPTION 'Job Order tidak ditemukan.';
  END IF;

  IF v_jo_status IN ('FULFILLED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Job Order sudah ditutup atau terpenuhi.';
  END IF;

  IF v_res_count >= v_req_headcount THEN
    RAISE EXCEPTION 'Kuota reservasi untuk Job Order ini sudah penuh (%/%).', v_res_count, v_req_headcount;
  END IF;

  -- Buat reservasi
  INSERT INTO public.candidate_reservations (job_order_id, candidate_id, reserved_by, notes)
  VALUES (p_job_order_id, p_candidate_id, auth.uid(), p_notes)
  RETURNING id INTO v_reservation_id;

  -- Update status kandidat menjadi RESERVED
  UPDATE public.candidates
  SET readiness_status = 'RESERVED', updated_at = NOW()
  WHERE id = p_candidate_id;

  -- Update jumlah ter-reservasi pada Job Order
  UPDATE public.job_orders
  SET
    reserved_count = reserved_count + 1,
    status = CASE WHEN (reserved_count + 1) >= required_headcount THEN 'PARTIAL_RESERVED' ELSE 'PARTIAL_RESERVED' END
  WHERE id = p_job_order_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_table, entity_id, payload)
  VALUES (auth.uid(), 'RESERVE_CANDIDATE', 'candidate_reservations', v_reservation_id, jsonb_build_object(
    'job_order_id', p_job_order_id,
    'candidate_id', p_candidate_id
  ));

  RETURN jsonb_build_object(
    'success', TRUE,
    'reservation_id', v_reservation_id
  );
END;
$$;

-- 3. RPC Atomik: Konfirmasi Penempatan (Placement) & Otomatis Buat Draft PKWT
CREATE OR REPLACE FUNCTION public.confirm_placement_atomic(
  p_reservation_id UUID,
  p_site_location TEXT,
  p_deployment_date DATE,
  p_base_salary NUMERIC DEFAULT 5200000
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res RECORD;
  v_jo RECORD;
  v_placement_id UUID;
  v_pkwt_id UUID;
  v_placement_code TEXT;
  v_pkwt_number TEXT;
BEGIN
  IF NOT public.is_internal_staff() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya staf internal yang dapat mengonfirmasi penempatan.';
  END IF;

  SELECT * INTO v_res
  FROM public.candidate_reservations
  WHERE id = p_reservation_id
  FOR UPDATE;

  IF v_res IS NULL OR v_res.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Reservasi tidak valid atau sudah diproses.';
  END IF;

  SELECT * INTO v_jo
  FROM public.job_orders
  WHERE id = v_res.job_order_id
  FOR UPDATE;

  v_placement_code := 'PLC-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || SUBSTRING(gen_random_uuid()::text, 1, 5);
  v_pkwt_number := 'PKWT/RWMS/' || TO_CHAR(NOW(), 'YYYY/MM') || '/' || UPPER(SUBSTRING(gen_random_uuid()::text, 1, 6));

  -- 1. Buat Placement
  INSERT INTO public.placements (
    placement_code, job_order_id, candidate_id, branch_id,
    site_location, deployment_date, status, approved_by
  )
  VALUES (
    v_placement_code, v_jo.id, v_res.candidate_id, v_jo.branch_id,
    p_site_location, p_deployment_date, 'ACTIVE', auth.uid()
  )
  RETURNING id INTO v_placement_id;

  -- 2. Buat PKWT aktif otomatis
  INSERT INTO public.pkwt_contracts (
    pkwt_number, placement_id, candidate_id,
    start_date, end_date, base_salary, status, signed_at
  )
  VALUES (
    v_pkwt_number, v_placement_id, v_res.candidate_id,
    p_deployment_date, (p_deployment_date + (v_jo.contract_duration_months || ' months')::INTERVAL)::DATE,
    p_base_salary, 'ACTIVE', NOW()
  )
  RETURNING id INTO v_pkwt_id;

  -- 3. Update status reservasi -> CONVERTED
  UPDATE public.candidate_reservations
  SET status = 'CONVERTED'
  WHERE id = p_reservation_id;

  -- 4. Update status kandidat -> DEPLOYED
  UPDATE public.candidates
  SET readiness_status = 'DEPLOYED', updated_at = NOW()
  WHERE id = v_res.candidate_id;

  -- 5. Update progres Job Order
  UPDATE public.job_orders
  SET
    placed_count = placed_count + 1,
    status = CASE WHEN (placed_count + 1) >= required_headcount THEN 'FULFILLED' ELSE status END
  WHERE id = v_jo.id;

  RETURN jsonb_build_object(
    'success', TRUE,
    'placement_id', v_placement_id,
    'placement_code', v_placement_code,
    'pkwt_id', v_pkwt_id,
    'pkwt_number', v_pkwt_number
  );
END;
$$;

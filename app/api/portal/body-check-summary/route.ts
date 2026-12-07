import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

const STAFF_ROLES = new Set([
  'SUPER_ADMIN',
  'GENERAL_MANAGER',
  'OPERATIONAL_MANAGER',
  'MANAGER',
  'ADMIN',
  'HR_ADMIN',
  'RECRUITER',
]);

function normalizeDigits(val?: string | null): string {
  return String(val || '').replace(/\D/g, '');
}

function normalizeText(val?: string | null): string {
  return String(val || '').trim().toLowerCase();
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, records: [], message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const candidateIdParam = String(url.searchParams.get('candidateId') || '').trim();
    const nipParam = String(url.searchParams.get('nip') || '').trim().toUpperCase();
    const nikParam = normalizeDigits(url.searchParams.get('nik'));
    const fullNameParam = normalizeText(url.searchParams.get('fullName'));

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    const db =
      supabaseUrl && serviceRoleKey
        ? createAdminClient(supabaseUrl, serviceRoleKey, {
            auth: { autoRefreshToken: false, persistSession: false },
          })
        : supabase;

    // Cek apakah user adalah staf (Recruiter ke atas) atau pelamar
    const { data: profile } = await db
      .from('user_profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .maybeSingle();

    const roleUpper = String(profile?.role || '').trim().toUpperCase();
    const isStaff = Boolean(profile && profile.is_active !== false && STAFF_ROLES.has(roleUpper));

    const { data: rawRecords, error } = await db
      .from('body_check_records')
      .select(
        'id, candidate_id, exam_date, height_cm, weight_kg, bmi_value, bmi_category, systolic_mmhg, diastolic_mmhg, bp_category, pulse_bpm, pulse_category, overall_stakes, recommendation, notes, candidates(id, nip, nik, full_name, email)'
      )
      .order('exam_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error || !rawRecords) {
      return NextResponse.json({ ok: false, records: [] }, { status: 200 });
    }

    if (isStaff) {
      return NextResponse.json({ ok: true, records: rawRecords });
    }

    // Untuk pelamar: kumpulkan identitas kandidat milik akun login ini
    const userEmail = normalizeText(user.email);
    const allowedCandidateIds = new Set<string>();
    const allowedNips = new Set<string>();
    const allowedNiks = new Set<string>();
    const allowedNames = new Set<string>();

    if (userEmail) {
      const { data: myCandidates } = await db
        .from('candidates')
        .select('id, nip, nik, full_name, email')
        .ilike('email', userEmail);

      (myCandidates || []).forEach((c: Record<string, unknown>) => {
        if (c.id) allowedCandidateIds.add(String(c.id).trim());
        if (c.nip) allowedNips.add(String(c.nip).trim().toUpperCase());
        const dNik = normalizeDigits(String(c.nik || ''));
        if (dNik.length >= 8) allowedNiks.add(dNik);
        const nName = normalizeText(String(c.full_name || ''));
        if (nName.length >= 3) allowedNames.add(nName);
      });
    }

    if (candidateIdParam) allowedCandidateIds.add(candidateIdParam);
    if (nipParam.length >= 4) allowedNips.add(nipParam);
    if (nikParam.length >= 8) allowedNiks.add(nikParam);
    if (fullNameParam.length >= 3) allowedNames.add(fullNameParam);

    const filtered = rawRecords.filter((r: Record<string, unknown>) => {
      const cand = (r.candidates || {}) as Record<string, unknown>;
      const rCandId = String(r.candidate_id || cand.id || '').trim();
      const rNip = String(cand.nip || '').trim().toUpperCase();
      const rNik = normalizeDigits(String(cand.nik || ''));
      const rName = normalizeText(String(cand.full_name || ''));
      const rEmail = normalizeText(String(cand.email || ''));

      if (userEmail && rEmail && rEmail === userEmail) return true;
      if (rCandId && allowedCandidateIds.has(rCandId)) return true;
      if (rNip && allowedNips.has(rNip)) return true;
      if (rNik && allowedNiks.has(rNik)) return true;
      if (rName && allowedNames.has(rName)) return true;
      return false;
    });

    return NextResponse.json({ ok: true, records: filtered });
  } catch {
    return NextResponse.json({ ok: false, records: [] }, { status: 200 });
  }
}
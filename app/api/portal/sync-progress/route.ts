import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient, SupabaseClient } from '@supabase/supabase-js';

function normalizeDigits(val?: string | null): string {
  return String(val || '').replace(/\D/g, '');
}

function evaluateSamapta(
  cand: Record<string, unknown> | null,
  samRows: Record<string, unknown>[]
): { hasAny: boolean; isPassed: boolean; isFailed: boolean; score: number | null; grade: string } {
  const latestSam = samRows[0] || null;
  const rawGrade = String(
    cand?.samapta_grade ||
      cand?.samapta_status ||
      latestSam?.status_kelulusan ||
      ''
  )
    .trim()
    .toUpperCase();

  const scoreCandidates = [
    cand?.samapta_score,
    cand?.samapta_nkj,
    latestSam?.nilai_akhir_nkj,
  ]
    .filter((v) => v !== null && v !== undefined && v !== '')
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n) && n > 0);

  const score = scoreCandidates.length > 0 ? scoreCandidates[0] : null;
  const hasAny = Boolean(latestSam) || Boolean(rawGrade) || score !== null;

  const isFailed =
    rawGrade.startsWith('TIDAK LULUS') ||
    rawGrade.startsWith('TIDAK MEMENUHI') ||
    rawGrade === 'TMS';

  const isPassed =
    !isFailed &&
    (rawGrade.startsWith('LULUS') ||
      rawGrade.startsWith('MEMENUHI') ||
      rawGrade === 'MS' ||
      (score !== null && score >= 61));

  const grade = String(
    cand?.samapta_grade ||
      latestSam?.status_kelulusan ||
      (isPassed ? 'LULUS (MEMENUHI SYARAT)' : '')
  ).trim();

  return { hasAny, isPassed, isFailed, score, grade };
}

async function syncSingleCandidate(
  db: SupabaseClient,
  candRecInput: Record<string, unknown> | null,
  fallbackEmail?: string,
  fallbackCandidateId?: string
) {
  let candRec = candRecInput;
  const targetCandidateId = String(candRec?.id || fallbackCandidateId || '').trim();
  const targetEmail = String(candRec?.email || fallbackEmail || '')
    .trim()
    .toLowerCase();

  if (!candRec && targetCandidateId) {
    const { data } = await db
      .from('candidates')
      .select('*')
      .eq('id', targetCandidateId)
      .maybeSingle();
    if (data) candRec = data as Record<string, unknown>;
  }

  if (!candRec && targetEmail) {
    const { data } = await db
      .from('candidates')
      .select('*')
      .ilike('email', targetEmail)
      .order('created_at', { ascending: false })
      .limit(1);
    if (data && data.length > 0) {
      candRec = data[0] as Record<string, unknown>;
    }
  }

  const candId = String(candRec?.id || targetCandidateId || '').trim();
  const candEmail = String(candRec?.email || targetEmail || '')
    .trim()
    .toLowerCase();
  const candNik = normalizeDigits(String(candRec?.nik || candRec?.ktp_number || ''));

  const [
    appsRes,
    applicantsRes,
    psychoRes,
    bodyRes,
    samRes,
    resvRes,
    placeRes,
    pkwtRes,
    joRes,
    jvRes,
  ] = await Promise.all([
    candId || candEmail
      ? db
          .from('candidate_applications')
          .select('*')
          .or(
            [
              candId ? `candidate_id.eq.${candId}` : '',
              candEmail ? `applicant_email.ilike.${candEmail}` : '',
            ]
              .filter(Boolean)
              .join(',')
          )
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: [] }),
    candEmail || candNik
      ? db
          .from('applicants')
          .select('*')
          .or(
            [
              candEmail ? `email.ilike.${candEmail}` : '',
              candNik ? `nik.eq.${candNik}` : '',
            ]
              .filter(Boolean)
              .join(',')
          )
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    candId || candEmail
      ? db
          .from('psychotest_assessments')
          .select('*')
          .or(
            [
              candId ? `candidate_id.eq.${candId}` : '',
              candEmail ? `candidate_email.ilike.${candEmail}` : '',
            ]
              .filter(Boolean)
              .join(',')
          )
          .order('completed_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    candId
      ? db
          .from('body_check_records')
          .select('*')
          .eq('candidate_id', candId)
          .order('exam_date', { ascending: false })
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    candId
      ? db
          .from('samapta_assessments')
          .select('*')
          .eq('candidate_id', candId)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    candId
      ? db
          .from('job_order_reservations')
          .select('*')
          .eq('candidate_id', candId)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    candId
      ? db
          .from('placements')
          .select(
            'id, job_order_id, reservation_id, branch_id, position_title, surat_tugas_number, start_date, end_date, status, client_users(id, user_code, user_name), client_sites(id, site_name), branches(id, name)'
          )
          .eq('candidate_id', candId)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    candId
      ? db
          .from('pkwt_contracts')
          .select(
            'id, placement_id, job_order_id, reservation_id, branch_id, pkwt_number, surat_tugas_number, position_title, start_date, end_date, client_users(id, user_code, user_name), client_sites(id, site_name), branches(id, name)'
          )
          .eq('candidate_id', candId)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    db.from('job_orders').select('id, job_order_code, vacancy_code, vacancy_id, position_title'),
    db.from('job_vacancies').select('id, code, vacancy_code, job_order_id, title'),
  ]);

  const applications = (appsRes.data || []) as Record<string, unknown>[];
  const screeningRows = (applicantsRes.data || []) as Record<string, unknown>[];
  const psychotests = (psychoRes.data || []) as Record<string, unknown>[];
  const bodyChecks = (bodyRes.data || []) as Record<string, unknown>[];
  const samaptas = (samRes.data || []) as Record<string, unknown>[];
  const reservations = (resvRes.data || []) as Record<string, unknown>[];
  const placements = (placeRes.data || []) as Record<string, unknown>[];
  const pkwtContracts = (pkwtRes.data || []) as Record<string, unknown>[];
  const jobOrders = (joRes.data || []) as Record<string, unknown>[];
  const jobVacancies = (jvRes.data || []) as Record<string, unknown>[];

  // Peta resolusi job_order_id -> vacancy_code & vacancy_id -> vacancy_code
  const vacCodeByJoId = new Map<string, string>();
  const vacCodeByVacId = new Map<string, string>();
  for (const jv of jobVacancies) {
    const code = String(jv.code || jv.vacancy_code || '').trim().toUpperCase();
    const vid = String(jv.id || '').trim();
    const jid = String(jv.job_order_id || '').trim();
    if (code && vid) vacCodeByVacId.set(vid, code);
    if (code && jid) vacCodeByJoId.set(jid, code);
  }
  for (const jo of jobOrders) {
    const jid = String(jo.id || '').trim();
    const vid = String(jo.vacancy_id || '').trim();
    const code =
      String(jo.vacancy_code || '').trim().toUpperCase() ||
      (vid ? vacCodeByVacId.get(vid) || '' : '');
    if (code && jid) vacCodeByJoId.set(jid, code);
  }

  // Pastikan setiap kode lowongan di candidates.applied_vacancies / vacancy_code tercatat di candidate_applications
  if (candRec && candId && candEmail) {
    const rawCodes = new Set<string>();
    if (Array.isArray(candRec.applied_vacancies)) {
      for (const item of candRec.applied_vacancies) {
        const c = String(item || '').trim().toUpperCase();
        if (c) rawCodes.add(c);
      }
    }
    if (candRec.vacancy_code) {
      for (const part of String(candRec.vacancy_code).split(/[,;|]+/)) {
        const c = part.trim().toUpperCase();
        if (c) rawCodes.add(c);
      }
    }

    for (const code of rawCodes) {
      const existingApp = applications.find(
        (a) => String(a.vacancy_code || '').trim().toUpperCase() === code
      );
      if (!existingApp) {
        const { data: insertedApp } = await db
          .from('candidate_applications')
          .insert({
            candidate_id: candId,
            applicant_email: candEmail,
            vacancy_code: code,
            status: 'SCREENING',
          })
          .select('*')
          .single();
        if (insertedApp) {
          applications.push(insertedApp as Record<string, unknown>);
        }
      } else if (!existingApp.candidate_id && existingApp.id) {
        await db
          .from('candidate_applications')
          .update({ candidate_id: candId })
          .eq('id', existingApp.id);
        existingApp.candidate_id = candId;
      }
    }
  }

  const latestBodyCheck = bodyChecks[0] || null;
  const completedPsychotests = psychotests.filter((p) =>
    ['COMPLETED', 'DISQUALIFIED'].includes(String(p.status || '').toUpperCase())
  );
  const latestPsychotest = completedPsychotests[0] || null;

  const isPsychoDisqualified = completedPsychotests.some(
    (p) =>
      String(p.status || '').toUpperCase() === 'DISQUALIFIED' ||
      Number(p.tab_leave_count || 0) >= 3
  );
  const hasCompletedPsychotest =
    completedPsychotests.length > 0 && !isPsychoDisqualified;

  const bodyStakes = Number(latestBodyCheck?.overall_stakes || 0);
  const bodyRec = String(latestBodyCheck?.recommendation || '')
    .trim()
    .toUpperCase();
  const isBodyRejected =
    bodyStakes >= 4 || bodyRec === 'TIDAK DIREKOMENDASIKAN';
  const hasPassedBodyCheck = Boolean(latestBodyCheck) && !isBodyRejected;

  const samaptaEval = evaluateSamapta(candRec, samaptas);

  // Aturan Single Active Employment: Ambil 1 kontrak PKWT / Penempatan aktif utama
  const activePlacements = placements.filter(
    (p) => !['CANCELLED', 'TERMINATED', 'EXPIRED', 'CLOSED_EXTENDED', 'CLOSED_MUTATION'].includes(String(p.status || '').toUpperCase())
  );
  const activePkwtsOnly = pkwtContracts.filter((k) => !['CANCELLED', 'TERMINATED', 'EXPIRED', 'CLOSED_EXTENDED', 'CLOSED_MUTATION'].includes(String(k.status || 'ACTIVE').toUpperCase()));
  const primaryPkwt = activePkwtsOnly[0] || null;
  const primaryPlacement =
    (primaryPkwt?.placement_id
      ? activePlacements.find((pl) => String(pl.id) === String(primaryPkwt.placement_id))
      : null) ||
    activePlacements[0] ||
    null;

  const approvedResv = reservations.find((r) =>
    ['APPROVED', 'DEPLOYED'].includes(String(r.status || '').toUpperCase())
  ) || null;

  const hasActiveDeployment =
    Boolean(primaryPkwt) ||
    Boolean(primaryPlacement) ||
    Boolean(approvedResv) ||
    String(candRec?.readiness_status || '').toUpperCase() === 'DEPLOYED';

  // Tentukan jalur sumber penempatan aktif (kode lowongan publik tertentu vs Kebutuhan Stok Internal Cabang)
  const resolvedJoId = String(
    primaryPkwt?.job_order_id ||
      primaryPlacement?.job_order_id ||
      approvedResv?.job_order_id ||
      ''
  ).trim();
  const deployedVacancyCode = resolvedJoId ? vacCodeByJoId.get(resolvedJoId) || null : null;

  const primaryClientObj = (primaryPkwt?.client_users || primaryPlacement?.client_users) as {
    user_code?: string;
    user_name?: string;
  } | null;
  const primarySiteObj = (primaryPkwt?.client_sites || primaryPlacement?.client_sites) as {
    site_name?: string;
  } | null;
  const primaryBranchObj = (primaryPkwt?.branches || primaryPlacement?.branches) as {
    name?: string;
  } | null;
  const primaryPosition = String(
    primaryPkwt?.position_title || primaryPlacement?.position_title || ''
  ).trim();

  const activePlacementSummaryText = primaryClientObj?.user_name
    ? `${primaryClientObj.user_code ? `${primaryClientObj.user_code} - ` : ''}${primaryClientObj.user_name}${
        primarySiteObj?.site_name ? ` (Site ${primarySiteObj.site_name})` : ''
      }${primaryPosition ? ` • Posisi ${primaryPosition}` : ''}`
    : `Kebutuhan Stok Internal Cabang${
        primaryBranchObj?.name ? ` (${primaryBranchObj.name}` : ''
      }${primaryPosition ? ` • ${primaryPosition}` : ''}${primaryBranchObj?.name ? ')' : ''}`;

  let resolvedStage = 1;

  if (candRec && candId) {
    const candPatch: Record<string, unknown> = {};
    const currentCandStatus = String(candRec.status || 'SCREENING')
      .trim()
      .toUpperCase();
    const currentReadiness = String(candRec.readiness_status || 'SCREENING')
      .trim()
      .toUpperCase();

    if (
      samaptaEval.score !== null &&
      Number(candRec.samapta_score || 0) <= 0
    ) {
      candPatch.samapta_score = samaptaEval.score;
    }
    if (samaptaEval.grade && !candRec.samapta_grade) {
      candPatch.samapta_grade = samaptaEval.grade;
    }

    if (latestPsychotest && !candRec.psychotest_status) {
      candPatch.psychotest_status = String(
        latestPsychotest.recommendation || 'COMPLETED'
      );
      if (latestPsychotest.total_score !== undefined) {
        candPatch.psychotest_score = Number(latestPsychotest.total_score || 0);
      }
      if (latestPsychotest.job_family) {
        candPatch.psychotest_job_family = String(latestPsychotest.job_family);
      }
      if (latestPsychotest.completed_at) {
        candPatch.psychotest_completed_at = String(
          latestPsychotest.completed_at
        );
      }
    }

    const isRejectedGlobally =
      currentCandStatus === 'REJECTED' ||
      isBodyRejected ||
      samaptaEval.isFailed ||
      isPsychoDisqualified;

    // TAHAP 4: Sudah Penempatan / PKWT Terbit -> Nonaktifkan Otomatis Jalur Lain (Cascade Deactivation)
    if (!isRejectedGlobally && hasActiveDeployment) {
      resolvedStage = 4;
      if (currentCandStatus !== 'AKTIF') {
        candPatch.status = 'AKTIF';
      }
      if ((primaryPkwt || primaryPlacement) && currentReadiness !== 'DEPLOYED') {
        candPatch.readiness_status = 'DEPLOYED';
      }

      // Tutup reservasi Job Order lain yang masih terbuka agar tidak double plotting
      for (const rsv of reservations) {
        const rSt = String(rsv.status || '').trim().toUpperCase();
        const isWinningResv =
          (primaryPlacement?.reservation_id &&
            String(rsv.id) === String(primaryPlacement.reservation_id)) ||
          (resolvedJoId && String(rsv.job_order_id || '') === resolvedJoId);

        if (!isWinningResv && ['RESERVED', 'INTERVIEW_CLIENT', 'APPROVED'].includes(rSt) && rsv.id) {
          const autoCloseNote = `Otomatis dinonaktifkan: kandidat telah aktif penempatan kerja pada ${activePlacementSummaryText}.`;
          await db
            .from('job_order_reservations')
            .update({
              status: 'CLOSED_DEPLOYED',
              notes: rsv.notes ? `${String(rsv.notes)} | ${autoCloseNote}` : autoCloseNote,
            })
            .eq('id', rsv.id);
          rsv.status = 'CLOSED_DEPLOYED';
        }
      }

      // Sinkronkan candidate_applications: hanya jalur pemenang yang DEPLOYED, jalur lain CLOSED_DEPLOYED
      for (const app of applications) {
        const appCode = String(app.vacancy_code || '').trim().toUpperCase();
        const st = String(app.status || '').trim().toUpperCase();
        if (st === 'REJECTED' || !app.id) continue;

        const targetAppStatus =
          deployedVacancyCode && appCode === deployedVacancyCode
            ? 'DEPLOYED'
            : 'CLOSED_DEPLOYED';

        if (st !== targetAppStatus) {
          await db
            .from('candidate_applications')
            .update({ status: targetAppStatus })
            .eq('id', app.id);
          app.status = targetAppStatus;
        }
      }

      // Sinkronkan tabel screening (applicants)
      for (const scr of screeningRows) {
        const vId = String(scr.vacancy_id || '').trim();
        const scrCode = vId ? vacCodeByVacId.get(vId) || '' : '';
        const st = String(scr.screening_status || '').trim().toUpperCase();
        if (st === 'REJECTED' || !scr.id) continue;

        const targetScrStatus =
          deployedVacancyCode && scrCode === deployedVacancyCode
            ? 'DEPLOYED'
            : 'CLOSED_DEPLOYED';

        if (st !== targetScrStatus) {
          await db
            .from('applicants')
            .update({ screening_status: targetScrStatus })
            .eq('id', scr.id);
          scr.screening_status = targetScrStatus;
        }
      }
    }
    // TAHAP 3: Lulus Samapta / Talent Pool READY / RESERVED
    else if (
      !isRejectedGlobally &&
      (samaptaEval.isPassed ||
        currentCandStatus === 'AKTIF' ||
        ['READY', 'RESERVED'].includes(currentReadiness) ||
        reservations.some((r) =>
          ['RESERVED', 'INTERVIEW_CLIENT'].includes(
            String(r.status || '').toUpperCase()
          )
        ))
    ) {
      resolvedStage = 3;
      if (currentCandStatus !== 'AKTIF') {
        candPatch.status = 'AKTIF';
      }
      const hasReservation = reservations.some((r) =>
        ['RESERVED', 'INTERVIEW_CLIENT'].includes(
          String(r.status || '').toUpperCase()
        )
      );
      const targetReadiness = hasReservation ? 'RESERVED' : 'READY';
      if (!['READY', 'RESERVED', 'DEPLOYED'].includes(currentReadiness)) {
        candPatch.readiness_status = targetReadiness;
      }

      for (const app of applications) {
        const st = String(app.status || '').trim().toUpperCase();
        if (st !== 'PROMOTED' && st !== 'REJECTED' && app.id) {
          await db
            .from('candidate_applications')
            .update({ status: 'PROMOTED' })
            .eq('id', app.id);
          app.status = 'PROMOTED';
        }
      }

      for (const scr of screeningRows) {
        const st = String(scr.screening_status || '').trim().toUpperCase();
        if (st !== 'PROMOTED' && st !== 'REJECTED' && scr.id) {
          await db
            .from('applicants')
            .update({ screening_status: 'PROMOTED' })
            .eq('id', scr.id);
          scr.screening_status = 'PROMOTED';
        }
      }
    }
    // TAHAP 2: Sudah Selesai Psikotes / Cek Fisik / Terdaftar Samapta
    else if (
      !isRejectedGlobally &&
      (hasCompletedPsychotest || hasPassedBodyCheck || samaptaEval.hasAny)
    ) {
      resolvedStage = 2;
      if (currentCandStatus === 'SCREENING' || !currentCandStatus) {
        candPatch.status = 'VERIFIED';
      }

      for (const app of applications) {
        const st = String(app.status || '').trim().toUpperCase();
        if ((st === '' || st === 'APPLIED' || st === 'SCREENING') && app.id) {
          await db
            .from('candidate_applications')
            .update({ status: 'VERIFIED' })
            .eq('id', app.id);
          app.status = 'VERIFIED';
        }
      }

      for (const scr of screeningRows) {
        const st = String(scr.screening_status || '').trim().toUpperCase();
        if ((st === '' || st === 'APPLIED' || st === 'SCREENING') && scr.id) {
          await db
            .from('applicants')
            .update({ screening_status: 'DOCUMENT_VERIFIED' })
            .eq('id', scr.id);
          scr.screening_status = 'DOCUMENT_VERIFIED';
        }
      }
    } else {
      resolvedStage = 1;
      if (!candRec.status) candPatch.status = 'SCREENING';
      if (!candRec.readiness_status) candPatch.readiness_status = 'SCREENING';
    }

    if (Object.keys(candPatch).length > 0) {
      await db.from('candidates').update(candPatch).eq('id', candId);
      candRec = { ...candRec, ...candPatch };
    }
  }

  return {
    candidate: candRec,
    applications,
    screeningRows,
    reservations,
    placements: primaryPlacement ? [primaryPlacement] : [],
    pkwtContracts: primaryPkwt ? [primaryPkwt] : [],
    deployedVacancyCode,
    activePlacementSummaryText: hasActiveDeployment ? activePlacementSummaryText : null,
    psychotests: completedPsychotests,
    latestBodyCheck,
    latestSamapta: samaptas[0] || null,
    samaptaEval,
    resolvedStage,
  };
}

async function handleRequest(params: {
  email?: string;
  candidateId?: string;
  syncAll?: boolean;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, status: 401, message: 'Unauthorized' };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const db =
    supabaseUrl && serviceRoleKey
      ? createAdminClient(supabaseUrl, serviceRoleKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : supabase;

  if (params.syncAll) {
    const { data: allCandidates, error } = await db
      .from('candidates')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return { ok: false, status: 500, message: error.message };
    }

    const summary: Array<Record<string, unknown>> = [];
    for (const row of allCandidates || []) {
      const synced = await syncSingleCandidate(
        db,
        row as Record<string, unknown>
      );
      summary.push({
        id: row.id,
        nip: row.nip,
        full_name: row.full_name,
        email: row.email,
        status: synced.candidate?.status,
        readiness_status: synced.candidate?.readiness_status,
        resolvedStage: synced.resolvedStage,
        deployedVacancyCode: synced.deployedVacancyCode,
        activePlacement: synced.activePlacementSummaryText,
      });
    }

    return {
      ok: true,
      status: 200,
      totalAudited: summary.length,
      summary,
    };
  }

  const result = await syncSingleCandidate(
    db,
    null,
    params.email || user.email || undefined,
    params.candidateId
  );

  return {
    ok: true,
    status: 200,
    ...result,
  };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const email = url.searchParams.get('email') || undefined;
    const candidateId = url.searchParams.get('candidateId') || undefined;
    const syncAll = url.searchParams.get('syncAll') === 'true';
    const result = await handleRequest({ email, candidateId, syncAll });
    return NextResponse.json(result, { status: result.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Sync error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = body?.email ? String(body.email) : undefined;
    const candidateId = body?.candidateId ? String(body.candidateId) : undefined;
    const syncAll = Boolean(body?.syncAll);
    const result = await handleRequest({ email, candidateId, syncAll });
    return NextResponse.json(result, { status: result.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Sync error' },
      { status: 500 }
    );
  }
}
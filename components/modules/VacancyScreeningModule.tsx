'use client';
import { triggerSelectionStatusEmail } from '@/lib/notifySelectionClient';
import BodyCheckStakesBadge from '@/components/BodyCheckStakesBadge';
import PsychotestBadge from '@/components/PsychotestBadge';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Plus, UserPlus, CheckCircle2, XCircle, Search, FileSpreadsheet, Filter, ArrowUpRight, X } from 'lucide-react';
import type { Applicant, Branch, JobVacancy, Position } from '@/types/database.types';

export default function VacancyScreeningModule({
  userRole = 'SUPER_ADMIN',
  userBranchId = null, onNavigateToModule }: { userRole?: string;
  userBranchId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void } = {}) {
  const supabase = createClient();
  const [vacancies, setVacancies] = useState<JobVacancy[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [screeningSearch, setScreeningSearch] = useState('');
  const [screeningStatusFilter, setScreeningStatusFilter] = useState('ALL');

  // Form Lowongan Baru
  const [salaryRange, setSalaryRange] = useState('Rp 4.800.000 - Rp 5.500.000');

  function readSamaptaLocalCache(): Record<string, any> {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem('rwms_samapta_scores_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function evaluateSamaptaOutcome(
    cand: any,
    assessmentRow: any,
    localEntry: any
  ): { isPassed: boolean; isFailed: boolean; statusLabel: string; nkj: number | null } {
    const rawStatus = String(
      cand?.samapta_status ||
        cand?.samapta_grade ||
        assessmentRow?.status_kelulusan ||
        localEntry?.samapta_status ||
        ''
    )
      .trim()
      .toUpperCase();

    const nkjCandidates = [
      cand?.samapta_nkj,
      localEntry?.samapta_nkj,
      assessmentRow?.nilai_akhir_nkj,
      cand?.samapta_score,
    ]
      .filter((v) => v !== null && v !== undefined && v !== '')
      .map((v) => Number(v))
      .filter((n) => Number.isFinite(n));

    const positiveNkj = nkjCandidates.find((n) => n > 0);
    const nkjVal = positiveNkj !== undefined ? positiveNkj : null;

    const isFailed =
      rawStatus.startsWith('TIDAK LULUS') ||
      rawStatus.startsWith('TIDAK MEMENUHI') ||
      rawStatus === 'TMS';

    const isPassed =
      !isFailed &&
      (rawStatus.startsWith('LULUS') ||
        rawStatus.startsWith('MEMENUHI') ||
        rawStatus === 'MS');

    const statusLabel =
      cand?.samapta_status ||
      cand?.samapta_grade ||
      assessmentRow?.status_kelulusan ||
      localEntry?.samapta_status ||
      '';

    return {
      isPassed,
      isFailed,
      statusLabel: String(statusLabel || '').trim(),
      nkj: Number.isFinite(nkjVal) ? nkjVal : null,
    };
  }

  async function loadAll() {
    setLoading(true);
    const [vRes, aRes, bRes, pRes, cRes, appRes, samRes] = await Promise.all([
      supabase.from('job_vacancies').select('*, branches(name, city), provinces(name), positions(title, category), client_users(user_code, user_name), client_sites(site_name), job_orders(job_order_code)').order('created_at', { ascending: false }),
      supabase.from('applicants').select('*, branches(name), positions(title)').order('created_at', { ascending: false }),
      supabase.from('branches').select('*').match(userBranchId ? { id: userBranchId } : {}).eq('is_active', true),
      supabase.from('positions').select('*').eq('is_active', true),
      supabase.from('candidates').select('*').match(userBranchId ? { branch_id: userBranchId } : {}).order('created_at', { ascending: false }),
      supabase.from('candidate_applications').select('*').order('created_at', { ascending: false }),
      supabase.from('samapta_assessments').select('*').order('created_at', { ascending: false }),
    ]);

    const vList = (vRes.data as any[]) ?? [];
    const rawLegacyApplicants = (aRes.data as any[]) ?? [];
    const bList = (bRes.data as any[]) ?? [];
    const pList = (pRes.data as any[]) ?? [];
    const cList = (cRes.data as any[]) ?? [];
    const caList = (appRes.data as any[]) ?? [];
    const samList = (!samRes.error && Array.isArray(samRes.data) ? samRes.data : []) as any[];
    const localSamaptaMap = readSamaptaLocalCache();

    const samByCandId = new Map<string, any>();
    samList.forEach((s) => {
      const cid = String(s?.candidate_id || '').trim();
      if (cid && !samByCandId.has(cid)) {
        samByCandId.set(cid, s);
      }
    });

    const candByNik = new Map<string, any>();
    const candByEmail = new Map<string, any>();
    const candByName = new Map<string, any>();
    cList.forEach((c) => {
      const cNik = String(c?.nik || c?.ktp_number || '').trim();
      const cEmail = String(c?.email || '').trim().toLowerCase();
      const cName = String(c?.full_name || '').trim().toUpperCase();
      if (cNik) candByNik.set(cNik, c);
      if (cEmail) candByEmail.set(cEmail, c);
      if (cName) candByName.set(cName, c);
    });

    let autoPromotedCount = 0;

    // 1. Sinkronisasi serentak seluruh kandidat di tabel candidates yang sudah LULUS Samapta
    for (const c of cList) {
      const cId = String(c.id || '').trim();
      const cEmail = String(c.email || '').trim().toLowerCase();
      const samOutcome = evaluateSamaptaOutcome(
        c,
        samByCandId.get(cId),
        localSamaptaMap[cId]
      );
      c._samaptaOutcome = samOutcome;

      if (!samOutcome.isPassed) continue;

      const statusUpper = String(c.status || '').trim().toUpperCase();
      if (statusUpper === 'REJECTED') continue;

      const relatedApps = caList.filter(
        (app) =>
          (cId && String(app.candidate_id || '').trim() === cId) ||
          (cEmail && String(app.applicant_email || app.email || '').trim().toLowerCase() === cEmail)
      );

      const hasUnpromotedApp = relatedApps.some(
        (app) => String(app.status || '').trim().toUpperCase() !== 'PROMOTED'
      );

      const needsScoreBackfill =
        samOutcome.nkj !== null &&
        samOutcome.nkj > 0 &&
        Number(c.samapta_score || 0) <= 0;

      if (needsScoreBackfill) {
        await supabase
          .from('candidates')
          .update({
            samapta_score: samOutcome.nkj,
            samapta_grade: samOutcome.statusLabel || 'LULUS (MEMENUHI SYARAT)',
          })
          .eq('id', cId);
        c.samapta_score = samOutcome.nkj;
        c.samapta_grade = samOutcome.statusLabel || 'LULUS (MEMENUHI SYARAT)';
      }

      if (statusUpper !== 'AKTIF' || hasUnpromotedApp) {
        const curReadiness = String(c.readiness_status || '').trim().toUpperCase();
        const nextReadiness = ['RESERVED', 'DEPLOYED'].includes(curReadiness)
          ? curReadiness
          : 'READY';

        await supabase
          .from('candidates')
          .update({
            status: 'AKTIF',
            readiness_status: nextReadiness,
            ...(samOutcome.nkj !== null && samOutcome.nkj > 0
              ? {
                  samapta_score: samOutcome.nkj,
                  samapta_grade: samOutcome.statusLabel || 'LULUS (MEMENUHI SYARAT)',
                }
              : {}),
          })
          .eq('id', cId);

        c.status = 'AKTIF';
        c.readiness_status = nextReadiness;

        if (cId) {
          await supabase
            .from('candidate_applications')
            .update({ status: 'PROMOTED' })
            .eq('candidate_id', cId);
        }
        if (cEmail) {
          await supabase
            .from('candidate_applications')
            .update({ status: 'PROMOTED' })
            .ilike('applicant_email', cEmail);
        }

        relatedApps.forEach((app) => {
          app.status = 'PROMOTED';
        });

        autoPromotedCount += 1;
      }
    }

    // 2. Sinkronisasi legacy applicants yang sudah LULUS Samapta
    const legacyApplicants: any[] = [];
    for (const item of rawLegacyApplicants) {
      const lNik = String(item.nik || '').trim();
      const lEmail = String(item.email || '').trim().toLowerCase();
      const lName = String(item.full_name || '').trim().toUpperCase();
      const matchedCand =
        (lNik && candByNik.get(lNik)) ||
        (lEmail && candByEmail.get(lEmail)) ||
        (lName && candByName.get(lName)) ||
        null;
      const mId = String(matchedCand?.id || '').trim();
      const samOutcome = evaluateSamaptaOutcome(
        matchedCand,
        mId ? samByCandId.get(mId) : null,
        mId ? localSamaptaMap[mId] : null
      );

      let nextScreeningStatus = String(item.screening_status || '').trim().toUpperCase() || 'APPLIED';
      if (samOutcome.isPassed && nextScreeningStatus !== 'PROMOTED' && nextScreeningStatus !== 'REJECTED') {
        await supabase
          .from('applicants')
          .update({ screening_status: 'PROMOTED' })
          .eq('id', item.id);
        nextScreeningStatus = 'PROMOTED';
        autoPromotedCount += 1;
      }

      legacyApplicants.push({
        ...item,
        _source: 'applicants',
        screening_status: nextScreeningStatus,
        samapta_passed: samOutcome.isPassed,
        samapta_failed: samOutcome.isFailed,
        samapta_status: samOutcome.statusLabel,
        samapta_nkj: samOutcome.nkj,
      });
    }

    const existingKeys = new Set<string>();
    legacyApplicants.forEach((item) => {
      if (item.nik) existingKeys.add(String(item.nik).trim());
      if (item.email) existingKeys.add(String(item.email).trim().toLowerCase());
    });

    const mergedFromCandidates: any[] = [];
    for (const c of cList) {
      const cId = String(c.id || '').trim();
      const cEmail = String(c.email || '').trim().toLowerCase();
      const cNik = String(c.nik || '').trim();

      if ((cNik && existingKeys.has(cNik)) || (cEmail && existingKeys.has(cEmail))) {
        continue;
      }

      const relatedApps = caList.filter(
        (app) =>
          (cId && String(app.candidate_id || '').trim() === cId) ||
          (cEmail && String(app.applicant_email || app.email || '').trim().toLowerCase() === cEmail)
      );

      const codeSet = new Set<string>();
      String(c.vacancy_code || '')
        .split(/[,;|]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
        .forEach((code) => codeSet.add(code));

      relatedApps.forEach((app) => {
        if (app.vacancy_code) {
          codeSet.add(String(app.vacancy_code).trim().toUpperCase());
        }
      });

      const samOutcome =
        c._samaptaOutcome ||
        evaluateSamaptaOutcome(c, samByCandId.get(cId), localSamaptaMap[cId]);

      const statusUpper = String(c.status || '').trim().toUpperCase();
      const isScreeningCandidate =
        relatedApps.length > 0 ||
        codeSet.size > 0 ||
        samOutcome.isPassed ||
        samOutcome.isFailed ||
        ['SCREENING', 'APPLIED', 'PASSED', 'REJECTED'].includes(statusUpper);

      if (!isScreeningCandidate) continue;

      const allCodes = Array.from(codeSet);
      const matchedVacancy = vList.find((v) =>
        allCodes.includes(String(v.code || '').trim().toUpperCase())
      );
      const matchedBranch =
        bList.find((b) => String(b.id) === String(c.branch_id)) ||
        matchedVacancy?.branches ||
        null;
      const matchedPosition =
        pList.find((p) => String(p.id) === String(c.position_id)) ||
        matchedVacancy?.positions ||
        null;

      const latestAppStatus = relatedApps[0]?.status
        ? String(relatedApps[0].status).trim().toUpperCase()
        : '';

      const resolvedStatus =
        statusUpper === 'AKTIF' || samOutcome.isPassed
          ? 'PROMOTED'
          : statusUpper || latestAppStatus || 'SCREENING';

      mergedFromCandidates.push({
        id: c.id,
        _source: 'candidates',
        full_name: c.full_name || '-',
        nik: c.nik || '-',
        phone: c.phone || c.whatsapp || c.email || '-',
        email: c.email || '',
        branch_id: c.branch_id || matchedVacancy?.branch_id || '',
        position_id: c.position_id || matchedVacancy?.position_id || '',
        branches: matchedBranch
          ? { name: matchedBranch.name || matchedBranch.branch_name || '-' }
          : { name: '-' },
        positions: matchedPosition
          ? { title: matchedPosition.title || matchedVacancy?.title || '-' }
          : { title: matchedVacancy?.title || 'Pelamar Portal' },
        vacancy_code: allCodes.join(', '),
        screening_status: resolvedStatus,
        samapta_passed: samOutcome.isPassed,
        samapta_failed: samOutcome.isFailed,
        samapta_status: samOutcome.statusLabel,
        samapta_nkj: samOutcome.nkj,
        created_at: c.created_at,
      });
    }

    if (autoPromotedCount > 0) {
      setMsg(
        `Integrasi Otomatis Samapta: ${autoPromotedCount} akun dengan hasil LULUS Samapta otomatis dipromosikan ke Talent Pool (PROMOTED / AKTIF).`
      );
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('rwms:data-updated'));
      }
    }

    setVacancies(vList);
    setApplicants([...legacyApplicants, ...mergedFromCandidates] as any);
    setBranches(bList);
    setPositions(pList);
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
    const onSamaptaOrDataUpdated = () => {
      loadAll();
    };
    window.addEventListener('rwms:samapta-updated', onSamaptaOrDataUpdated);
    window.addEventListener('rwms:data-updated', onSamaptaOrDataUpdated);
    return () => {
      window.removeEventListener('rwms:samapta-updated', onSamaptaOrDataUpdated);
      window.removeEventListener('rwms:data-updated', onSamaptaOrDataUpdated);
    };
  }, []);

  

  

  async function handleUpdateScreening(app: any, nextStatus: Applicant['screening_status']) {
    if (app._source === 'candidates') {
      const nextCandStatus = nextStatus === 'PROMOTED' ? 'AKTIF' : nextStatus;
      await supabase.from('candidates').update({ status: nextCandStatus }).eq('id', app.id);
      await supabase.from('candidate_applications').update({ status: nextStatus }).eq('candidate_id', app.id);
      if (app.email) {
        await supabase.from('candidate_applications').update({ status: nextStatus }).ilike('applicant_email', app.email);
      }
      const mailNote = await triggerSelectionStatusEmail({
        toEmail: app.email,
        fullName: app.full_name,
        nip: app.nip || app.candidate_code || null,
        statusCode: String(nextStatus || ''),
        vacancyCode: getScreeningVacancyCodes(app).join(', ') || null,
      });
      setMsg(`Status pelamar ${app.full_name} diperbarui menjadi ${nextStatus}.${mailNote}`);
      await loadAll();
      return;
    }
    await supabase.from('applicants').update({ screening_status: nextStatus }).eq('id', app.id);
    const appMailNote = await triggerSelectionStatusEmail({
      toEmail: app.email,
      fullName: app.full_name,
      statusCode: String(nextStatus || ''),
      vacancyCode: (app as any)?.vacancy_code || null,
    });
    setMsg(`Status pelamar ${app.full_name} diperbarui menjadi ${nextStatus}.${appMailNote}`);
    await loadAll();
  }

  async function handlePromoteToCandidate(app: any) {
    const samaptaInput = window.prompt(`Masukkan nilai akhir Tes Samapta untuk ${app.full_name} (0-100):`, '80');
    if (samaptaInput === null) return;
    const score = Number(samaptaInput) || 75;

    if (app._source === 'candidates') {
      const { error: updErr } = await supabase
        .from('candidates')
        .update({ status: 'AKTIF' })
        .eq('id', app.id);

      if (updErr) {
        setMsg(`Gagal mempromosikan ke Talent Pool: ${updErr.message}`);
        return;
      }

      await supabase.from('candidate_applications').update({ status: 'PROMOTED' }).eq('candidate_id', app.id);
      if (app.email) {
        await supabase.from('candidate_applications').update({ status: 'PROMOTED' }).ilike('applicant_email', app.email);
      }

      // Sinkronisasi dua arah: jika lowongan tertaut dengan Job Order, otomatis reservasi kandidat ke JO tersebut
      const appliedCodes = getScreeningVacancyCodes(app);
      const linkedVac = (vacancies as any[]).find(
        (v) => v?.job_order_id && appliedCodes.includes(String(v?.code || '').trim().toUpperCase())
      );
      if (linkedVac?.job_order_id) {
        const { data: existingResv } = await supabase
          .from('job_order_reservations')
          .select('id')
          .eq('job_order_id', linkedVac.job_order_id)
          .eq('candidate_id', app.id)
          .limit(1);

        if (!existingResv || existingResv.length === 0) {
          await supabase.from('job_order_reservations').insert({
            job_order_id: linkedVac.job_order_id,
            candidate_id: app.id,
            status: 'RESERVED',
            notes: `Auto-reservasi dari Screening Lowongan ${linkedVac.code} (Skor Samapta: ${score})`,
          });
          await supabase
            .from('candidates')
            .update({ readiness_status: 'RESERVED' })
            .eq('id', app.id);
        }
      }

      const promoteMailNote = await triggerSelectionStatusEmail({
        toEmail: app.email,
        fullName: app.full_name,
        nip: app.nip || app.candidate_code || null,
        statusCode: linkedVac?.job_order_id ? 'RESERVED' : 'PROMOTED',
        vacancyCode: appliedCodes.join(', ') || null,
        vacancyTitle: linkedVac?.title || null,
        samaptaScore: score,
      });
      setMsg(
        (linkedVac?.job_order_id
          ? `${app.full_name} resmi dipromosikan ke Talent Pool (Samapta: ${score}) & otomatis direservasi ke Job Order terkait!`
          : `${app.full_name} resmi dipromosikan menjadi tenaga kerja AKTIF di Talent Pool (Nilai Samapta: ${score}).`) +
          promoteMailNote
      );
      await loadAll();
      return;
    }

    const candCode = `CND-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

    const { error: candErr } = await supabase.from('candidates').insert({
      candidate_code: candCode,
      applicant_id: app.id,
      branch_id: app.branch_id,
      position_id: app.position_id,
      nik: app.nik,
      full_name: app.full_name,
      phone: app.phone,
      email: app.email,
      samapta_score: score,
      readiness_status: 'READY',
        vacancy_code: (app as any)?.vacancy_code || null,
    });

    if (candErr) {
      setMsg(`Gagal mempromosikan ke Talent Pool: ${candErr.message}`);
      return;
    }

    await supabase.from('applicants').update({ screening_status: 'PROMOTED' }).eq('id', app.id);
    const appPromoteMailNote = await triggerSelectionStatusEmail({
      toEmail: app.email,
      fullName: app.full_name,
      nip: candCode,
      statusCode: 'PROMOTED',
      vacancyCode: (app as any)?.vacancy_code || null,
      samaptaScore: score,
    });
    setMsg(`${app.full_name} resmi masuk Talent Pool sebagai kandidat READY (${candCode}).${appPromoteMailNote}`);
    await loadAll();
  }

  
  // SCREENING_VACANCY_START
  const [appVacancyById, setAppVacancyById] = useState<Record<string, string>>({});
  const [candVacancyByKey, setCandVacancyByKey] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const _sbClient = supabase;
        const [{ data: apps }, { data: cands }] = await Promise.all([
          _sbClient.from('candidate_applications').select('*'),
          _sbClient.from('candidates').select('*').match(userBranchId ? { branch_id: userBranchId } : {}),
        ]);

        const appMap: Record<string, string> = {};
        const keySets: Record<string, Set<string>> = {};
        const addCode = (key: string, raw: any) => {
          if (!key || !raw) return;
          if (!keySets[key]) keySets[key] = new Set<string>();
          String(raw)
            .split(/[,;|]+/)
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
            .forEach((c) => keySets[key].add(c));
        };

        (cands || []).forEach((c: any) => {
          const cId = String(c?.id || '').trim();
          const cEmail = String(c?.email || '').trim().toLowerCase();
          const cNik = String(c?.nik || '').trim();
          addCode(cId, c?.vacancy_code);
          addCode(cEmail, c?.vacancy_code);
          addCode(cNik, c?.vacancy_code);
        });

        (apps || []).forEach((a: any) => {
          const aId = String(a?.id || '').trim();
          const aCode = String(a?.vacancy_code || '').trim().toUpperCase();
          if (aId && aCode) appMap[aId] = aCode;
          addCode(String(a?.candidate_id || '').trim(), aCode);
          addCode(String(a?.applicant_email || a?.email || '').trim().toLowerCase(), aCode);
          addCode(String(a?.applicant_nik || a?.nik || '').trim(), aCode);
        });

        const finalizedMap: Record<string, string[]> = {};
        Object.keys(keySets).forEach((k) => {
          finalizedMap[k] = Array.from(keySets[k]);
        });

        if (active) {
          setAppVacancyById(appMap);
          setCandVacancyByKey(finalizedMap);
        }
      } catch {}
    })();
    return () => { active = false; };
  }, []);

  const getScreeningVacancyCodes = (row: any): string[] => {
    const set = new Set<string>();
    const directRaw =
      row?.vacancy_code ||
      row?.candidates?.vacancy_code ||
      row?.candidate?.vacancy_code ||
      appVacancyById[String(row?.id || '').trim()] ||
      '';
    String(directRaw)
      .split(/[,;|]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .forEach((c) => set.add(c));

    if (set.size === 0) {
      const cId = String(row?.candidate_id || row?.candidates?.id || row?.id || '').trim();
      const cEmail = String(row?.applicant_email || row?.email || row?.candidates?.email || '').trim().toLowerCase();
      const cNik = String(row?.applicant_nik || row?.nik || row?.candidates?.nik || '').trim();
      (candVacancyByKey[cId] || []).forEach((c) => set.add(c));
      (candVacancyByKey[cEmail] || []).forEach((c) => set.add(c));
      (candVacancyByKey[cNik] || []).forEach((c) => set.add(c));
    }
    return Array.from(set);
  };
  // SCREENING_VACANCY_END

  
  // SCREENING_SEARCH_FILTER_START
  const [selectedVacancyCodeFilter, setSelectedVacancyCodeFilter] = useState<string>('');

  const filteredApplicants = applicants.filter((a: any) => {
    const statusVal = String(a?.screening_status || '').trim().toUpperCase();
    if (screeningStatusFilter !== 'ALL' && statusVal !== screeningStatusFilter) {
      return false;
    }

    const rowVCodes = Array.from(
      new Set([
        ...(typeof getScreeningVacancyCodes === 'function' ? getScreeningVacancyCodes(a) : []),
        ...String(a?.vacancy_code || '')
          .split(/[,;|]+/)
          .map((s: string) => s.trim().toUpperCase())
          .filter(Boolean),
      ])
    );

    if (selectedVacancyCodeFilter && !rowVCodes.includes(selectedVacancyCodeFilter)) {
      return false;
    }

    const q = screeningSearch.trim().toLowerCase();
    if (!q) return true;
    const nameMatch = String(a?.full_name || '').toLowerCase().includes(q);
    const nikMatch = String(a?.nik || '').toLowerCase().includes(q);
    const vacMatch = rowVCodes.some((vCode) => vCode.toLowerCase().includes(q));
    return nameMatch || nikMatch || vacMatch;
  });
  // SCREENING_SEARCH_FILTER_END

  // SCREENING_EXPORT_CSV_START
  const handleExportScreeningCsv = () => {
    const rowsToExport = filteredApplicants || [];
    if (rowsToExport.length === 0) {
      window.alert('Tidak ada data pelamar pada tabel Screening yang ditampilkan untuk diekspor.');
      return;
    }

    const escapeCsvCell = (val: any, forceText = false) => {
      const str = String(val ?? '-').replace(/\r?\n/g, ' ').trim() || '-';
      if (forceText && str !== '-') {
        return `="${str.replace(/"/g, '""')}"`;
      }
      if (/[",;]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'No',
      'Nama Lengkap',
      'NIK KTP',
      'Posisi / Jabatan',
      'Cabang / Penempatan',
      'Kontak / No. HP',
      'Email',
      'Kode Lowongan',
      'Status Screening',
    ];

    const csvLines = [headers.join(',')];
    rowsToExport.forEach((a: any, idx: number) => {
      const vCodes = Array.from(
        new Set([
          ...(typeof getScreeningVacancyCodes === 'function' ? getScreeningVacancyCodes(a) : []),
          ...String(a?.vacancy_code || '')
            .split(/[,;|]+/)
            .map((s: string) => s.trim().toUpperCase())
            .filter(Boolean),
        ])
      ).join(', ') || '-';

      const rowCells = [
        String(idx + 1),
        escapeCsvCell(a?.full_name),
        escapeCsvCell(a?.nik, true),
        escapeCsvCell(a?.positions?.title),
        escapeCsvCell(a?.branches?.name),
        escapeCsvCell(a?.phone, true),
        escapeCsvCell(a?.email),
        escapeCsvCell(vCodes),
        escapeCsvCell(a?.screening_status),
      ];
      csvLines.push(rowCells.join(','));
    });

    const bom = '\uFEFF';
    const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const activeStatus =
      typeof screeningStatusFilter !== 'undefined' && screeningStatusFilter !== 'ALL'
        ? screeningStatusFilter
        : 'Semua';
    const todayStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `Screening_Pelamar_PT_BII_${activeStatus}_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };
  // SCREENING_EXPORT_CSV_END

  // VACANCIES_EXPORT_CSV_START
  const handleExportVacanciesCsv = () => {
    const rowsToExport = vacancies || [];
    if (rowsToExport.length === 0) {
      window.alert('Tidak ada data lowongan kerja untuk diekspor.');
      return;
    }

    const escapeCsvCell = (val: any, forceText = false) => {
      const str = String(val ?? '-').replace(/\r?\n/g, ' ').trim() || '-';
      if (forceText && str !== '-') {
        return `="${str.replace(/"/g, '""')}"`;
      }
      if (/[",;]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'No',
      'Kode Lowongan',
      'Judul Lowongan',
      'User / Klien',
      'Site Penempatan',
      'Cabang / Penempatan',
      'Kuota',
      'Jumlah Pelamar Masuk',
      'Status',
    ];

    const csvLines = [headers.join(',')];
    rowsToExport.forEach((v: any, idx: number) => {
      const vCode = String(v?.code || '').trim().toUpperCase();
      const matchedCount = (applicants || []).filter((a: any) => {
        const codes = Array.from(
          new Set([
            ...(typeof getScreeningVacancyCodes === 'function' ? getScreeningVacancyCodes(a) : []),
            ...String(a?.vacancy_code || '')
              .split(/[,;|]+/)
              .map((s: string) => s.trim().toUpperCase())
              .filter(Boolean),
          ])
        );
        return vCode && codes.includes(vCode);
      }).length;

      const rowCells = [
        String(idx + 1),
        escapeCsvCell(vCode, true),
        escapeCsvCell(v?.title),
        escapeCsvCell(v?.client_users?.user_name || 'Stok Internal Cabang'),
        escapeCsvCell(v?.client_sites?.site_name || v?.site_name || '-'),
        escapeCsvCell(v?.branches?.name),
        String(v?.quota ?? 0),
        String(matchedCount),
        escapeCsvCell(v?.status),
      ];
      csvLines.push(rowCells.join(','));
    });

    const bom = '\uFEFF';
    const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const todayStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `Monitoring_Lowongan_PT_BII_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };
  // VACANCIES_EXPORT_CSV_END

  // QUOTA_APPLICANTS_START
  const getVacancyApplicantCount = (vacancyCode: any): number => {
    const targetCode = String(vacancyCode || '').trim().toUpperCase();
    if (!targetCode) return 0;

    const matchedKeys = new Set<string>();
    (applicants || []).forEach((a: any) => {
      const codes = Array.from(
        new Set([
          ...(typeof getScreeningVacancyCodes === 'function' ? getScreeningVacancyCodes(a) : []),
          ...String(a?.vacancy_code || '')
            .split(/[,;|]+/)
            .map((s: string) => s.trim().toUpperCase())
            .filter(Boolean),
        ])
      );
      if (codes.includes(targetCode)) {
        const uniqueKey = String(a?.id || a?.nik || a?.email || a?.full_name || '').trim().toLowerCase();
        if (uniqueKey) matchedKeys.add(uniqueKey);
      }
    });

    return matchedKeys.size;
  };
  // QUOTA_APPLICANTS_END

  // QUOTA_PROGRESS_BAR_START
  const getVacancyQuotaMetrics = (vacancyCode: any, quotaRaw: any) => {
    const matched = typeof getVacancyApplicantCount === 'function'
      ? getVacancyApplicantCount(vacancyCode)
      : 0;
    const quotaNum = Math.max(0, Number(quotaRaw) || 0);
    const rawPct = quotaNum > 0 ? Math.round((matched / quotaNum) * 100) : (matched > 0 ? 100 : 0);
    const barPct = Math.min(100, Math.max(0, rawPct));
    const barColor =
      rawPct >= 100
        ? 'bg-rose-600'
        : rawPct >= 60
        ? 'bg-amber-500'
        : 'bg-emerald-600';
    const textColor =
      rawPct >= 100
        ? 'text-rose-700'
        : rawPct >= 60
        ? 'text-amber-700'
        : 'text-emerald-700';

    return { matched, quotaNum, rawPct, barPct, barColor, textColor };
  };
  // QUOTA_PROGRESS_BAR_END

  // SUMMARY_CARDS_START
  const screeningSummary = (() => {
    const vList = Array.isArray(vacancies) ? vacancies : [];
    const aList = Array.isArray(applicants) ? applicants : [];

    const totalQuota = vList.reduce((acc: number, v: any) => acc + Math.max(0, Number(v?.quota) || 0), 0);
    const openVacanciesCount = vList.filter(
      (v: any) => String(v?.status || '').trim().toUpperCase() === 'OPEN'
    ).length;

    const uniqueApplicantKeys = new Set<string>();
    aList.forEach((a: any) => {
      const key = String(a?.id || a?.nik || a?.email || a?.full_name || '').trim().toLowerCase();
      if (key) uniqueApplicantKeys.add(key);
    });
    const totalApplicants = uniqueApplicantKeys.size;

    const remainingQuota = Math.max(0, totalQuota - totalApplicants);
    const overallFillPct =
      totalQuota > 0 ? Math.round((totalApplicants / totalQuota) * 100) : (totalApplicants > 0 ? 100 : 0);

    return {
      totalVacancies: vList.length,
      openVacanciesCount,
      totalQuota,
      totalApplicants,
      remainingQuota,
      overallFillPct,
    };
  })();
  // SUMMARY_CARDS_END

  return (
    <div className="space-y-6">
      <div data-screening-summary="1" className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Kuota Lowongan</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{screeningSummary.totalQuota}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            Dari {screeningSummary.totalVacancies} lowongan ({screeningSummary.openVacanciesCount} OPEN)
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Pelamar Masuk</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{screeningSummary.totalApplicants}</div>
          <div className="mt-1 text-[11px] text-slate-500">Terdata pada tabel screening</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Sisa Kuota Tersedia</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{screeningSummary.remainingQuota}</div>
          <div className="mt-1 text-[11px] text-slate-500">Selisih kuota dan pelamar masuk</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Kuota Terisi</span>
            <span className="text-xs font-bold text-[#3B261D]">{screeningSummary.overallFillPct}%</span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, screeningSummary.overallFillPct))}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            {screeningSummary.totalApplicants} dari {screeningSummary.totalQuota} kuota
          </div>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          {msg}
        </div>
      )}

      {/* Panel Monitoring & Filter Klik Daftar Lowongan Kerja (Read-Only dari Job Order & Database User) */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#3B261D]">
              Panel Monitoring &amp; Filter Lowongan Kerja ({vacancies.length})
            </h3>
            <p className="text-xs text-slate-500">
              Terpusat dari modul <strong>Job Order, Reservasi &amp; Lowongan</strong>. Klik baris lowongan untuk menyaring pelamar di bawah.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedVacancyCodeFilter && (
              <button
                type="button"
                onClick={() => setSelectedVacancyCodeFilter('')}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <X className="h-3.5 w-3.5" />
                Reset Filter ({selectedVacancyCodeFilter})
              </button>
            )}
            {onNavigateToModule && (
              <button
                type="button"
                onClick={() => onNavigateToModule('job-orders')}
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B261D] px-3 py-1.5 text-xs font-bold text-[#E2A97E] hover:bg-[#523629]"
              >
                Kelola / Buat Lowongan di Job Order
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              data-btn="vacancies-export-csv"
              onClick={handleExportVacanciesCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export CSV / Excel
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Kode Lowongan</th>
                <th className="px-3 py-2.5">Judul Lowongan</th>
                <th className="px-3 py-2.5">User (Klien) &amp; Site</th>
                <th className="px-3 py-2.5">Cabang</th>
                <th className="px-3 py-2.5">Kuota &amp; Pelamar Masuk</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Filter Pelamar</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {vacancies.map((v: any) => {
                const vCode = String(v?.code || '').trim().toUpperCase();
                const isSelected = selectedVacancyCodeFilter === vCode;
                const m = getVacancyQuotaMetrics(vCode, v.quota);

                return (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedVacancyCodeFilter(isSelected ? '' : vCode)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? 'bg-[#FDF7F4] ring-1 ring-inset ring-[#B87A68]/50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-extrabold text-[#3B261D]">{vCode}</div>
                      {v?.job_orders?.job_order_code && (
                        <div className="font-mono text-[11px] font-semibold text-slate-500">
                          {v.job_orders.job_order_code}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{v.title}</div>
                      {v.positions?.title && (
                        <div className="text-[11px] text-slate-500">{v.positions.title}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {v?.client_users?.user_name ? (
                        <>
                          <div className="font-semibold text-slate-900">
                            {v.client_users.user_code ? `[${v.client_users.user_code}] ` : ''}
                            {v.client_users.user_name}
                          </div>
                          <div className="text-[11px] font-medium text-[#B87A68]">
                            Site: {v.client_sites?.site_name || v.site_name || '-'}
                          </div>
                        </>
                      ) : (
                        <span className="inline-flex rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Kebutuhan Stok Internal Cabang
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700"><div className="font-medium text-slate-800">{v.branches?.name || '-'}</div>{v?.provinces?.name && (<div className="text-[11px] text-slate-500">{v.provinces.name}</div>)}</td>
                    <td className="min-w-[140px] px-3 py-2.5">
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-slate-900">{m.quotaNum}</span>
                          <span className={`text-[11px] font-bold ${m.textColor}`}>{m.rawPct}%</span>
                        </div>
                        <div data-quota-bar="1" className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full transition-all ${m.barColor}`}
                            style={{ width: `${m.barPct}%` }}
                          />
                        </div>
                        <div data-quota-applicants="1" className="text-[11px] font-medium text-slate-600">
                          {m.matched} / {m.quotaNum} Pelamar Masuk
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded px-2 py-0.5 font-semibold ${
                          v.status === 'OPEN'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedVacancyCodeFilter(isSelected ? '' : vCode);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          isSelected
                            ? 'bg-[#3B261D] text-[#E2A97E]'
                            : 'border border-slate-300 bg-white text-slate-700 hover:border-[#B87A68] hover:text-[#3B261D]'
                        }`}
                      >
                        <Filter className="h-3 w-3" />
                        {isSelected ? 'Difilter ✓' : 'Filter Pelamar'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pipeline Screening Pelamar */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Screening Pelamar &amp; Hasil Samapta ({filteredApplicants.length}
              {(screeningSearch.trim() || screeningStatusFilter !== 'ALL' || selectedVacancyCodeFilter)
                ? ` dari ${applicants.length}`
                : ''})
            </h3>
            {selectedVacancyCodeFilter && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B87A68]/40 bg-[#FDF7F4] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#3B261D]">
                Lowongan: {selectedVacancyCodeFilter}
                <button
                  type="button"
                  onClick={() => setSelectedVacancyCodeFilter('')}
                  className="rounded-full p-0.5 hover:bg-[#B87A68]/20"
                  title="Hapus Filter Lowongan"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-btn="screening-export-csv"
              onClick={handleExportScreeningCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export CSV / Excel
            </button>
            <select
              value={screeningStatusFilter}
              onChange={(e) => setScreeningStatusFilter(e.target.value)}
              aria-label="Filter Status Screening"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="ALL">Semua Status</option>
              <option value="SCREENING">SCREENING</option>
              <option value="APPLIED">APPLIED</option>
              <option value="PASSED">PASSED</option>
              <option value="PROMOTED">PROMOTED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={screeningSearch}
                onChange={(e) => setScreeningSearch(e.target.value)}
                placeholder="Cari Nama / NIK / Kode Lowongan..."
                className="w-64 rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#B87A68] focus:outline-none"
              />
            </div>
          </div>
        </div>
        {loading ? (
          <p className="text-xs text-slate-500">Memuat data pelamar...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">Nama &amp; NIK</th>
                  <th className="px-3 py-2">Cabang / Posisi</th>
                  <th className="px-3 py-2">Kontak</th>
                  <th data-col="lowongan" className="px-4 py-3">Lowongan &amp; Tujuan</th>
                  <th className="px-3 py-2">Status Screening</th>
                  <th className="px-3 py-2">Tindakan HR</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredApplicants.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-xs text-slate-500">
                      {(screeningSearch.trim() || screeningStatusFilter !== 'ALL' || selectedVacancyCodeFilter)
                        ? 'Tidak ada pelamar yang sesuai dengan filter pencarian.'
                        : 'Belum ada data pelamar.'}
                    </td>
                  </tr>
                )}
                {filteredApplicants.map((a) => {
                  const codes = getScreeningVacancyCodes(a);
                  const matchedVacObj = (vacancies as any[]).find((v) =>
                    codes.includes(String(v?.code || '').trim().toUpperCase())
                  );

                  return (
                    <tr key={a.id}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{a.full_name}</div>
                        <div className="font-mono text-[11px] text-slate-500">NIK: {a.nik}</div>
                        <div className="mt-1">
                          <PsychotestBadge
                            candidateId={a.id}
                            nik={a.nik}
                            email={a.email}
                            fullName={a.full_name}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div>{a.positions?.title}</div>
                        <div className="text-[11px] text-slate-500">{a.branches?.name}</div>
                      </td>
                      <td className="px-3 py-2.5">{a.phone}</td>
                      <td data-col="lowongan" className="px-4 py-3">
                        {codes.length > 0 ? (
                          <div className="space-y-1">
                            <div className="inline-flex flex-nowrap items-center gap-1 whitespace-nowrap">
                              {codes.map((vCode) => (
                                <span
                                  key={vCode}
                                  className="rounded-md border border-[#B87A68]/35 bg-[#FDF7F4] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#3B261D]"
                                >
                                  {vCode}
                                </span>
                              ))}
                            </div>
                            {matchedVacObj && (
                              <div className="text-[11px] text-slate-500">
                                {matchedVacObj.client_users?.user_name
                                  ? `${matchedVacObj.client_users.user_name} • ${matchedVacObj.client_sites?.site_name || matchedVacObj.site_name || '-'}`
                                  : 'Kebutuhan Stok Internal Cabang'}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-stone-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold">
                          {a.screening_status}
                        </span>
                      </td>
                      <td className="flex flex-wrap items-center gap-1.5 px-3 py-2.5">
                        {(a as any).samapta_passed ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            <span>
                              Lulus Samapta{(a as any).samapta_nkj != null ? ` (NKJ ${(a as any).samapta_nkj})` : ''} • Otomatis Promosi Talent Pool
                            </span>
                          </span>
                        ) : (a as any).samapta_failed ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-800">
                            <XCircle className="h-3.5 w-3.5 text-red-600" />
                            <span>
                              Tidak Lulus Samapta{(a as any).samapta_nkj != null ? ` (NKJ ${(a as any).samapta_nkj})` : ''}
                            </span>
                          </span>
                        ) : a.screening_status === 'PROMOTED' ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Terdaftar di Talent Pool</span>
                          </span>
                        ) : null}

                        {a.screening_status !== 'PROMOTED' &&
                          a.screening_status !== 'REJECTED' &&
                          !(a as any).samapta_passed && (
                            <>
                              <button
                                onClick={() => handleUpdateScreening(a, 'PASSED')}
                                className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 font-medium text-blue-700 hover:bg-blue-100"
                              >
                                <CheckCircle2 className="h-3 w-3" /> Lulus Samapta
                              </button>
                              <button
                                onClick={() => handlePromoteToCandidate(a)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-medium text-white hover:bg-emerald-500"
                              >
                                <UserPlus className="h-3 w-3" /> Promosi ke Talent Pool
                              </button>
                              <button
                                onClick={() => handleUpdateScreening(a, 'REJECTED')}
                                className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-1 font-medium text-red-700 hover:bg-red-100"
                              >
                                <XCircle className="h-3 w-3" /> Tolak
                              </button>
                            </>
                          )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

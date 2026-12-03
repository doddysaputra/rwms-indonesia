'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Plus, UserPlus, CheckCircle2, XCircle, Search, FileSpreadsheet } from 'lucide-react';
import type { Applicant, Branch, JobVacancy, Position } from '@/types/database.types';

export default function VacancyScreeningModule() {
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
  const [title, setTitle] = useState('');
  const [branchId, setBranchId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [quota, setQuota] = useState(10);
  const [salaryRange, setSalaryRange] = useState('Rp 4.800.000 - Rp 5.500.000');

  async function loadAll() {
    setLoading(true);
    const [vRes, aRes, bRes, pRes, cRes, appRes] = await Promise.all([
      supabase.from('job_vacancies').select('*, branches(name, city), positions(title, category), client_users(user_code, user_name), client_sites(site_name)').order('created_at', { ascending: false }),
      supabase.from('applicants').select('*, branches(name), positions(title)').order('created_at', { ascending: false }),
      supabase.from('branches').select('*').eq('is_active', true),
      supabase.from('positions').select('*').eq('is_active', true),
      supabase.from('candidates').select('*').order('created_at', { ascending: false }),
      supabase.from('candidate_applications').select('*').order('created_at', { ascending: false }),
    ]);

    const vList = (vRes.data as any[]) ?? [];
    const legacyApplicants = ((aRes.data as any[]) ?? []).map((item) => ({
      ...item,
      _source: 'applicants',
    }));
    const bList = (bRes.data as any[]) ?? [];
    const pList = (pRes.data as any[]) ?? [];
    const cList = (cRes.data as any[]) ?? [];
    const caList = (appRes.data as any[]) ?? [];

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

      const statusUpper = String(c.status || '').trim().toUpperCase();
      const isScreeningCandidate =
        relatedApps.length > 0 ||
        codeSet.size > 0 ||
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
        statusUpper === 'AKTIF'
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
        created_at: c.created_at,
      });
    }

    setVacancies(vList);
    setApplicants([...legacyApplicants, ...mergedFromCandidates] as any);
    setBranches(bList);
    setPositions(pList);
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateVacancy(e: React.FormEvent) {
    e.preventDefault();
    const code = `VAC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const { error } = await supabase.from('job_vacancies').insert({
      code,
      title: title.trim(),
      branch_id: branchId,
      position_id: positionId,
      quota: Number(quota),
      salary_range: salaryRange,
      status: 'OPEN',
    });
    if (error) {
      setMsg(`Gagal membuat lowongan: ${error.message}`);
    } else {
      setMsg(`Lowongan ${code} berhasil dipublikasikan.`);
      setTitle('');
      await loadAll();
    }
  }

  async function handleToggleVacancyStatus(v: JobVacancy) {
    const nextStatus = v.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    await supabase.from('job_vacancies').update({ status: nextStatus }).eq('id', v.id);
    await loadAll();
  }

  async function handleUpdateScreening(app: any, nextStatus: Applicant['screening_status']) {
    if (app._source === 'candidates') {
      const nextCandStatus = nextStatus === 'PROMOTED' ? 'AKTIF' : nextStatus;
      await supabase.from('candidates').update({ status: nextCandStatus }).eq('id', app.id);
      await supabase.from('candidate_applications').update({ status: nextStatus }).eq('candidate_id', app.id);
      if (app.email) {
        await supabase.from('candidate_applications').update({ status: nextStatus }).ilike('applicant_email', app.email);
      }
      setMsg(`Status pelamar ${app.full_name} diperbarui menjadi ${nextStatus}.`);
      await loadAll();
      return;
    }
    await supabase.from('applicants').update({ screening_status: nextStatus }).eq('id', app.id);
    setMsg(`Status pelamar ${app.full_name} diperbarui menjadi ${nextStatus}.`);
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

      setMsg(
        linkedVac?.job_order_id
          ? `${app.full_name} resmi dipromosikan ke Talent Pool (Samapta: ${score}) & otomatis direservasi ke Job Order terkait!`
          : `${app.full_name} resmi dipromosikan menjadi tenaga kerja AKTIF di Talent Pool (Nilai Samapta: ${score}).`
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
    });

    if (candErr) {
      setMsg(`Gagal mempromosikan ke Talent Pool: ${candErr.message}`);
      return;
    }

    await supabase.from('applicants').update({ screening_status: 'PROMOTED' }).eq('id', app.id);
    setMsg(`${app.full_name} resmi masuk Talent Pool sebagai kandidat READY (${candCode}).`);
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
          _sbClient.from('candidates').select('*'),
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
  const filteredApplicants = applicants.filter((a: any) => {
    const statusVal = String(a?.screening_status || '').trim().toUpperCase();
    if (screeningStatusFilter !== 'ALL' && statusVal !== screeningStatusFilter) {
      return false;
    }
    const q = screeningSearch.trim().toLowerCase();
    if (!q) return true;
    const nameMatch = String(a?.full_name || '').toLowerCase().includes(q);
    const nikMatch = String(a?.nik || '').toLowerCase().includes(q);
    const vCodes = [
      ...(typeof getScreeningVacancyCodes === 'function' ? getScreeningVacancyCodes(a) : []),
      ...String(a?.vacancy_code || '').split(/[,;|]+/).map((s: string) => s.trim()),
    ];
    const vacMatch = vCodes.some((vCode) => vCode.toLowerCase().includes(q));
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
      'Posisi / Jabatan',
      'Cabang / Penempatan',
      'Kota',
      'Kuota',
      'Jumlah Pelamar Masuk',
      'Rentang Gaji',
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
        escapeCsvCell(v?.positions?.title),
        escapeCsvCell(v?.branches?.name),
        escapeCsvCell(v?.branches?.city),
        String(v?.quota ?? 0),
        String(matchedCount),
        escapeCsvCell(v?.salary_range),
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
    link.setAttribute('download', `Daftar_Lowongan_Kerja_PT_BII_${todayStr}.csv`);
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
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
                    {msg}
        </div>
      )}

      {/* Buka Lowongan Baru */}
      <form onSubmit={handleCreateVacancy} className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Plus className="w-4 h-4 text-emerald-600" /> Publikasikan Lowongan Kerja Baru
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            required
            placeholder="Judul Lowongan (mis. Satpam Gada Pratama)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs lg:col-span-2"
          />
          <select
            required
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs"
          >
            <option value="">-- Pilih Cabang --</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            required
            value={positionId}
            onChange={(e) => setPositionId(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs"
          >
            <option value="">-- Pilih Posisi --</option>
            {positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              value={quota}
              onChange={(e) => setQuota(Number(e.target.value))}
              className="w-20 border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
              title="Kuota"
            />
            <button
              type="submit"
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg px-3 py-2 text-xs"
            >
              Simpan
            </button>
          </div>
        </div>
      </form>

      {/* Daftar Lowongan */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">
            Daftar Lowongan Kerja ({vacancies.length})
          </h3>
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
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">Kode</th>
                <th className="py-2 px-3">Judul Lowongan</th>
                <th className="py-2 px-3">Cabang</th>
                <th className="py-2 px-3">Kuota</th>
              <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {vacancies.map((v) => (
                <tr key={v.id}>
                  <td className="py-2 px-3 font-mono">{v.code}</td>
                  <td className="py-2 px-3 font-semibold">{v.title}</td>
                  <td className="py-2 px-3"><div className="font-medium text-slate-800">{v.branches?.name}</div>{(v as any)?.client_users?.user_name && (<div className="text-[11px] text-[#B87A68] font-semibold">{(v as any).client_users.user_name} • {(v as any).client_sites?.site_name || (v as any).site_name || '-'}</div>)}</td>
                  <td className="py-2.5 px-3 min-w-[140px]">
                    {(() => {
                      const m = getVacancyQuotaMetrics((v as any)?.code, v.quota);
                      return (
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
                      );
                    })()}
                  </td>
                <td className="py-2 px-3">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        v.status === 'OPEN' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {v.status}
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <button
                      onClick={() => handleToggleVacancyStatus(v)}
                      className="text-blue-600 hover:underline font-medium"
                    >
                      {v.status === 'OPEN' ? 'Tutup Lowongan' : 'Buka Kembali'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pipeline Screening Pelamar */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">
              Screening Pelamar &amp; Hasil Samapta ({filteredApplicants.length}{(screeningSearch.trim() || screeningStatusFilter !== 'ALL') ? ` dari ${applicants.length}` : ''})
            </h3>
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
              <thead className="bg-slate-50 border-b text-slate-600">
                <tr>
                  <th className="py-2 px-3">Nama &amp; NIK</th>
                  <th className="py-2 px-3">Cabang / Posisi</th>
                  <th className="py-2 px-3">Kontak</th>
                  <th data-col="lowongan" className="px-4 py-3">Lowongan</th>
              <th className="py-2 px-3">Status Screening</th>
                  <th className="py-2 px-3">Tindakan HR</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredApplicants.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 px-3 text-center text-xs text-slate-500">
                      {(screeningSearch.trim() || screeningStatusFilter !== 'ALL') ? 'Tidak ada pelamar yang sesuai dengan filter pencarian.' : 'Belum ada data pelamar.'}
                    </td>
                  </tr>
                )}
                {filteredApplicants.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{a.full_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">NIK: {a.nik}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div>{a.positions?.title}</div>
                      <div className="text-[11px] text-slate-500">{a.branches?.name}</div>
                    </td>
                    <td className="py-2.5 px-3">{a.phone}</td>
                    <td data-col="lowongan" className="whitespace-nowrap px-4 py-3">
                  {getScreeningVacancyCodes(a).length > 0 ? (
                    <div className="inline-flex flex-nowrap items-center gap-1 whitespace-nowrap">
                      {getScreeningVacancyCodes(a).map((vCode) => (
                        <span
                          key={vCode}
                          className="rounded-md border border-[#B87A68]/35 bg-[#FDF7F4] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#3B261D]"
                        >
                          {vCode}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-stone-400">-</span>
                  )}
                </td>
                <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{a.screening_status}</span>
                    </td>
                    <td className="py-2.5 px-3 flex flex-wrap gap-1.5">
                      {a.screening_status !== 'PROMOTED' && a.screening_status !== 'REJECTED' && (
                        <>
                          <button
                            onClick={() => handleUpdateScreening(a, 'PASSED')}
                            className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 hover:bg-blue-100 px-2 py-1 rounded font-medium"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Lulus Samapta
                          </button>
                          <button
                            onClick={() => handlePromoteToCandidate(a)}
                            className="inline-flex items-center gap-1 bg-emerald-600 text-white hover:bg-emerald-500 px-2.5 py-1 rounded font-medium"
                          >
                            <UserPlus className="w-3 h-3" /> Promosi ke Talent Pool
                          </button>
                          <button
                            onClick={() => handleUpdateScreening(a, 'REJECTED')}
                            className="inline-flex items-center gap-1 bg-red-50 text-red-700 hover:bg-red-100 px-2 py-1 rounded font-medium"
                          >
                            <XCircle className="w-3 h-3" /> Tolak
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

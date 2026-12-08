'use client';
import ApplicantDocumentsViewer from '@/components/ApplicantDocumentsViewer';
import BodyCheckStakesBadge from '@/components/BodyCheckStakesBadge';
import PsychotestBadge from '@/components/PsychotestBadge';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import CandidateProfileForm, {
  CandidateFullRecord,
} from '@/components/modules/CandidateProfileForm';
import { formatTanggalIndonesia } from '@/components/ui/IndonesianDatePicker';
import { AlertCircle, Edit3, Plus, Search, User, X, FileSpreadsheet } from 'lucide-react';

interface TalentPoolModuleProps {
  userRole?: string | null;
  userBranchId?: string | null;
  focusedCandidateId?: string | null;
  onNavigateToModule?: (tabKey: string, candidateId?: string) => void;
}

export default function TalentPoolModule({
  userRole = 'RECRUITER',
  userBranchId = null,
  focusedCandidateId = null,
  onNavigateToModule,
}: TalentPoolModuleProps) {
  const supabase = createClient();

  const [candidates, setCandidates] = useState<CandidateFullRecord[]>([]);
  // VACANCY_CODES_STATE_START
  const [vacancyMapByCand, setVacancyMapByCand] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!Array.isArray(candidates) || candidates.length === 0) return;
    let active = true;
    (async () => {
      try {
        const { data: apps } = await supabase
          .from('candidate_applications')
          .select('candidate_id, applicant_email, vacancy_code');

        const map: Record<string, string[]> = {};
        for (const c of candidates as any[]) {
          const set = new Set<string>();
          String(c?.vacancy_code || '')
            .split(/[,;|]+/)
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
            .forEach((code) => set.add(code));

          const cId = String(c?.id || '').trim();
          const cEmail = String(c?.email || '').trim().toLowerCase();

          if (Array.isArray(apps)) {
            for (const app of apps) {
              const appCandId = String(app?.candidate_id || '').trim();
              const appEmail = String(app?.applicant_email || '').trim().toLowerCase();
              const appCode = String(app?.vacancy_code || '').trim().toUpperCase();
              if (!appCode) continue;
              if ((cId && appCandId === cId) || (cEmail && appEmail === cEmail)) {
                set.add(appCode);
              }
            }
          }
          map[cId] = Array.from(set);
        }
        if (active) setVacancyMapByCand(map);
      } catch {}
    })();
    return () => { active = false; };
  }, [candidates]);
  // VACANCY_CODES_STATE_END
  // VACANCY_DROPDOWN_STATE_START
  const [vacancyFilter, setVacancyFilter] = useState<string>('ALL');
  const [vacancyTitleMap, setVacancyTitleMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: vacs } = await supabase
          .from('job_vacancies')
          .select('code, title');
        if (active && Array.isArray(vacs)) {
          const tMap: Record<string, string> = {};
          vacs.forEach((v: any) => {
            const c = String(v?.code || '').trim().toUpperCase();
            const t = String(v?.title || '').trim();
            if (c && t) tMap[c] = t;
          });
          setVacancyTitleMap(tMap);
        }
      } catch {}
    })();
    return () => { active = false; };
  }, []);

  const allVacancyFilterOptions = (() => {
    const codeSet = new Set<string>(Object.keys(vacancyTitleMap));
    Object.values(vacancyMapByCand).forEach((arr) => {
      (arr || []).forEach((c) => {
        if (c) codeSet.add(String(c).trim().toUpperCase());
      });
    });
    (candidates as any[]).forEach((c) => {
      String(c?.vacancy_code || '')
        .split(/[,;|]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
        .forEach((codeItem) => codeSet.add(codeItem));
    });
    return Array.from(codeSet).sort((a, b) => a.localeCompare(b));
  })();
  // VACANCY_DROPDOWN_STATE_END
  // LICENSE_RADAR_START
  const [licenseFilter, setLicenseFilter] = useState<
    'ALL' | 'RADAR_H60' | 'EXPIRED' | 'HAS_KTA' | 'HAS_SIM'
  >('ALL');

  const evaluateExpiryDays = (iso?: string | null): number | null => {
    if (!iso) return null;
    const clean = String(iso).slice(0, 10);
    const parts = clean.split('-').map((n) => Number(n));
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
    const expDate = new Date(parts[0], parts[1] - 1, parts[2]);
    const now = new Date();
    const todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.ceil((expDate.getTime() - todayOnly.getTime()) / 86400000);
  };

  const getCandidateLicenseRadar = (c: any) => {
    const ktaNo = String(c?.kta_number || '').trim();
    const ktaQual = String(c?.kta_qualification || '').trim();
    const ktaExp = String(c?.kta_expiry || '').trim();
    const ktaDays = evaluateExpiryDays(ktaExp);

    const simType = String(c?.sim_type || '').trim().toUpperCase();
    const simNo = String(c?.sim_number || '').trim();
    const simExp = String(c?.sim_expiry || '').trim();
    const simDays = evaluateExpiryDays(simExp);

    const hasKta = Boolean(ktaNo || ktaExp || ktaQual);
    const hasSim = Boolean(simType || simNo || simExp);

    const ktaStatus: 'EXPIRED' | 'H60' | 'ACTIVE' | 'NONE' = !hasKta
      ? 'NONE'
      : ktaDays !== null && ktaDays < 0
      ? 'EXPIRED'
      : ktaDays !== null && ktaDays <= 60
      ? 'H60'
      : 'ACTIVE';

    const simStatus: 'EXPIRED' | 'H60' | 'ACTIVE' | 'NONE' = !hasSim
      ? 'NONE'
      : simDays !== null && simDays < 0
      ? 'EXPIRED'
      : simDays !== null && simDays <= 60
      ? 'H60'
      : 'ACTIVE';

    return {
      hasKta,
      hasSim,
      ktaNo,
      ktaQual,
      ktaExp,
      ktaDays,
      ktaStatus,
      simType,
      simNo,
      simExp,
      simDays,
      simStatus,
    };
  };

  const licenseRadarStats = (Array.isArray(candidates) ? candidates : []).reduce(
    (acc, c) => {
      const r = getCandidateLicenseRadar(c);
      if (r.hasKta) acc.withKta += 1;
      if (r.hasSim) acc.withSim += 1;
      if (r.ktaStatus === 'H60' || r.simStatus === 'H60') acc.radarH60 += 1;
      if (r.ktaStatus === 'EXPIRED' || r.simStatus === 'EXPIRED') acc.expired += 1;
      return acc;
    },
    { withKta: 0, withSim: 0, radarH60: 0, expired: 0 }
  );
  // LICENSE_RADAR_END

  // EXPORT_CSV_START
  const handleExportCsv = () => {
    const rowsToExport = filteredCandidates || [];
    if (rowsToExport.length === 0) {
      window.alert('Tidak ada data pelamar yang ditampilkan untuk diekspor.');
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
      'NIP',
      'Nama Lengkap',
      'NIK KTP',
      'Jenis Kelamin',
      'Tempat & Tanggal Lahir',
      'Pendidikan',
      'Domisili / Kota',
      'No. Handphone',
      'Email',
      'Kode Lowongan',
      'No. KTA Satpam',
      'Kualifikasi KTA',
      'Masa Berlaku KTA',
      'Jenis & No. SIM',
      'Masa Berlaku SIM',
      'Join Date',
      'Status',
    ];

    const csvLines = [headers.join(',')];
    rowsToExport.forEach((c: any, idx: number) => {
      const mappedCodes = vacancyMapByCand[String(c?.id || '')] || [];
      const fallbackCodes = String(c?.vacancy_code || '')
        .split(/[,;|]+/)
        .map((s: string) => s.trim().toUpperCase())
        .filter(Boolean);
      const mergedCodes = Array.from(new Set([...mappedCodes, ...fallbackCodes])).join(', ') || '-';
      const ttl = [c?.birth_place, c?.birth_date].filter(Boolean).join(', ') || '-';

      const rowCells = [
        String(idx + 1),
        escapeCsvCell(c?.nip, true),
        escapeCsvCell(c?.full_name),
        escapeCsvCell(c?.nik, true),
        escapeCsvCell(c?.gender),
        escapeCsvCell(ttl),
        escapeCsvCell(c?.education || c?.last_education),
        escapeCsvCell(c?.domicile_city || c?.city || c?.ktp_city),
        escapeCsvCell(c?.phone || c?.whatsapp, true),
        escapeCsvCell(c?.email),
        escapeCsvCell(mergedCodes),
        escapeCsvCell(c?.kta_number, true),
        escapeCsvCell(c?.kta_qualification),
        escapeCsvCell(c?.kta_expiry),
        escapeCsvCell([c?.sim_type, c?.sim_number].filter(Boolean).join(' - '), true),
        escapeCsvCell(c?.sim_expiry),
        escapeCsvCell(c?.join_date),
        escapeCsvCell(c?.status),
      ];
      csvLines.push(rowCells.join(','));
    });

    const bom = '\uFEFF';
    const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const activeFilter = typeof vacancyFilter !== 'undefined' && vacancyFilter !== 'ALL' ? vacancyFilter : 'Semua';
    const todayStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `Talent_Pool_PT_BII_${activeFilter}_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };
  // EXPORT_CSV_END

  const [branches, setBranches] = useState<
    Array<{ id: string; name: string; code?: string | null }>
  >([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] =
    useState<CandidateFullRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [candRes, branchRes] = await Promise.all([
        supabase
          .from('candidates')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('branches')
          .select('id, name, code')
          .order('name', { ascending: true }),
      ]);

      if (candRes.error) {
        setErrorMsg(candRes.error.message);
      } else {
        const list = (candRes.data || []) as CandidateFullRecord[];
        setCandidates(list);

        if (focusedCandidateId) {
          const target = list.find((c) => c.id === focusedCandidateId);
          if (target) {
            setSelectedCandidate(target);
            setIsFormOpen(true);
          }
        }
      }

      if (!branchRes.error && branchRes.data) {
        setBranches(branchRes.data);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase, focusedCandidateId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredCandidates = candidates.filter((c) => {
        // LICENSE_RADAR_FILTER_START
    if (licenseFilter !== 'ALL') {
      const _lr = getCandidateLicenseRadar(c);
      if (licenseFilter === 'RADAR_H60' && _lr.ktaStatus !== 'H60' && _lr.simStatus !== 'H60') {
        return false;
      }
      if (licenseFilter === 'EXPIRED' && _lr.ktaStatus !== 'EXPIRED' && _lr.simStatus !== 'EXPIRED') {
        return false;
      }
      if (licenseFilter === 'HAS_KTA' && !_lr.hasKta) {
        return false;
      }
      if (licenseFilter === 'HAS_SIM' && !_lr.hasSim) {
        return false;
      }
    }
    // LICENSE_RADAR_FILTER_END
    // VACANCY_DROPDOWN_FILTER_START
    if (vacancyFilter !== 'ALL') {
      const _dropCodes = Array.from(new Set([
        ...(vacancyMapByCand[String(c.id)] || []),
        ...String((c as any)?.vacancy_code || '').split(/[,;|]+/).map((s: string) => s.trim().toUpperCase()).filter(Boolean),
      ]));
      if (!_dropCodes.includes(vacancyFilter)) return false;
    }
    // VACANCY_DROPDOWN_FILTER_END
    // VACANCY_SEARCH_FILTER_START
    const _qVac = String(searchQuery || '').toLowerCase().trim();
    if (_qVac) {
      const _vCodes = [
        ...(vacancyMapByCand[String(c.id)] || []),
        ...String((c as any)?.vacancy_code || '').split(/[,;|]+/).map((s: string) => s.trim()),
      ];
      if (_vCodes.some((vCode) => vCode.toLowerCase().includes(_qVac))) return true;
    }
    // VACANCY_SEARCH_FILTER_END
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (c.nip || '').toLowerCase().includes(q) ||
      (c.full_name || '').toLowerCase().includes(q) ||
      (c.ktp_number || c.nik || '').toLowerCase().includes(q) ||
      (c.domicile_city || '').toLowerCase().includes(q)
    );
  });

  // TP_SUMMARY_CARDS_START
  const tpSummary = (() => {
    const allList = Array.isArray(candidates) ? candidates : [];
    const shownList = Array.isArray(filteredCandidates) ? filteredCandidates : [];
    const getCodesForCand = (c: any): string[] => {
      const mapped = vacancyMapByCand[String(c?.id || '')] || [];
      const raw = String(c?.vacancy_code || '')
        .split(/[,;|]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      return Array.from(new Set([...mapped, ...raw]));
    };
    const totalAll = allList.length;
    const withVacancy = allList.filter((c: any) => getCodesForCand(c).length > 0).length;
    const withoutVacancy = Math.max(0, totalAll - withVacancy);
    const multiVacancy = allList.filter((c: any) => getCodesForCand(c).length > 1).length;
    const coveragePct = totalAll > 0 ? Math.round((withVacancy / totalAll) * 100) : 0;
    return {
      totalAll,
      shownCount: shownList.length,
      withVacancy,
      withoutVacancy,
      multiVacancy,
      coveragePct,
    };
  })();
  // TP_SUMMARY_CARDS_END

  
  // OPEN_FOCUSED_PROFILE_EFFECT_START
  const lastOpenedFocusedIdRef = React.useRef<string>('');
  useEffect(() => {
    const storedId = typeof window !== 'undefined' ? window.sessionStorage.getItem('rwms_open_candidate_profile_id') : null;
    const targetId = String(focusedCandidateId || storedId || '').trim();
    if (!targetId || !Array.isArray(candidates) || candidates.length === 0) return;
    if (lastOpenedFocusedIdRef.current === targetId) return;
    const targetCand = candidates.find((c: any) => String(c?.id || '') === targetId);
    if (targetCand) {
      lastOpenedFocusedIdRef.current = targetId;
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('rwms_open_candidate_profile_id');
      }
      setSelectedCandidate(targetCand);
      setIsFormOpen(true);
    }
  }, [focusedCandidateId, candidates]);
  // OPEN_FOCUSED_PROFILE_EFFECT_END

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <div data-tp-header-summary-row="1" className="mb-4 flex flex-col gap-4 xl:flex-row xl:items-center">
        <div data-tp-title-left="1" className="xl:w-56 shrink-0">
          <h2 className="text-lg font-bold leading-snug text-[#3B261D]">
            Data Diri Tenaga Kerja &amp; Talent Pool
          </h2>
        </div>
        <div className="min-w-0 flex-1">
          <div data-tp-summary="1" className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5D5CC] bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7A5C4E]">Total Tenaga Kerja</div>
          <div className="mt-1 text-2xl font-bold text-[#3B261D]">{tpSummary.totalAll}</div>
          <div className="mt-1 text-[11px] text-[#7A5C4E]">Tampil: {tpSummary.shownCount} data sesuai filter</div>
        </div>
        <div className="rounded-xl border border-[#E5D5CC] bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7A5C4E]">Terhubung Kode Lowongan</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{tpSummary.withVacancy}</div>
          <div className="mt-1 text-[11px] text-[#7A5C4E]">{tpSummary.multiVacancy} pelamar pilih &gt;1 lowongan</div>
        </div>
        <div className="rounded-xl border border-[#E5D5CC] bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7A5C4E]">Tanpa Kode Lowongan</div>
          <div className="mt-1 text-2xl font-bold text-[#3B261D]">{tpSummary.withoutVacancy}</div>
          <div className="mt-1 text-[11px] text-[#7A5C4E]">Belum memilih kode lowongan</div>
        </div>
        <div className="rounded-xl border border-[#E5D5CC] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#7A5C4E]">Cakupan Lowongan</span>
            <span className="text-xs font-bold text-[#3B261D]">{tpSummary.coveragePct}%</span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F3E9E2]">
            <div
              className="h-full rounded-full bg-[#B87A68] transition-all"
              style={{ width: `${Math.min(100, Math.max(0, tpSummary.coveragePct))}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-[#7A5C4E]">
            {tpSummary.withVacancy} dari {tpSummary.totalAll} tenaga kerja
          </div>
        </div>
      </div>
        </div>
      </div>

        <div>
          
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
              value={vacancyFilter}
              onChange={(e) => setVacancyFilter(e.target.value)}
              aria-label="Filter Kode Lowongan"
              className="rounded-xl border border-[#E5D5CC] bg-white px-3 py-2.5 text-sm font-medium text-[#3B261D] focus:border-[#B87A68] focus:outline-none"
            >
              <option value="ALL">Semua Kode Lowongan</option>
              {allVacancyFilterOptions.map((vCode) => (
                <option key={vCode} value={vCode}>
                  {vacancyTitleMap[vCode] ? `${vCode} — ${vacancyTitleMap[vCode]}` : vCode}
                </option>
              ))}
            </select>
            <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari NIP / Nama / NIK / Kota / Kode Lowongan..."
              className="w-64 rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <button
              type="button"
              data-btn="export-csv"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV / Excel
            </button>
            <button
            type="button"
            onClick={() => {
              setSelectedCandidate(null);
              setIsFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B261D] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#523629]"
          >
            <Plus className="h-4 w-4 text-[#E2A97E]" />
            <span>Tambah Tenaga Kerja</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isFormOpen ? (
        <div className="rounded-2xl border border-[#B87A68]/40 bg-stone-50 p-5 shadow-md">
          <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
            <h3 className="text-base font-bold text-[#3B261D]">
              {selectedCandidate
                ? `Profil Lengkap: ${selectedCandidate.full_name} (${selectedCandidate.nip || '-'})`
                : 'Registrasi Data Diri Tenaga Kerja Baru'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                setSelectedCandidate(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
              <span>Tutup Formulir</span>
            </button>
          </div>

          <CandidateProfileForm
            initialData={selectedCandidate}
            userRole={userRole}
            branches={branches}
            onSaved={() => {
              loadData();
            }}
          />
        </div>
      ) : (
        <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 shadow-sm">
        <span className="text-xs font-extrabold text-[#3B261D]">
          Radar Masa Berlaku KTA Satpam &amp; SIM (H-60):
        </span>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setLicenseFilter('ALL')}
            className={`rounded-lg px-2.5 py-1 transition ${
              licenseFilter === 'ALL'
                ? 'bg-[#3B261D] text-white'
                : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Semua Lisensi ({candidates.length})
          </button>
          <button
            type="button"
            onClick={() => setLicenseFilter('RADAR_H60')}
            className={`rounded-lg px-2.5 py-1 transition ${
              licenseFilter === 'RADAR_H60'
                ? 'bg-amber-600 text-white'
                : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
          >
            Radar H-60 ({licenseRadarStats.radarH60})
          </button>
          <button
            type="button"
            onClick={() => setLicenseFilter('EXPIRED')}
            className={`rounded-lg px-2.5 py-1 transition ${
              licenseFilter === 'EXPIRED'
                ? 'bg-red-600 text-white'
                : 'border border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
            }`}
          >
            Kedaluwarsa ({licenseRadarStats.expired})
          </button>
          <button
            type="button"
            onClick={() => setLicenseFilter('HAS_KTA')}
            className={`rounded-lg px-2.5 py-1 transition ${
              licenseFilter === 'HAS_KTA'
                ? 'bg-sky-700 text-white'
                : 'border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
            }`}
          >
            KTA Terdaftar ({licenseRadarStats.withKta})
          </button>
          <button
            type="button"
            onClick={() => setLicenseFilter('HAS_SIM')}
            className={`rounded-lg px-2.5 py-1 transition ${
              licenseFilter === 'HAS_SIM'
                ? 'bg-indigo-700 text-white'
                : 'border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
            }`}
          >
            SIM Terdaftar ({licenseRadarStats.withSim})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
            <thead className="bg-[#3B261D] text-xs uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">NIP</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">NIK KTP</th>
                <th className="px-4 py-3">Pendidikan</th>
                <th className="px-4 py-3">Domisili</th>
                <th className="px-4 py-3">Join Date</th>
                <th data-col="lowongan" className="px-4 py-3">Lowongan</th>
              <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Integrasi & Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-sm text-stone-500"
                  >
                    Memuat data tenaga kerja...
                  </td>
                </tr>
              ) : filteredCandidates.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-sm text-stone-500"
                  >
                    Tidak ada data tenaga kerja.
                  </td>
                </tr>
              ) : (
                filteredCandidates.map((cand) => {
                  const isNonaktif = Boolean(cand.end_date);
  return (
                    <tr key={cand.id} className="hover:bg-stone-50">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-[#3B261D]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCandidate(cand);
                            setIsFormOpen(true);
                          }}
                          className="underline decoration-[#B87A68] underline-offset-2 hover:text-[#B87A68]"
                        >
                          {cand.nip || '-'}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-semibold text-stone-900">
                        <div className="flex items-center gap-2">
                                <User className="h-4 w-4 text-[#B87A68]" />
                          <span>{cand.full_name}<span className="mt-1 block"><span className="inline-flex flex-wrap gap-1"><BodyCheckStakesBadge candidateId={(cand as any).id} nik={(cand as any).nik} fullName={(cand as any).full_name} /><PsychotestBadge candidateId={(cand as any).id} nik={(cand as any).nik} email={(cand as any).email} fullName={(cand as any).full_name} />{(() => {
                                    const lr = getCandidateLicenseRadar(cand);
                                    return (
                                      <>
                                        {lr.hasKta && (
                                          <span
                                            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                              lr.ktaStatus === 'EXPIRED'
                                                ? 'border border-red-300 bg-red-50 text-red-800'
                                                : lr.ktaStatus === 'H60'
                                                ? 'border border-amber-300 bg-amber-50 text-amber-900'
                                                : 'border border-sky-200 bg-sky-50 text-sky-800'
                                            }`}
                                          >
                                            KTA {lr.ktaQual || 'Satpam'}
                                            {lr.ktaDays !== null
                                              ? lr.ktaDays < 0
                                                ? ` • EXPIRED (${Math.abs(lr.ktaDays)}h)`
                                                : ` • H-${lr.ktaDays}`
                                              : ''}
                                          </span>
                                        )}
                                        {lr.hasSim && (
                                          <span
                                            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                              lr.simStatus === 'EXPIRED'
                                                ? 'border border-red-300 bg-red-50 text-red-800'
                                                : lr.simStatus === 'H60'
                                                ? 'border border-amber-300 bg-amber-50 text-amber-900'
                                                : 'border border-indigo-200 bg-indigo-50 text-indigo-800'
                                            }`}
                                          >
                                            SIM {lr.simType || 'Aktif'}
                                            {lr.simDays !== null
                                              ? lr.simDays < 0
                                                ? ` • EXPIRED (${Math.abs(lr.simDays)}h)`
                                                : ` • H-${lr.simDays}`
                                              : ''}
                                          </span>
                                        )}
                                      </>
                                    );
                                  })()}</span></span></span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-stone-700">
                        {cand.ktp_number || cand.nik || '-'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-700">
                        {(cand.last_education || cand.education) || '-'}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-700">
                        {cand.domicile_city || cand.ktp_city || '-'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-700">
                        {cand.join_date
                          ? formatTanggalIndonesia(cand.join_date)
                          : '-'}
                      </td>
                      <td data-col="lowongan" className="whitespace-nowrap px-4 py-3">
                  {(vacancyMapByCand[String(cand.id)] || []).length > 0 ? (
                    <div className="inline-flex flex-nowrap items-center gap-1 whitespace-nowrap">
                      {(vacancyMapByCand[String(cand.id)] || []).map((vCode) => (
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
                <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          {isNonaktif ? (
                          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
                            NONAKTIF ({formatTanggalIndonesia(cand.end_date)})
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            AKTIF
                          </span>
                        )}
                          {String((cand as any)?.readiness_status || '').toUpperCase() === 'RESERVED' ? (
                            <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                              RESERVED
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-700">
                              {String((cand as any)?.readiness_status || 'READY').toUpperCase()}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {onNavigateToModule && cand.id && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateToModule('bank-accounts', cand.id)
                                }
                                className="rounded border border-stone-300 px-2 py-1 text-xs font-semibold text-stone-700 hover:border-[#B87A68] hover:text-[#3B261D]"
                              >
                                Rekening
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateToModule('satpam-kta', cand.id)
                                }
                                className="rounded border border-stone-300 px-2 py-1 text-xs font-semibold text-stone-700 hover:border-[#B87A68] hover:text-[#3B261D]"
                              >
                                KTA
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCandidate(cand);
                              setIsFormOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#3B261D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#523629]"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#E2A97E]" />
                            <span>Detail / Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </div>
      )}
    </div>
  );
}
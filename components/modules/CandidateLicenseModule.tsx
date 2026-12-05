'use client';
import BodyCheckStakesBadge from '@/components/BodyCheckStakesBadge';
import BodyCheckStakesWarning, { BodyCheckTableNote, confirmStakesAction } from '@/components/BodyCheckStakesWarning';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateExactAge,
  calculatePolriKesamaptaan,
  getPolriAgeGroup,
  PolriAgeGroup,
} from '@/lib/rwms-utils';
import { formatTanggalIndonesia } from '@/components/ui/IndonesianDatePicker';
import {
  Activity,
  AlertCircle,
  Award,
  CheckCircle2,
  CreditCard,
  Edit3,
  ExternalLink,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
} from 'lucide-react';

interface SatpamKtaSubRecord {
  id?: string;
  candidate_id?: string;
  kta_number: string;
  satpam_ijazah_number: string;
  kta_expiry_date: string;
}

interface IntegratedCandidateLicenseRow {
  id: string;
  nip: string | null;
  full_name: string;
  gender?: string | null;
  birth_date?: string | null;
  date_of_birth?: string | null;
  sim_type?: string | null;
  sim_number?: string | null;
  sim_expiry?: string | null;
  sim_expiry_date?: string | null;
  kta_number?: string | null;
  reg_kta_number?: string | null;
  satpam_ijazah_number?: string | null;
  kta_expiry?: string | null;
  kta_expiry_date?: string | null;
  samapta_a_score?: number | null;
  samapta_b_avg?: number | null;
  samapta_nkj?: number | null;
  samapta_status?: string | null;
  satpam_kta_records?: SatpamKtaSubRecord[];
}

interface SavedSamaptaLocalEntry {
  lariMeter?: string;
  pullChin?: string;
  sitUp?: string;
  pushUp?: string;
  shuttleSec?: string;
  gender?: 'LAKI-LAKI' | 'PEREMPUAN';
  ageGroup?: PolriAgeGroup;
  samapta_a_score: number;
  samapta_b_avg: number;
  samapta_nkj: number;
  samapta_status: string;
}

interface CandidateLicenseModuleProps {
  userRole?: string;
  userBranchId?: string | null;
  onNavigate?: (tabKey: string, recordId?: string) => void;
}

const LOCAL_SAMAPTA_STORAGE_KEY = 'rwms_samapta_scores_v1';

function readLocalSamaptaMap(): Record<string, SavedSamaptaLocalEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_SAMAPTA_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalSamaptaEntry(
  candidateId: string,
  entry: SavedSamaptaLocalEntry
) {
  if (typeof window === 'undefined') return;
  try {
    const current = readLocalSamaptaMap();
    current[candidateId] = entry;
    window.localStorage.setItem(
      LOCAL_SAMAPTA_STORAGE_KEY,
      JSON.stringify(current)
    );
  } catch {
    // Abaikan jika penyimpanan browser penuh
  }
}

export default function CandidateLicenseModule({
  userRole = 'SUPER_ADMIN',
  userBranchId = null,
  onNavigate,
}: CandidateLicenseModuleProps) {
  const supabase = createClient();

  const [rows, setRows] = useState<IntegratedCandidateLicenseRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Kalkulator Tes Jasmani Polri (Kesamaptaan A & B)
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [gender, setGender] = useState<'LAKI-LAKI' | 'PEREMPUAN'>('LAKI-LAKI');
  const [ageGroup, setAgeGroup] = useState<PolriAgeGroup>('GOL_I');
  const [lariMeter, setLariMeter] = useState('2600');
  const [pullChin, setPullChin] = useState('10');
  const [sitUp, setSitUp] = useState('32');
  const [pushUp, setPushUp] = useState('32');
  const [shuttleSec, setShuttleSec] = useState('17.5');

  const [savingScore, setSavingScore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadIntegratedData = useCallback(async () => {
    setLoading(true);
    try {
      const [candRes, ktaRes] = await Promise.all([
        supabase
          .from('candidates').select('*').match(userBranchId ? { branch_id: userBranchId } : {})
          .order('full_name', { ascending: true }),
        supabase.from('satpam_kta_records').select('*'),
      ]);

      if (!candRes.error && Array.isArray(candRes.data)) {
        const ktaList =
          !ktaRes.error && Array.isArray(ktaRes.data)
            ? (ktaRes.data as SatpamKtaSubRecord[])
            : [];
        const ktaByCandId = new Map<string, SatpamKtaSubRecord[]>();
        ktaList.forEach((rec) => {
          const cid = String(rec.candidate_id || '').trim();
          if (!cid) return;
          const existing = ktaByCandId.get(cid) || [];
          existing.push(rec);
          ktaByCandId.set(cid, existing);
        });

        const localScores = readLocalSamaptaMap();

        const merged = (candRes.data as IntegratedCandidateLicenseRow[]).map(
          (cand) => {
            const cid = String(cand.id || '').trim();
            const localEntry = localScores[cid];
            return {
              ...cand,
              satpam_kta_records: ktaByCandId.get(cid) || [],
              samapta_a_score:
                cand.samapta_a_score ?? localEntry?.samapta_a_score ?? null,
              samapta_b_avg:
                cand.samapta_b_avg ?? localEntry?.samapta_b_avg ?? null,
              samapta_nkj:
                cand.samapta_nkj ??
                localEntry?.samapta_nkj ??
                (Number((cand as unknown as Record<string, unknown>).samapta_score) > 0
                  ? Number((cand as unknown as Record<string, unknown>).samapta_score)
                  : null),
              samapta_status:
                cand.samapta_status ??
                localEntry?.samapta_status ??
                ((cand as unknown as Record<string, unknown>).samapta_grade as string | null) ??
                null,
            };
          }
        );

        setRows(merged);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadIntegratedData();
  }, [loadIntegratedData]);

  const populateCalculatorForCandidate = (id: string) => {
    setSelectedCandidateId(id);
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!id) {
      setLariMeter('2600');
      setPullChin('10');
      setSitUp('32');
      setPushUp('32');
      setShuttleSec('17.5');
      return;
    }

    const found = rows.find((r) => String(r.id) === String(id));
    const localScores = readLocalSamaptaMap();
    const savedEntry = localScores[String(id)];

    if (found) {
      const rawGender = String(found.gender || '')
        .trim()
        .toUpperCase();
      if (
        rawGender === 'PEREMPUAN' ||
        rawGender === 'P' ||
        rawGender === 'FEMALE' ||
        rawGender === 'WANITA'
      ) {
        setGender('PEREMPUAN');
      } else if (
        rawGender === 'LAKI-LAKI' ||
        rawGender === 'L' ||
        rawGender === 'MALE' ||
        rawGender === 'PRIA'
      ) {
        setGender('LAKI-LAKI');
      } else if (savedEntry?.gender) {
        setGender(savedEntry.gender);
      } else {
        setGender('LAKI-LAKI');
      }

      const dob = found.birth_date || found.date_of_birth || null;
      const ageInfo = calculateExactAge(dob);
      if (ageInfo) {
        setAgeGroup(getPolriAgeGroup(ageInfo.years).group);
      } else if (savedEntry?.ageGroup) {
        setAgeGroup(savedEntry.ageGroup);
      }
    }

    if (savedEntry) {
      if (savedEntry.lariMeter) setLariMeter(savedEntry.lariMeter);
      if (savedEntry.pullChin) setPullChin(savedEntry.pullChin);
      if (savedEntry.sitUp) setSitUp(savedEntry.sitUp);
      if (savedEntry.pushUp) setPushUp(savedEntry.pushUp);
      if (savedEntry.shuttleSec) setShuttleSec(savedEntry.shuttleSec);
    } else {
      setLariMeter('2600');
      setPullChin('10');
      setSitUp('32');
      setPushUp('32');
      setShuttleSec('17.5');
    }
  };

  const handleEditSamaptaFromRow = (candidateId: string) => {
    populateCalculatorForCandidate(candidateId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCandidateFullProfile = (candidateId: string) => {
    if (!candidateId) return;
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(
        'rwms_open_candidate_profile_id',
        String(candidateId)
      );
    }
    if (typeof onNavigate === 'function') {
      onNavigate('talent-pool', String(candidateId));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const samaptaResult = calculatePolriKesamaptaan({
    gender,
    ageGroup,
    lari12MenitMeter: parseFloat(lariMeter || '0'),
    pullUpOrChinning: parseFloat(pullChin || '0'),
    sitUp: parseFloat(sitUp || '0'),
    pushUp: parseFloat(pushUp || '0'),
    shuttleRunDetik: parseFloat(shuttleSec || '0'),
  });

  const selectedCandidate =
    rows.find((r) => String(r.id) === String(selectedCandidateId)) || null;
  const isEditingExistingSamapta = Boolean(
    selectedCandidate &&
      selectedCandidate.samapta_nkj !== null &&
      selectedCandidate.samapta_nkj !== undefined
  );

  const handleSaveSamaptaToCandidate = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedCandidateId) {
      setErrorMsg(
        'Silakan pilih nama pada dropdown Pilih Tenaga Kerja terlebih dahulu sebelum menyimpan data nilai Samapta.'
      );
      return;
    }

    setSavingScore(true);
    try {
      const scorePayload = {
        samapta_a_score: samaptaResult.nilaiA,
        samapta_b_avg: samaptaResult.rataRataB,
        samapta_nkj: samaptaResult.nilaiAkhirNKJ,
        samapta_status: samaptaResult.statusKelulusan,
      };

      await supabase
        .from('candidates')
        .update({
          samapta_score: samaptaResult.nilaiAkhirNKJ,
          samapta_grade: samaptaResult.statusKelulusan,
        })
        .eq('id', selectedCandidateId);

      const { error } = await supabase
        .from('candidates')
        .update(scorePayload)
        .eq('id', selectedCandidateId);

      writeLocalSamaptaEntry(selectedCandidateId, {
        ...scorePayload,
        lariMeter,
        pullChin,
        sitUp,
        pushUp,
        shuttleSec,
        gender,
        ageGroup,
      });

      setRows((prev) =>
        prev.map((item) =>
          String(item.id) === String(selectedCandidateId)
            ? { ...item, ...scorePayload }
            : item
        )
      );

      if (error) {
        const isMissingCol =
          /column .* does not exist/i.test(error.message) ||
          /schema cache/i.test(error.message);
        if (!isMissingCol) {
          setErrorMsg(error.message);
          return;
        }
      }

      const upperKelulusan = String(samaptaResult.statusKelulusan || '').trim().toUpperCase();
      const isPassedSamapta =
        upperKelulusan.startsWith('LULUS') || upperKelulusan.startsWith('MEMENUHI');

      let autoPromotedNote = '';
      if (isPassedSamapta) {
        const candRecord = selectedCandidate as unknown as Record<string, unknown> | null;
        const currentReadiness = String(candRecord?.readiness_status || '').trim().toUpperCase();
        const nextReadiness = ['RESERVED', 'DEPLOYED'].includes(currentReadiness)
          ? currentReadiness
          : 'READY';

        await supabase
          .from('candidates')
          .update({
            status: 'AKTIF',
            readiness_status: nextReadiness,
          })
          .eq('id', selectedCandidateId);

        await supabase
          .from('candidate_applications')
          .update({ status: 'PROMOTED' })
          .eq('candidate_id', selectedCandidateId);

        const candEmail = String(candRecord?.email || '').trim();
        if (candEmail) {
          await supabase
            .from('candidate_applications')
            .update({ status: 'PROMOTED' })
            .ilike('applicant_email', candEmail);
          await supabase
            .from('applicants')
            .update({ screening_status: 'PROMOTED' })
            .ilike('email', candEmail);
        }

        const candNik = String(candRecord?.nik || candRecord?.ktp_number || '').trim();
        if (candNik) {
          await supabase
            .from('applicants')
            .update({ screening_status: 'PROMOTED' })
            .eq('nik', candNik);
        }

        autoPromotedNote = ' & otomatis dipromosikan ke Talent Pool (Status: PROMOTED / AKTIF)';
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('rwms:samapta-updated'));
        window.dispatchEvent(new Event('rwms:data-updated'));
      }

      const targetLabel = selectedCandidate
        ? `${selectedCandidate.nip ? selectedCandidate.nip + ' - ' : ''}${selectedCandidate.full_name}`
        : 'Tenaga Kerja';

      setSuccessMsg(
        isEditingExistingSamapta
          ? `Revisi Data Nilai Samapta untuk ${targetLabel} (NKJ Baru: ${samaptaResult.nilaiAkhirNKJ} - ${samaptaResult.statusKelulusan}) berhasil diperbarui${autoPromotedNote}.`
          : `Data Nilai Samapta untuk ${targetLabel} (NKJ: ${samaptaResult.nilaiAkhirNKJ} - ${samaptaResult.statusKelulusan}) berhasil disimpan${autoPromotedNote}.`
      );

      await loadIntegratedData();
    } finally {
      setSavingScore(false);
    }
  };

  const filteredRows = rows.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const ktaNum =
      r.satpam_kta_records?.[0]?.kta_number || r.kta_number || '';
    return (
      (r.nip || '').toLowerCase().includes(q) ||
      (r.full_name || '').toLowerCase().includes(q) ||
      (r.sim_number || '').toLowerCase().includes(q) ||
      ktaNum.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Kalkulator Tes Jasmani Polri (Kesamaptaan A & B) */}
      <div className="rounded-3xl border border-[#B87A68]/25 bg-white/95 p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#B87A68]/15 pb-3">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-[#B87A68]" />
            <div>
              <h2 className="text-base font-extrabold text-[#3B261D]">
                Kalkulator Tes Jasmani Polri (Standar Kesamaptaan A &amp; B)
              </h2>
              <p className="text-xs font-semibold text-[#7A5140]">
                Penilaian otomatis berbasis Jenis Kelamin &amp; Golongan Umur Polri
              </p>
            </div>
          </div>

          {isEditingExistingSamapta && selectedCandidate && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
              <Edit3 className="h-3.5 w-3.5 text-amber-700" />
              <span>
                Mode Revisi Nilai: {selectedCandidate.full_name} (NKJ Tersimpan:{' '}
                {selectedCandidate.samapta_nkj})
              </span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Pilih Tenaga Kerja
            </label>
            <select
              value={selectedCandidateId}
              onChange={(e) => populateCalculatorForCandidate(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-3 py-2 text-sm font-semibold text-[#3B261D]"
            >
              <option value="">-- Pilih Tenaga Kerja --</option>
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nip ? `${r.nip} - ${r.full_name}` : r.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Jenis Kelamin
            </label>
            <select
              value={gender}
              onChange={(e) =>
                setGender(e.target.value as 'LAKI-LAKI' | 'PEREMPUAN')
              }
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="LAKI-LAKI">LAKI-LAKI</option>
              <option value="PEREMPUAN">PEREMPUAN</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Golongan Umur (Polri)
            </label>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as PolriAgeGroup)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="GOL_I">Golongan I (18 &ndash; 30 Tahun)</option>
              <option value="GOL_II">Golongan II (31 &ndash; 40 Tahun)</option>
              <option value="GOL_III">Golongan III (41 &ndash; 50 Tahun)</option>
              <option value="GOL_IV">Golongan IV (&ge; 51 Tahun)</option>
            </select>
          </div>
        </div>

        {/* Input Item Samapta A & Samapta B */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-[#B87A68]/25 bg-[#FAF0E6]/60 p-3">
            <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
              Samapta A: Lari 12 Menit (Meter)
            </label>
            <input
              type="number"
              value={lariMeter}
              onChange={(e) => setLariMeter(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-sm font-bold"
            />
            <p className="mt-1 text-[11px] font-bold text-[#9A6351]">
              Skor Item A: {samaptaResult.nilaiA}
            </p>
          </div>

          <div className="rounded-2xl border border-[#8F9E8B]/30 bg-[#EDF3EC]/50 p-3">
            <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
              B1: {gender === 'LAKI-LAKI' ? 'Pull Up (Kali)' : 'Chinning (Kali)'}
            </label>
            <input
              type="number"
              value={pullChin}
              onChange={(e) => setPullChin(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-sm font-bold"
            />
            <p className="mt-1 text-[11px] font-bold text-[#4E6B4B]">
              Skor B1: {samaptaResult.nilaiPullUpChinning}
            </p>
          </div>

          <div className="rounded-2xl border border-[#8F9E8B]/30 bg-[#EDF3EC]/50 p-3">
            <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
              B2: Sit Up 1 Menit (Kali)
            </label>
            <input
              type="number"
              value={sitUp}
              onChange={(e) => setSitUp(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-sm font-bold"
            />
            <p className="mt-1 text-[11px] font-bold text-[#4E6B4B]">
              Skor B2: {samaptaResult.nilaiSitUp}
            </p>
          </div>

          <div className="rounded-2xl border border-[#8F9E8B]/30 bg-[#EDF3EC]/50 p-3">
            <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
              B3: Push Up 1 Menit (Kali)
            </label>
            <input
              type="number"
              value={pushUp}
              onChange={(e) => setPushUp(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-sm font-bold"
            />
            <p className="mt-1 text-[11px] font-bold text-[#4E6B4B]">
              Skor B3: {samaptaResult.nilaiPushUp}
            </p>
          </div>

          <div className="rounded-2xl border border-[#8F9E8B]/30 bg-[#EDF3EC]/50 p-3">
            <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
              B4: Shuttle Run (Detik)
            </label>
            <input
              type="number"
              step="0.1"
              value={shuttleSec}
              onChange={(e) => setShuttleSec(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-sm font-bold"
            />
            <p className="mt-1 text-[11px] font-bold text-[#4E6B4B]">
              Skor B4: {samaptaResult.nilaiShuttleRun}
            </p>
          </div>
        </div>

        {/* Tabel Akhir Penilaian Kesamaptaan */}
        <div className="mt-5 overflow-hidden rounded-2xl border border-[#3B261D]/20">
          <table className="min-w-full divide-y divide-stone-200 text-center text-sm">
            <thead className="bg-[#3B261D] text-xs uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">Nilai Samapta A</th>
                <th className="px-4 py-3">Rata-rata Nilai Samapta B</th>
                <th className="px-4 py-3">Nilai Akhir (NKJ)</th>
                <th className="px-4 py-3">Status Kelulusan</th>
              </tr>
            </thead>
            <tbody className="bg-[#FDF8F3] font-bold text-[#3B261D]">
              <tr>
                <td className="px-4 py-3 font-mono text-base">
                  {samaptaResult.nilaiA}
                </td>
                <td className="px-4 py-3 font-mono text-base">
                  {samaptaResult.rataRataB}
                </td>
                <td className="px-4 py-3 font-mono text-lg font-extrabold text-[#9A6351]">
                  {samaptaResult.nilaiAkhirNKJ}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${
                      samaptaResult.statusKelulusan.startsWith('LULUS')
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {samaptaResult.statusKelulusan}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
          {selectedCandidateId && (
            <button
              type="button"
              onClick={() => populateCalculatorForCandidate('')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 transition hover:bg-stone-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Pilihan</span>
            </button>
          )}

          <button
            type="button"
            disabled={savingScore}
            onClick={handleSaveSamaptaToCandidate}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#3B261D] px-5 py-2.5 text-xs font-extrabold text-[#E2A97E] transition hover:bg-[#523629] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>
              {savingScore
                ? isEditingExistingSamapta
                  ? 'Memperbarui Data Nilai Samapta...'
                  : 'Menyimpan Data Nilai Samapta...'
                : isEditingExistingSamapta
                  ? 'Perbarui Data Nilai Samapta'
                  : 'Simpan Data Nilai Samapta'}
            </span>
          </button>
        </div>
      </div>

      {/* Tabel Integrasi Otomatis Data SIM, KTA Satpam & Nilai Samapta */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#B87A68]" />
            <h3 className="text-sm font-extrabold text-[#3B261D]">
              Integrasi Otomatis Data SIM, KTA Satpam &amp; Nilai Samapta
            </h3>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari NIP / Nama / No. SIM / No. KTA..."
              className="w-64 rounded-xl border border-stone-300 py-1.5 pl-9 pr-3 text-sm text-stone-900"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
            <thead className="bg-[#3B261D] uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">NIP &amp; NAMA TENAGA KERJA</th>
                <th className="px-4 py-3">DATA SIM</th>
                <th className="px-4 py-3">DATA KTA SATPAM</th>
                <th className="px-4 py-3">HASIL KESAMAPTAAN (NKJ)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-stone-500">
                    Memuat data lisensi terintegrasi...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-stone-500">
                    Belum ada data kandidat.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const simNum = String(row.sim_number || '').trim();
                  const simExp = String(
                    row.sim_expiry || row.sim_expiry_date || ''
                  ).trim();

                  const ktaRec = row.satpam_kta_records?.[0];
                  const ktaNum = String(
                    ktaRec?.kta_number || row.kta_number || ''
                  ).trim();
                  const ktaExp = String(
                    ktaRec?.kta_expiry_date ||
                      row.kta_expiry ||
                      row.kta_expiry_date ||
                      ''
                  ).trim();

                  const hasSamapta =
                    row.samapta_nkj !== null && row.samapta_nkj !== undefined;

                  return (
                    <tr key={row.id} className="hover:bg-[#FDF8F3]">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleOpenCandidateFullProfile(row.id)}
                          title="Klik untuk membuka Profil Lengkap di modul Data Diri & Talent Pool"
                          className="group cursor-pointer text-left focus:outline-none"
                        >
                          <div className="font-mono font-bold text-[#3B261D] group-hover:text-[#9A6351] group-hover:underline">
                            {row.nip || '-'}
                          </div>
                          <div className="inline-flex items-center gap-1 font-semibold text-stone-900 group-hover:text-[#9A6351] group-hover:underline">
                            <span>{row.full_name}</span>
                            <ExternalLink className="h-3 w-3 opacity-60 transition group-hover:opacity-100" />
                          </div>
                          <div className="text-[10px] font-medium text-[#7A5140] opacity-80 group-hover:opacity-100">
                            Buka Profil Lengkap &rarr;
                          </div>
                        </button>
                      <div className="mt-1"><BodyCheckStakesBadge candidateId={(row as any).candidate_id || (row as any).candidates?.id || (row as any).id} nip={(row as any).candidates?.nip || (row as any).candidate_nip || (row as any).nip} nik={(row as any).candidates?.nik || (row as any).candidate_nik || (row as any).nik} fullName={(row as any).candidates?.full_name || (row as any).candidate_name || (row as any).full_name} /></div><BodyCheckTableNote candidateId={(row as any).candidate_id || (row as any).candidates?.id || (row as any).id} nip={(row as any).candidates?.nip || (row as any).candidate_nip || (row as any).nip} nik={(row as any).candidates?.nik || (row as any).candidate_nik || (row as any).nik} fullName={(row as any).candidates?.full_name || (row as any).candidate_name || (row as any).full_name} /></td>

                      <td className="px-4 py-3">
                        {simNum || simExp ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1 font-bold text-[#3B261D]">
                              <CreditCard className="h-3.5 w-3.5 text-[#B87A68]" />
                              <span>No. SIM: {simNum || '-'}</span>
                            </div>
                            <div className="text-[11px] text-stone-600">
                              Masa Berlaku SIM:{' '}
                              {simExp ? formatTanggalIndonesia(simExp) : '-'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400">Tidak memiliki SIM</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {ktaNum || ktaExp ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1 font-bold text-[#3B261D]">
                              <ShieldCheck className="h-3.5 w-3.5 text-[#6B8068]" />
                              <span>No. KTA: {ktaNum || '-'}</span>
                            </div>
                            <div className="text-[11px] text-stone-600">
                              Masa Berlaku KTA:{' '}
                              {ktaExp ? formatTanggalIndonesia(ktaExp) : '-'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400">
                            Non-Satpam / Belum ada KTA
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {hasSamapta ? (
                          <div>
                            <div>
                              <span className="font-mono font-extrabold text-[#3B261D]">
                                NKJ: {row.samapta_nkj}
                              </span>{' '}
                              <span className="text-stone-500">
                                (A: {row.samapta_a_score} | B: {row.samapta_b_avg})
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                  (row.samapta_status || '').startsWith('LULUS')
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {row.samapta_status}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleEditSamaptaFromRow(row.id)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#B87A68]/45 bg-[#FDF8F3] px-2.5 py-0.5 text-[11px] font-bold text-[#3B261D] transition hover:bg-[#EFE2D5]"
                              >
                                <Edit3 className="h-3 w-3 text-[#9A6351]" />
                                <span>Edit / Revisi Nilai</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-stone-400">Belum dinilai</span>
                            <button
                              type="button"
                              onClick={() => handleEditSamaptaFromRow(row.id)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-stone-700 transition hover:bg-stone-100"
                            >
                              <Edit3 className="h-3 w-3 text-[#7A5140]" />
                              <span>Input Nilai</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
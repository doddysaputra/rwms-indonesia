'use client';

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
  Award,
  CheckCircle2,
  CreditCard,
  Save,
  Search,
  ShieldCheck,
} from 'lucide-react';

interface IntegratedCandidateLicenseRow {
  id: string;
  nip: string | null;
  full_name: string;
  gender?: string | null;
  date_of_birth?: string | null;
  sim_type?: string | null;
  sim_number?: string | null;
  sim_expiry_date?: string | null;
  kta_number?: string | null;
  satpam_ijazah_number?: string | null;
  kta_expiry_date?: string | null;
  samapta_a_score?: number | null;
  samapta_b_avg?: number | null;
  samapta_nkj?: number | null;
  samapta_status?: string | null;
  satpam_kta_records?: Array<{
    kta_number: string;
    satpam_ijazah_number: string;
    kta_expiry_date: string;
  }>;
}

export default function CandidateLicenseModule() {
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
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadIntegratedData = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('candidates')
        .select(
          'id, nip, full_name, gender, date_of_birth, sim_type, sim_number, sim_expiry_date, kta_number, satpam_ijazah_number, kta_expiry_date, samapta_a_score, samapta_b_avg, samapta_nkj, samapta_status, satpam_kta_records(kta_number, satpam_ijazah_number, kta_expiry_date)'
        )
        .order('created_at', { ascending: false });

      if (!error && data) {
        setRows(data as unknown as IntegratedCandidateLicenseRow[]);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadIntegratedData();
  }, [loadIntegratedData]);

  const handleCandidatePick = (id: string) => {
    setSelectedCandidateId(id);
    const found = rows.find((r) => r.id === id);
    if (found) {
      if (found.gender === 'PEREMPUAN') setGender('PEREMPUAN');
      else setGender('LAKI-LAKI');

      const ageInfo = calculateExactAge(found.date_of_birth);
      if (ageInfo) {
        setAgeGroup(getPolriAgeGroup(ageInfo.years).group);
      }
    }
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

  const handleSaveSamaptaToCandidate = async () => {
    if (!selectedCandidateId) return;
    setSavingScore(true);
    setSuccessMsg(null);
    try {
      const { error } = await supabase
        .from('candidates')
        .update({
          samapta_a_score: samaptaResult.nilaiA,
          samapta_b_avg: samaptaResult.rataRataB,
          samapta_nkj: samaptaResult.nilaiAkhirNKJ,
          samapta_status: samaptaResult.statusKelulusan,
        })
        .eq('id', selectedCandidateId);

      if (!error) {
        setSuccessMsg(
          `Nilai Kesamaptaan Polri (NKJ: ${samaptaResult.nilaiAkhirNKJ} — ${samaptaResult.statusKelulusan}) berhasil disimpan ke profil kandidat.`
        );
        loadIntegratedData();
      }
    } finally {
      setSavingScore(false);
    }
  };

  const filteredRows = rows.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const ktaNum =
      r.kta_number || r.satpam_kta_records?.[0]?.kta_number || '';
    return (
      (r.nip || '').toLowerCase().includes(q) ||
      r.full_name.toLowerCase().includes(q) ||
      (r.sim_number || '').includes(q) ||
      ktaNum.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600"/>
          <span>{successMsg}</span>
        </div>
      )}

      {/* Kalkulator Tes Jasmani Polri (Kesamaptaan A & B) */}
      <div className="rounded-3xl border border-[#B87A68]/25 bg-white/95 p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#B87A68]/15 pb-3">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-[#B87A68]"/>
            <div>
              <h2 className="text-base font-extrabold text-[#3B261D]">
                Kalkulator Tes Jasmani Polri (Standar Kesamaptaan A &amp; B)
              </h2>
              <p className="text-xs font-semibold text-[#7A5140]">
                Penilaian otomatis berbasis Jenis Kelamin &amp; Golongan Umur Polri
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Pilih Tenaga Kerja (Auto-deteksi Gender &amp; Golongan Umur)
            </label>
            <select
              value={selectedCandidateId}
              onChange={(e) => handleCandidatePick(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-3 py-2 text-sm font-semibold text-[#3B261D]"
            >
              <option value="">-- Pilih Kandidat / Simulasi Mandiri --</option>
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
              Golongan Umur Polri
            </label>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as PolriAgeGroup)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="GOL_I">Golongan I (18 – 30 Tahun)</option>
              <option value="GOL_II">Golongan II (31 – 40 Tahun)</option>
              <option value="GOL_III">Golongan III (41 – 50 Tahun)</option>
              <option value="GOL_IV">Golongan IV (≥ 51 Tahun)</option>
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

        {selectedCandidateId && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={savingScore}
              onClick={handleSaveSamaptaToCandidate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-5 py-2.5 text-xs font-extrabold text-[#E2A97E] transition hover:bg-[#523629]"
            >
              <Save className="h-4 w-4"/>
              <span>Simpan Hasil Samapta ke Profil Tenaga Kerja</span>
            </button>
          </div>
        )}
      </div>

      {/* Tabel Terintegrasi Otomatis Data SIM, KTA & Nilai Samapta dari Data Diri */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#B87A68]"/>
            <div>
              <h3 className="text-sm font-extrabold text-[#3B261D]">
                Integrasi Otomatis Data SIM, KTA Satpam &amp; Nilai Samapta
              </h3>
              <p className="text-[11px] font-semibold text-[#7A5140]">
                Data otomatis tertarik dari input Data Diri Tenaga Kerja &amp; Portal Pelamar
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400"/>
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
                <th className="px-4 py-3">NIP &amp; Nama Tenaga Kerja</th>
                <th className="px-4 py-3">Data SIM (Auto dari Data Diri)</th>
                <th className="px-4 py-3">Data KTA Satpam (Auto dari Data Diri)</th>
                <th className="px-4 py-3">Hasil Kesamaptaan (NKJ)</th>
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
                  const ktaRec = row.satpam_kta_records?.[0];
                  const ktaNum = row.kta_number || ktaRec?.kta_number;
                  const ijazahNum =
                    row.satpam_ijazah_number || ktaRec?.satpam_ijazah_number;
                  const ktaExp =
                    row.kta_expiry_date || ktaRec?.kta_expiry_date;

                  return (
                    <tr key={row.id} className="hover:bg-[#FDF8F3]">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[#3B261D]">
                          {row.nip || '-'}
                        </div>
                        <div className="font-semibold text-stone-900">
                          {row.full_name}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        {row.sim_type || row.sim_number ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1 font-bold text-[#3B261D]">
                              <CreditCard className="h-3.5 w-3.5 text-[#B87A68]"/>
                              <span>
                                {row.sim_type || 'SIM'} — {row.sim_number || '-'}
                              </span>
                            </div>
                            {row.sim_expiry_date && (
                              <div className="text-[11px] text-stone-500">
                                Berlaku s/d:{' '}
                                {formatTanggalIndonesia(row.sim_expiry_date)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-stone-400">Tidak memiliki SIM</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {ktaNum ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1 font-bold text-[#3B261D]">
                              <ShieldCheck className="h-3.5 w-3.5 text-[#6B8068]"/>
                              <span>No. KTA: {ktaNum}</span>
                            </div>
                            <div className="text-[11px] text-stone-600">
                              Ijazah: {ijazahNum || '-'} • Exp:{' '}
                              {ktaExp ? formatTanggalIndonesia(ktaExp) : '-'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400">Non-Satpam / Belum ada KTA</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {row.samapta_nkj ? (
                          <div>
                            <span className="font-mono font-extrabold text-[#3B261D]">
                              NKJ: {row.samapta_nkj}
                            </span>{' '}
                            <span className="text-stone-500">
                              (A: {row.samapta_a_score} | B: {row.samapta_b_avg})
                            </span>
                            <div>
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                  (row.samapta_status || '').startsWith('LULUS')
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {row.samapta_status}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400">Belum dinilai</span>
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
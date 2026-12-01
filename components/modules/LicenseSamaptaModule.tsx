'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateDetailedAge,
  calculatePolriSamapta,
} from '@/lib/hrCalculations';
import {
  Award,
  CheckCircle2,
  Edit3,
  FileBadge2,
  Save,
  Trash2,
} from 'lucide-react';

interface CandidateLicenseRow {
  id: string;
  nip: string;
  full_name: string;
  gender: string | null;
  birth_date: string | null;
  sim_type: string | null;
  sim_number: string | null;
  sim_expiry: string | null;
  kta_number: string | null;
  kta_qualification: string | null;
  kta_expiry: string | null;
  reg_kta_number: string | null;
}

export default function LicenseSamaptaModule() {
  const supabase = createClient();

  const [candidates, setCandidates] = useState<CandidateLicenseRow[]>([]);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const [assessments, setAssessments] = useState<Array<Record<string, unknown>>>(
    []
  );
  const [editingAssessmentId, setEditingAssessmentId] = useState<string | null>(
    null
  );

  // Data SIM & KTA (Auto muncul dari Data Diri & bisa diperbarui langsung)
  const [simType, setSimType] = useState('');
  const [simNumber, setSimNumber] = useState('');
  const [simExpiry, setSimExpiry] = useState('');
  const [ktaQualification, setKtaQualification] = useState('');
  const [ktaNumber, setKtaNumber] = useState('');
  const [regKtaNumber, setRegKtaNumber] = useState('');
  const [ktaExpiry, setKtaExpiry] = useState('');

  // Input Kalkulator Kesamaptaan Polri A & B
  const [gender, setGender] = useState<'LAKI-LAKI' | 'PEREMPUAN'>('LAKI-LAKI');
  const [ageYears, setAgeYears] = useState<number>(25);
  const [lariMeter, setLariMeter] = useState<number>(2800);
  const [pullUpChinning, setPullUpChinning] = useState<number>(10);
  const [sitUp, setSitUp] = useState<number>(32);
  const [pushUp, setPushUp] = useState<number>(32);
  const [shuttleRunSec, setShuttleRunSec] = useState<number>(17.2);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadAll = async () => {
    const [candRes, samRes] = await Promise.all([
      supabase
        .from('candidates')
        .select(
          'id, nip, full_name, gender, birth_date, sim_type, sim_number, sim_expiry, kta_number, kta_qualification, kta_expiry, reg_kta_number'
        )
        .order('nip', { ascending: false }),
      supabase
        .from('samapta_assessments')
        .select('*, candidates(nip, full_name)')
        .order('created_at', { ascending: false }),
    ]);

    if (candRes.data) setCandidates(candRes.data);
    if (samRes.data) setAssessments(samRes.data);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-isi SIM, KTA, Jenis Kelamin & Umur saat tenaga kerja dipilih
  const handleSelectCandidate = (id: string) => {
    setSelectedCandidateId(id);
    const c = candidates.find((item) => item.id === id);
    if (!c) return;

    setSimType(c.sim_type || '');
    setSimNumber(c.sim_number || '');
    setSimExpiry(c.sim_expiry || '');
    setKtaQualification(c.kta_qualification || '');
    setKtaNumber(c.kta_number || '');
    setRegKtaNumber(c.reg_kta_number || '');
    setKtaExpiry(c.kta_expiry || '');

    setGender(c.gender === 'PEREMPUAN' ? 'PEREMPUAN' : 'LAKI-LAKI');
    const age = calculateDetailedAge(c.birth_date);
    if (age) {
      setAgeYears(age.years);
    }
  };

  const samaptaResult = calculatePolriSamapta({
    gender,
    ageYears,
    lariMeter,
    pullUpChinning,
    sitUp,
    pushUp,
    shuttleRunSec,
  });

  const handleSaveLicenseAndSamapta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidateId) return;

    setSaving(true);
    setToast(null);
    try {
      // 1. Sinkronkan SIM, KTA & Nilai Samapta ke tabel candidates
      await supabase
        .from('candidates')
        .update({
          sim_type: simType || null,
          sim_number: simNumber.trim().toUpperCase() || null,
          sim_expiry: simExpiry || null,
          kta_qualification: ktaQualification || null,
          kta_number: ktaNumber.trim().toUpperCase() || null,
          reg_kta_number: regKtaNumber.trim().toUpperCase() || null,
          kta_expiry: ktaExpiry || null,
          samapta_grade: samaptaResult.statusKelulusan,
          samapta_score: samaptaResult.nilaiAkhirNkj,
        })
        .eq('id', selectedCandidateId);

      // 2. Simpan / Update Rekap Penilaian Kesamaptaan Polri
      const assessmentPayload = {
        candidate_id: selectedCandidateId,
        gender,
        age_years: ageYears,
        age_group: samaptaResult.ageGroupLabel,
        lari_12_menit_meter: lariMeter,
        nilai_samapta_a: samaptaResult.nilaiSamaptaA,
        pull_up_atau_chinning: pullUpChinning,
        nilai_pull_up: samaptaResult.nilaiPullUpChinning,
        sit_up: sitUp,
        nilai_sit_up: samaptaResult.nilaiSitUp,
        push_up: pushUp,
        nilai_push_up: samaptaResult.nilaiPushUp,
        shuttle_run_detik: shuttleRunSec,
        nilai_shuttle_run: samaptaResult.nilaiShuttleRun,
        rata_rata_samapta_b: samaptaResult.rataRataSamaptaB,
        nilai_akhir_nkj: samaptaResult.nilaiAkhirNkj,
        status_kelulusan: samaptaResult.statusKelulusan,
        updated_at: new Date().toISOString(),
      };

      if (editingAssessmentId) {
        await supabase
          .from('samapta_assessments')
          .update(assessmentPayload)
          .eq('id', editingAssessmentId);
        setEditingAssessmentId(null);
        setToast('Data Lisensi & Penilaian Kesamaptaan Polri berhasil diperbarui.');
      } else {
        await supabase.from('samapta_assessments').insert(assessmentPayload);
        setToast('Data Lisensi & Penilaian Kesamaptaan Polri berhasil disimpan.');
      }

      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAssessment = async (id: string) => {
    await supabase.from('samapta_assessments').delete().eq('id', id);
    setToast('Record penilaian Kesamaptaan berhasil dihapus.');
    await loadAll();
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      <form
        onSubmit={handleSaveLicenseAndSamapta}
        className="space-y-6 rounded-3xl border border-[#B87A68]/25 bg-white/90 p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B87A68]/15 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3B261D] text-[#E2A97E]">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#3B261D]">
                Modul Lisensi (SIM &amp; KTA) &amp; Kalkulator Kesamaptaan Polri
              </h2>
              <p className="text-xs font-semibold text-[#7A5140]">
                Data SIM &amp; KTA otomatis termuat dari Data Diri Tenaga Kerja
              </p>
            </div>
          </div>
        </div>

        {/* Pilih Tenaga Kerja */}
        <div>
          <label className="mb-1 block text-xs font-bold text-[#3B261D]">
            Pilih Tenaga Kerja (NIP / Nama) *
          </label>
          <select
            required
            value={selectedCandidateId}
            onChange={(e) => handleSelectCandidate(e.target.value)}
            className="w-full rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-3.5 py-2.5 text-xs font-bold text-[#3B261D]"
          >
            <option value="">-- Pilih Tenaga Kerja untuk Auto-Load SIM &amp; KTA --</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nip} — {c.full_name}
              </option>
            ))}
          </select>
        </div>

        {/* Bagian 1: Data SIM & KTA Terintegrasi Otomatis */}
        <div className="rounded-2xl border border-[#8F9E8B]/40 bg-[#EDF3EC]/45 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-extrabold text-[#3B261D]">
            <FileBadge2 className="h-4 w-4 text-[#6B8068]" />
            <span>Data SIM &amp; KTA Satpam (Auto-Sync dengan Data Diri &amp; Modul KTA)</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold">Jenis SIM</label>
              <input
                type="text"
                value={simType}
                onChange={(e) => setSimType(e.target.value)}
                placeholder="SIM A / B1 / C"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Nomor SIM</label>
              <input
                type="text"
                value={simNumber}
                onChange={(e) => setSimNumber(e.target.value)}
                placeholder="Nomor SIM"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-mono text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Masa Berlaku SIM</label>
              <input
                type="date"
                value={simExpiry}
                onChange={(e) => setSimExpiry(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Kualifikasi KTA</label>
              <input
                type="text"
                value={ktaQualification}
                onChange={(e) => setKtaQualification(e.target.value)}
                placeholder="GADA PRATAMA / MADYA"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Nomor KTA Satpam</label>
              <input
                type="text"
                value={ktaNumber}
                onChange={(e) => setKtaNumber(e.target.value)}
                placeholder="Nomor KTA"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-mono text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">No. Reg. KTA / Ijazah</label>
              <input
                type="text"
                value={regKtaNumber}
                onChange={(e) => setRegKtaNumber(e.target.value)}
                placeholder="No. Registrasi"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-mono text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Masa Berlaku KTA</label>
              <input
                type="date"
                value={ktaExpiry}
                onChange={(e) => setKtaExpiry(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
          </div>
        </div>

        {/* Bagian 2: Kalkulator Tes Jasmani Polri (Kesamaptaan A & B) */}
        <div className="rounded-2xl border border-[#B87A68]/30 bg-[#FDF8F3] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#3B261D]">
              Kalkulator Tes Jasmani Polri (Standar Kesamaptaan A &amp; B)
            </h3>
            <span className="rounded-full bg-[#3B261D] px-3 py-1 text-xs font-extrabold text-[#E2A97E]">
              {samaptaResult.ageGroupLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold">Jenis Kelamin</label>
              <select
                value={gender}
                onChange={(e) =>
                  setGender(e.target.value as 'LAKI-LAKI' | 'PEREMPUAN')
                }
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold"
              >
                <option value="LAKI-LAKI">LAKI-LAKI</option>
                <option value="PEREMPUAN">PEREMPUAN</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                Usia Peserta (Tahun)
              </label>
              <input
                type="number"
                min={18}
                max={60}
                value={ageYears}
                onChange={(e) => setAgeYears(Number(e.target.value))}
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 font-mono text-xs font-extrabold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                Samapta A: Lari 12 Menit (Meter)
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={lariMeter}
                onChange={(e) => setLariMeter(Number(e.target.value))}
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 font-mono text-xs font-extrabold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                {gender === 'LAKI-LAKI'
                  ? 'Samapta B1: Pull Up (1 Menit)'
                  : 'Samapta B1: Chinning (1 Menit)'}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={pullUpChinning}
                onChange={(e) => setPullUpChinning(Number(e.target.value))}
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 font-mono text-xs font-extrabold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                Samapta B2: Sit Up (1 Menit)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={sitUp}
                onChange={(e) => setSitUp(Number(e.target.value))}
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 font-mono text-xs font-extrabold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                Samapta B3: Push Up (1 Menit)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={pushUp}
                onChange={(e) => setPushUp(Number(e.target.value))}
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 font-mono text-xs font-extrabold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                Samapta B4: Shuttle Run 3x10m (Detik)
              </label>
              <input
                type="number"
                step="0.1"
                min={10}
                max={40}
                value={shuttleRunSec}
                onChange={(e) => setShuttleRunSec(Number(e.target.value))}
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 font-mono text-xs font-extrabold"
              />
            </div>
          </div>

          {/* Tabel Akhir Penilaian Kesamaptaan A & B */}
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#B87A68]/30 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#3B261D] text-[#E2A97E]">
                <tr>
                  <th className="px-4 py-2.5">Nilai Samapta A (Lari 12 Menit)</th>
                  <th className="px-4 py-2.5">Rincian Item Samapta B</th>
                  <th className="px-4 py-2.5">Rata-rata Nilai Samapta B</th>
                  <th className="px-4 py-2.5">Nilai Akhir (NKJ)</th>
                  <th className="px-4 py-2.5">Status Kelulusan</th>
                </tr>
              </thead>
              <tbody>
                <tr className="font-extrabold text-[#3B261D]">
                  <td className="px-4 py-3 font-mono text-base">
                    {samaptaResult.nilaiSamaptaA.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-[11px] font-semibold text-stone-600">
                    {gender === 'LAKI-LAKI' ? 'Pull Up' : 'Chinning'}:{' '}
                    <span className="font-mono font-bold text-[#3B261D]">
                      {samaptaResult.nilaiPullUpChinning}
                    </span>{' '}
                    • Sit Up:{' '}
                    <span className="font-mono font-bold text-[#3B261D]">
                      {samaptaResult.nilaiSitUp}
                    </span>{' '}
                    • Push Up:{' '}
                    <span className="font-mono font-bold text-[#3B261D]">
                      {samaptaResult.nilaiPushUp}
                    </span>{' '}
                    • Shuttle Run:{' '}
                    <span className="font-mono font-bold text-[#3B261D]">
                      {samaptaResult.nilaiShuttleRun}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-base">
                    {samaptaResult.rataRataSamaptaB.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 font-mono text-lg text-[#9A6351]">
                    {samaptaResult.nilaiAkhirNkj.toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold ${
                        samaptaResult.statusKelulusan.startsWith('MEMENUHI')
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
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#B87A68] to-[#9E6250] px-6 py-3 text-xs font-extrabold text-white shadow-md hover:brightness-105 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>
              {saving
                ? 'Menyimpan...'
                : 'Simpan Lisensi & Hasil Tes Kesamaptaan'}
            </span>
          </button>
        </div>
      </form>

      {/* Riwayat Hasil Tes Kesamaptaan Polri */}
      <div className="rounded-3xl border border-[#B87A68]/25 bg-white/90 p-6 shadow-sm">
        <h3 className="mb-4 text-base font-extrabold text-[#3B261D]">
          Rekap Penilaian Kesamaptaan Jasmani Polri ({assessments.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#3B261D] text-[#E2A97E]">
              <tr>
                <th className="px-3 py-2.5">NIP &amp; Nama</th>
                <th className="px-3 py-2.5">Golongan Umur</th>
                <th className="px-3 py-2.5">Samapta A</th>
                <th className="px-3 py-2.5">Rata-rata B</th>
                <th className="px-3 py-2.5">Nilai Akhir (NKJ)</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {assessments.map((a) => {
                const cand = a.candidates as {
                  nip?: string;
                  full_name?: string;
                } | null;
                return (
                  <tr key={String(a.id)} className="hover:bg-[#FAF0E6]/50">
                    <td className="px-3 py-2.5">
                      <span className="font-mono font-extrabold text-[#9A6351]">
                        {cand?.nip || '-'}
                      </span>
                      <p className="font-bold text-[#3B261D]">
                        {cand?.full_name || '-'}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">{String(a.age_group)}</td>
                    <td className="px-3 py-2.5 font-mono font-bold">
                      {String(a.nilai_samapta_a)}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold">
                      {String(a.rata_rata_samapta_b)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-sm font-extrabold text-[#3B261D]">
                      {String(a.nilai_akhir_nkj)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          String(a.status_kelulusan).startsWith('MEMENUHI')
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {String(a.status_kelulusan)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAssessmentId(String(a.id));
                            setSelectedCandidateId(String(a.candidate_id));
                            setGender(
                              a.gender === 'PEREMPUAN'
                                ? 'PEREMPUAN'
                                : 'LAKI-LAKI'
                            );
                            setAgeYears(Number(a.age_years || 25));
                            setLariMeter(Number(a.lari_12_menit_meter || 2500));
                            setPullUpChinning(
                              Number(a.pull_up_atau_chinning || 8)
                            );
                            setSitUp(Number(a.sit_up || 30));
                            setPushUp(Number(a.push_up || 30));
                            setShuttleRunSec(
                              Number(a.shuttle_run_detik || 17.5)
                            );
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="rounded-lg border border-amber-300 bg-amber-50 p-1.5 text-amber-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAssessment(String(a.id))}
                          className="rounded-lg border border-red-300 bg-red-50 p-1.5 text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
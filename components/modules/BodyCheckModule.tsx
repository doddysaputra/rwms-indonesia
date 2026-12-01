'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  ASIAN_BMI_CLASSIFICATION_TABLE,
  calculateAsianBMI,
} from '@/lib/rwms-utils';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Scale,
  Search,
  Stethoscope,
  Trash2,
} from 'lucide-react';

interface CandidateOption {
  id: string;
  nip: string | null;
  full_name: string;
}

interface BodyCheckRecord {
  id: string;
  candidate_id: string;
  postur_badan: string;
  tipe_badan: string;
  tinggi_badan_cm: number;
  berat_badan_kg: number;
  bmi_value: number;
  bmi_category: string;
  tato: string;
  tindik: string;
  cacat_fisik: string;
  berkacamata: string;
  bola_mata: string;
  penglihatan: string;
  buta_warna: string;
  pendengaran: string;
  bentuk_kaki: string;
  varises: string;
  hernia: string;
  warna_kulit: string;
  kesehatan_kulit: string;
  jerawat: string;
  gigi_kebersihan: string;
  gigi_kelengkapan: string;
  suhu_tubuh: string;
  tekanan_darah: string;
  detak_jantung: string;
  pernapasan: string;
  catatan: string | null;
  created_at: string;
  candidates?: {
    id: string;
    nip: string | null;
    full_name: string;
  } | null;
}

export default function BodyCheckModule() {
  const supabase = createClient();

  const [candidates, setCandidates] = useState<CandidateOption[]>([]);
  const [records, setRecords] = useState<BodyCheckRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [candidateId, setCandidateId] = useState('');
  const [posturBadan, setPosturBadan] = useState('TEGAP / IDEAL');
  const [tipeBadan, setTipeBadan] = useState('ATLETIS');
  const [tinggiCm, setTinggiCm] = useState('');
  const [beratKg, setBeratKg] = useState('');

  const [tato, setTato] = useState('TIDAK');
  const [tindik, setTindik] = useState('TIDAK');
  const [cacatFisik, setCacatFisik] = useState('TIDAK ADA');
  const [berkacamata, setBerkacamata] = useState('TIDAK');
  const [bolaMata, setBolaMata] = useState('NORMAL SEJAJAR');
  const [penglihatan, setPenglihatan] = useState('NORMAL');
  const [butaWarna, setButaWarna] = useState('NORMAL');
  const [pendengaran, setPendengaran] = useState('NORMAL');
  const [bentukKaki, setBentukKaki] = useState('NORMAL');
  const [varises, setVarises] = useState('NORMAL');
  const [hernia, setHernia] = useState('TIDAK');
  const [warnaKulit, setWarnaKulit] = useState('SAWO MATANG');
  const [kesehatanKulit, setKesehatanKulit] = useState('NORMAL');
  const [jerawat, setJerawat] = useState('TIDAK ADA');
  const [gigiKebersihan, setGigiKebersihan] = useState('BERSIH');
  const [gigiKelengkapan, setGigiKelengkapan] = useState('LENGKAP');
  const [suhuTubuh, setSuhuTubuh] = useState('NORMAL');
  const [tekananDarah, setTekananDarah] = useState('NORMAL');
  const [detakJantung, setDetakJantung] = useState('NORMAL');
  const [pernapasan, setPernapasan] = useState('NORMAL');
  const [catatan, setCatatan] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [candRes, bcRes] = await Promise.all([
        supabase
          .from('candidates')
          .select('id, nip, full_name')
          .order('full_name', { ascending: true }),
        supabase
          .from('candidate_body_checks')
          .select('*, candidates(id, nip, full_name)')
          .order('created_at', { ascending: false }),
      ]);

      if (!candRes.error && candRes.data) {
        setCandidates(candRes.data as CandidateOption[]);
      }
      if (!bcRes.error && bcRes.data) {
        setRecords(bcRes.data as unknown as BodyCheckRecord[]);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const bmiResult = calculateAsianBMI(
    parseFloat(tinggiCm || '0'),
    parseFloat(beratKg || '0')
  );

  const resetForm = () => {
    setEditingId(null);
    setCandidateId('');
    setPosturBadan('TEGAP / IDEAL');
    setTipeBadan('ATLETIS');
    setTinggiCm('');
    setBeratKg('');
    setTato('TIDAK');
    setTindik('TIDAK');
    setCacatFisik('TIDAK ADA');
    setBerkacamata('TIDAK');
    setBolaMata('NORMAL SEJAJAR');
    setPenglihatan('NORMAL');
    setButaWarna('NORMAL');
    setPendengaran('NORMAL');
    setBentukKaki('NORMAL');
    setVarises('NORMAL');
    setHernia('TIDAK');
    setWarnaKulit('SAWO MATANG');
    setKesehatanKulit('NORMAL');
    setJerawat('TIDAK ADA');
    setGigiKebersihan('BERSIH');
    setGigiKelengkapan('LENGKAP');
    setSuhuTubuh('NORMAL');
    setTekananDarah('NORMAL');
    setDetakJantung('NORMAL');
    setPernapasan('NORMAL');
    setCatatan('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!candidateId) {
      setErrorMsg('Tenaga Kerja / Kandidat wajib dipilih.');
      return;
    }
    if (!bmiResult) {
      setErrorMsg('Tinggi Badan (Cm) dan Berat Badan (Kg) wajib diisi dengan benar.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        candidate_id: candidateId,
        postur_badan: posturBadan,
        tipe_badan: tipeBadan,
        tinggi_badan_cm: parseFloat(tinggiCm),
        berat_badan_kg: parseFloat(beratKg),
        bmi_value: bmiResult.bmi,
        bmi_category: bmiResult.category,
        tato,
        tindik,
        cacat_fisik: cacatFisik,
        berkacamata: berkacamata,
        bola_mata: bolaMata,
        penglihatan,
        buta_warna: butaWarna,
        pendengaran,
        bentuk_kaki: bentukKaki,
        varises,
        hernia,
        warna_kulit: warnaKulit,
        kesehatan_kulit: kesehatanKulit,
        jerawat,
        gigi_kebersihan: gigiKebersihan,
        gigi_kelengkapan: gigiKelengkapan,
        suhu_tubuh: suhuTubuh,
        tekanan_darah: tekananDarah,
        detak_jantung: detakJantung,
        pernapasan,
        catatan: catatan.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error } = await supabase
          .from('candidate_body_checks')
          .update(payload)
          .eq('id', editingId);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setSuccessMsg('Data hasil Cek Fisik (Body Check) berhasil diperbarui.');
      } else {
        const { error } = await supabase
          .from('candidate_body_checks')
          .insert(payload);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setSuccessMsg('Data hasil Cek Fisik (Body Check) berhasil disimpan.');
      }

      resetForm();
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (rec: BodyCheckRecord) => {
    setEditingId(rec.id);
    setCandidateId(rec.candidate_id);
    setPosturBadan(rec.postur_badan);
    setTipeBadan(rec.tipe_badan);
    setTinggiCm(String(rec.tinggi_badan_cm));
    setBeratKg(String(rec.berat_badan_kg));
    setTato(rec.tato);
    setTindik(rec.tindik);
    setCacatFisik(rec.cacat_fisik);
    setBerkacamata(rec.berkacamata);
    setBolaMata(rec.bola_mata);
    setPenglihatan(rec.penglihatan);
    setButaWarna(rec.buta_warna);
    setPendengaran(rec.pendengaran);
    setBentukKaki(rec.bentuk_kaki);
    setVarises(rec.varises);
    setHernia(rec.hernia);
    setWarnaKulit(rec.warna_kulit);
    setKesehatanKulit(rec.kesehatan_kulit);
    setJerawat(rec.jerawat);
    setGigiKebersihan(rec.gigi_kebersihan);
    setGigiKelengkapan(rec.gigi_kelengkapan);
    setSuhuTubuh(rec.suhu_tubuh);
    setTekananDarah(rec.tekanan_darah);
    setDetakJantung(rec.detak_jantung);
    setPernapasan(rec.pernapasan);
    setCatatan(rec.catatan || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from('candidate_body_checks')
      .delete()
      .eq('id', id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    loadData();
  };

  const filteredRecords = records.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (r.candidates?.nip || '').toLowerCase().includes(q) ||
      (r.candidates?.full_name || '').toLowerCase().includes(q) ||
      r.bmi_category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600"/>
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600"/>
          <span>{successMsg}</span>
        </div>
      )}

      {/* Form Input Cek Fisik (Body Check) - Khusus Akses Admin */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-3xl border border-[#B87A68]/25 bg-white/95 p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B87A68]/15 pb-3">
          <div className="flex items-center gap-2.5">
            <Stethoscope className="h-5 w-5 text-[#B87A68]"/>
            <div>
              <h2 className="text-base font-extrabold text-[#3B261D]">
                {editingId
                  ? 'Edit Hasil Cek Fisik (Body Check)'
                  : 'Modul Hasil Cek Fisik (Body Check) — Khusus Admin'}
              </h2>
              <p className="text-xs font-semibold text-[#7A5140]">
                Terintegrasi langsung dengan Data Diri Tenaga Kerja &amp; Talent Pool
              </p>
            </div>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
            >
              Batal Edit
            </button>
          )}
        </div>

        {/* Pilihan Kandidat + Postur + Tipe Badan */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              TENAGA KERJA (NIP / NAMA) *
            </label>
            <select
              required
              value={candidateId}
              onChange={(e) => setCandidateId(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-3 py-2 text-sm font-semibold text-[#3B261D] focus:border-[#B87A68] focus:outline-none"
            >
              <option value="">-- Pilih Tenaga Kerja --</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nip ? `${c.nip} - ${c.full_name}` : c.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              POSTUR BADAN *
            </label>
            <select
              value={posturBadan}
              onChange={(e) => setPosturBadan(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="TEGAP / IDEAL">TEGAP / IDEAL</option>
              <option value="BUNGKUK / CONDONG">BUNGKUK / CONDONG</option>
              <option value="SKOLIOSIS / LENGKUNG">SKOLIOSIS / LENGKUNG</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              TIPE BADAN *
            </label>
            <select
              value={tipeBadan}
              onChange={(e) => setTipeBadan(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="ATLETIS">ATLETIS</option>
              <option value="KURUS / RAMPING">KURUS / RAMPING</option>
              <option value="GEMUK / BESAR">GEMUK / BESAR</option>
            </select>
          </div>
        </div>

        {/* Kalkulator BMI / IMT Standar Populasi Asia */}
        <div className="rounded-2xl border border-[#8F9E8B]/40 bg-[#FAF0E6]/60 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#B87A68]"/>
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#3B261D]">
              Kalkulator BMI / IMT (Standar Populasi Asia — Kemenkes RI)
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="grid grid-cols-2 gap-3 lg:col-span-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  TINGGI BADAN (Cm) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={tinggiCm}
                  onChange={(e) => setTinggiCm(e.target.value)}
                  placeholder="Contoh: 170"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-mono text-sm font-bold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  BERAT BADAN (Kg) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={beratKg}
                  onChange={(e) => setBeratKg(e.target.value)}
                  placeholder="Contoh: 64"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-mono text-sm font-bold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                />
              </div>

              {bmiResult && (
                <div className="col-span-2 rounded-xl border border-[#B87A68]/30 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#7A5140]">
                      Skor IMT Asia:
                    </span>
                    <span className="font-mono text-lg font-extrabold text-[#3B261D]">
                      {bmiResult.bmi} kg/m²
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <span
                      className={`inline-block rounded-full border px-3 py-0.5 text-xs font-extrabold ${bmiResult.badgeClass}`}
                    >
                      {bmiResult.category}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-stone-600">
                    {bmiResult.recommendation}
                  </p>
                </div>
              )}
            </div>

            {/* Tabel Klasifikasi IMT Populasi Asia */}
            <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white lg:col-span-8">
              <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
                <thead className="bg-[#3B261D] text-stone-100">
                  <tr>
                    <th className="px-3 py-2">Rentang IMT (kg/m²)</th>
                    <th className="px-3 py-2">Klasifikasi Populasi Asia</th>
                    <th className="px-3 py-2">Keterangan Klinis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {ASIAN_BMI_CLASSIFICATION_TABLE.map((row) => {
                    const isCurrent = bmiResult?.category === row.category;
                    return (
                      <tr
                        key={row.range}
                        className={
                          isCurrent
                            ? 'bg-[#EDF3EC] font-bold text-[#3B261D]'
                            : 'text-stone-700'
                        }
                      >
                        <td className="whitespace-nowrap px-3 py-1.5 font-mono">
                          {row.range}
                        </td>
                        <td className="px-3 py-1.5">{row.category}</td>
                        <td className="px-3 py-1.5 text-[11px]">{row.risk}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Grid 20 Parameter Pemeriksaan Fisik Lengkap */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              TATO
            </label>
            <select
              value={tato}
              onChange={(e) => setTato(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="TIDAK">TIDAK</option>
              <option value="ADA BEKAS TATO">ADA BEKAS TATO</option>
              <option value="BERTATO">BERTATO</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              TINDIK
            </label>
            <select
              value={tindik}
              onChange={(e) => setTindik(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="TIDAK">TIDAK</option>
              <option value="ADA BEKAS TINDIK">ADA BEKAS TINDIK</option>
              <option value="BERTINDIK">BERTINDIK</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              CACAT FISIK
            </label>
            <select
              value={cacatFisik}
              onChange={(e) => setCacatFisik(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="TIDAK ADA">TIDAK ADA</option>
              <option value="CACAT RINGAN">CACAT RINGAN</option>
              <option value="CACAT SEDANG">CACAT SEDANG</option>
              <option value="CACAT BERAT">CACAT BERAT</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              BERKACAMATA
            </label>
            <select
              value={berkacamata}
              onChange={(e) => setBerkacamata(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="TIDAK">TIDAK</option>
              <option value="YA MINUS">YA MINUS</option>
              <option value="YA PLUS">YA PLUS</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              BOLA MATA
            </label>
            <select
              value={bolaMata}
              onChange={(e) => setBolaMata(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL SEJAJAR">NORMAL SEJAJAR</option>
              <option value="KURANG SEJAJAR">KURANG SEJAJAR</option>
              <option value="TIDAK SEJAJAR">TIDAK SEJAJAR</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              PENGLIHATAN
            </label>
            <select
              value={penglihatan}
              onChange={(e) => setPenglihatan(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="SILINDER">SILINDER</option>
              <option value="MINUS RINGAN">MINUS RINGAN</option>
              <option value="MINUS BERAT">MINUS BERAT</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              BUTA WARNA
            </label>
            <select
              value={butaWarna}
              onChange={(e) => setButaWarna(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="MERAGUKAN">MERAGUKAN</option>
              <option value="BUTA WARNA PARSIAL">BUTA WARNA PARSIAL</option>
              <option value="BUTA WARNA TOTAL">BUTA WARNA TOTAL</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              PENDENGARAN
            </label>
            <select
              value={pendengaran}
              onChange={(e) => setPendengaran(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="TULI RINGAN">TULI RINGAN</option>
              <option value="TULI SEDANG">TULI SEDANG</option>
              <option value="TULI BERAT">TULI BERAT</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              BENTUK KAKI
            </label>
            <select
              value={bentukKaki}
              onChange={(e) => setBentukKaki(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="BENTUK X">BENTUK X</option>
              <option value="BENTUK O">BENTUK O</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              VARISES
            </label>
            <select
              value={varises}
              onChange={(e) => setVarises(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="RINGAN">RINGAN</option>
              <option value="SEDANG">SEDANG</option>
              <option value="BERAT">BERAT</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              HERNIA
            </label>
            <select
              value={hernia}
              onChange={(e) => setHernia(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="TIDAK">TIDAK</option>
              <option value="YA">YA</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              WARNA KULIT
            </label>
            <select
              value={warnaKulit}
              onChange={(e) => setWarnaKulit(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="SAWO MATANG">SAWO MATANG</option>
              <option value="KUNING">KUNING</option>
              <option value="PUTIH">PUTIH</option>
              <option value="HITAM">HITAM</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              KESEHATAN KULIT
            </label>
            <select
              value={kesehatanKulit}
              onChange={(e) => setKesehatanKulit(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="KELAINAN RINGAN">KELAINAN RINGAN</option>
              <option value="KELAINAN SEDANG">KELAINAN SEDANG</option>
              <option value="KELAINAN BERAT">KELAINAN BERAT</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              JERAWAT
            </label>
            <select
              value={jerawat}
              onChange={(e) => setJerawat(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="TIDAK ADA">TIDAK ADA</option>
              <option value="RINGAN">RINGAN</option>
              <option value="SEDANG">SEDANG</option>
              <option value="BERAT">BERAT</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              GIGI (KEBERSIHAN)
            </label>
            <select
              value={gigiKebersihan}
              onChange={(e) => setGigiKebersihan(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="BERSIH">BERSIH</option>
              <option value="KUNING / HITAM">KUNING / HITAM</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              GIGI (KELENGKAPAN)
            </label>
            <select
              value={gigiKelengkapan}
              onChange={(e) => setGigiKelengkapan(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="LENGKAP">LENGKAP</option>
              <option value="TIDAK LENGKAP">TIDAK LENGKAP</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              SUHU TUBUH
            </label>
            <select
              value={suhuTubuh}
              onChange={(e) => setSuhuTubuh(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="HIPOTERMIA">HIPOTERMIA</option>
              <option value="DEMAM">DEMAM</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              TEKANAN DARAH
            </label>
            <select
              value={tekananDarah}
              onChange={(e) => setTekananDarah(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="DARAH RENDAH">DARAH RENDAH</option>
              <option value="DARTING RINGAN">DARTING RINGAN</option>
              <option value="DARTING SEDANG">DARTING SEDANG</option>
              <option value="DARTING BERAT">DARTING BERAT</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              DETAK JANTUNG
            </label>
            <select
              value={detakJantung}
              onChange={(e) => setDetakJantung(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="LAMBAT">LAMBAT</option>
              <option value="CEPAT">CEPAT</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              PERNAPASAN
            </label>
            <select
              value={pernapasan}
              onChange={(e) => setPernapasan(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="LAMBAT">LAMBAT</option>
              <option value="CEPAT">CEPAT</option>
            </select>
          </div>
        </div>

        {/* Catatan Tambahan */}
        <div>
          <label className="mb-1 block text-xs font-bold text-[#3B261D]">
            CATATAN PEMERIKSAAN FISIK
          </label>
          <textarea
            rows={2}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Ketik catatan observasi medis / fisik tambahan..."
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-6 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#523629] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#E2A97E]"/>
            <span>
              {editingId ? 'Simpan Perubahan Cek Fisik' : 'Simpan Hasil Cek Fisik'}
            </span>
          </button>
        </div>
      </form>

      {/* Tabel Rekap Hasil Cek Fisik */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#B87A68]"/>
            <h3 className="text-sm font-extrabold text-[#3B261D]">
              Rekap Hasil Cek Fisik Tenaga Kerja ({filteredRecords.length})
            </h3>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400"/>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari NIP / Nama / Kategori IMT..."
              className="w-64 rounded-xl border border-stone-300 py-1.5 pl-9 pr-3 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
            <thead className="bg-[#3B261D] uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">NIP &amp; Nama</th>
                <th className="px-4 py-3">Postur / Tipe</th>
                <th className="px-4 py-3">TB / BB &amp; IMT Asia</th>
                <th className="px-4 py-3">Mata &amp; Telinga</th>
                <th className="px-4 py-3">Tanda Vital</th>
                <th className="px-4 py-3">Tato / Tindik / Hernia</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-stone-500">
                    Memuat data cek fisik...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-stone-500">
                    Belum ada data hasil cek fisik.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#FDF8F3]">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-[#3B261D]">
                        {rec.candidates?.nip || '-'}
                      </div>
                      <div className="font-semibold text-stone-900">
                        {rec.candidates?.full_name || '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{rec.postur_badan}</div>
                      <div className="text-stone-500">{rec.tipe_badan}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold">
                        {rec.tinggi_badan_cm} cm / {rec.berat_badan_kg} kg (IMT:{' '}
                        {rec.bmi_value})
                      </div>
                      <span className="inline-block rounded-full bg-[#EDF3EC] px-2 py-0.5 text-[11px] font-bold text-[#3F5E3C]">
                        {rec.bmi_category}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div>Mata: {rec.penglihatan} / BW: {rec.buta_warna}</div>
                      <div className="text-stone-500">Dengar: {rec.pendengaran}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>TD: {rec.tekanan_darah} • Suhu: {rec.suhu_tubuh}</div>
                      <div className="text-stone-500">
                        Jantung: {rec.detak_jantung} • Napas: {rec.pernapasan}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        Tato: {rec.tato} • Tindik: {rec.tindik}
                      </div>
                      <div className="text-stone-500">
                        Hernia: {rec.hernia} • Cacat: {rec.cacat_fisik}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(rec)}
                          className="rounded-lg border border-stone-300 p-1.5 text-stone-700 hover:border-[#B87A68]"
                          title="Edit"
                        >
                          <Edit3 className="h-3.5 w-3.5"/>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rec.id)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5"/>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
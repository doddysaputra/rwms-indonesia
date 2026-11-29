'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Plus, UserPlus, CheckCircle2, XCircle } from 'lucide-react';
import type { Applicant, Branch, JobVacancy, Position } from '@/types/database.types';

export default function VacancyScreeningModule() {
  const supabase = createClient();
  const [vacancies, setVacancies] = useState<JobVacancy[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Form Lowongan Baru
  const [title, setTitle] = useState('');
  const [branchId, setBranchId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [quota, setQuota] = useState(10);
  const [salaryRange, setSalaryRange] = useState('Rp 4.800.000 - Rp 5.500.000');

  async function loadAll() {
    setLoading(true);
    const [vRes, aRes, bRes, pRes] = await Promise.all([
      supabase.from('job_vacancies').select('*, branches(name, city), positions(title, category)').order('created_at', { ascending: false }),
      supabase.from('applicants').select('*, branches(name), positions(title)').order('created_at', { ascending: false }),
      supabase.from('branches').select('*').eq('is_active', true),
      supabase.from('positions').select('*').eq('is_active', true),
    ]);
    setVacancies((vRes.data as any) ?? []);
    setApplicants((aRes.data as any) ?? []);
    setBranches((bRes.data as any) ?? []);
    setPositions((pRes.data as any) ?? []);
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

  async function handleUpdateScreening(app: Applicant, nextStatus: Applicant['screening_status']) {
    await supabase.from('applicants').update({ screening_status: nextStatus }).eq('id', app.id);
    setMsg(`Status pelamar ${app.full_name} diperbarui menjadi ${nextStatus}.`);
    await loadAll();
  }

  async function handlePromoteToCandidate(app: Applicant) {
    const samaptaInput = window.prompt(`Masukkan nilai akhir Tes Samapta untuk ${app.full_name} (0-100):`, '80');
    if (samaptaInput === null) return;
    const score = Number(samaptaInput) || 75;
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

  return (
    <div className="space-y-6">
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
        <h3 className="text-sm font-bold text-slate-900">Daftar Lowongan Kerja ({vacancies.length})</h3>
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
                  <td className="py-2 px-3">{v.branches?.name}</td>
                  <td className="py-2 px-3">{v.quota}</td>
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
        <h3 className="text-sm font-bold text-slate-900">
          Screening Pelamar &amp; Hasil Samapta ({applicants.length})
        </h3>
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
                  <th className="py-2 px-3">Status Screening</th>
                  <th className="py-2 px-3">Tindakan HR</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {applicants.map((a) => (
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

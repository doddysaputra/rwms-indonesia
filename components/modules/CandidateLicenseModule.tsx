'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ShieldCheck, UserPlus, CheckCircle } from 'lucide-react';
import type { Branch, Candidate, CandidateLicense, Position } from '@/types/database.types';

export default function CandidateLicenseModule() {
  const supabase = createClient();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [licenses, setLicenses] = useState<CandidateLicense[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Form tambah kandidat langsung
  const [fullName, setFullName] = useState('');
  const [nik, setNik] = useState('');
  const [phone, setPhone] = useState('');
  const [branchId, setBranchId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [samaptaScore, setSamaptaScore] = useState(80);

  // Form tambah lisensi
  const [licCandidateId, setLicCandidateId] = useState('');
  const [licType, setLicType] = useState('GADA_PRATAMA');
  const [licNumber, setLicNumber] = useState('');
  const [licExpiry, setLicExpiry] = useState('');

  async function loadData() {
    const [cRes, lRes, bRes, pRes] = await Promise.all([
      supabase.from('candidates').select('*, branches(name), positions(title)').order('created_at', { ascending: false }),
      supabase.from('candidate_licenses').select('*, candidates(full_name, candidate_code)').order('created_at', { ascending: false }),
      supabase.from('branches').select('*').eq('is_active', true),
      supabase.from('positions').select('*').eq('is_active', true),
    ]);
    setCandidates((cRes.data as any) ?? []);
    setLicenses((lRes.data as any) ?? []);
    setBranches((bRes.data as any) ?? []);
    setPositions((pRes.data as any) ?? []);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAddCandidate(e: React.FormEvent) {
    e.preventDefault();
    const code = `CND-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const { error } = await supabase.from('candidates').insert({
      candidate_code: code,
      full_name: fullName.trim(),
      nik: nik.trim(),
      phone: phone.trim(),
      branch_id: branchId,
      position_id: positionId,
      samapta_score: Number(samaptaScore),
      readiness_status: 'READY',
    });
    if (error) {
      setMsg(`Gagal menambah kandidat: ${error.message}`);
    } else {
      setMsg(`Kandidat ${fullName} (${code}) berhasil ditambahkan ke database.`);
      setFullName('');
      setNik('');
      setPhone('');
      await loadData();
    }
  }

  async function handleAddLicense(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('candidate_licenses').insert({
      candidate_id: licCandidateId,
      license_type: licType,
      license_number: licNumber.trim(),
      expiry_date: licExpiry,
      verification_status: 'PENDING',
    });
    if (error) {
      setMsg(`Gagal mencatat lisensi: ${error.message}`);
    } else {
      setMsg(`Lisensi ${licType} berhasil dicatat dan siap diverifikasi.`);
      setLicNumber('');
      await loadData();
    }
  }

  async function handleVerifyLicense(id: string, status: 'VERIFIED' | 'REJECTED') {
    await supabase
      .from('candidate_licenses')
      .update({ verification_status: status, verified_at: new Date().toISOString() })
      .eq('id', id);
    setMsg(`Status verifikasi lisensi diperbarui menjadi ${status}.`);
    await loadData();
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Kandidat */}
        <form onSubmit={handleAddCandidate} className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-emerald-600" /> Registrasi Kandidat Langsung
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input required placeholder="Nama Lengkap" value={fullName} onChange={(e) => setFullName(e.target.value)} className="border rounded-lg px-3 py-2" />
            <input required placeholder="NIK 16 Digit" maxLength={16} value={nik} onChange={(e) => setNik(e.target.value)} className="border rounded-lg px-3 py-2" />
            <input required placeholder="Nomor HP / WA" value={phone} onChange={(e) => setPhone(e.target.value)} className="border rounded-lg px-3 py-2" />
            <input type="number" placeholder="Skor Samapta" value={samaptaScore} onChange={(e) => setSamaptaScore(Number(e.target.value))} className="border rounded-lg px-3 py-2" />
            <select required value={branchId} onChange={(e) => setBranchId(e.target.value)} className="border rounded-lg px-3 py-2">
              <option value="">-- Pilih Cabang --</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select required value={positionId} onChange={(e) => setPositionId(e.target.value)} className="border rounded-lg px-3 py-2">
              <option value="">-- Pilih Posisi --</option>
              {positions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
          <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2 rounded-lg">
            Simpan Kandidat READY
          </button>
        </form>

        {/* Input Lisensi Gada / SIM */}
        <form onSubmit={handleAddLicense} className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" /> Input Sertifikat Gada / SIM Kandidat
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <select required value={licCandidateId} onChange={(e) => setLicCandidateId(e.target.value)} className="border rounded-lg px-3 py-2 sm:col-span-2">
              <option value="">-- Pilih Kandidat --</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  [{c.candidate_code}] {c.full_name}
                </option>
              ))}
            </select>
            <select value={licType} onChange={(e) => setLicType(e.target.value)} className="border rounded-lg px-3 py-2">
              <option value="GADA_PRATAMA">Gada Pratama</option>
              <option value="GADA_MADYA">Gada Madya</option>
              <option value="GADA_UTAMA">Gada Utama</option>
              <option value="SIM_A">SIM A</option>
              <option value="SIM_B1">SIM B1</option>
              <option value="SIM_B2">SIM B2</option>
              <option value="SIM_C">SIM C</option>
            </select>
            <input required placeholder="Nomor KTA / SIM" value={licNumber} onChange={(e) => setLicNumber(e.target.value)} className="border rounded-lg px-3 py-2" />
            <div className="sm:col-span-2 flex items-center gap-2">
              <span className="text-slate-500 whitespace-nowrap">Berlaku s/d:</span>
              <input required type="date" value={licExpiry} onChange={(e) => setLicExpiry(e.target.value)} className="border rounded-lg px-3 py-2 flex-1" />
              <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded-lg">
                Tambah Lisensi
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Tabel Verifikasi Lisensi */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Verifikasi Lisensi &amp; KTA ({licenses.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">Kandidat</th>
                <th className="py-2 px-3">Jenis Lisensi</th>
                <th className="py-2 px-3">Nomor</th>
                <th className="py-2 px-3">Masa Berlaku</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {licenses.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 px-3 font-medium">
                    {l.candidates?.full_name} <span className="text-slate-400">({l.candidates?.candidate_code})</span>
                  </td>
                  <td className="py-2 px-3 font-semibold">{l.license_type}</td>
                  <td className="py-2 px-3 font-mono">{l.license_number}</td>
                  <td className="py-2 px-3">{l.expiry_date}</td>
                  <td className="py-2 px-3">
                    <span className={`px-2 py-0.5 rounded font-semibold ${l.verification_status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                      {l.verification_status}
                    </span>
                  </td>
                  <td className="py-2 px-3 flex gap-2">
                    {l.verification_status !== 'VERIFIED' && (
                      <button onClick={() => handleVerifyLicense(l.id, 'VERIFIED')} className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold">
                        <CheckCircle className="w-3.5 h-3.5" /> Verifikasi
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daftar Kandidat */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Direktori Kandidat ({candidates.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">Kode</th>
                <th className="py-2 px-3">Nama</th>
                <th className="py-2 px-3">Cabang</th>
                <th className="py-2 px-3">Posisi</th>
                <th className="py-2 px-3">Samapta</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {candidates.map((c) => (
                <tr key={c.id}>
                  <td className="py-2 px-3 font-mono">{c.candidate_code}</td>
                  <td className="py-2 px-3 font-semibold">{c.full_name}</td>
                  <td className="py-2 px-3">{c.branches?.name}</td>
                  <td className="py-2 px-3">{c.positions?.title}</td>
                  <td className="py-2 px-3 font-semibold">{c.samapta_score}</td>
                  <td className="py-2 px-3">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                      {c.readiness_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

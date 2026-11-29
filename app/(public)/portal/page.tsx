'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Upload, CheckCircle2, FileText, AlertCircle, LogOut } from 'lucide-react';

export default function ApplicantPortalPage() {
  const supabase = createClient();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [vacancies, setVacancies] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [myApplications, setMyApplications] = useState<any[]>([]);

  // Form lamaran
  const [selectedVacancy, setSelectedVacancy] = useState('');
  const [branchId, setBranchId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [nik, setNik] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [education, setEducation] = useState('SMA/SMK');
  const [experienceYears, setExperienceYears] = useState(1);

  // Berkas privat
  const [ktpFile, setKtpFile] = useState<File | null>(null);
  const [skckFile, setSkckFile] = useState<File | null>(null);
  const [certFile, setCertFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadPortalData() {
    setLoading(true);
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    setUser(authUser);

    const [vacRes, brRes, posRes] = await Promise.all([
      supabase.from('job_vacancies').select('id, code, title, branch_id, position_id').eq('status', 'OPEN'),
      supabase.from('branches').select('id, name, city').eq('is_active', true),
      supabase.from('positions').select('id, title').eq('is_active', true),
    ]);

    setVacancies(vacRes.data ?? []);
    setBranches(brRes.data ?? []);
    setPositions(posRes.data ?? []);

    if (authUser) {
      setFullName(authUser.user_metadata?.full_name || '');
      const { data: apps } = await supabase
        .from('applicants')
        .select('id, full_name, nik, screening_status, screening_notes, created_at, branches(name), positions(title)')
        .eq('user_id', authUser.id)
        .order('created_at', { ascending: false });
      setMyApplications(apps ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadPortalData();
  }, []);

  function handleVacancyChange(vacId: string) {
    setSelectedVacancy(vacId);
    const found = vacancies.find((v) => v.id === vacId);
    if (found) {
      setBranchId(found.branch_id);
      setPositionId(found.position_id);
    }
  }

  async function uploadPrivateDoc(userId: string, file: File | null, label: string): Promise<string | null> {
    if (!file) return null;
    const ext = file.name.split('.').pop() || 'pdf';
    const filePath = `${userId}/${label}_${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from('private-applicant-docs')
      .upload(filePath, file, { upsert: true });
    if (error) {
      throw new Error(`Gagal unggah berkas ${label.toUpperCase()}: ${error.message}`);
    }
    return filePath;
  }

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const [ktpPath, skckPath, certPath] = await Promise.all([
        uploadPrivateDoc(user.id, ktpFile, 'ktp'),
        uploadPrivateDoc(user.id, skckFile, 'skck'),
        uploadPrivateDoc(user.id, certFile, 'sertifikat'),
      ]);

      const { error } = await supabase.from('applicants').insert({
        user_id: user.id,
        vacancy_id: selectedVacancy || null,
        branch_id: branchId,
        position_id: positionId,
        nik: nik.trim(),
        full_name: fullName.trim(),
        email: user.email,
        phone: phone.trim(),
        education,
        experience_years: Number(experienceYears),
        ktp_path: ktpPath,
        skck_path: skckPath,
        certificate_path: certPath,
        screening_status: 'SUBMITTED',
      });

      if (error) throw error;

      setFeedback({
        type: 'ok',
        text: 'Lamaran dan dokumen Anda berhasil tersimpan aman di database & bucket privat RWMS Indonesia.',
      });
      setNik('');
      setPhone('');
      setKtpFile(null);
      setSkckFile(null);
      setCertFile(null);
      await loadPortalData();
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Terjadi kesalahan saat mengirim lamaran.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setUser(null);
    setMyApplications([]);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="font-semibold text-sm sm:text-base">
            RWMS Indonesia — Recruitment &amp; Workforce Management
          </Link>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <span className="text-xs text-slate-300 hidden sm:inline">{user.email}</span>
                <button
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" /> Keluar
                </button>
              </>
            ) : (
              <Link
                href="/auth/login?next=/portal"
                className="text-xs bg-emerald-600 hover:bg-emerald-500 px-4 py-2 rounded-lg font-medium"
              >
                Login / Daftar Akun Pelamar
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto py-8 px-4 space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Portal Pelamar Publik</h1>
          <p className="text-sm text-slate-600">
            Kirim lamaran kerja, unggah dokumen persyaratan ke penyimpanan terenkripsi (private-applicant-docs),
            dan pantau progres seleksi Anda secara real-time.
          </p>
        </div>

        {loading ? (
          <div className="bg-white p-8 rounded-xl border border-slate-200 text-sm text-slate-500">
            Memuat data portal pelamar...
          </div>
        ) : !user ? (
          <div className="bg-white p-8 rounded-xl border border-slate-200 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">Autentikasi Diperlukan</h2>
            <p className="text-sm text-slate-600">
              Untuk menjaga kerahasiaan NIK, KTP, SKCK, dan sertifikat Anda melalui kebijakan Row-Level Security (RLS),
              silakan masuk atau buat akun pelamar terlebih dahulu.
            </p>
            <Link
              href="/auth/login?next=/portal"
              className="inline-block bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold px-5 py-2.5 rounded-lg"
            >
              Masuk atau Buat Akun Pelamar
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form
              onSubmit={handleSubmitApplication}
              className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5"
            >
              <h2 className="text-lg font-bold text-slate-900 border-b pb-3">Formulir Lamaran Baru</h2>

              {feedback && (
                <div
                  className={`p-3.5 rounded-lg text-sm flex items-start gap-2 ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  {feedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pilih Lowongan Aktif (Opsional)
                  </label>
                  <select
                    value={selectedVacancy}
                    onChange={(e) => handleVacancyChange(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">-- Lamar Umum / Pilih Cabang &amp; Posisi Manual --</option>
                    {vacancies.map((v) => (
                      <option key={v.id} value={v.id}>
                        [{v.code}] {v.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cabang Tujuan *</label>
                  <select
                    required
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">-- Pilih Cabang --</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Posisi Dilamar *</label>
                  <select
                    required
                    value={positionId}
                    onChange={(e) => setPositionId(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">-- Pilih Posisi --</option>
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIK (16 Digit) *</label>
                  <input
                    required
                    maxLength={16}
                    value={nik}
                    onChange={(e) => setNik(e.target.value)}
                    placeholder="327601..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap (Sesuai KTP) *</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor WhatsApp Aktif *</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pendidikan Terakhir</label>
                  <select
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="SMP">SMP</option>
                    <option value="SMA/SMK">SMA / SMK</option>
                    <option value="D3">Diploma (D3)</option>
                    <option value="S1">Sarjana (S1)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pengalaman Kerja (Tahun)</label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="border-t pt-4 space-y-3">
                <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-emerald-600" /> Unggah Berkas Privat (PDF/JPG/PNG, maks 5MB)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="border border-dashed border-slate-300 rounded-lg p-3">
                    <span className="font-semibold block mb-1">Scan KTP</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => setKtpFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <div className="border border-dashed border-slate-300 rounded-lg p-3">
                    <span className="font-semibold block mb-1">Scan SKCK Aktif</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => setSkckFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <div className="border border-dashed border-slate-300 rounded-lg p-3">
                    <span className="font-semibold block mb-1">Sertifikat Gada / SIM</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition"
              >
                {submitting ? 'Mengunggah Berkas & Menyimpan Lamaran...' : 'Kirim Lamaran Sekarang'}
              </button>
            </form>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900 border-b pb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" /> Riwayat Lamaran Saya
              </h2>
              {myApplications.length === 0 ? (
                <p className="text-sm text-slate-500">Anda belum memiliki riwayat lamaran.</p>
              ) : (
                <div className="space-y-3">
                  {myApplications.map((app) => (
                    <div key={app.id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-slate-900">
                          {app.positions?.title ?? 'Posisi'}
                        </span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          {app.screening_status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{app.branches?.name}</p>
                      {app.screening_notes && (
                        <p className="text-xs text-slate-500 italic">Catatan: {app.screening_notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

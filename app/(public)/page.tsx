import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ShieldCheck, Users, Briefcase, ArrowRight, MapPin, CheckCircle2 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function PublicLandingPage() {
  const supabase = await createClient();
  const { data: vacancies } = await supabase
    .from('job_vacancies')
    .select('id, code, title, quota, salary_range, deadline, branches(name, city), positions(title, category)')
    .eq('status', 'OPEN')
    .order('created_at', { ascending: false })
    .limit(6);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#B87A68]/20 bg-[#FDF8F3]/85 text-[#3B261D] backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center font-bold text-white">
              RW
            </div>
            <div>
              <span className="font-semibold tracking-tight text-sm sm:text-base">
                RWMS Indonesia — Recruitment &amp; Workforce Management
              </span>
            </div>
          </div>
          <nav className="flex items-center gap-3">
            <Link
              href="/portal"
              className="text-sm text-slate-200 hover:text-white px-3 py-2 rounded-md transition"
            >
              Portal Pelamar
            </Link>
            <Link
              href="/auth/login"
              className="text-sm bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-4 py-2 rounded-lg transition"
            >
              Masuk Sistem
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white py-16 px-4">
          <div className="max-w-5xl mx-auto text-center space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-medium border border-emerald-500/30">
              <ShieldCheck className="w-4 h-4" /> Sistem Manajemen Tenaga Kerja &amp; Kesiapan Cabang
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
              Rekrutmen Terukur, Talent Pool Siap Pakai, &amp; Penempatan Akurat
            </h1>
            <p className="text-slate-300 max-w-2xl mx-auto text-base sm:text-lg">
              Platform terintegrasi untuk seleksi pelamar, tes Samapta, verifikasi lisensi Gada &amp; SIM,
              pengendalian stok kandidat cabang, hingga penerbitan kontrak PKWT.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Link
                href="/portal"
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-6 py-3 rounded-lg transition"
              >
                Lamar Pekerjaan Sekarang <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 text-white font-medium px-6 py-3 rounded-lg border border-white/15 transition"
              >
                Dashboard Operasional HR &amp; Ops
              </Link>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Lowongan Kerja Aktif</h2>
              <p className="text-sm text-slate-500">
                Data lowongan langsung dari database operasional RWMS Indonesia.
              </p>
            </div>
            <Link href="/portal" className="text-sm font-semibold text-emerald-700 hover:underline">
              Buka Portal Pelamar &rarr;
            </Link>
          </div>

          {!vacancies || vacancies.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
              Belum ada lowongan berstatus OPEN saat ini. Staf HR dapat membuka lowongan baru melalui Dashboard Operasional.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {vacancies.map((v: any) => (
                <div
                  key={v.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded">
                        {v.code}
                      </span>
                      <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                        Kuota: {v.quota} Personel
                      </span>
                    </div>
                    <h3 className="font-bold text-lg text-slate-900">{v.title}</h3>
                    <div className="text-sm text-slate-600 space-y-1">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-slate-400" />
                        {v.branches?.name ?? 'Penempatan Cabang'}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Briefcase className="w-4 h-4 text-slate-400" />
                        {v.positions?.title ?? 'Posisi Operasional'}
                      </p>
                      {v.salary_range && (
                        <p className="flex items-center gap-1.5 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-4 h-4" />
                          {v.salary_range}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-5 mt-5 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-400">
                      {v.deadline ? `Tutup: ${v.deadline}` : 'Rekrutmen Berjalan'}
                    </span>
                    <Link
                      href={`/portal?vacancy=${v.id}`}
                      className="text-sm font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      Lamar &rarr;
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} RWMS Indonesia — Recruitment &amp; Workforce Management System
      </footer>
    </div>
  );
}

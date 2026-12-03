'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Eye,
  FileCheck2,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

interface JobVacancyItem {
  id: string;
  code: string;
  title: string;
  location: string;
  quota: number;
  maxQuota: number;
  category: string;
  requirements: string[];
}

const FALLBACK_VACANCIES: JobVacancyItem[] = [
  {
    id: '1',
    code: 'VAC-2026-7683',
    title: 'Personel Satpam (Gada Pratama)',
    location: 'Jabodetabek & Jawa Barat',
    quota: 8,
    maxQuota: 10,
    category: 'Security & Pengamanan',
    requirements: [
      'Memiliki Ijazah & KTA Satpam Gada Pratama aktif',
      'Tinggi badan proporsional & lulus tes Kesamaptaan',
      'Bebas catatan kriminal (SKCK aktif)',
    ],
  },
  {
    id: '2',
    code: 'VAC-2026-1875',
    title: 'Komandan Regu (Danru) Keamanan',
    location: 'Kalimantan Selatan & Timur',
    quota: 7,
    maxQuota: 10,
    category: 'Security Leadership',
    requirements: [
      'Memiliki sertifikat Gada Madya / pengalaman Danru min. 2 tahun',
      'Mampu memimpin regu & menyusun laporan operasional',
      'Siap penempatan area operasional perusahaan',
    ],
  },
  {
    id: '3',
    code: 'VAC-2026-7807',
    title: 'Tenaga Operasional & Driver SIM B1',
    location: 'Jawa Tengah & DKI Jakarta',
    quota: 5,
    maxQuota: 10,
    category: 'Operasional & Logistik',
    requirements: [
      'Memiliki SIM A / SIM B1 aktif yang masih berlaku',
      'Memahami rute distribusi & perawatan kendaraan harian',
      'Jujur, disiplin, dan siap bekerja sistem shift',
    ],
  },
];

function GeometricStarOrnament({
  className = '',
  idSuffix = 'hero',
}: {
  className?: string;
  idSuffix?: string;
}) {
  const gradId = `bii-star-grad-${idSuffix}`;
  const glowId = `bii-star-glow-${idSuffix}`;

  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="40"
          y1="200"
          x2="360"
          y2="200"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#859783" />
          <stop offset="48%" stopColor="#C8A27A" />
          <stop offset="100%" stopColor="#E4AE7E" />
        </linearGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      <g stroke={`url(#${gradId})`} strokeWidth="4.5" strokeLinejoin="round">
        <rect x="82" y="82" width="236" height="236" rx="4" />
        <rect
          x="82"
          y="82"
          width="236"
          height="236"
          rx="4"
          transform="rotate(45 200 200)"
        />
      </g>

      <g
        stroke={`url(#${gradId})`}
        strokeWidth="2.5"
        strokeLinejoin="round"
        opacity="0.8"
      >
        <rect x="96" y="96" width="208" height="208" rx="3" />
        <rect
          x="96"
          y="96"
          width="208"
          height="208"
          rx="3"
          transform="rotate(45 200 200)"
        />
      </g>

      <g
        stroke={`url(#${gradId})`}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M135 135 C180 135, 220 180, 265 265" />
        <path d="M265 135 C265 180, 220 220, 135 265" />
        <path d="M135 265 C135 220, 180 180, 265 135" />
        <path d="M265 265 C220 265, 180 220, 135 135" />
      </g>

      <g stroke={`url(#${gradId})`} strokeWidth="5" strokeLinecap="round">
        <line x1="184" y1="184" x2="216" y2="216" />
        <line x1="216" y1="184" x2="184" y2="216" />
      </g>

      <g fill={`url(#${gradId})`} opacity="0.85">
        <path d="M200 54 C207 68, 207 82, 200 94 C193 82, 193 68, 200 54 Z" />
        <path d="M200 346 C207 332, 207 318, 200 306 C193 318, 193 332, 200 346 Z" />
        <path d="M54 200 C68 193, 82 193, 94 200 C82 207, 68 207, 54 200 Z" />
        <path d="M346 200 C332 193, 318 193, 306 200 C318 207, 332 207, 346 200 Z" />
        <path d="M115 115 C130 116, 141 125, 146 138 C133 135, 122 126, 115 115 Z" />
        <path d="M285 115 C270 116, 259 125, 254 138 C267 135, 278 126, 285 115 Z" />
        <path d="M115 285 C130 284, 141 275, 146 262 C133 265, 122 274, 115 285 Z" />
        <path d="M285 285 C270 284, 259 275, 254 262 C267 265, 278 274, 285 285 Z" />
      </g>

      <g fill="#FFF9F0" filter={`url(#${glowId})`}>
        <circle cx="200" cy="34" r="3.5" className="bii-twinkle-1" />
        <circle cx="366" cy="200" r="3.5" className="bii-twinkle-2" />
        <circle cx="200" cy="366" r="3" className="bii-twinkle-3" />
        <circle cx="34" cy="200" r="3" className="bii-twinkle-1" />
        <circle cx="318" cy="82" r="2.8" className="bii-twinkle-2" />
        <circle cx="82" cy="318" r="2.8" className="bii-twinkle-3" />
      </g>
    </svg>
  );
}

export default function HomeLandingClient() {
  const supabase = createClient();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [vacancies, setVacancies] =
    useState<JobVacancyItem[]>(FALLBACK_VACANCIES);
  const [selectedCategory, setSelectedCategory] = useState<string>('SEMUA');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedVacancy, setSelectedVacancy] =
    useState<JobVacancyItem | null>(null);

  useEffect(() => {
    let mounted = true;

    async function initLandingData() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (mounted) {
        setIsAuthenticated(Boolean(sessionData.session));
      }

      try {
        let { data, error } = await supabase
          .from('job_vacancies')
          .select('id, code, vacancy_code, title, quota, status, site_name, branches(name, city), client_sites(site_name)')
          .eq('status', 'OPEN')
          .order('created_at', { ascending: false });

        if (error || !data || data.length === 0) {
          const fallbackRes = await supabase
            .from('vacancies')
            .select('id, vacancy_code, title, quota, status, branches(name, city)')
            .eq('status', 'OPEN')
            .order('created_at', { ascending: false });
          data = fallbackRes.data as any;
          error = fallbackRes.error;
        }

        if (!mounted || error || !data || data.length === 0) return;

        const mapped: JobVacancyItem[] = data.map(
          (row: Record<string, unknown>, idx: number) => {
            const branch = row.branches as {
              name?: string;
              city?: string;
            } | null;
            const titleStr = String(
              row.title || 'Personel Keamanan & Operasional'
            );
            const isSecurity =
              titleStr.toLowerCase().includes('satpam') ||
              titleStr.toLowerCase().includes('security') ||
              titleStr.toLowerCase().includes('danru');

            const quotaNum = Number(row.quota || 5);

            return {
              id: String(row.id || idx + 1),
              code: String(row.vacancy_code || `VAC-2026-${7680 + idx}`),
              title: titleStr,
              location:
                ((row.client_sites as { site_name?: string } | null)?.site_name || (row.site_name as string) || branch?.city || branch?.name || 'Penempatan Nasional'),
              quota: quotaNum,
              maxQuota: Math.max(quotaNum + 2, 10),
              category: isSecurity
                ? 'Security & Pengamanan'
                : 'Operasional & Logistik',
              requirements: [
                'Warga Negara Indonesia (WNI) & sehat jasmani rohani',
                'Melengkapi biodata, KTP, KK, dan dokumen pendukung di portal',
                'Siap mengikuti tahapan seleksi & penempatan sesuai cabang',
              ],
            };
          }
        );

        setVacancies(mapped);
      } catch {
        // Tetap gunakan data fallback jika koneksi tertunda
      }
    }

    initLandingData();
    return () => {
      mounted = false;
    };
  }, [supabase]);

  // Helper tujuan tombol Lamar: langsung ke /portal jika sudah login, atau daftar akun dulu jika belum login
  const getApplyHref = (vacancyCode?: string) => {
    const portalDestination = vacancyCode
      ? `/portal?vacancy=${encodeURIComponent(vacancyCode)}`
      : '/portal';

    if (isAuthenticated) {
      return portalDestination;
    }

    return `/auth/login?mode=register&next=${encodeURIComponent(portalDestination)}`;
  };

  const categories = useMemo(() => {
    const unique = Array.from(new Set(vacancies.map((v) => v.category)));
    return ['SEMUA', ...unique];
  }, [vacancies]);

  const filteredVacancies = useMemo(() => {
    return vacancies.filter((vac) => {
      if (selectedCategory !== 'SEMUA' && vac.category !== selectedCategory) {
        return false;
      }
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        vac.code.toLowerCase().includes(q) ||
        vac.title.toLowerCase().includes(q) ||
        vac.location.toLowerCase().includes(q) ||
        vac.category.toLowerCase().includes(q)
      );
    });
  }, [vacancies, selectedCategory, searchQuery]);

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-gradient-to-br from-[#FDF8F3] via-[#FAF0E6] to-[#F3EBE2] text-[#3B261D]">
      <style jsx global>{`
        @keyframes biiSlowSpin {
          0% {
            transform: rotate(0deg) scale(1);
          }
          50% {
            transform: rotate(180deg) scale(1.03);
          }
          100% {
            transform: rotate(360deg) scale(1);
          }
        }
        @keyframes biiFloatReverse {
          0% {
            transform: rotate(0deg) translateY(0px);
          }
          50% {
            transform: rotate(-10deg) translateY(-10px);
          }
          100% {
            transform: rotate(0deg) translateY(0px);
          }
        }
        @keyframes biiTwinkle {
          0%,
          100% {
            opacity: 0.25;
            transform: scale(0.85);
          }
          50% {
            opacity: 1;
            transform: scale(1.35);
          }
        }
        .bii-orbit-slow {
          animation: biiSlowSpin 70s linear infinite;
          transform-origin: center;
        }
        .bii-float-soft {
          animation: biiFloatReverse 15s ease-in-out infinite;
          transform-origin: center;
        }
        .bii-twinkle-1 {
          animation: biiTwinkle 3.2s ease-in-out infinite;
        }
        .bii-twinkle-2 {
          animation: biiTwinkle 4.1s ease-in-out 1.1s infinite;
        }
        .bii-twinkle-3 {
          animation: biiTwinkle 3.7s ease-in-out 2s infinite;
        }
      `}</style>

      {/* Latar Belakang Pastel Hangat & Ornamen Bintang Geometris */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#E8EFE7]/75 blur-3xl" />
        <div className="absolute right-[-80px] top-12 h-[460px] w-[460px] rounded-full bg-[#F8DEC8]/70 blur-3xl" />
        <div className="absolute bottom-[-100px] left-1/3 h-[400px] w-[400px] rounded-full bg-[#F4E3D3]/65 blur-3xl" />

        <div className="absolute -right-24 -top-14 h-[500px] w-[500px] opacity-[0.22] sm:h-[600px] sm:w-[600px]">
          <GeometricStarOrnament
            className="bii-orbit-slow h-full w-full"
            idSuffix="top-right"
          />
        </div>

        <div className="absolute -bottom-24 -left-24 h-[420px] w-[420px] opacity-[0.18]">
          <GeometricStarOrnament
            className="bii-float-soft h-full w-full"
            idSuffix="bottom-left"
          />
        </div>
      </div>

      {/* Header Perusahaan */}
      <header className="sticky top-0 z-30 border-b border-[#B87A68]/20 bg-[#FDF8F3]/85 text-[#3B261D] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#B87A68]/30 bg-white/90 p-1 shadow-sm">
              <img
                src="/logo-bii.png"
                alt="PT. Bani Ismail Indonesia"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-[#3B261D] sm:text-lg">
                PT. Bani Ismail Indonesia
              </span>
              <span className="block text-[11px] font-semibold tracking-wide text-[#9A6351]">
                RECRUITMENT &amp; WORKFORCE PLATFORM
              </span>
            </div>
          </Link>

          <Link
            href={isAuthenticated ? '/dashboard' : '/auth/login'}
            className="inline-flex items-center gap-2 rounded-xl bg-[#3B261D] px-4 py-2.5 text-xs font-bold text-[#FDF8F3] shadow-sm transition hover:bg-[#54372A] sm:px-5 sm:text-sm"
          >
            <LogIn className="h-4 w-4 text-[#E2A97E]" />
            <span>{isAuthenticated ? 'Buka Dashboard' : 'Masuk Sistem'}</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1">
        <section className="mx-auto max-w-5xl px-4 pb-8 pt-10 text-center sm:px-6 sm:pt-14">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#8F9E8B]/40 bg-[#EDF3EC]/90 px-4 py-1.5 text-xs font-bold text-[#3B261D] shadow-sm">
            <ShieldCheck className="h-4 w-4 text-[#6B8068]" />
            <span>Sistem Rekrutmen &amp; Manajemen Tenaga Kerja</span>
          </div>

          <h1 className="mx-auto mt-5 max-w-4xl text-3xl font-extrabold leading-tight tracking-tight text-[#3B261D] sm:text-5xl">
            RWMS Indonesia — Recruitment &amp; Workforce Management
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base font-semibold text-[#7A5140] sm:text-xl">
            Rekrutmen Terukur, Talent Pool Siap Pakai, &amp; Penempatan Akurat
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B87A68]/25 bg-white/80 px-3.5 py-1.5 text-xs font-bold text-[#3B261D] shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#B87A68]" />
              Registrasi Online Tanpa Biaya
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8F9E8B]/35 bg-white/80 px-3.5 py-1.5 text-xs font-bold text-[#3B261D] shadow-sm">
              <Award className="h-3.5 w-3.5 text-[#6B8068]" />
              Verifikasi Lisensi &amp; Samapta
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6A57A]/35 bg-white/80 px-3.5 py-1.5 text-xs font-bold text-[#3B261D] shadow-sm">
              <FileCheck2 className="h-3.5 w-3.5 text-[#B87A68]" />
              Kontrak PKWT &amp; Penempatan Resmi
            </span>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href={getApplyHref()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#B87A68] to-[#9E6250] px-7 py-3.5 text-sm font-bold text-white shadow-md shadow-[#B87A68]/25 transition hover:-translate-y-0.5 hover:brightness-105"
            >
              <span>Lamar Pekerjaan Sekarang</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-[#3B261D]/20 bg-white/90 px-6 py-3.5 text-sm font-bold text-[#3B261D] shadow-sm transition hover:border-[#B87A68] hover:bg-[#FAF0E6]"
            >
              <span>Dashboard Operasional HR &amp; Ops</span>
            </Link>
          </div>
        </section>

        {/* Section Lowongan Kerja Aktif */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6">
          <div className="rounded-3xl border border-[#B87A68]/20 bg-white/75 p-5 shadow-lg shadow-[#3B261D]/5 backdrop-blur-md sm:p-7">
            <div className="flex flex-col justify-between gap-4 border-b border-[#B87A68]/15 pb-5 lg:flex-row lg:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#B87A68] to-[#9E6250] text-white shadow-sm">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold text-[#3B261D] sm:text-xl">
                      Lowongan Kerja Aktif
                    </h2>
                    <span className="rounded-full bg-[#EDF3EC] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#4E6B4B]">
                      {filteredVacancies.length} Posisi
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#7A5140]">
                    PT. Bani Ismail Indonesia — Buat akun &amp; ajukan lamaran langsung
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'bg-[#3B261D] text-[#E2A97E] shadow-sm'
                            : 'border border-stone-200 bg-white/90 text-[#5C3D30] hover:border-[#B87A68]'
                        }`}
                      >
                        {cat === 'SEMUA' ? 'Semua Posisi' : cat}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#9A6351]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari posisi / lokasi..."
                    className="w-full rounded-xl border border-[#B87A68]/30 bg-white/90 py-1.5 pl-8 pr-3 text-xs font-medium text-[#3B261D] placeholder:text-stone-400 focus:border-[#B87A68] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {filteredVacancies.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-bold text-[#5C3D30]">
                  Tidak ada lowongan yang sesuai dengan filter pencarian.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('SEMUA');
                    setSearchQuery('');
                  }}
                  className="mt-3 rounded-xl bg-[#FAF0E6] px-4 py-2 text-xs font-bold text-[#3B261D] hover:bg-[#B87A68] hover:text-white"
                >
                  Tampilkan Semua Lowongan
                </button>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {filteredVacancies.map((vac) => {
                  const fillPercent = Math.min(
                    100,
                    Math.round((vac.quota / vac.maxQuota) * 100)
                  );
                  return (
                    <div
                      key={vac.id}
                      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#B87A68]/20 bg-gradient-to-b from-white to-[#FDF8F3] p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#B87A68] hover:shadow-xl hover:shadow-[#B87A68]/10"
                    >
                      <div>
                        <div className="mb-3.5 flex items-center justify-between gap-2">
                          <span className="rounded-lg border border-stone-200/90 bg-[#FAF0E6]/80 px-2.5 py-1 font-mono text-xs font-extrabold text-[#3B261D]">
                            {vac.code}
                          </span>

                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF3EC] px-3 py-1 text-xs font-extrabold text-[#4E6B4B]">
                            <span className="relative flex h-2 w-2">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                            </span>
                            Kuota: {vac.quota} Personel
                          </span>
                        </div>

                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A6351]">
                          {vac.category}
                        </span>
                        <h3 className="mt-0.5 text-base font-extrabold text-[#3B261D] transition group-hover:text-[#9E6250]">
                          {vac.title}
                        </h3>

                        <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#6E4A3B]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B87A68]" />
                          <span>{vac.location}</span>
                        </div>

                        <div className="mt-4 rounded-xl border border-stone-100 bg-white/90 p-2.5">
                          <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#7A5140]">
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3 text-[#B87A68]" />
                              Formasi Tersedia
                            </span>
                            <span className="font-mono text-[#3B261D]">
                              {vac.quota} Slot Aktif
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F2E7DC]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#8F9E8B] to-[#B87A68] transition-all duration-500"
                              style={{ width: `${fillPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex items-center gap-2 border-t border-stone-200/70 pt-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedVacancy(vac)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D] transition hover:border-[#B87A68] hover:bg-[#FAF0E6]"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#B87A68]" />
                          <span>Syarat</span>
                        </button>

                        <Link
                          href={getApplyHref(vac.code)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FAF0E6] px-4 py-2.5 text-xs font-extrabold text-[#3B261D] transition group-hover:bg-[#3B261D] group-hover:text-white"
                        >
                          <span>Lamar Posisi Ini</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Modal Pratinjau Cepat Syarat Lowongan */}
      {selectedVacancy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-[#B87A68]/30 bg-[#FDF8F3] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#B87A68]/20 pb-4">
              <div>
                <span className="rounded-lg bg-[#FAF0E6] px-2.5 py-1 font-mono text-xs font-extrabold text-[#3B261D]">
                  {selectedVacancy.code}
                </span>
                <h3 className="mt-2 text-lg font-extrabold text-[#3B261D]">
                  {selectedVacancy.title}
                </h3>
                <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-[#7A5140]">
                  <MapPin className="h-3.5 w-3.5 text-[#B87A68]" />
                  {selectedVacancy.location} • Kuota {selectedVacancy.quota}{' '}
                  Personel
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVacancy(null)}
                className="rounded-xl border border-stone-300 bg-white p-1.5 text-stone-600 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#9A6351]">
                Kualifikasi &amp; Persyaratan Pelamar
              </p>
              <ul className="mt-2.5 space-y-2">
                {selectedVacancy.requirements.map((req, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-xl bg-white/85 px-3 py-2 text-xs font-semibold text-[#3B261D]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#6B8068]" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedVacancy(null)}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
              >
                Tutup
              </button>
              <Link
                href={getApplyHref(selectedVacancy.code)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#B87A68] to-[#9E6250] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:brightness-105"
              >
                <span>Lanjut Daftar &amp; Lamar</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Footer Copyright */}
      <footer className="relative z-10 border-t border-[#B87A68]/20 bg-white/80 py-4 text-center text-xs font-semibold text-[#5C3D30] backdrop-blur-sm">
        <a href="https://www.linkedin.com/in/doddysaputra/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-current/50 underline-offset-4 transition hover:opacity-80">Doddy Saputra Ismail</a> - 2026. All Rights Reserved.
      </footer>
    </div>
  );
}
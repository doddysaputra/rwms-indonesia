'use client';
import { findPortalCandidate } from '@/lib/findPortalCandidate';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import CandidateProfileForm from '@/components/modules/CandidateProfileForm';
import { GlobalCopyrightFooter } from '@/components/BrandChrome';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileSignature,
  FileText,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';

interface VacancyOption {
  id: string;
  code: string;
  title: string;
  location: string;
}

const FALLBACK_VACANCY_OPTIONS: VacancyOption[] = [
  {
    id: 'vac-1',
    code: 'VAC-2026-7683',
    title: 'Personel Satpam (Gada Pratama)',
    location: 'Jabodetabek & Jawa Barat',
  },
  {
    id: 'vac-2',
    code: 'VAC-2026-1875',
    title: 'Komandan Regu (Danru) Keamanan',
    location: 'Kalimantan Selatan & Timur',
  },
  {
    id: 'vac-3',
    code: 'VAC-2026-7807',
    title: 'Tenaga Operasional & Driver SIM B1',
    location: 'Jawa Tengah & DKI Jakarta',
  },
];

function PortalInnerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const initialVacancy = searchParams.get('vacancy') || '';

  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [userEmail, setUserEmail] = useState<string>('');
  const [userFullName, setUserFullName] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'form' | 'status'>('form');

  const [vacancies, setVacancies] = useState<VacancyOption[]>(
    FALLBACK_VACANCY_OPTIONS
  );
  const [selectedVacancyCode, setSelectedVacancyCode] =
    useState<string>(initialVacancy);
  const [appliedVacancies, setAppliedVacancies] = useState<string[]>([]);

  const [existingCandidate, setExistingCandidate] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [placementInfo, setPlacementInfo] = useState<Record<
    string,
    unknown
  > | null>(null);

  const [popupMessage, setPopupMessage] = useState<string | null>(null);

  const loadApplicantState = useCallback(
    async (emailAddr: string) => {
      if (!emailAddr) return;

      const [candRes, appsRes] = await Promise.all([
        supabase
          .from('candidates')
          .select('*')
          .ilike('email', emailAddr.trim())
          .order('created_at', { ascending: false })
          .limit(1),
        supabase
          .from('candidate_applications')
          .select('vacancy_code')
          .ilike('applicant_email', emailAddr.trim()),
      ]);

      if (!appsRes.error && appsRes.data) {
        setAppliedVacancies(appsRes.data.map((a) => String(a.vacancy_code)));
      }

      if (!candRes.error && candRes.data && candRes.data.length > 0) {
        const rec = candRes.data[0] as Record<string, unknown>;
        setExistingCandidate(rec);
        if (!initialVacancy && rec.vacancy_code) {
          setSelectedVacancyCode(String(rec.vacancy_code));
        }

        const { data: placeData } = await supabase
          .from('placements')
          .select(
            'surat_tugas_number, start_date, end_date, client_users(name), client_sites(site_name)'
          )
          .eq('candidate_id', String(rec.id))
          .order('created_at', { ascending: false })
          .limit(1);

        if (placeData && placeData.length > 0) {
          setPlacementInfo(placeData[0] as Record<string, unknown>);
        }
      }
    },
    [supabase, initialVacancy]
  );

  useEffect(() => {
    let mounted = true;

    async function initPortal() {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;

      if (!session) {
        const nextPath = initialVacancy
          ? `/portal?vacancy=${encodeURIComponent(initialVacancy)}`
          : '/portal';
        router.replace(
          `/auth/login?mode=register&next=${encodeURIComponent(nextPath)}`
        );
        return;
      }

      const email = session.user.email || '';
      const metaName = String(session.user.user_metadata?.full_name || '');

      if (mounted) {
        setUserEmail(email);
        setUserFullName(metaName);
        setCheckingAuth(false);
      }

      const [, vacResult] = await Promise.all([
        loadApplicantState(email),
        supabase
          .from('vacancies')
          .select('id, vacancy_code, title, branches(name, city)')
          .eq('status', 'OPEN')
          .order('created_at', { ascending: false }),
      ]);
      const vacData = vacResult.data;

      if (mounted && vacData && vacData.length > 0) {
        setVacancies(
          vacData.map((row: Record<string, unknown>, idx: number) => {
            const br = row.branches as { name?: string; city?: string } | null;
            return {
              id: String(row.id || idx + 1),
              code: String(row.vacancy_code || `VAC-2026-${7680 + idx}`),
              title: String(row.title || 'Tenaga Kerja Operasional'),
              location: br?.city || br?.name || 'Penempatan Nasional',
            };
          })
        );
      }
    }

    initPortal();
    return () => {
      mounted = false;
    };
  }, [supabase, router, initialVacancy, loadApplicantState]);

  const handleClosePopupAndGoHome = () => {
    setPopupMessage(null);
    router.push('/');
    router.refresh();
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FDF8F3] text-sm font-bold text-[#3B261D]">
        Memverifikasi akun pelamar...
      </div>
    );
  }

  const reachedMaxApplications =
    appliedVacancies.length >= 2 &&
    Boolean(selectedVacancyCode) &&
    !appliedVacancies.includes(selectedVacancyCode);

  const currentStatus = String(
    existingCandidate?.status || 'SCREENING'
  ).toUpperCase();
  const stageIdx = placementInfo
    ? 4
    : currentStatus === 'READY'
    ? 3
    : currentStatus.includes('SAMAPTA')
    ? 2
    : 1;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-gradient-to-br from-[#FDF8F3] via-[#FAF0E6] to-[#F3EBE2] text-[#3B261D]">
      {/* Sticky Header Perusahaan */}
      <header className="sticky top-0 z-30 border-b border-[#B87A68]/20 bg-[#FDF8F3]/85 text-[#3B261D] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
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
                PORTAL REGISTRASI &amp; STATUS SELEKSI PELAMAR
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            {userEmail && (
              <span className="hidden rounded-xl border border-[#B87A68]/25 bg-white/85 px-3 py-1.5 text-xs font-bold text-[#5C3D30] sm:inline-block">
                {userEmail}
              </span>
            )}

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#B87A68]/30 bg-white/90 px-3.5 py-2 text-xs font-bold text-[#3B261D] shadow-sm transition hover:border-[#B87A68] hover:bg-[#FAF0E6]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#B87A68]" />
              <span>Beranda</span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-3.5 py-2 text-xs font-bold text-[#FDF8F3] shadow-sm transition hover:bg-[#54372A]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#E2A97E]" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {/* Banner & Switcher Tab */}
        <div className="mb-6 rounded-3xl border border-[#B87A68]/20 bg-white/85 p-5 shadow-sm backdrop-blur-md sm:p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#8F9E8B]/40 bg-[#EDF3EC] px-3 py-1 text-xs font-bold text-[#3B261D]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#6B8068]" />
                <span>Sistem Rekrutmen &amp; Manajemen Tenaga Kerja</span>
              </div>
              <h1 className="mt-2 text-xl font-extrabold text-[#3B261D] sm:text-2xl">
                Formulir Registrasi &amp; Kelengkapan Berkas Pelamar
              </h1>
              <p className="text-xs font-semibold text-[#7A5140]">
                Kuota Lamaran Akun Anda:{' '}
                <span className="font-mono font-extrabold text-[#3B261D]">
                  {appliedVacancies.length} / 2 Lowongan
                </span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2 rounded-2xl border border-[#B87A68]/25 bg-[#FAF0E6]/75 p-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('form')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  activeTab === 'form'
                    ? 'bg-[#3B261D] text-[#E2A97E] shadow-sm'
                    : 'text-[#5C3D30] hover:bg-white/70'
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>
                  {existingCandidate
                    ? 'Edit / Update Data Diri'
                    : 'Formulir Registrasi'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('status')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  activeTab === 'status'
                    ? 'bg-[#3B261D] text-[#E2A97E] shadow-sm'
                    : 'text-[#5C3D30] hover:bg-white/70'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>Pantau Status Seleksi</span>
              </button>
            </div>
          </div>
        </div>

        {activeTab === 'form' ? (
          <div className="space-y-5">
            {/* Pilihan Lowongan Tujuan (Maksimal 2 Lowongan per Akun) */}
            <div className="rounded-3xl border border-[#B87A68]/20 bg-white/85 p-5 shadow-sm">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#3B261D]">
                    <Briefcase className="h-4 w-4 text-[#B87A68]" />
                    <span>Pilih Posisi Lowongan Tujuan (Maksimal 2 Lowongan per Akun)</span>
                  </label>
                  {appliedVacancies.length > 0 && (
                    <p className="mt-1 text-xs font-semibold text-[#4E6B4B]">
                      Lowongan yang sudah dilamar:{' '}
                      <span className="font-mono font-extrabold">
                        {appliedVacancies.join(', ')}
                      </span>
                    </p>
                  )}
                </div>

                <select
                  value={selectedVacancyCode}
                  onChange={(e) => setSelectedVacancyCode(e.target.value)}
                  className="w-full rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-3.5 py-2.5 text-xs font-bold text-[#3B261D] md:w-96"
                >
                  <option value="">-- Umum / Semua Posisi Tersedia --</option>
                  {vacancies.map((v) => {
                    const already = appliedVacancies.includes(v.code);
                    const locked = !already && appliedVacancies.length >= 2;
                    return (
                      <option key={v.id} value={v.code} disabled={locked}>
                        {v.code} — {v.title} ({v.location})
                        {already
                          ? ' [Sudah Dilamar]'
                          : locked
                          ? ' [Kuota 2 Lowongan Penuh]'
                          : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {reachedMaxApplications && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Akun Anda sudah mencapai batas maksimal 2 lamaran lowongan. Anda tetap dapat memperbarui biodata dan berkas pada lamaran yang sudah terdaftar.
                  </span>
                </div>
              )}
            </div>

            {/* Formulir Lengkap dengan Auto-Fill Nama, Email, Rekening & KTA */}
            <div className="rounded-3xl border border-[#B87A68]/20 bg-white/90 p-5 shadow-lg backdrop-blur-md sm:p-6">
              <CandidateProfileForm
                candidateId={
                  existingCandidate?.id ? String(existingCandidate.id) : null
                }
                initialData={existingCandidate}
                isPublicPortal={true}
                defaultFullName={userFullName}
                defaultEmail={userEmail}
                selectedVacancyCode={selectedVacancyCode}
                onSuccess={async (savedRec, isUpdate) => {
                  if (savedRec) setExistingCandidate(savedRec);
                  await loadApplicantState(userEmail);
                  setPopupMessage(
                    isUpdate
                      ? 'Update Data Diri Berhasil Disimpan'
                      : 'Anda berhasil melakukan registrasi. Mohon menunggu informasi selanjutnya dari Tim kami. Terima kasih.'
                  );
                }}
              />
            </div>
          </div>
        ) : (
          /* Tab Pantau Status Seleksi */
          <div className="space-y-6">
            {existingCandidate ? (
              <>
                <div className="rounded-3xl border border-[#B87A68]/25 bg-white/90 p-6 shadow-md">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-16 overflow-hidden rounded-2xl border border-[#B87A68]/40 bg-[#FAF0E6]">
                        {existingCandidate.photo_url ? (
                          <img
                            src={String(existingCandidate.photo_url)}
                            alt={String(existingCandidate.full_name)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-extrabold text-[#9A6351]">
                            BII
                          </div>
                        )}
                      </div>
                      <div>
                        <span className="rounded bg-[#3B261D] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#E2A97E]">
                          NIP: {String(existingCandidate.nip || '-')}
                        </span>
                        <h2 className="mt-1 text-lg font-extrabold text-[#3B261D]">
                          {String(existingCandidate.full_name)}
                        </h2>
                        <p className="text-xs font-semibold text-[#7A5140]">
                          Status Terkini:{' '}
                          <span className="font-extrabold text-[#4E6B4B]">
                            {placementInfo ? 'PENEMPATAN AKTIF' : currentStatus}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => loadApplicantState(userEmail)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#B87A68]/35 bg-[#FAF0E6] px-4 py-2.5 text-xs font-extrabold text-[#3B261D] hover:bg-[#B87A68] hover:text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Muat Ulang Status</span>
                    </button>
                  </div>

                  {/* Stepper 4 Tahap */}
                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-4">
                    {[
                      { step: 1, title: 'Screening Administrasi', icon: FileText },
                      { step: 2, title: 'Tes Samapta & Lisensi', icon: UserCheck },
                      { step: 3, title: 'Talent Pool READY', icon: CheckCircle2 },
                      { step: 4, title: 'Penempatan & PKWT', icon: FileSignature },
                    ].map((s) => {
                      const Icon = s.icon;
                      const active = stageIdx >= s.step;
                      return (
                        <div
                          key={s.step}
                          className={`rounded-2xl border p-4 ${
                            active
                              ? 'border-[#8F9E8B] bg-[#EDF3EC]/70 text-[#3B261D]'
                              : 'border-stone-200 bg-stone-50 text-stone-400'
                          }`}
                        >
                          <Icon className="mb-2 h-5 w-5" />
                          <p className="text-xs font-extrabold">{s.title}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {placementInfo && (
                  <div className="rounded-3xl border border-[#8F9E8B]/45 bg-[#EDF3EC]/80 p-5">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
                      <Building2 className="h-4 w-4 text-[#6B8068]" />
                      <span>
                        Surat Tugas Aktif:{' '}
                        {String(placementInfo.surat_tugas_number || '-')}
                      </span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-3xl border border-[#B87A68]/25 bg-white/90 p-8 text-center">
                <XCircle className="mx-auto h-10 w-10 text-[#B87A68]" />
                <p className="mt-2 text-sm font-extrabold text-[#3B261D]">
                  Anda belum melengkapi Formulir Registrasi.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('form')}
                  className="mt-4 rounded-xl bg-[#3B261D] px-5 py-2.5 text-xs font-extrabold text-[#E2A97E]"
                >
                  Isi Formulir Registrasi Sekarang
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Popup Notifikasi Sukses Registrasi / Update Data Diri -> Kembali ke Beranda */}
      {popupMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#8F9E8B] bg-[#FDF8F3] p-7 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EDF3EC] text-[#4E6B4B]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#3B261D]">
              Konfirmasi Sistem
            </h3>
            <p className="mt-2 text-sm font-semibold leading-relaxed text-[#5C3D30]">
              {popupMessage}
            </p>
            <button
              type="button"
              onClick={handleClosePopupAndGoHome}
              className="mt-6 w-full rounded-xl bg-[#3B261D] px-5 py-3 text-xs font-extrabold text-[#E2A97E] shadow-sm transition hover:bg-[#54372A]"
            >
              Tutup &amp; Kembali ke Beranda
            </button>
          </div>
        </div>
      )}

      <GlobalCopyrightFooter variant="light" />
    </div>
  );
}

export default function PublicPortalClient() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FDF8F3] text-sm font-bold text-[#3B261D]">
          Memuat portal pelamar...
        </div>
      }
    >
      <PortalInnerContent />
    </Suspense>
  );
}
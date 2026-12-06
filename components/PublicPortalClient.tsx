'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import CandidateProfileForm from '@/components/modules/CandidateProfileForm';
import PortalPsychotestModule from '@/components/PortalPsychotestModule';
import { GlobalCopyrightFooter } from '@/components/BrandChrome';
import {
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileSignature,
  FileText,
  Info,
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

interface VacancySelectionProgress {
  vacancyCode: string;
  title: string;
  location: string;
  appliedAt: string | null;
  stageStep: 1 | 2 | 3 | 4;
  isRejected: boolean;
  badgeText: string;
  stageTitle: string;
  explanation: string;
  nextAction: string;
  recruiterNote: string | null;
  placementDetail: string | null;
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

function formatIndoDate(rawDate: string | null | undefined): string | null {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function PortalInnerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const initialVacancy = searchParams.get('vacancy') || '';

  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [userEmail, setUserEmail] = useState<string>('');
  const [userFullName, setUserFullName] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'form' | 'psychotest' | 'status'>('form');

  const [vacancies, setVacancies] = useState<VacancyOption[]>(
    FALLBACK_VACANCY_OPTIONS
  );
  const [selectedVacancyCode, setSelectedVacancyCode] =
    useState<string>(initialVacancy);
  const [appliedVacancies, setAppliedVacancies] = useState<string[]>([]);
  const [selectionDetails, setSelectionDetails] = useState<
    VacancySelectionProgress[]
  >([]);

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
    async (emailAddr: string, catalogList?: VacancyOption[]) => {
      if (!emailAddr) return;

      const activeCatalog =
        catalogList && catalogList.length > 0 ? catalogList : vacancies;

      const [candRes, appsRes, screeningRes, jvRes, joRes] = await Promise.all([
        supabase
          .from('candidates')
          .select('*')
          .ilike('email', emailAddr.trim())
          .order('created_at', { ascending: false })
          .limit(1),
        supabase
          .from('candidate_applications')
          .select('*')
          .ilike('applicant_email', emailAddr.trim())
          .order('created_at', { ascending: true }),
        supabase
          .from('applicants')
          .select('*')
          .ilike('email', emailAddr.trim())
          .order('created_at', { ascending: false }),
        supabase.from('job_vacancies').select('*'),
        supabase.from('job_orders').select('*'),
      ]);

      const candRec =
        !candRes.error && candRes.data && candRes.data.length > 0
          ? (candRes.data[0] as Record<string, unknown>)
          : null;

      if (candRec) {
        setExistingCandidate(candRec);
        if (!initialVacancy && candRec.vacancy_code) {
          setSelectedVacancyCode(String(candRec.vacancy_code));
        }
      }

      let candidateReservations: Record<string, unknown>[] = [];
      let candidatePlacements: Record<string, unknown>[] = [];

      if (candRec?.id) {
        const [resvRes, placeRes] = await Promise.all([
          supabase
            .from('job_order_reservations')
            .select('*')
            .eq('candidate_id', String(candRec.id))
            .order('created_at', { ascending: false }),
          supabase
            .from('placements')
            .select(
              'id, job_order_id, surat_tugas_number, start_date, end_date, status, client_users(name), client_sites(site_name)'
            )
            .eq('candidate_id', String(candRec.id))
            .order('created_at', { ascending: false }),
        ]);

        if (!resvRes.error && resvRes.data) {
          candidateReservations = resvRes.data as Record<string, unknown>[];
        }
        if (!placeRes.error && placeRes.data) {
          candidatePlacements = placeRes.data as Record<string, unknown>[];
          if (candidatePlacements.length > 0) {
            setPlacementInfo(candidatePlacements[0]);
          }
        }
      }

      // Gabungkan peta metadata lowongan dari job_vacancies, job_orders, dan fallback
      const metaByCode = new Map<
        string,
        { id?: string; title: string; location: string }
      >();
      const codeById = new Map<string, string>();

      for (const item of activeCatalog) {
        metaByCode.set(item.code.toUpperCase(), {
          id: item.id,
          title: item.title,
          location: item.location,
        });
      }

      const allJobRows = [
        ...((jvRes.data as Record<string, unknown>[]) || []),
        ...((joRes.data as Record<string, unknown>[]) || []),
      ];

      for (const row of allJobRows) {
        const rawCode = String(
          row.vacancy_code || row.code || row.job_code || ''
        )
          .trim()
          .toUpperCase();
        const rawId = String(row.id || '').trim();
        if (rawCode && rawId) {
          codeById.set(rawId, rawCode);
        }
        if (rawCode) {
          const existingMeta = metaByCode.get(rawCode);
          const resolvedTitle = String(
            row.title ||
              row.position_title ||
              row.position ||
              row.job_title ||
              existingMeta?.title ||
              'Tenaga Kerja Operasional'
          ).trim();
          const resolvedLoc = String(
            row.location ||
              row.city ||
              row.area ||
              existingMeta?.location ||
              'Penempatan Nasional'
          ).trim();
          metaByCode.set(rawCode, {
            id: rawId || existingMeta?.id,
            title: resolvedTitle,
            location: resolvedLoc,
          });
        }
      }

      // Kumpulkan daftar kode lowongan yang dilamar pelamar
      const appRows = (!appsRes.error && appsRes.data
        ? (appsRes.data as Record<string, unknown>[])
        : []);

      const orderedCodes: string[] = [];
      const appRowByCode = new Map<string, Record<string, unknown>>();

      for (const ar of appRows) {
        const c = String(ar.vacancy_code || '')
          .trim()
          .toUpperCase();
        if (c) {
          if (!orderedCodes.includes(c)) orderedCodes.push(c);
          appRowByCode.set(c, ar);
        }
      }

      if (orderedCodes.length === 0 && candRec) {
        const fallbackArr = Array.isArray(candRec.applied_vacancies)
          ? (candRec.applied_vacancies as unknown[])
          : [];
        for (const item of fallbackArr) {
          const c = String(item || '')
            .trim()
            .toUpperCase();
          if (c && !orderedCodes.includes(c)) orderedCodes.push(c);
        }
        if (orderedCodes.length === 0 && candRec.vacancy_code) {
          const singleCode = String(candRec.vacancy_code)
            .trim()
            .toUpperCase();
          if (singleCode) orderedCodes.push(singleCode);
        }
      }

      setAppliedVacancies(orderedCodes);

      // Peta data screening dari tabel applicants
      const screeningRows = (!screeningRes.error && screeningRes.data
        ? (screeningRes.data as Record<string, unknown>[])
        : []);
      const screeningByCode = new Map<string, Record<string, unknown>>();
      for (const sr of screeningRows) {
        const vId = String(sr.vacancy_id || '').trim();
        const mappedCode = codeById.get(vId);
        if (mappedCode) {
          screeningByCode.set(mappedCode, sr);
        }
      }

      // Peta data plotting/reservasi dari tabel job_order_reservations
      const resvByCode = new Map<string, Record<string, unknown>>();
      for (const rr of candidateReservations) {
        const joId = String(rr.job_order_id || '').trim();
        const mappedCode =
          codeById.get(joId) ||
          String(rr.vacancy_code || '')
            .trim()
            .toUpperCase();
        if (mappedCode) {
          resvByCode.set(mappedCode, rr);
        }
      }

      // Susun detail progres seleksi untuk setiap posisi yang dilamar
      const candGlobalStatus = String(candRec?.status || 'SCREENING')
        .trim()
        .toUpperCase();
      const candReadiness = String(candRec?.readiness_status || '')
        .trim()
        .toUpperCase();

      const detailedProgress: VacancySelectionProgress[] = orderedCodes.map(
        (code, idx) => {
          const meta = metaByCode.get(code);
          const caRow = appRowByCode.get(code);
          const scrRow =
            screeningByCode.get(code) ||
            (orderedCodes.length === 1 && screeningRows.length === 1
              ? screeningRows[0]
              : undefined);
          const rsvRow = resvByCode.get(code);

          const matchedPlacement =
            candidatePlacements.find((pl) => {
              const pJoId = String(pl.job_order_id || '').trim();
              return pJoId && codeById.get(pJoId) === code;
            }) ||
            (orderedCodes.length === 1 && candidatePlacements.length > 0
              ? candidatePlacements[0]
              : undefined);

          const title = String(
            caRow?.vacancy_title || meta?.title || 'Tenaga Kerja Operasional'
          ).trim();
          const location = meta?.location || 'Penempatan Nasional';
          const appliedAt = formatIndoDate(
            String(caRow?.created_at || scrRow?.created_at || '')
          );

          const scrStatus = String(scrRow?.screening_status || '')
            .trim()
            .toUpperCase();
          const rsvStatus = String(rsvRow?.status || '')
            .trim()
            .toUpperCase();
          const caStatus = String(caRow?.status || '')
            .trim()
            .toUpperCase();

          const recruiterNote =
            (scrRow?.screening_notes
              ? String(scrRow.screening_notes).trim()
              : null) ||
            (rsvRow?.notes ? String(rsvRow.notes).trim() : null);

          let placementDetail: string | null = null;
          if (matchedPlacement) {
            const stNum = String(
              matchedPlacement.surat_tugas_number || '-'
            ).trim();
            const clientObj = matchedPlacement.client_users as {
              name?: string;
            } | null;
            const siteObj = matchedPlacement.client_sites as {
              site_name?: string;
            } | null;
            const targetSite =
              siteObj?.site_name || clientObj?.name || location;
            placementDetail = `No. Surat Tugas: ${stNum} • Lokasi Penempatan: ${targetSite}`;
          }

          // Evaluasi kondisi tidak lolos / ditolak
          if (
            scrStatus === 'REJECTED' ||
            rsvStatus === 'REJECTED' ||
            caStatus === 'REJECTED'
          ) {
            return {
              vacancyCode: code,
              title,
              location,
              appliedAt,
              stageStep: 1,
              isRejected: true,
              badgeText: 'TIDAK LOLOS SELEKSI',
              stageTitle: 'Lamaran Belum Memenuhi Kualifikasi Posisi',
              explanation:
                'Berdasarkan hasil evaluasi tim rekrutmen, profil atau berkas Anda belum sesuai dengan persyaratan khusus untuk posisi ini.',
              nextAction:
                'Anda tetap dapat memantau status lamaran pada posisi lainnya atau memperbarui kelengkapan berkas di profil Anda.',
              recruiterNote,
              placementDetail: null,
            };
          }

          // Tahap 4: Penempatan Aktif / PKWT / Siap PKWT (APPROVED)
          if (
            matchedPlacement ||
            rsvStatus === 'APPROVED' ||
            (candReadiness === 'DEPLOYED' && orderedCodes.length === 1)
          ) {
            const isApprovedOnly = !matchedPlacement && rsvStatus === 'APPROVED';
            return {
              vacancyCode: code,
              title,
              location,
              appliedAt,
              stageStep: 4,
              isRejected: false,
              badgeText: isApprovedOnly
                ? 'TAHAP 4 • LOLOS INTERVIEW (SIAP PKWT)'
                : 'TAHAP 4 • PENEMPATAN & PKWT AKTIF',
              stageTitle: isApprovedOnly
                ? 'Lolos Seleksi Klien & Menunggu Penerbitan PKWT / Surat Tugas'
                : 'Resmi Ditempatkan & Kontrak PKWT / Surat Tugas Aktif',
              explanation: isApprovedOnly
                ? 'Selamat! Anda telah dinyatakan lulus seleksi untuk posisi ini. Tim HR sedang menyiapkan dokumen PKWT dan Surat Tugas penempatan kerja Anda.'
                : 'Anda telah resmi diterbitkan Surat Tugas / PKWT untuk bertugas pada posisi dan lokasi penempatan ini.',
              nextAction: isApprovedOnly
                ? 'Pastikan nomor WhatsApp aktif untuk menerima jadwal penandatanganan PKWT dan pengarahan awal (onboarding).'
                : 'Silakan koordinasi dengan Koordinator Lapangan / HR sesuai jadwal mulai tugas pada Surat Tugas Anda.',
              recruiterNote,
              placementDetail,
            };
          }

          // Tahap 3: Plotting Job Order / Interview Klien / Lolos Screening (PROMOTED / READY)
          if (
            rsvStatus === 'INTERVIEW_CLIENT' ||
            rsvStatus === 'RESERVED' ||
            scrStatus === 'PROMOTED' ||
            candReadiness === 'READY'
          ) {
            const isClientInterview = rsvStatus === 'INTERVIEW_CLIENT';
            const isReserved = rsvStatus === 'RESERVED';
            return {
              vacancyCode: code,
              title,
              location,
              appliedAt,
              stageStep: 3,
              isRejected: false,
              badgeText: isClientInterview
                ? 'TAHAP 3 • INTERVIEW KLIEN'
                : isReserved
                ? 'TAHAP 3 • TERPLOTTING KUOTA'
                : 'TAHAP 3 • LOLOS SCREENING (READY)',
              stageTitle: isClientInterview
                ? 'Dijadwalkan Wawancara / Konfirmasi Pengguna Jasa (Klien)'
                : isReserved
                ? 'Masuk Daftar Kandidat Terpilih (Reserved) pada Lowongan Ini'
                : 'Lolos Verifikasi & Masuk Daftar Kandidat Siap Penempatan (READY)',
              explanation: isClientInterview
                ? 'Berkas dan kualifikasi Anda untuk posisi ini telah lolos evaluasi internal dan sedang diajukan pada tahap interview dengan pihak klien.'
                : isReserved
                ? 'Profil Anda telah di-plotting oleh tim operasional ke dalam kuota kebutuhan posisi ini dan sedang menunggu jadwal interview klien atau persetujuan penempatan.'
                : 'Lamaran Anda untuk posisi ini telah memenuhi standar administrasi dan siap di-plotting ke kebutuhan proyek / klien terkait.',
              nextAction:
                'Pantau notifikasi WhatsApp/Email dari tim rekrutmen PT. Bani Ismail Indonesia untuk jadwal interview klien atau konfirmasi penempatan.',
              recruiterNote,
              placementDetail: null,
            };
          }

          // Tahap 2: Verifikasi Berkas & Tes Samapta / Lisensi
          if (
            scrStatus === 'DOCUMENT_VERIFIED' ||
            scrStatus === 'SAMAPTA_SCHEDULED' ||
            candGlobalStatus.includes('SAMAPTA') ||
            candGlobalStatus.includes('VERIFIED')
          ) {
            return {
              vacancyCode: code,
              title,
              location,
              appliedAt,
              stageStep: 2,
              isRejected: false,
              badgeText: 'TAHAP 2 • TES SAMAPTA & LISENSI',
              stageTitle:
                'Berkas Terverifikasi — Proses Evaluasi Fisik, Samapta & Lisensi',
              explanation:
                'Dokumen lamaran Anda pada posisi ini telah dinyatakan lengkap. Saat ini tim melakukan penilaian kesamaptaan jasmani, pemeriksaan kesehatan/fisik, dan validasi sertifikat/KTA.',
              nextAction:
                'Siapkan dokumen asli (KTP, Ijazah, SKCK, KTA/Sertifikat) saat dipanggil mengikuti tes samapta dan cek fisik di cabang.',
              recruiterNote,
              placementDetail: null,
            };
          }

          // Tahap 1: Screening Administrasi (SUBMITTED / APPLIED)
          return {
            vacancyCode: code,
            title,
            location,
            appliedAt,
            stageStep: 1,
            isRejected: false,
            badgeText: `TAHAP 1 • SCREENING ADMINISTRASI (POSISI #${idx + 1})`,
            stageTitle:
              'Lamaran Terdaftar — Sedang Ditinjau Tim Rekrutmen',
            explanation:
              'Lamaran Anda untuk posisi ini sudah masuk ke database rekrutmen. Tim HR sedang memeriksa kesesuaian biodata, pengalaman, pendidikan, dan kelengkapan 8 dokumen wajib.',
            nextAction:
              'Pastikan seluruh dokumen wajib pada Poin 6 di tab Edit / Update Data Diri sudah terunggah jelas agar proses screening berjalan lebih cepat.',
            recruiterNote,
            placementDetail: null,
          };
        }
      );

      setSelectionDetails(detailedProgress);
    },
    [supabase, initialVacancy, vacancies]
  );

  useEffect(() => {
    let mounted = true;
    let activeEmail = '';

    async function initPortal() {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;

      if (!session) {
        const targetLoginUrl = initialVacancy
          ? `/auth/login?next=${encodeURIComponent(
              `/portal?vacancy=${encodeURIComponent(initialVacancy)}`
            )}`
          : '/auth/login';
        window.location.replace(targetLoginUrl);
        return;
      }

      const email = session.user.email || '';
      activeEmail = email;
      const metaName = String(session.user.user_metadata?.full_name || '');

      let resolvedRole = '';
      if (session.user.id) {
        const { data: profById } = await supabase
          .from('user_profiles')
          .select('role')
          .eq('id', session.user.id)
          .maybeSingle();
        resolvedRole = String(profById?.role || '').toUpperCase().trim();
      }
      if (!resolvedRole && email) {
        const { data: profByEmail } = await supabase
          .from('user_profiles')
          .select('role')
          .ilike('email', email.trim())
          .maybeSingle();
        resolvedRole = String(profByEmail?.role || '').toUpperCase().trim();
      }

      const isApplicantRole =
        !resolvedRole ||
        resolvedRole === 'PELAMAR' ||
        resolvedRole === 'APPLICANT' ||
        resolvedRole === 'CANDIDATE';

      if (!isApplicantRole) {
        router.replace('/dashboard');
        return;
      }

      if (mounted) {
        setUserEmail(email);
        setUserFullName(metaName);
        setCheckingAuth(false);
      }

      // Muat daftar lowongan aktif dari job_vacancies / job_orders + status pelamar secara paralel
      const [jvRes, joRes] = await Promise.all([
        supabase
          .from('job_vacancies')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('job_orders')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

      const mergedCatalogMap = new Map<string, VacancyOption>();
      for (const fb of FALLBACK_VACANCY_OPTIONS) {
        mergedCatalogMap.set(fb.code, fb);
      }

      const dbVacRows = [
        ...((jvRes.data as Record<string, unknown>[]) || []),
        ...((joRes.data as Record<string, unknown>[]) || []),
      ];

      dbVacRows.forEach((row: Record<string, unknown>, idx: number) => {
        const code = String(
          row.vacancy_code || row.code || row.job_code || ''
        )
          .trim()
          .toUpperCase();
        if (!code) return;
        const statusStr = String(row.status || 'OPEN').toUpperCase();
        if (statusStr === 'CLOSED' || statusStr === 'CANCELLED') return;

        const existing = mergedCatalogMap.get(code);
        mergedCatalogMap.set(code, {
          id: String(row.id || existing?.id || `vac-db-${idx}`),
          code,
          title: String(
            row.title ||
              row.position_title ||
              row.position ||
              existing?.title ||
              'Tenaga Kerja Operasional'
          ),
          location: String(
            row.location ||
              row.city ||
              row.area ||
              existing?.location ||
              'Penempatan Nasional'
          ),
        });
      });

      const resolvedCatalog = Array.from(mergedCatalogMap.values());
      if (mounted && resolvedCatalog.length > 0) {
        setVacancies(resolvedCatalog);
      }

      await loadApplicantState(email, resolvedCatalog);
    }

    initPortal();

    const handlePortalUpdated = () => {
      if (activeEmail) {
        loadApplicantState(activeEmail);
      }
    };

    window.addEventListener('rwms:portal-candidate-updated', handlePortalUpdated);

    return () => {
      mounted = false;
      window.removeEventListener(
        'rwms:portal-candidate-updated',
        handlePortalUpdated
      );
    };
  }, [supabase, router, initialVacancy, loadApplicantState]);

  const handleClosePopupAndGoHome = () => {
    setPopupMessage(null);
    router.push('/');
    router.refresh();
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.assign('/auth/login');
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
                onClick={() => setActiveTab('psychotest')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  activeTab === 'psychotest'
                    ? 'bg-[#3B261D] text-[#E2A97E] shadow-sm'
                    : 'text-[#5C3D30] hover:bg-white/70'
                }`}
              >
                <BrainCircuit className="h-4 w-4" />
                <span>Psikotes Online</span>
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
                <span>
                  Pantau Status Seleksi
                  {appliedVacancies.length > 0
                    ? ` (${appliedVacancies.length})`
                    : ''}
                </span>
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
                    <span>
                      Pilih Posisi Lowongan Tujuan (Maksimal 2 Lowongan per Akun)
                    </span>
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
                    Akun Anda sudah mencapai batas maksimal 2 lamaran lowongan.
                    Anda tetap dapat memperbarui biodata dan berkas pada lamaran
                    yang sudah terdaftar.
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
        ) : activeTab === 'psychotest' ? (
          <PortalPsychotestModule
            candidate={existingCandidate}
            userEmail={userEmail}
            userFullName={userFullName}
            appliedVacancies={appliedVacancies}
            vacancies={vacancies}
            onGoToProfileForm={() => setActiveTab('form')}
            onAssessmentCompleted={async () => {
              await loadApplicantState(userEmail);
            }}
          />
        ) : (
          /* Tab Pantau Status Seleksi — Rincian Detail per Lowongan */
          <div className="space-y-6">
            {existingCandidate ? (
              <>
                {/* Kartu Identitas Pelamar & Ringkasan Kesiapan Umum */}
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
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#3B261D] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#E2A97E]">
                            NIP: {String(existingCandidate.nip || '-')}
                          </span>
                          <span className="rounded-full border border-[#8F9E8B]/50 bg-[#EDF3EC] px-2.5 py-0.5 text-[11px] font-extrabold text-[#3B261D]">
                            {selectionDetails.length} Lowongan Dilamar
                          </span>
                        </div>
                        <h2 className="mt-1 text-lg font-extrabold text-[#3B261D]">
                          {String(existingCandidate.full_name)}
                        </h2>
                        <p className="text-xs font-semibold text-[#7A5140]">
                          Status Akun Kandidat:{' '}
                          <span className="font-extrabold text-[#4E6B4B]">
                            {placementInfo ? 'PENEMPATAN AKTIF' : currentStatus}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => loadApplicantState(userEmail)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#B87A68]/35 bg-[#FAF0E6] px-4 py-2.5 text-xs font-extrabold text-[#3B261D] transition hover:bg-[#B87A68] hover:text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Muat Ulang Status</span>
                    </button>
                  </div>

                  {/* Ringkasan Kualifikasi & Kesiapan Profil Pelamar */}
                  <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#B87A68]/15 pt-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-[#E5D5CC] bg-[#FDF8F3] px-4 py-3">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#9A6351]">
                        Kualifikasi Lisensi / KTA
                      </span>
                      <span className="mt-0.5 block text-xs font-extrabold text-[#3B261D]">
                        {String(
                          existingCandidate.kta_qualification ||
                            'Non-Gada / Umum'
                        )}
                      </span>
                    </div>
                    <div className="rounded-2xl border border-[#E5D5CC] bg-[#FDF8F3] px-4 py-3">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#9A6351]">
                        Skor Samapta / Fisik
                      </span>
                      <span className="mt-0.5 block text-xs font-extrabold text-[#3B261D]">
                        {Number(existingCandidate.samapta_score || 0) > 0
                          ? `Nilai ${existingCandidate.samapta_score} (${String(
                              existingCandidate.samapta_grade || 'Tercatat'
                            )})`
                          : 'Menunggu Jadwal / Input Tim'}
                      </span>
                    </div>
                    <div className="rounded-2xl border border-[#E5D5CC] bg-[#FDF8F3] px-4 py-3">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#9A6351]">
                        Kesiapan Talent Pool
                      </span>
                      <span className="mt-0.5 block text-xs font-extrabold text-[#4E6B4B]">
                        {String(
                          existingCandidate.readiness_status || 'SCREENING'
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Rincian Progres Seleksi Masing-Masing Lowongan */}
                {selectionDetails.length > 0 ? (
                  <div className="space-y-5">
                    {selectionDetails.map((item, idx) => {
                      const steps = [
                        {
                          step: 1,
                          title: 'Screening Administrasi',
                          icon: FileText,
                        },
                        {
                          step: 2,
                          title: 'Tes Samapta & Lisensi',
                          icon: UserCheck,
                        },
                        {
                          step: 3,
                          title: 'Talent Pool / Plotting',
                          icon: CheckCircle2,
                        },
                        {
                          step: 4,
                          title: 'Penempatan & PKWT',
                          icon: FileSignature,
                        },
                      ];

                      return (
                        <div
                          key={item.vacancyCode}
                          className="rounded-3xl border border-[#B87A68]/25 bg-white/95 p-6 shadow-md"
                        >
                          {/* Header Kartu Lowongan */}
                          <div className="flex flex-col justify-between gap-3 border-b border-[#B87A68]/15 pb-4 md:flex-row md:items-start">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-lg bg-[#FAF0E6] px-2.5 py-1 text-[11px] font-extrabold text-[#7A5140]">
                                  LOWONGAN #{idx + 1}
                                </span>
                                <span className="rounded-lg border border-[#B87A68]/35 bg-[#FDF8F3] px-2.5 py-1 font-mono text-xs font-extrabold text-[#3B261D]">
                                  {item.vacancyCode}
                                </span>
                                {item.appliedAt && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A5140]">
                                    <Calendar className="h-3.5 w-3.5 text-[#B87A68]" />
                                    Dilamar: {item.appliedAt}
                                  </span>
                                )}
                              </div>

                              <h3 className="mt-2 text-base font-extrabold text-[#3B261D] sm:text-lg">
                                {item.title}
                              </h3>
                              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A5140]">
                                <MapPin className="h-3.5 w-3.5 text-[#B87A68]" />
                                <span>{item.location}</span>
                              </p>
                            </div>

                            <span
                              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                                item.isRejected
                                  ? 'border border-red-300 bg-red-50 text-red-800'
                                  : item.stageStep === 4
                                  ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : item.stageStep >= 2
                                  ? 'border border-amber-300 bg-amber-50 text-amber-900'
                                  : 'border border-[#8F9E8B]/50 bg-[#EDF3EC] text-[#3B261D]'
                              }`}
                            >
                              {item.isRejected ? (
                                <XCircle className="h-3.5 w-3.5 text-red-600" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#4E6B4B]" />
                              )}
                              <span>{item.badgeText}</span>
                            </span>
                          </div>

                          {/* Stepper 4 Tahap Khusus Lowongan Ini */}
                          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-4">
                            {steps.map((s) => {
                              const Icon = s.icon;
                              const isCompleted =
                                !item.isRejected && item.stageStep > s.step;
                              const isCurrent =
                                !item.isRejected && item.stageStep === s.step;
                              return (
                                <div
                                  key={s.step}
                                  className={`rounded-2xl border p-3.5 transition ${
                                    isCurrent
                                      ? 'border-[#3B261D] bg-[#FAF0E6] text-[#3B261D] shadow-xs'
                                      : isCompleted
                                      ? 'border-[#8F9E8B] bg-[#EDF3EC]/75 text-[#3B261D]'
                                      : 'border-stone-200 bg-stone-50/80 text-stone-400'
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <Icon className="h-4 w-4" />
                                    <span className="text-[10px] font-extrabold uppercase">
                                      {isCompleted
                                        ? 'Selesai'
                                        : isCurrent
                                        ? 'Tahap Ini'
                                        : `Tahap ${s.step}`}
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs font-extrabold">
                                    {s.title}
                                  </p>
                                </div>
                              );
                            })}
                          </div>

                          {/* Penjelasan Detail Status Seleksi & Langkah Berikutnya */}
                          <div
                            className={`mt-5 rounded-2xl border p-4 ${
                              item.isRejected
                                ? 'border-red-200 bg-red-50/70'
                                : 'border-[#8F9E8B]/40 bg-[#FDF8F3]'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <Info
                                className={`mt-0.5 h-4 w-4 shrink-0 ${
                                  item.isRejected
                                    ? 'text-red-600'
                                    : 'text-[#6B8068]'
                                }`}
                              />
                              <div className="space-y-1.5 text-xs">
                                <p className="font-extrabold text-[#3B261D]">
                                  Posisi Proses Saat Ini: {item.stageTitle}
                                </p>
                                <p className="leading-relaxed text-[#5C3D30]">
                                  {item.explanation}
                                </p>
                                <p className="pt-1 font-semibold text-[#4E6B4B]">
                                  Langkah Selanjutnya: {item.nextAction}
                                </p>

                                {item.recruiterNote && (
                                  <div className="mt-2 rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-[#3B261D]">
                                    <span className="font-extrabold">
                                      Catatan Tim Rekrutmen:{' '}
                                    </span>
                                    <span>{item.recruiterNote}</span>
                                  </div>
                                )}

                                {item.placementDetail && (
                                  <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 font-extrabold text-emerald-900">
                                    <Building2 className="h-4 w-4 shrink-0 text-emerald-700" />
                                    <span>{item.placementDetail}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-3xl border border-[#B87A68]/25 bg-white/90 p-7 text-center shadow-sm">
                    <Briefcase className="mx-auto h-9 w-9 text-[#B87A68]" />
                    <p className="mt-2 text-sm font-extrabold text-[#3B261D]">
                      Biodata Anda sudah tersimpan, namun Anda belum memilih
                      posisi lowongan tujuan.
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#7A5140]">
                      Silakan pilih maksimal 2 lowongan pada tab Edit / Update
                      Data Diri lalu simpan perubahan agar progres seleksi per
                      posisi dapat dipantau di sini.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('form')}
                      className="mt-4 rounded-xl bg-[#3B261D] px-5 py-2.5 text-xs font-extrabold text-[#E2A97E]"
                    >
                      Pilih Posisi Lowongan Sekarang
                    </button>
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
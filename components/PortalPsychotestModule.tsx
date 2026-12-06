'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  detectJobFamily,
  evaluatePsychotestSubmission,
  getPsychotestBattery,
  type IntegrityLogEntry,
  type JobFamilyKey,
} from '@/lib/psychotestEngine';
import PsychogramReportModal, {
  type PsychogramAssessmentRecord,
} from '@/components/PsychogramReportModal';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Download,
  EyeOff,
  FileCheck2,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

interface VacancyOption {
  id: string;
  code: string;
  title: string;
  location: string;
}

interface PortalPsychotestModuleProps {
  candidate: Record<string, unknown> | null;
  userEmail: string;
  userFullName: string;
  appliedVacancies: string[];
  vacancies: VacancyOption[];
  onGoToProfileForm: () => void;
  onAssessmentCompleted?: () => Promise<void> | void;
}

function formatTimer(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PortalPsychotestModule({
  candidate,
  userEmail,
  userFullName,
  appliedVacancies,
  vacancies,
  onGoToProfileForm,
  onAssessmentCompleted,
}: PortalPsychotestModuleProps) {
  const supabase = createClient();

  const candidateId = candidate?.id ? String(candidate.id) : '';
  const candidateName = String(
    candidate?.full_name || userFullName || userEmail || 'Peserta'
  );
  const candidateNik = String(candidate?.nik || candidate?.ktp_number || '');

  const [loadingRecord, setLoadingRecord] = useState<boolean>(true);
  const [existingAssessment, setExistingAssessment] =
    useState<PsychogramAssessmentRecord | null>(null);
  const [showPsikogramModal, setShowPsikogramModal] = useState<boolean>(false);

  // Pilihan posisi tujuan tes (otomatis terdeteksi dari lowongan dilamar / jabatan kandidat)
  const [selectedCodeForTest, setSelectedCodeForTest] = useState<string>(
    appliedVacancies[0] || String(candidate?.vacancy_code || '').split(',')[0]?.trim() || ''
  );
  const [manualJobFamily, setManualJobFamily] = useState<JobFamilyKey | ''>('');
  const [agreedIntegrity, setAgreedIntegrity] = useState<boolean>(false);

  // State Ujian Aktif
  const [examPhase, setExamPhase] = useState<'IDLE' | 'RUNNING' | 'FINISHED'>(
    'IDLE'
  );
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(
    null
  );
  const [subtestIdx, setSubtestIdx] = useState<number>(0);
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [subtestTimeSpent, setSubtestTimeSpent] = useState<
    Record<string, number>
  >({});
  const [subtestTransitionBanner, setSubtestTransitionBanner] = useState<
    string | null
  >(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // State Anti-Kecurangan / Pelanggaran Integritas
  const [tabLeaveCount, setTabLeaveCount] = useState<number>(0);
  const [integrityLogs, setIntegrityLogs] = useState<IntegrityLogEntry[]>([]);
  const [integrityWarningModal, setIntegrityWarningModal] = useState<{
    count: number;
    message: string;
  } | null>(null);

  const lastBlurTimestampRef = useRef<number>(0);
  const isSubmittingRef = useRef<boolean>(false);
  const answersRef = useRef<Record<string, number>>({});
  const timeSpentRef = useRef<Record<string, number>>({});
  const tabLeaveRef = useRef<number>(0);
  const integrityLogsRef = useRef<IntegrityLogEntry[]>([]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    timeSpentRef.current = subtestTimeSpent;
  }, [subtestTimeSpent]);

  useEffect(() => {
    if (!selectedCodeForTest && appliedVacancies.length > 0) {
      setSelectedCodeForTest(appliedVacancies[0]);
    }
  }, [appliedVacancies, selectedCodeForTest]);

  const resolvedPositionTitle = useMemo(() => {
    const cleanCode = String(selectedCodeForTest || '').trim().toUpperCase();
    const matchedVac = vacancies.find(
      (v) => String(v.code || '').trim().toUpperCase() === cleanCode
    );
    if (matchedVac?.title) return matchedVac.title;
    if (candidate?.position_title) return String(candidate.position_title);
    if (candidate?.desired_position) return String(candidate.desired_position);
    return 'Tenaga Kerja Operasional';
  }, [selectedCodeForTest, vacancies, candidate]);

  const activeJobFamily: JobFamilyKey = useMemo(() => {
    if (manualJobFamily) return manualJobFamily;
    return detectJobFamily(resolvedPositionTitle, selectedCodeForTest);
  }, [manualJobFamily, resolvedPositionTitle, selectedCodeForTest]);

  const battery = useMemo(
    () => getPsychotestBattery(activeJobFamily),
    [activeJobFamily]
  );

  // Muat status psikotes kandidat dari Supabase
  const loadExistingAssessment = useCallback(async () => {
    if (!candidateId && !userEmail) {
      setLoadingRecord(false);
      return;
    }
    setLoadingRecord(true);
    try {
      let query = supabase
        .from('psychotest_assessments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1);

      if (candidateId) {
        query = query.eq('candidate_id', candidateId);
      } else {
        query = query.ilike('candidate_email', userEmail.trim());
      }

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        const row = data[0] as PsychogramAssessmentRecord;
        const st = String(row.status || '').toUpperCase();
        if (st === 'COMPLETED' || st === 'DISQUALIFIED') {
          setExistingAssessment(row);
          setExamPhase('FINISHED');
        } else {
          setExistingAssessment(null);
          setExamPhase('IDLE');
        }
      } else {
        setExistingAssessment(null);
        setExamPhase('IDLE');
      }
    } finally {
      setLoadingRecord(false);
    }
  }, [candidateId, userEmail, supabase]);

  useEffect(() => {
    loadExistingAssessment();
  }, [loadExistingAssessment]);

  // Fungsi Finalisasi & Simpan Skor Otomatis ke Supabase
  const finalizeAndSubmitAssessment = useCallback(
    async (disqualifiedReason?: string | null) => {
      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setSubmitting(true);

      try {
        const evalResult = evaluatePsychotestSubmission(
          battery,
          answersRef.current,
          timeSpentRef.current,
          tabLeaveRef.current,
          disqualifiedReason || null
        );

        const completedAt = new Date().toISOString();
        const payload = {
          candidate_id: candidateId || null,
          candidate_nik: candidateNik || null,
          candidate_email: userEmail.trim().toLowerCase(),
          candidate_name: candidateName,
          branch_id: candidate?.branch_id ? String(candidate.branch_id) : null,
          position_id: candidate?.position_id
            ? String(candidate.position_id)
            : null,
          position_title: resolvedPositionTitle,
          job_family: battery.jobFamily,
          vacancy_code: selectedCodeForTest || null,
          status: evalResult.status,
          recommendation: evalResult.recommendation,
          total_score: evalResult.totalScore,
          aspect_scores: evalResult.aspectScores,
          subtest_results: evalResult.subtestResults,
          tab_leave_count: tabLeaveRef.current,
          integrity_logs: integrityLogsRef.current,
          disqualified_reason: disqualifiedReason || null,
          completed_at: completedAt,
          updated_at: completedAt,
        };

        let savedRecord: PsychogramAssessmentRecord = {
          id: activeAssessmentId || undefined,
          ...payload,
        };

        if (activeAssessmentId) {
          const { data } = await supabase
            .from('psychotest_assessments')
            .update(payload)
            .eq('id', activeAssessmentId)
            .select('*')
            .single();
          if (data) savedRecord = data as PsychogramAssessmentRecord;
        } else {
          const { data } = await supabase
            .from('psychotest_assessments')
            .insert({
              ...payload,
              started_at: completedAt,
            })
            .select('*')
            .single();
          if (data) savedRecord = data as PsychogramAssessmentRecord;
        }

        if (candidateId) {
          await supabase
            .from('candidates')
            .update({
              psychotest_status: evalResult.recommendation,
              psychotest_score: evalResult.totalScore,
              psychotest_job_family: battery.jobFamily,
              psychotest_completed_at: completedAt,
            })
            .eq('id', candidateId);
        }

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('rwms:psychotest-updated'));
        }

        setExistingAssessment(savedRecord);
        setExamPhase('FINISHED');
        setIntegrityWarningModal(null);

        if (typeof onAssessmentCompleted === 'function') {
          await onAssessmentCompleted();
        }
      } finally {
        setSubmitting(false);
        isSubmittingRef.current = false;
      }
    },
    [
      battery,
      candidateId,
      candidateNik,
      userEmail,
      candidateName,
      candidate,
      resolvedPositionTitle,
      selectedCodeForTest,
      activeAssessmentId,
      supabase,
      onAssessmentCompleted,
    ]
  );

  // Mulai Ujian Online
  const handleStartExam = async () => {
    if (!agreedIntegrity) return;

    const firstSub = battery.subtests[0];
    if (!firstSub) return;

    const nowIso = new Date().toISOString();
    setAnswers({});
    answersRef.current = {};
    setSubtestTimeSpent({});
    timeSpentRef.current = {};
    setTabLeaveCount(0);
    tabLeaveRef.current = 0;
    setIntegrityLogs([]);
    integrityLogsRef.current = [];
    setSubtestIdx(0);
    setQuestionIdx(0);
    setRemainingSec(firstSub.durationSec);
    setSubtestTransitionBanner(null);

    const { data } = await supabase
      .from('psychotest_assessments')
      .insert({
        candidate_id: candidateId || null,
        candidate_nik: candidateNik || null,
        candidate_email: userEmail.trim().toLowerCase(),
        candidate_name: candidateName,
        branch_id: candidate?.branch_id ? String(candidate.branch_id) : null,
        position_id: candidate?.position_id
          ? String(candidate.position_id)
          : null,
        position_title: resolvedPositionTitle,
        job_family: battery.jobFamily,
        vacancy_code: selectedCodeForTest || null,
        status: 'IN_PROGRESS',
        started_at: nowIso,
      })
      .select('id')
      .single();

    if (data?.id) {
      setActiveAssessmentId(String(data.id));
    }

    setExamPhase('RUNNING');
  };

  // Pindah ke Subtes Berikutnya atau Submit Akhir
  const advanceSubtestOrFinish = useCallback(
    (isAutoTimeout = false) => {
      const nextIdx = subtestIdx + 1;
      if (nextIdx < battery.subtests.length) {
        const nextSub = battery.subtests[nextIdx];
        setSubtestIdx(nextIdx);
        setQuestionIdx(0);
        setRemainingSec(nextSub.durationSec);
        if (isAutoTimeout) {
          setSubtestTransitionBanner(
            `Waktu subtes sebelumnya telah habis. Sistem otomatis melanjutkan ke ${nextSub.code}: ${nextSub.title}.`
          );
        } else {
          setSubtestTransitionBanner(null);
        }
      } else {
        finalizeAndSubmitAssessment(null);
      }
    },
    [subtestIdx, battery.subtests, finalizeAndSubmitAssessment]
  );

  // Countdown Timer per Subtes (otomatis lanjut / submit saat 0)
  useEffect(() => {
    if (examPhase !== 'RUNNING' || submitting) return;

    const currentSub = battery.subtests[subtestIdx];
    if (!currentSub) return;

    const interval = window.setInterval(() => {
      setSubtestTimeSpent((prev) => ({
        ...prev,
        [currentSub.id]: (prev[currentSub.id] || 0) + 1,
      }));

      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setTimeout(() => {
            advanceSubtestOrFinish(true);
          }, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    examPhase,
    submitting,
    subtestIdx,
    battery.subtests,
    advanceSubtestOrFinish,
  ]);

  // Proteksi Anti-Kecurangan (Deteksi Keluar Tab / Pindah Aplikasi / Tutup Halaman)
  useEffect(() => {
    if (examPhase !== 'RUNNING') return;

    const registerIntegrityViolation = (reasonLabel: string) => {
      if (isSubmittingRef.current) return;
      const now = Date.now();
      if (now - lastBlurTimestampRef.current < 1200) {
        return;
      }
      lastBlurTimestampRef.current = now;

      const nextCount = tabLeaveRef.current + 1;
      tabLeaveRef.current = nextCount;
      setTabLeaveCount(nextCount);

      const currentSubTitle =
        battery.subtests[subtestIdx]?.title || 'Subtes Psikotes';

      const newLog: IntegrityLogEntry = {
        timestamp: new Date().toISOString(),
        event: reasonLabel,
        subtestTitle: currentSubTitle,
        violationNumber: nextCount,
      };
      const updatedLogs = [...integrityLogsRef.current, newLog];
      integrityLogsRef.current = updatedLogs;
      setIntegrityLogs(updatedLogs);

      if (nextCount >= 2) {
        finalizeAndSubmitAssessment(
          'Gugur Otomatis: Peserta meninggalkan halaman psikotes sebanyak 2 kali (Pelanggaran Pakta Integritas).'
        );
      } else {
        setIntegrityWarningModal({
          count: nextCount,
          message:
            'PERINGATAN KERAS (1/2): Anda terdeteksi meninggalkan halaman ujian / berpindah tab atau aplikasi. Jika Anda meninggalkan halaman tes 1 kali lagi, sesi Psikotes Anda akan OTOMATIS DIHENTIKAN dan dinyatakan GUGUR (Pelanggaran Integritas).',
        });
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        registerIntegrityViolation('Berpindah tab atau meminimalkan peramban (visibilitychange)');
      }
    };

    const handleWindowBlur = () => {
      registerIntegrityViolation('Fokus keluar dari jendela ujian (window blur)');
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue =
        'Ujian Psikotes sedang berlangsung. Meninggalkan halaman akan dianggap pelanggaran integritas dan menggugurkan tes Anda!';
    };

    const handleBlockClipboard = (e: ClipboardEvent | MouseEvent) => {
      e.preventDefault();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('contextmenu', handleBlockClipboard);
    document.addEventListener('copy', handleBlockClipboard);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('contextmenu', handleBlockClipboard);
      document.removeEventListener('copy', handleBlockClipboard);
    };
  }, [examPhase, subtestIdx, battery.subtests, finalizeAndSubmitAssessment]);

  if (loadingRecord) {
    return (
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white/90 p-10 text-center text-xs font-bold text-[#5C3D30]">
        Memuat status modul Psikotes Online Anda...
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="rounded-3xl border border-[#B87A68]/25 bg-white/90 p-8 text-center shadow-sm">
        <BrainCircuit className="mx-auto h-10 w-10 text-[#B87A68]" />
        <h3 className="mt-3 text-base font-extrabold text-[#3B261D]">
          Lengkapi Formulir Registrasi Terlebih Dahulu
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-[#7A5140]">
          Untuk mengikuti Psikotes Online yang disesuaikan dengan posisi lamaran, Anda wajib mengisi dan menyimpan biodata pada tab Formulir Registrasi terlebih dahulu.
        </p>
        <button
          type="button"
          onClick={onGoToProfileForm}
          className="mt-4 rounded-xl bg-[#3B261D] px-5 py-2.5 text-xs font-extrabold text-[#E2A97E]"
        >
          Isi Formulir Registrasi Sekarang
        </button>
      </div>
    );
  }

  // ============================================================================
  // TAMPILAN HASIL AKHIR & DOWNLOAD PSIKOGRAM PDF
  // ============================================================================
  if (examPhase === 'FINISHED' && existingAssessment) {
    const isDisq =
      String(existingAssessment.status || '').toUpperCase() === 'DISQUALIFIED' ||
      Number(existingAssessment.tab_leave_count || 0) >= 2;
    const rec = String(
      existingAssessment.recommendation ||
        (isDisq ? 'TIDAK DIREKOMENDASIKAN' : 'DIPERTIMBANGKAN')
    ).toUpperCase();

    return (
      <div className="space-y-5">
        <div className="rounded-3xl border border-[#B87A68]/25 bg-white/95 p-6 shadow-md sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-5 md:flex-row md:items-center">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                  isDisq
                    ? 'bg-red-100 text-red-700'
                    : rec === 'DIREKOMENDASIKAN'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {isDisq ? (
                  <ShieldAlert className="h-6 w-6" />
                ) : (
                  <FileCheck2 className="h-6 w-6" />
                )}
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A5140]">
                  Status Psikotes Online PT. Bani Ismail Indonesia
                </div>
                <h2 className="text-lg font-extrabold text-[#3B261D] sm:text-xl">
                  {isDisq
                    ? 'Sesi Psikotes Dihentikan (Pelanggaran Integritas)'
                    : 'Psikotes Online Telah Selesai & Terverifikasi'}
                </h2>
                <p className="mt-0.5 text-xs text-stone-600">
                  Posisi: <strong>{existingAssessment.position_title || resolvedPositionTitle}</strong> • Rumpun:{' '}
                  <strong>{existingAssessment.job_family || activeJobFamily}</strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowPsikogramModal(true)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B261D] px-5 py-3 text-xs font-extrabold text-[#E2A97E] shadow transition hover:bg-[#523629]"
            >
              <Download className="h-4 w-4" />
              <span>Lihat &amp; Download Laporan Psikogram (PDF)</span>
            </button>
          </div>

          {isDisq && (
            <div className="mt-5 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs font-semibold text-red-900">
              <strong>Pemberitahuan Pelanggaran Integritas:</strong>{' '}
              {existingAssessment.disqualified_reason ||
                'Anda meninggalkan halaman ujian melampaui batas toleransi sehingga dinyatakan GUGUR.'}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-stone-200 bg-[#FDF8F3] p-4">
              <div className="text-[11px] font-bold text-[#7A5140]">
                Skor Komposit
              </div>
              <div className="mt-1 text-2xl font-black text-[#3B261D]">
                {Number(existingAssessment.total_score || 0).toFixed(2)}{' '}
                <span className="text-xs font-semibold text-stone-500">/ 100</span>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-[#FDF8F3] p-4">
              <div className="text-[11px] font-bold text-[#7A5140]">
                Predikat Rekomendasi
              </div>
              <div className="mt-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold ${
                    rec === 'DIREKOMENDASIKAN'
                      ? 'bg-emerald-100 text-emerald-800'
                      : rec === 'DIPERTIMBANGKAN'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {rec}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-[#FDF8F3] p-4">
              <div className="text-[11px] font-bold text-[#7A5140]">
                Status Integritas Sesi
              </div>
              <div className="mt-1 text-xs font-extrabold text-stone-800">
                {isDisq
                  ? `Pelanggaran (${existingAssessment.tab_leave_count}x Keluar Tab — Gugur)`
                  : `Tervalidasi (${Number(existingAssessment.tab_leave_count || 0)}x Peringatan)`}
              </div>
            </div>
          </div>
        </div>

        {showPsikogramModal && (
          <PsychogramReportModal
            record={existingAssessment}
            onClose={() => setShowPsikogramModal(false)}
          />
        )}
      </div>
    );
  }

  // ============================================================================
  // TAMPILAN UJIAN AKTIF (FULL ONLINE + COUNTDOWN TIMER PER SUBTES + ANTI-CURANG)
  // ============================================================================
  if (examPhase === 'RUNNING') {
    const currentSub = battery.subtests[subtestIdx];
    const currentQ = currentSub?.questions[questionIdx];
    const isLastSubtest = subtestIdx === battery.subtests.length - 1;
    const isLastQuestion =
      currentSub && questionIdx === currentSub.questions.length - 1;
    const isLowTime = remainingSec <= 30;

    return (
      <div className="select-none space-y-4">
        {/* Sticky Exam Header with Countdown & Integrity Monitor */}
        <div className="sticky top-20 z-20 rounded-3xl border border-[#B87A68]/35 bg-[#3B261D] p-4 text-white shadow-xl sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#E2A97E]">
                <span>
                  Subtes {subtestIdx + 1} dari {battery.subtests.length}
                </span>
                <span>•</span>
                <span>{currentSub?.code}</span>
              </div>
              <h3 className="text-sm font-extrabold sm:text-base">
                {currentSub?.title}
              </h3>
            </div>

            <div className="flex items-center gap-3">
              {/* Indikator Integritas */}
              <div
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold ${
                  tabLeaveCount > 0
                    ? 'bg-red-600 text-white'
                    : 'bg-emerald-900/70 text-emerald-200 border border-emerald-500/40'
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>
                  Integritas: {tabLeaveCount === 0 ? 'Aman' : `Peringatan ${tabLeaveCount}/2`}
                </span>
              </div>

              {/* Countdown Timer Subtes */}
              <div
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 font-mono text-base font-black shadow-inner ${
                  isLowTime
                    ? 'animate-pulse bg-red-600 text-white'
                    : 'bg-[#FAF0E6] text-[#3B261D]'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{formatTimer(remainingSec)}</span>
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-stone-300">
            <span>{currentSub?.instruction}</span>
            <span className="font-semibold text-[#E2A97E]">
              Dilarang meninggalkan halaman / berpindah tab!
            </span>
          </div>
        </div>

        {subtestTransitionBanner && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-amber-600" />
              <span>{subtestTransitionBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setSubtestTransitionBanner(null)}
              className="text-[11px] underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Kartu Soal Aktif */}
        {currentSub && currentQ && (
          <div className="rounded-3xl border border-[#B87A68]/25 bg-white p-5 shadow-md sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <span className="rounded-lg bg-[#FAF0E6] px-3 py-1 text-xs font-extrabold text-[#3B261D]">
                Soal {questionIdx + 1} dari {currentSub.questions.length}
              </span>
              <span className="text-[11px] font-bold text-[#7A5140]">
                Aspek: {currentQ.aspect}
              </span>
            </div>

            <p className="mt-4 text-sm font-bold leading-relaxed text-stone-900 sm:text-base">
              {currentQ.prompt}
            </p>

            <div className="mt-5 space-y-2.5">
              {currentQ.options.map((optText, idx) => {
                const isSelected = answers[currentQ.id] === idx;
                const letter = ['A', 'B', 'C', 'D'][idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQ.id]: idx,
                      }))
                    }
                    className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left text-xs font-semibold transition sm:text-sm ${
                      isSelected
                        ? 'border-[#3B261D] bg-[#FAF0E6] text-[#3B261D] shadow-xs'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-[#B87A68] hover:bg-stone-50'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                        isSelected
                          ? 'bg-[#3B261D] text-[#E2A97E]'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{optText}</span>
                  </button>
                );
              })}
            </div>

            {/* Navigasi Nomor Soal dalam Subtes */}
            <div className="mt-6 border-t border-stone-100 pt-4">
              <div className="mb-4 flex flex-wrap items-center gap-1.5">
                {currentSub.questions.map((qItem, qIdx) => {
                  const answered = typeof answers[qItem.id] === 'number';
                  const active = qIdx === questionIdx;
                  return (
                    <button
                      key={qItem.id}
                      type="button"
                      onClick={() => setQuestionIdx(qIdx)}
                      className={`h-8 w-8 rounded-lg font-mono text-xs font-extrabold transition ${
                        active
                          ? 'bg-[#3B261D] text-[#E2A97E] ring-2 ring-[#B87A68]'
                          : answered
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                      }`}
                    >
                      {qIdx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={questionIdx === 0}
                  onClick={() => setQuestionIdx((q) => Math.max(0, q - 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Sebelumnya</span>
                </button>

                {!isLastQuestion ? (
                  <button
                    type="button"
                    onClick={() =>
                      setQuestionIdx((q) =>
                        Math.min(currentSub.questions.length - 1, q + 1)
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-5 py-2.5 text-xs font-extrabold text-[#E2A97E] hover:bg-[#523629]"
                  >
                    <span>Soal Berikutnya</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : !isLastSubtest ? (
                  <button
                    type="button"
                    onClick={() => advanceSubtestOrFinish(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-amber-500"
                  >
                    <span>Selesai Subtes Ini &amp; Lanjut Subtes Berikutnya</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => finalizeAndSubmitAssessment(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-extrabold text-white shadow hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {submitting
                        ? 'Menyimpan & Menghitung Psikogram...'
                        : 'Selesai & Kirim Jawaban Akhir'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal Peringatan Keras Pelanggaran Integritas (Pelanggaran 1/2) */}
        {integrityWarningModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-950/80 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-3xl border-2 border-red-500 bg-white p-6 text-center shadow-2xl sm:p-7">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600">
                <ShieldAlert className="h-9 w-9" />
              </div>
              <h3 className="mt-4 text-lg font-black text-red-700">
                PERINGATAN PELANGGARAN INTEGRITAS!
              </h3>
              <p className="mt-2.5 text-xs font-bold leading-relaxed text-stone-800 sm:text-sm">
                {integrityWarningModal.message}
              </p>
              <div className="mt-4 rounded-xl bg-red-50 px-3.5 py-2 text-[11px] font-bold text-red-800">
                Toleransi tersisa: 0 kali. Meninggalkan halaman 1 kali lagi akan langsung menggugurkan tes Anda.
              </div>
              <button
                type="button"
                onClick={() => setIntegrityWarningModal(null)}
                className="mt-5 w-full rounded-xl bg-red-600 px-5 py-3 text-xs font-extrabold text-white shadow hover:bg-red-700"
              >
                Saya Mengerti &amp; Kembali Mengerjakan Tes
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // TAMPILAN PENGANTAR & PAKTA INTEGRITAS SEBELUM MULAI TES
  // ============================================================================
  const totalMinutes = Math.round(
    battery.subtests.reduce((acc, s) => acc + s.durationSec, 0) / 60
  );
  const totalQuestionsCount = battery.subtests.reduce(
    (acc, s) => acc + s.questions.length,
    0
  );

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#B87A68]/25 bg-white/95 p-6 shadow-md sm:p-7">
        <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-5 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF3EC] px-3 py-1 text-[11px] font-extrabold text-[#3B261D]">
              <BrainCircuit className="h-3.5 w-3.5 text-[#4E6B4B]" />
              <span>Asesmen Psikologis Adaptif Jabatan (100% Online)</span>
            </div>
            <h2 className="mt-2 text-lg font-extrabold text-[#3B261D] sm:text-xl">
              {battery.label}
            </h2>
            <p className="mt-1 text-xs text-stone-600">{battery.focusSummary}</p>
          </div>

          <div className="flex flex-col gap-2 sm:min-w-[260px]">
            {appliedVacancies.length > 0 ? (
              <div>
                <label className="block text-[11px] font-bold text-[#7A5140]">
                  Lowongan / Posisi Acuan Psikotes:
                </label>
                <select
                  value={selectedCodeForTest}
                  onChange={(e) => {
                    setSelectedCodeForTest(e.target.value);
                    setManualJobFamily('');
                  }}
                  className="mt-1 w-full rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  {appliedVacancies.map((code) => {
                    const v = vacancies.find((item) => item.code === code);
                    return (
                      <option key={code} value={code}>
                        {code} — {v?.title || 'Posisi Dilamar'}
                      </option>
                    );
                  })}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold text-[#7A5140]">
                  Pilih Rumpun Jabatan yang Dilamar:
                </label>
                <select
                  value={activeJobFamily}
                  onChange={(e) =>
                    setManualJobFamily(e.target.value as JobFamilyKey)
                  }
                  className="mt-1 w-full rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="SECURITY">Satpam / Security Guard / Danru</option>
                  <option value="DRIVER">Driver Operasional &amp; Logistik</option>
                  <option value="CLEANING">Cleaning Service &amp; Facility Care</option>
                  <option value="ADMIN_STAFF">Koordinator Lapangan / Admin / Staf</option>
                  <option value="GENERAL">Posisi Operasional Umum</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Susunan Subtes & Timer */}
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3B261D]">
              Susunan Subtes &amp; Alokasi Waktu ({battery.subtests.length} Subtes • {totalQuestionsCount} Soal • ±{totalMinutes} Menit)
            </h3>
            <span className="text-[11px] font-bold text-[#7A5140]">
              Timer berjalan otomatis per subtes
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {battery.subtests.map((sub) => (
              <div
                key={sub.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-stone-200 bg-[#FDF8F3]/80 p-3.5"
              >
                <div>
                  <span className="font-mono text-[11px] font-extrabold text-[#B87A68]">
                    {sub.code}
                  </span>
                  <div className="text-xs font-extrabold text-[#3B261D]">
                    {sub.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">
                    Aspek: {sub.aspect} ({sub.questions.length} soal)
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-[#3B261D] shadow-2xs">
                  <Clock className="h-3 w-3 text-[#B87A68]" />
                  {Math.round(sub.durationSec / 60)} mnt
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Tata Tertib & Pakta Integritas */}
        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50/75 p-4 text-xs text-red-950">
          <div className="flex items-center gap-2 font-extrabold text-red-800">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>TATA TERTIB &amp; PAKTA INTEGRITAS UJIAN ONLINE</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[11.5px] leading-relaxed">
            <li>
              <strong>Timer Otomatis:</strong> Setiap subtes memiliki batas waktu mundur. Jika waktu subtes habis, sistem otomatis berpindah ke subtes berikutnya dan mengirim jawaban akhir secara otomatis pada subtes terakhir.
            </li>
            <li>
              <strong>Dilarang Meninggalkan Halaman Tes:</strong> Selama tes berlangsung, Anda dilarang membuka tab lain, meminimalkan peramban, atau berpindah aplikasi.
            </li>
            <li>
              <strong>Sanksi Pelanggaran Integritas:</strong> Meninggalkan halaman ujian akan memicu <strong>Peringatan Keras</strong>, dan pada pelanggaran ke-2 sesi ujian Anda <strong>otomatis dihentikan serta dinyatakan GUGUR (Tidak Direkomendasikan)</strong>.
            </li>
          </ul>

          <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-red-200 bg-white p-3 font-bold text-stone-800">
            <input
              type="checkbox"
              checked={agreedIntegrity}
              onChange={(e) => setAgreedIntegrity(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#3B261D]"
            />
            <span className="text-xs">
              Saya menyatakan akan mengerjakan Psikotes ini secara jujur, mandiri, dan bersedia menerima sanksi gugur otomatis apabila meninggalkan halaman ujian.
            </span>
          </label>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={!agreedIntegrity}
            onClick={handleStartExam}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#3B261D] px-6 py-3.5 text-xs font-extrabold text-[#E2A97E] shadow-md transition hover:bg-[#523629] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-4 w-4" />
            <span>Mulai Psikotes Online Sekarang</span>
          </button>
        </div>
      </div>
    </div>
  );
}
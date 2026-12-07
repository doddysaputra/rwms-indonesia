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
  ArrowDownCircle,
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  BrainCircuit,
  CalendarClock,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Download,
  EyeOff,
  FileCheck2,
  Info,
  Lock,
  Play,
  ShieldAlert,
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

interface CooldownInfo {
  isLocked: boolean;
  lastTestDate: Date;
  nextEligibleDate: Date;
  remainingDays: number;
}

interface VacancyPsychotestSummaryRow {
  vacancyCode: string;
  positionTitle: string;
  location: string;
  jobFamily: JobFamilyKey;
  assessment: PsychogramAssessmentRecord | null;
  cooldown: CooldownInfo | null;
  isGlobalDisqLocked: boolean;
}

function formatTimer(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatIndoDateFull(dateObj: Date): string {
  return dateObj.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function computeThreeMonthCooldown(
  rawTimestamp?: string | null
): CooldownInfo | null {
  if (!rawTimestamp) return null;
  const lastDate = new Date(rawTimestamp);
  if (Number.isNaN(lastDate.getTime())) return null;

  const nextEligible = new Date(lastDate.getTime());
  nextEligible.setMonth(nextEligible.getMonth() + 3);

  const nowMs = Date.now();
  const diffMs = nextEligible.getTime() - nowMs;
  const isLocked = diffMs > 0;
  const remainingDays = isLocked
    ? Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
    : 0;

  return {
    isLocked,
    lastTestDate: lastDate,
    nextEligibleDate: nextEligible,
    remainingDays,
  };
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
  const supabase = useMemo(() => createClient(), []);

  const candidateId = candidate?.id ? String(candidate.id) : '';
  const candidateName = String(
    candidate?.full_name || userFullName || userEmail || 'Peserta'
  );
  const candidateNik = String(candidate?.nik || candidate?.ktp_number || '');
  const firstAppliedCode = appliedVacancies[0] || '';

  const [loadingRecord, setLoadingRecord] = useState<boolean>(true);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const [allAssessments, setAllAssessments] = useState<
    PsychogramAssessmentRecord[]
  >([]);
  const [selectedReportModal, setSelectedReportModal] =
    useState<PsychogramAssessmentRecord | null>(null);
  const [justCompletedRecord, setJustCompletedRecord] =
    useState<PsychogramAssessmentRecord | null>(null);

  // Pilihan posisi tujuan tes
  const [selectedCodeForTest, setSelectedCodeForTest] = useState<string>(
    firstAppliedCode ||
      String(candidate?.vacancy_code || '').split(',')[0]?.trim() ||
      ''
  );
  const [manualJobFamily, setManualJobFamily] = useState<JobFamilyKey | ''>('');
  const [agreedIntegrity, setAgreedIntegrity] = useState<boolean>(false);
  const examConfigSectionRef = useRef<HTMLDivElement | null>(null);

  // State Kamera Depan / Webcam
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [startingExam, setStartingExam] = useState<boolean>(false);

  // State Ujian Aktif
  const [examPhase, setExamPhase] = useState<'IDLE' | 'RUNNING'>('IDLE');
  const examPhaseRef = useRef<'IDLE' | 'RUNNING'>('IDLE');
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(
    null
  );
  const [subtestIdx, setSubtestIdx] = useState<number>(0);
  const subtestIdxRef = useRef<number>(0);
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [subtestTransitionBanner, setSubtestTransitionBanner] = useState<
    string | null
  >(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // State Anti-Kecurangan / Pelanggaran Integritas
  const [tabLeaveCount, setTabLeaveCount] = useState<number>(0);
  const [integrityWarningModal, setIntegrityWarningModal] = useState<{
    count: number;
    message: string;
  } | null>(null);

  // Refs stabil untuk mencegah timer useEffect ter-reset saat re-render
  const subtestStartTimeMsRef = useRef<number>(0);
  const subtestDeadlineMsRef = useRef<number>(0);
  const lastBlurTimestampRef = useRef<number>(0);
  const isSubmittingRef = useRef<boolean>(false);
  const answersRef = useRef<Record<string, number>>({});
  const timeSpentRef = useRef<Record<string, number>>({});
  const tabLeaveRef = useRef<number>(0);
  const integrityLogsRef = useRef<IntegrityLogEntry[]>([]);

  useEffect(() => {
    examPhaseRef.current = examPhase;
  }, [examPhase]);

  useEffect(() => {
    subtestIdxRef.current = subtestIdx;
  }, [subtestIdx]);

  const stopCameraStream = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      cameraStreamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  // Pasang MediaStream ke elemen <video> begitu fase ujian RUNNING aktif
  useEffect(() => {
    if (examPhase !== 'RUNNING') return;
    const videoEl = videoPreviewRef.current;
    const stream = cameraStreamRef.current;
    if (videoEl && stream) {
      videoEl.srcObject = stream;
      videoEl.play().catch(() => {
        // Autoplay ditangani atribut autoPlay & muted
      });
    }
  }, [examPhase, cameraActive]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Muat seluruh riwayat psikotes kandidat dari Supabase
  const loadExistingAssessments = useCallback(async () => {
    if (examPhaseRef.current === 'RUNNING') return;

    if (!candidateId && !userEmail && !candidateNik) {
      hasLoadedOnceRef.current = true;
      setLoadingRecord(false);
      return;
    }

    if (!hasLoadedOnceRef.current) {
      setLoadingRecord(true);
    }

    try {
      let query = supabase
        .from('psychotest_assessments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (candidateId) {
        query = query.eq('candidate_id', candidateId);
      } else if (userEmail) {
        query = query.ilike('candidate_email', userEmail.trim());
      } else {
        query = query.eq('candidate_nik', candidateNik);
      }

      const { data, error } = await query;
      if ((examPhaseRef.current as 'IDLE' | 'RUNNING') === 'RUNNING') return;

      const rows = (!error && Array.isArray(data)
        ? data
        : []) as PsychogramAssessmentRecord[];
      const finishedRows = rows.filter((r) => {
        const st = String(r.status || '').toUpperCase();
        return st === 'COMPLETED' || st === 'DISQUALIFIED';
      });

      setAllAssessments(finishedRows);
    } finally {
      hasLoadedOnceRef.current = true;
      setLoadingRecord(false);
    }
  }, [candidateId, userEmail, candidateNik, supabase]);

  useEffect(() => {
    loadExistingAssessments();
  }, [loadExistingAssessments]);

  // Cek apakah ada pelanggaran integritas global (gugur 3x keluar tab dalam 3 bulan terakhir)
  const globalIntegrityDisqInfo = useMemo(() => {
    for (const row of allAssessments) {
      const isDisq =
        String(row.status || '').toUpperCase() === 'DISQUALIFIED' ||
        Number(row.tab_leave_count || 0) >= 3;
      if (isDisq) {
        const cd = computeThreeMonthCooldown(
          row.completed_at || row.started_at || null
        );
        if (cd?.isLocked) {
          return {
            record: row,
            cooldown: cd,
          };
        }
      }
    }
    return null;
  }, [allAssessments]);

  // Susun ringkasan status per lowongan yang dilamar
  const vacancySummaryRows: VacancyPsychotestSummaryRow[] = useMemo(() => {
    const codeList: string[] = [];
    for (const c of appliedVacancies) {
      const norm = String(c || '').trim().toUpperCase();
      if (norm && !codeList.includes(norm)) codeList.push(norm);
    }
    for (const r of allAssessments) {
      const norm = String(r.vacancy_code || '').trim().toUpperCase();
      if (norm && !codeList.includes(norm)) codeList.push(norm);
    }

    return codeList.map((code) => {
      const vacMeta = vacancies.find(
        (v) => String(v.code || '').trim().toUpperCase() === code
      );
      const positionTitle =
        vacMeta?.title ||
        String(candidate?.position_title || 'Posisi Dilamar');
      const location = vacMeta?.location || '-';
      const jobFamily = detectJobFamily(positionTitle, code);

      // Cari record tes untuk kode lowongan ini (atau record lama tanpa vacancy_code jika hanya 1 lowongan)
      let matchedAssessment =
        allAssessments.find(
          (r) => String(r.vacancy_code || '').trim().toUpperCase() === code
        ) || null;

      if (
        !matchedAssessment &&
        codeList.length === 1 &&
        allAssessments.length > 0
      ) {
        matchedAssessment = allAssessments[0];
      }

      const cooldown = matchedAssessment
        ? computeThreeMonthCooldown(
            matchedAssessment.completed_at ||
              matchedAssessment.started_at ||
              null
          )
        : null;

      return {
        vacancyCode: code,
        positionTitle,
        location,
        jobFamily,
        assessment: matchedAssessment,
        cooldown,
        isGlobalDisqLocked: Boolean(globalIntegrityDisqInfo),
      };
    });
  }, [
    appliedVacancies,
    allAssessments,
    vacancies,
    candidate,
    globalIntegrityDisqInfo,
  ]);

  // Otomatis pilih lowongan yang belum dites jika lowongan aktif saat ini sudah selesai dites
  useEffect(() => {
    if (vacancySummaryRows.length === 0) return;

    const currentUpper = String(selectedCodeForTest || '').trim().toUpperCase();
    const currentRow = vacancySummaryRows.find(
      (r) => r.vacancyCode === currentUpper
    );
    const nextUntestedRow = vacancySummaryRows.find(
      (r) => !r.cooldown?.isLocked && !r.isGlobalDisqLocked
    );

    if (!currentRow && nextUntestedRow) {
      setSelectedCodeForTest(nextUntestedRow.vacancyCode);
      setManualJobFamily('');
      return;
    }

    if (currentRow?.cooldown?.isLocked && nextUntestedRow) {
      setSelectedCodeForTest(nextUntestedRow.vacancyCode);
      setManualJobFamily('');
    }
  }, [vacancySummaryRows, selectedCodeForTest]);

  const activeSelectedSummary = useMemo(() => {
    const cleanCode = String(selectedCodeForTest || '').trim().toUpperCase();
    return (
      vacancySummaryRows.find((r) => r.vacancyCode === cleanCode) || null
    );
  }, [vacancySummaryRows, selectedCodeForTest]);

  const resolvedPositionTitle = useMemo(() => {
    if (activeSelectedSummary?.positionTitle) {
      return activeSelectedSummary.positionTitle;
    }
    const cleanCode = String(selectedCodeForTest || '').trim().toUpperCase();
    const matchedVac = vacancies.find(
      (v) => String(v.code || '').trim().toUpperCase() === cleanCode
    );
    if (matchedVac?.title) return matchedVac.title;
    if (candidate?.position_title) return String(candidate.position_title);
    if (candidate?.desired_position) return String(candidate.desired_position);
    return 'Tenaga Kerja Operasional';
  }, [activeSelectedSummary, selectedCodeForTest, vacancies, candidate]);

  const activeJobFamily: JobFamilyKey = useMemo(() => {
    if (manualJobFamily) return manualJobFamily;
    return detectJobFamily(resolvedPositionTitle, selectedCodeForTest);
  }, [manualJobFamily, resolvedPositionTitle, selectedCodeForTest]);

  const battery = useMemo(
    () => getPsychotestBattery(activeJobFamily),
    [activeJobFamily]
  );
  const batteryRef = useRef(battery);
  useEffect(() => {
    batteryRef.current = battery;
  }, [battery]);

  // Status penguncian untuk lowongan yang sedang dipilih di dropdown
  const activeSelectionLock = useMemo(() => {
    if (globalIntegrityDisqInfo) {
      return {
        isLocked: true,
        reason: 'DISQUALIFIED' as const,
        cooldown: globalIntegrityDisqInfo.cooldown,
      };
    }
    if (activeSelectedSummary?.cooldown?.isLocked) {
      return {
        isLocked: true,
        reason: 'COMPLETED_COOLDOWN' as const,
        cooldown: activeSelectedSummary.cooldown,
      };
    }
    return {
      isLocked: false,
      reason: null,
      cooldown: null,
    };
  }, [globalIntegrityDisqInfo, activeSelectedSummary]);

  const completedVacancyCount = useMemo(
    () => vacancySummaryRows.filter((r) => Boolean(r.assessment)).length,
    [vacancySummaryRows]
  );

  const remainingUntestedRows = useMemo(
    () =>
      vacancySummaryRows.filter(
        (r) => !r.cooldown?.isLocked && !r.isGlobalDisqLocked
      ),
    [vacancySummaryRows]
  );

  const recordCurrentSubtestElapsed = useCallback(() => {
    const activeBattery = batteryRef.current;
    const currentSub = activeBattery.subtests[subtestIdxRef.current];
    if (!currentSub || subtestStartTimeMsRef.current <= 0) return;

    const elapsedSec = Math.max(
      1,
      Math.round((Date.now() - subtestStartTimeMsRef.current) / 1000)
    );
    timeSpentRef.current = {
      ...timeSpentRef.current,
      [currentSub.id]: elapsedSec,
    };
  }, []);

  // Fungsi Finalisasi & Simpan Skor Otomatis ke Supabase
  const finalizeAndSubmitAssessment = useCallback(
    async (disqualifiedReason?: string | null) => {
      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setSubmitting(true);

      recordCurrentSubtestElapsed();
      stopCameraStream();

      try {
        const evalResult = evaluatePsychotestSubmission(
          batteryRef.current,
          answersRef.current,
          timeSpentRef.current,
          tabLeaveRef.current,
          disqualifiedReason || null
        );

        const completedAt = new Date().toISOString();
        const normalizedCode = selectedCodeForTest
          ? String(selectedCodeForTest).trim().toUpperCase()
          : null;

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
          job_family: batteryRef.current.jobFamily,
          vacancy_code: normalizedCode,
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
              psychotest_job_family: batteryRef.current.jobFamily,
              psychotest_completed_at: completedAt,
            })
            .eq('id', candidateId);
        }

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('rwms:psychotest-updated'));
        }

        setJustCompletedRecord(savedRecord);
        setAgreedIntegrity(false);
        setIntegrityWarningModal(null);
        examPhaseRef.current = 'IDLE';
        setExamPhase('IDLE');

        await loadExistingAssessments();

        if (typeof onAssessmentCompleted === 'function') {
          await onAssessmentCompleted();
        }
      } finally {
        setSubmitting(false);
        isSubmittingRef.current = false;
      }
    },
    [
      recordCurrentSubtestElapsed,
      stopCameraStream,
      selectedCodeForTest,
      candidateId,
      candidateNik,
      userEmail,
      candidateName,
      candidate,
      resolvedPositionTitle,
      activeAssessmentId,
      supabase,
      loadExistingAssessments,
      onAssessmentCompleted,
    ]
  );

  const finalizeRef = useRef(finalizeAndSubmitAssessment);
  useEffect(() => {
    finalizeRef.current = finalizeAndSubmitAssessment;
  }, [finalizeAndSubmitAssessment]);

  // Pindah ke Subtes Berikutnya atau Submit Akhir
  const advanceSubtestOrFinish = useCallback(
    (isAutoTimeout = false) => {
      recordCurrentSubtestElapsed();

      const activeBattery = batteryRef.current;
      const nextIdx = subtestIdxRef.current + 1;

      if (nextIdx < activeBattery.subtests.length) {
        const nextSub = activeBattery.subtests[nextIdx];
        const nextDurationSec = Math.max(
          10,
          Number(nextSub.durationSec) || 240
        );
        const nowMs = Date.now();

        subtestStartTimeMsRef.current = nowMs;
        subtestDeadlineMsRef.current = nowMs + nextDurationSec * 1000;
        subtestIdxRef.current = nextIdx;

        setSubtestIdx(nextIdx);
        setQuestionIdx(0);
        setRemainingSec(nextDurationSec);

        if (isAutoTimeout) {
          setSubtestTransitionBanner(
            `Waktu subtes sebelumnya telah habis. Sistem otomatis melanjutkan ke ${nextSub.code}: ${nextSub.title}.`
          );
        } else {
          setSubtestTransitionBanner(null);
        }
      } else {
        finalizeRef.current(null);
      }
    },
    [recordCurrentSubtestElapsed]
  );

  const advanceSubtestRef = useRef(advanceSubtestOrFinish);
  useEffect(() => {
    advanceSubtestRef.current = advanceSubtestOrFinish;
  }, [advanceSubtestOrFinish]);

  // Mulai Ujian Online: Validasi Batas 3 Bulan + Otomatis Nyalakan Kamera Depan
  const handleStartExam = async () => {
    if (!agreedIntegrity || startingExam || activeSelectionLock.isLocked) return;
    setCameraError(null);
    setStartingExam(true);

    try {
      const normalizedCode = selectedCodeForTest
        ? String(selectedCodeForTest).trim().toUpperCase()
        : '';

      // 1. Validasi ulang di database: cek pelanggaran integritas global & riwayat tes lowongan ini
      let checkQuery = supabase
        .from('psychotest_assessments')
        .select('id, vacancy_code, status, tab_leave_count, completed_at, started_at')
        .in('status', ['COMPLETED', 'DISQUALIFIED'])
        .order('completed_at', { ascending: false })
        .limit(20);

      if (candidateId) {
        checkQuery = checkQuery.eq('candidate_id', candidateId);
      } else if (userEmail) {
        checkQuery = checkQuery.ilike('candidate_email', userEmail.trim());
      }

      const { data: latestList } = await checkQuery;
      const rows = Array.isArray(latestList) ? latestList : [];

      for (const r of rows) {
        const isDisq =
          String(r.status || '').toUpperCase() === 'DISQUALIFIED' ||
          Number(r.tab_leave_count || 0) >= 3;
        if (isDisq) {
          const disqCd = computeThreeMonthCooldown(
            r.completed_at || r.started_at || null
          );
          if (disqCd?.isLocked) {
            setCameraError(
              `Akses ditolak: Akun Anda tercatat gugur pelanggaran integritas pada ${formatIndoDateFull(
                disqCd.lastTestDate
              )} dan baru dapat mengikuti tes kembali mulai ${formatIndoDateFull(
                disqCd.nextEligibleDate
              )}.`
            );
            await loadExistingAssessments();
            return;
          }
        }
      }

      const sameVacancyRow = normalizedCode
        ? rows.find(
            (r) =>
              String(r.vacancy_code || '').trim().toUpperCase() ===
              normalizedCode
          )
        : rows[0];

      if (sameVacancyRow) {
        const vacCd = computeThreeMonthCooldown(
          sameVacancyRow.completed_at || sameVacancyRow.started_at || null
        );
        if (vacCd?.isLocked) {
          setCameraError(
            `Akses ditolak: Anda sudah menyelesaikan Psikotes Online untuk lowongan ${normalizedCode} pada ${formatIndoDateFull(
              vacCd.lastTestDate
            )}. Tes ulang untuk lowongan yang sama baru tersedia mulai ${formatIndoDateFull(
              vacCd.nextEligibleDate
            )}.`
          );
          await loadExistingAssessments();
          return;
        }
      }

      // 2. Wajib nyalakan kamera depan / webcam sebelum ujian dimulai
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          'Peramban atau perangkat Anda tidak mendukung akses kamera depan. Silakan gunakan PC/Laptop atau Tablet/Pad dengan kamera depan yang berfungsi.'
        );
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 480 },
            height: { ideal: 360 },
          },
          audio: false,
        });
      } catch {
        setCameraError(
          'Kamera depan gagal diaktifkan atau izin kamera ditolak. Harap izinkan akses kamera pada peramban dan pastikan perangkat Anda memiliki kamera depan yang berfungsi sebelum memulai tes.'
        );
        return;
      }

      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) {
        stream.getTracks().forEach((t) => t.stop());
        setCameraError(
          'Perangkat kamera depan tidak terdeteksi. Tes tidak dapat dimulai tanpa kamera depan yang aktif.'
        );
        return;
      }

      videoTrack.onended = () => {
        setCameraActive(false);
        setCameraError(
          'Koneksi kamera depan terputus saat tes berlangsung! Pastikan kamera tetap aktif.'
        );
      };

      cameraStreamRef.current = stream;
      setCameraActive(true);

      const firstSub = battery.subtests[0];
      if (!firstSub) {
        stopCameraStream();
        return;
      }

      const firstDurationSec = Math.max(
        10,
        Number(firstSub.durationSec) || 240
      );
      const startMs = Date.now();
      const nowIso = new Date(startMs).toISOString();

      subtestStartTimeMsRef.current = startMs;
      subtestDeadlineMsRef.current = startMs + firstDurationSec * 1000;
      subtestIdxRef.current = 0;

      setJustCompletedRecord(null);
      setAnswers({});
      answersRef.current = {};
      timeSpentRef.current = {};
      setTabLeaveCount(0);
      tabLeaveRef.current = 0;
      integrityLogsRef.current = [];
      setSubtestIdx(0);
      setQuestionIdx(0);
      setRemainingSec(firstDurationSec);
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
          vacancy_code: normalizedCode || null,
          status: 'IN_PROGRESS',
          started_at: nowIso,
        })
        .select('id')
        .single();

      if (data?.id) {
        setActiveAssessmentId(String(data.id));
      }

      examPhaseRef.current = 'RUNNING';
      setExamPhase('RUNNING');
    } finally {
      setStartingExam(false);
    }
  };

  // Countdown Timer per Subtes
  useEffect(() => {
    if (examPhase !== 'RUNNING' || submitting) return;

    const currentSub = batteryRef.current.subtests[subtestIdx];
    if (!currentSub) return;

    if (subtestDeadlineMsRef.current <= 0) {
      const fallbackSec = Math.max(10, Number(currentSub.durationSec) || 240);
      const nowMs = Date.now();
      subtestStartTimeMsRef.current = nowMs;
      subtestDeadlineMsRef.current = nowMs + fallbackSec * 1000;
      setRemainingSec(fallbackSec);
    }

    let advancedForThisSubtest = false;

    const syncCountdown = () => {
      if (advancedForThisSubtest) return;
      const diffMs = subtestDeadlineMsRef.current - Date.now();
      const nextSec = Math.max(0, Math.ceil(diffMs / 1000));

      setRemainingSec((prev) => (prev !== nextSec ? nextSec : prev));

      if (diffMs <= 0) {
        advancedForThisSubtest = true;
        window.clearInterval(intervalId);
        advanceSubtestRef.current(true);
      }
    };

    syncCountdown();
    const intervalId = window.setInterval(syncCountdown, 250);

    return () => window.clearInterval(intervalId);
  }, [examPhase, submitting, subtestIdx]);

  // Proteksi Anti-Kecurangan (Deteksi Keluar Tab / Pindah Aplikasi / Tutup Halaman — Batas 3x)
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
        batteryRef.current.subtests[subtestIdxRef.current]?.title ||
        'Subtes Psikotes';

      const newLog: IntegrityLogEntry = {
        timestamp: new Date().toISOString(),
        event: reasonLabel,
        subtestTitle: currentSubTitle,
        violationNumber: nextCount,
      };
      integrityLogsRef.current = [...integrityLogsRef.current, newLog];

      if (nextCount >= 3) {
        finalizeRef.current(
          'Gugur Otomatis: Peserta meninggalkan halaman psikotes sebanyak 3 kali (Pelanggaran Pakta Integritas).'
        );
      } else {
        const remainingTolerance = 3 - nextCount;
        setIntegrityWarningModal({
          count: nextCount,
          message: `PERINGATAN KERAS (${nextCount}/3): Anda terdeteksi meninggalkan halaman ujian / berpindah tab atau aplikasi. Sisa toleransi pelanggaran Anda: ${remainingTolerance} kali. Jika mencapai 3 kali pelanggaran, sesi Psikotes Anda akan OTOMATIS DIHENTIKAN dan dinyatakan GUGUR (Pelanggaran Integritas).`,
        });
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        registerIntegrityViolation(
          'Berpindah tab atau meminimalkan peramban (visibilitychange)'
        );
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
  }, [examPhase]);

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
  // TAMPILAN UJIAN AKTIF (KAMERA DEPAN AKTIF + TIMER SUBTES + ANTI-CURANG)
  // ============================================================================
  if (examPhase === 'RUNNING') {
    const currentSub = battery.subtests[subtestIdx];
    const currentQ = currentSub?.questions[questionIdx];
    const isLastSubtest = subtestIdx === battery.subtests.length - 1;
    const isLastQuestion =
      currentSub && questionIdx === currentSub.questions.length - 1;
    const isLowTime = remainingSec <= 30;

    return (
      <div className="select-none space-y-4 pb-44 sm:pb-48">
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
                {selectedCodeForTest && (
                  <>
                    <span>•</span>
                    <span>{selectedCodeForTest}</span>
                  </>
                )}
              </div>
              <h3 className="text-sm font-extrabold sm:text-base">
                {currentSub?.title}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Indikator Kamera Pengawas */}
              <div
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold ${
                  cameraActive
                    ? 'border border-emerald-500/40 bg-emerald-900/70 text-emerald-200'
                    : 'bg-red-600 text-white'
                }`}
              >
                {cameraActive ? (
                  <Camera className="h-3.5 w-3.5" />
                ) : (
                  <CameraOff className="h-3.5 w-3.5" />
                )}
                <span>{cameraActive ? 'Kamera Aktif' : 'Kamera Terputus'}</span>
              </div>

              {/* Indikator Integritas */}
              <div
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold ${
                  tabLeaveCount > 0
                    ? 'bg-red-600 text-white'
                    : 'border border-emerald-500/40 bg-emerald-900/70 text-emerald-200'
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>
                  Integritas:{' '}
                  {tabLeaveCount === 0
                    ? 'Aman'
                    : `Peringatan ${tabLeaveCount}/3`}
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
              Kamera wajib aktif &amp; dilarang meninggalkan halaman tes!
            </span>
          </div>
        </div>

        {cameraError && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-bold text-red-900">
            <CameraOff className="h-4 w-4 shrink-0 text-red-600" />
            <span>{cameraError}</span>
          </div>
        )}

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
                          ? 'border border-emerald-300 bg-emerald-100 text-emerald-800'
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

        {/* Live Preview Kamera Depan */}
        <div className="fixed right-3 bottom-3 z-40 w-36 overflow-hidden rounded-2xl border-2 border-[#B87A68] bg-stone-950 shadow-2xl sm:right-5 sm:bottom-5 sm:w-48 md:w-56">
          <div className="flex items-center justify-between bg-[#3B261D] px-2.5 py-1 text-[10px] font-extrabold text-white">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  cameraActive ? 'animate-pulse bg-emerald-400' : 'bg-red-500'
                }`}
              />
              <span>{cameraActive ? 'KAMERA AKTIF' : 'OFFLINE'}</span>
            </span>
            <Camera className="h-3 w-3 text-[#E2A97E]" />
          </div>

          <div className="relative aspect-[4/3] w-full bg-stone-900">
            <video
              ref={videoPreviewRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
            />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-950/90 p-2 text-center text-[10px] font-bold text-red-300">
                <CameraOff className="mb-1 h-4 w-4 text-red-400" />
                <span>Kamera Terputus</span>
              </div>
            )}
          </div>

          <div className="truncate bg-stone-950 px-2.5 py-1 text-center text-[10px] font-semibold text-stone-300">
            {candidateName}
          </div>
        </div>

        {/* Modal Peringatan Keras Pelanggaran Integritas (Batas 3x) */}
        {integrityWarningModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-red-950/80 p-4 backdrop-blur-xs">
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
                Toleransi tersisa: {Math.max(0, 3 - integrityWarningModal.count)} kali. Pada pelanggaran ke-3, tes Anda akan langsung dihentikan dan dinyatakan GUGUR.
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
  // TAMPILAN UTAMA PORTAL PSIKOTES:
  // 1) TABEL STATUS HASIL TES PER LOWONGAN (jika sudah memiliki lamaran / riwayat tes)
  // 2) FORMULIR BATERAI SOAL, TATA TERTIB & PAKTA INTEGRITAS, & TOMBOL MULAI TES
  // ============================================================================
  const totalMinutes = Math.round(
    battery.subtests.reduce((acc, s) => acc + s.durationSec, 0) / 60
  );
  const totalQuestionsCount = battery.subtests.reduce(
    (acc, s) => acc + s.questions.length,
    0
  );

  return (
    <div className="space-y-6">
      {/* Notifikasi Sesaat Setelah Menyelesaikan Satu Sesi Tes */}
      {justCompletedRecord && (
        <div className="flex flex-col justify-between gap-4 rounded-3xl border-2 border-emerald-300 bg-emerald-50/95 p-5 shadow-sm sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
            <div>
              <div className="text-xs font-extrabold text-emerald-950 sm:text-sm">
                Hasil Psikotes untuk{' '}
                {justCompletedRecord.vacancy_code ||
                  justCompletedRecord.position_title}{' '}
                Berhasil Disimpan!
              </div>
              <p className="mt-0.5 text-xs text-emerald-900">
                Skor Komposit:{' '}
                <strong>
                  {Number(justCompletedRecord.total_score || 0).toFixed(2)} / 100
                </strong>{' '}
                • Predikat:{' '}
                <strong>{justCompletedRecord.recommendation}</strong>.
                {remainingUntestedRows.length > 0 &&
                  ` Anda masih memiliki ${remainingUntestedRows.length} lowongan lain yang belum dites dan siap dikerjakan di bagian bawah.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedReportModal(justCompletedRecord)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white shadow hover:bg-emerald-600"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Psikogram PDF</span>
          </button>
        </div>
      )}

      {/* BAGIAN ATAS: TABEL STATUS HASIL TES ONLINE PER LOWONGAN */}
      {vacancySummaryRows.length > 0 && (
        <div className="rounded-3xl border border-[#B87A68]/25 bg-white/95 p-5 shadow-md sm:p-7">
          <div className="flex flex-col justify-between gap-3 border-b border-stone-200 pb-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EDF3EC] text-[#4E6B4B]">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A5140]">
                  Status Psikotes Online PT. Bani Ismail Indonesia
                </div>
                <h2 className="text-base font-extrabold text-[#3B261D] sm:text-lg">
                  Ringkasan Hasil Psikotes Per Lowongan Dilamar
                </h2>
                <p className="text-xs text-stone-600">
                  Progres asesmen Anda:{' '}
                  <strong className="text-[#3B261D]">
                    {completedVacancyCount} / {vacancySummaryRows.length}{' '}
                    Lowongan Selesai Dites
                  </strong>
                  {remainingUntestedRows.length > 0 &&
                    ` • Tersisa ${remainingUntestedRows.length} lowongan siap diikuti`}
                </p>
              </div>
            </div>

            {globalIntegrityDisqInfo && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-extrabold text-red-800">
                <ShieldAlert className="h-4 w-4 text-red-600" />
                <span>Akun Terkunci (Pelanggaran Integritas)</span>
              </span>
            )}
          </div>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#3B261D] text-[#FDF8F3]">
                <tr>
                  <th className="px-4 py-3">Lowongan &amp; Posisi Dilamar</th>
                  <th className="px-4 py-3">Baterai Tes</th>
                  <th className="px-4 py-3">Status Tes Online</th>
                  <th className="px-4 py-3 text-center">Skor &amp; Predikat</th>
                  <th className="px-4 py-3">Jadwal Ulang (3 Bln)</th>
                  <th className="px-4 py-3 text-right">Laporan &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 bg-white">
                {vacancySummaryRows.map((row) => {
                  const asm = row.assessment;
                  const isDisq =
                    asm &&
                    (String(asm.status || '').toUpperCase() === 'DISQUALIFIED' ||
                      Number(asm.tab_leave_count || 0) >= 3);
                  const rec = asm
                    ? String(
                        asm.recommendation ||
                          (isDisq ? 'TIDAK DIREKOMENDASIKAN' : 'DIPERTIMBANGKAN')
                      ).toUpperCase()
                    : null;
                  const isCurrentlySelected =
                    row.vacancyCode ===
                    String(selectedCodeForTest || '').trim().toUpperCase();

                  return (
                    <tr
                      key={row.vacancyCode}
                      className={
                        isCurrentlySelected
                          ? 'bg-[#FDF8F3]/90'
                          : 'hover:bg-stone-50/70'
                      }
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md border border-[#B87A68]/35 bg-[#FAF0E6] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#3B261D]">
                            {row.vacancyCode}
                          </span>
                          {isCurrentlySelected && (
                            <span className="rounded bg-[#3B261D] px-1.5 py-0.5 text-[10px] font-bold text-[#E2A97E]">
                              Dipilih
                            </span>
                          )}
                        </div>
                        <div className="mt-1 font-extrabold text-stone-900">
                          {row.positionTitle}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {row.location}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="rounded-lg bg-stone-100 px-2.5 py-1 font-mono text-[11px] font-bold text-stone-700">
                          {asm?.job_family || row.jobFamily}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        {asm ? (
                          isDisq ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-extrabold text-red-800">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              <span>Gugur Integritas ({asm.tab_leave_count}x)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Selesai &amp; Terverifikasi</span>
                            </span>
                          )
                        ) : row.isGlobalDisqLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700">
                            <Lock className="h-3 w-3" />
                            <span>Terkunci Sanksi Integritas</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
                            <Clock className="h-3.5 w-3.5 text-amber-600" />
                            <span>Belum Dikerjakan (Siap Tes)</span>
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        {asm ? (
                          <div className="space-y-1">
                            <div className="font-mono text-sm font-black text-[#3B261D]">
                              {Number(asm.total_score || 0).toFixed(2)}{' '}
                              <span className="text-[10px] font-semibold text-stone-400">
                                / 100
                              </span>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                                rec === 'DIREKOMENDASIKAN'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : rec === 'DIPERTIMBANGKAN'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {rec === 'DIREKOMENDASIKAN' ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : rec === 'DIPERTIMBANGKAN' ? (
                                <AlertTriangle className="h-3 w-3" />
                              ) : (
                                <XCircle className="h-3 w-3" />
                              )}
                              <span>{rec}</span>
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-stone-400">
                            —
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-[11px] text-stone-600">
                        {row.cooldown?.isLocked ? (
                          <div>
                            <div className="font-bold text-stone-800">
                              Mulai{' '}
                              {formatIndoDateFull(
                                row.cooldown.nextEligibleDate
                              )}
                            </div>
                            <div className="text-[10px] text-amber-700">
                              Sisa {row.cooldown.remainingDays} hari lagi
                            </div>
                          </div>
                        ) : row.isGlobalDisqLocked &&
                          globalIntegrityDisqInfo ? (
                          <div>
                            <div className="font-bold text-red-800">
                              Mulai{' '}
                              {formatIndoDateFull(
                                globalIntegrityDisqInfo.cooldown
                                  .nextEligibleDate
                              )}
                            </div>
                            <div className="text-[10px] text-red-600">
                              Sisa{' '}
                              {globalIntegrityDisqInfo.cooldown.remainingDays}{' '}
                              hari lagi
                            </div>
                          </div>
                        ) : (
                          <span className="font-bold text-emerald-700">
                            Tersedia Sekarang
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        {asm ? (
                          <button
                            type="button"
                            onClick={() => setSelectedReportModal(asm)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-3.5 py-2 text-[11px] font-extrabold text-[#E2A97E] shadow-2xs hover:bg-[#523629]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Psikogram PDF</span>
                          </button>
                        ) : !row.isGlobalDisqLocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCodeForTest(row.vacancyCode);
                              setManualJobFamily('');
                              setCameraError(null);
                              examConfigSectionRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B261D] bg-[#FAF0E6] px-3.5 py-2 text-[11px] font-extrabold text-[#3B261D] hover:bg-[#3B261D] hover:text-[#E2A97E]"
                          >
                            <ArrowDownCircle className="h-3.5 w-3.5" />
                            <span>Kerjakan Tes Ini</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-bold text-stone-400">
                            Terkunci
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BAGIAN TENGAH: ASESMEN PSIKOLOGIS ADAPTIF JABATAN & PAKTA INTEGRITAS (TETAP TAMPIL UTUH) */}
      <div
        ref={examConfigSectionRef}
        className="rounded-3xl border border-[#B87A68]/25 bg-white/95 p-6 shadow-md sm:p-7"
      >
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

          <div className="flex flex-col gap-2 sm:min-w-[290px]">
            {vacancySummaryRows.length > 0 ? (() => {
              const allVacanciesTestedOrLocked = vacancySummaryRows.every(
                (r) =>
                  Boolean(r.assessment) ||
                  Boolean(r.cooldown?.isLocked) ||
                  r.isGlobalDisqLocked
              );
              return (
                <div>
                  <label className="block text-[11px] font-bold text-[#7A5140]">
                    Lowongan / Posisi Acuan Psikotes:
                  </label>
                  <select
                    value={selectedCodeForTest}
                    disabled={allVacanciesTestedOrLocked}
                    onChange={(e) => {
                      const nextCode = e.target.value;
                      const targetRow = vacancySummaryRows.find(
                        (r) => r.vacancyCode === nextCode
                      );
                      if (
                        targetRow &&
                        (Boolean(targetRow.assessment) ||
                          Boolean(targetRow.cooldown?.isLocked) ||
                          targetRow.isGlobalDisqLocked)
                      ) {
                        return;
                      }
                      setSelectedCodeForTest(nextCode);
                      setManualJobFamily('');
                      setAgreedIntegrity(false);
                      setCameraError(null);
                    }}
                    className={
                      allVacanciesTestedOrLocked
                        ? 'mt-1 w-full cursor-not-allowed rounded-xl border border-stone-200 bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-400'
                        : 'mt-1 w-full rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-3 py-2 text-xs font-bold text-[#3B261D]'
                    }
                  >
                    {vacancySummaryRows.map((row) => {
                      const isOptionDisabled =
                        Boolean(row.assessment) ||
                        Boolean(row.cooldown?.isLocked) ||
                        row.isGlobalDisqLocked;
                      const statusSuffix = row.cooldown?.isLocked
                        ? ' [Sudah Selesai — Terkunci 3 Bulan]'
                        : row.isGlobalDisqLocked
                        ? ' [Terkunci Pelanggaran Integritas]'
                        : ' [Belum Dikerjakan — Siap Tes]';
                      return (
                        <option
                          key={row.vacancyCode}
                          value={row.vacancyCode}
                          disabled={isOptionDisabled}
                          className={
                            isOptionDisabled
                              ? 'bg-stone-100 font-normal text-stone-400'
                              : 'bg-white font-bold text-[#3B261D]'
                          }
                          style={{
                            color: isOptionDisabled ? '#9CA3AF' : '#3B261D',
                          }}
                        >
                          {row.vacancyCode} — {row.positionTitle}
                          {statusSuffix}
                        </option>
                      );
                    })}
                  </select>
                </div>
              );
            })() : (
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
                  <option value="SECURITY">
                    Satpam / Security Guard / Danru
                  </option>
                  <option value="DRIVER">
                    Driver Operasional &amp; Logistik
                  </option>
                  <option value="CLEANING">
                    Cleaning Service &amp; Facility Care
                  </option>
                  <option value="ADMIN_STAFF">
                    Koordinator Lapangan / Admin / Staf
                  </option>
                  <option value="GENERAL">Posisi Operasional Umum</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Banner Panduan Jika Salah Satu Tes Sudah Selesai & Masih Ada Lowongan Lain */}
        {completedVacancyCount > 0 &&
          remainingUntestedRows.length > 0 &&
          !activeSelectionLock.isLocked && (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/85 p-4 text-xs text-emerald-950">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <div className="font-extrabold text-emerald-900">
                  Lanjutkan Psikotes Online untuk Lowongan Berikutnya
                </div>
                <p className="mt-1 leading-relaxed">
                  Anda telah menyelesaikan Psikotes untuk{' '}
                  <strong>{completedVacancyCount} lowongan</strong>. Sistem telah otomatis memilihkan lowongan berikutnya yang belum dikerjakan (
                  <strong>
                    {selectedCodeForTest} — {resolvedPositionTitle}
                  </strong>
                  ). Silakan baca susunan subtes, centang Pakta Integritas, lalu klik tombol di bawah untuk memulai.
                </p>
              </div>
            </div>
          )}

        {/* Banner Jika Lowongan yang Dipilih Sedang Dalam Masa Tunggu 3 Bulan / Terkunci */}
        {activeSelectionLock.isLocked && activeSelectionLock.cooldown && (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs text-amber-950">
            <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <div className="text-sm font-extrabold text-amber-900">
                {activeSelectionLock.reason === 'DISQUALIFIED'
                  ? 'Akses Psikotes Online Dikunci (Pelanggaran Integritas — Masa Tunggu 3 Bulan)'
                  : `Psikotes untuk ${selectedCodeForTest} Sudah Selesai (Batas 1 Kali dalam 3 Bulan)`}
              </div>
              <p className="mt-1 leading-relaxed">
                {activeSelectionLock.reason === 'DISQUALIFIED'
                  ? `Akun Anda tercatat menghentikan sesi karena pelanggaran integritas pada ${formatIndoDateFull(
                      activeSelectionLock.cooldown.lastTestDate
                    )}. Anda baru dapat mengikuti tes online kembali mulai tanggal `
                  : `Anda telah menyelesaikan Psikotes Online untuk posisi ${selectedCodeForTest} (${resolvedPositionTitle}) pada ${formatIndoDateFull(
                      activeSelectionLock.cooldown.lastTestDate
                    )}. Setiap posisi hanya dapat dites 1 kali dalam waktu 3 bulan dan baru dapat diulang mulai tanggal `}
                <strong>
                  {formatIndoDateFull(
                    activeSelectionLock.cooldown.nextEligibleDate
                  )}
                </strong>{' '}
                (sisa waktu tunggu{' '}
                <strong>{activeSelectionLock.cooldown.remainingDays} hari</strong>
                ).
                {remainingUntestedRows.length > 0 &&
                  ` Untuk mengerjakan tes pada lowongan lain yang belum dites, silakan pilih opsi berlabel [Belum Dikerjakan — Siap Tes] pada dropdown di atas.`}
              </p>
            </div>
          </div>
        )}

        {/* Susunan Subtes & Timer */}
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3B261D]">
              Susunan Subtes &amp; Alokasi Waktu ({battery.subtests.length}{' '}
              Subtes • {totalQuestionsCount} Soal • ±{totalMinutes} Menit)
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
          <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-[11.5px] leading-relaxed">
            <li>
              <strong>Wajib Kamera Depan Aktif:</strong> Untuk menjalani tes online ini, wajib menggunakan perangkat yang memiliki kamera depan yang berfungsi. Perangkat yang disarankan : <strong>PC/Laptop dan Tablet/Pad</strong>. Kamera depan akan menyala otomatis selama tes berlangsung.
            </li>
            <li>
              <strong>Kesiapan Daya Perangkat:</strong> Persiapkan baterai perangkat yang cukup, atau pertimbangkan sambil <em>charge</em> perangkat, agar tidak mengganggu berlangsungnya tes online ini.
            </li>
            <li>
              <strong>Kesempatan 1 Kali dalam 3 Bulan per Posisi:</strong> Anda hanya dapat menjalankan <strong>1 kali tes online dalam waktu 3 bulan</strong> untuk setiap posisi lowongan yang dilamar (dan apabila sesi dihentikan karena pelanggaran integritas, seluruh akses tes pada akun otomatis terkunci selama 3 bulan). Kerjakan setiap tes dengan sungguh-sungguh pada kesempatan pertama.
            </li>
            <li>
              <strong>Timer Otomatis:</strong> Setiap subtes memiliki batas waktu mundur. Jika waktu subtes habis, sistem otomatis berpindah ke subtes berikutnya dan mengirim jawaban akhir secara otomatis pada subtes terakhir.
            </li>
            <li>
              <strong>Dilarang Meninggalkan Halaman Tes:</strong> Selama tes berlangsung, Anda dilarang membuka tab lain, meminimalkan peramban, atau berpindah aplikasi. Meninggalkan halaman ujian akan memicu <strong>Peringatan Keras</strong>, dan pada pelanggaran ke-3 sesi ujian Anda <strong>otomatis dihentikan serta dinyatakan GUGUR (pelanggaran integritas)</strong>.
            </li>
          </ol>

          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-[11px] font-bold text-amber-950">
            <span className="inline-flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5 text-amber-700" />
              <span>Rekomendasi Perangkat: PC / Laptop / Tablet dengan Kamera Depan</span>
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1.5">
              <BatteryCharging className="h-3.5 w-3.5 text-amber-700" />
              <span>Pastikan Baterai Penuh / Terhubung Charger</span>
            </span>
          </div>

          <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-red-200 bg-white p-3 font-bold text-stone-800">
            <input
              type="checkbox"
              disabled={activeSelectionLock.isLocked}
              checked={agreedIntegrity}
              onChange={(e) => setAgreedIntegrity(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#3B261D]"
            />
            <span className="text-xs">
              Saya menyatakan perangkat saya memiliki kamera depan yang berfungsi, baterai mencukupi, akan mengerjakan Psikotes ini secara jujur &amp; mandiri, memahami batas 1 kali tes dalam 3 bulan untuk posisi yang dilamar, serta bersedia menerima sanksi gugur otomatis apabila meninggalkan halaman ujian.
            </span>
          </label>
        </div>

        {cameraError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs font-bold text-red-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{cameraError}</span>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={
              !agreedIntegrity || activeSelectionLock.isLocked || startingExam
            }
            onClick={handleStartExam}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#3B261D] px-6 py-3.5 text-xs font-extrabold text-[#E2A97E] shadow-md transition hover:bg-[#523629] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {activeSelectionLock.isLocked ? (
              <>
                <Lock className="h-4 w-4" />
                <span>Terkunci (1x Tes per 3 Bulan)</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>
                  {startingExam
                    ? 'Mengaktifkan Kamera & Memulai Tes...'
                    : `Aktifkan Kamera & Mulai Psikotes Online${
                        selectedCodeForTest ? ` (${selectedCodeForTest})` : ''
                      }`}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {selectedReportModal && (
        <PsychogramReportModal
          record={selectedReportModal}
          onClose={() => setSelectedReportModal(null)}
        />
      )}
    </div>
  );
}
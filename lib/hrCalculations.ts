// lib/hrCalculations.ts
// Utilitas perhitungan Umur Real-time, Batas Usia PKWT 55 Tahun, IMT Asia, dan Kesamaptaan Polri

export interface AgeBreakdown {
  years: number;
  months: number;
  days: number;
  formatted: string;
  maxRetirementDate: string; // YYYY-MM-DD tepat usia 55 tahun
  isOver55: boolean;
  remainingUntil55Text: string;
}

export function calculateDetailedAge(
  birthDateStr?: string | null,
  referenceDate: Date = new Date()
): AgeBreakdown | null {
  if (!birthDateStr) return null;
  const birth = new Date(birthDateStr);
  if (Number.isNaN(birth.getTime())) return null;

  let years = referenceDate.getFullYear() - birth.getFullYear();
  let months = referenceDate.getMonth() - birth.getMonth();
  let days = referenceDate.getDate() - birth.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      0
    );
    days += prevMonth.getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const maxDate = new Date(birth);
  maxDate.setFullYear(birth.getFullYear() + 55);
  const maxRetirementDate = maxDate.toISOString().split('T')[0];

  const isOver55 = referenceDate >= maxDate;

  let remYears = maxDate.getFullYear() - referenceDate.getFullYear();
  let remMonths = maxDate.getMonth() - referenceDate.getMonth();
  if (maxDate.getDate() < referenceDate.getDate()) {
    remMonths -= 1;
  }
  if (remMonths < 0) {
    remYears -= 1;
    remMonths += 12;
  }

  const remainingUntil55Text = isOver55
    ? '0 Tahun, 0 Bulan (Telah mencapai batas maksimal 55 tahun)'
    : `${Math.max(0, remYears)} Tahun, ${Math.max(0, remMonths)} Bulan`;

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    formatted: `${Math.max(0, years)} Tahun, ${Math.max(0, months)} Bulan`,
    maxRetirementDate,
    isOver55,
    remainingUntil55Text,
  };
}

/**
 * Validasi & Penyesuaian Otomatis Tanggal Berakhir PKWT terhadap Batas Usia 55 Tahun
 */
export function evaluatePkwtAgeLimit(
  birthDateStr?: string | null,
  startDateStr?: string | null,
  endDateStr?: string | null
): {
  allowed: boolean;
  adjustedEndDate: string;
  wasCapped: boolean;
  message: string;
  currentAgeText: string;
} {
  if (!birthDateStr) {
    return {
      allowed: true,
      adjustedEndDate: endDateStr || '',
      wasCapped: false,
      message: 'Tanggal lahir kandidat belum terisi.',
      currentAgeText: '-',
    };
  }

  const refStart = startDateStr ? new Date(startDateStr) : new Date();
  const ageAtStart = calculateDetailedAge(birthDateStr, refStart);

  if (!ageAtStart) {
    return {
      allowed: true,
      adjustedEndDate: endDateStr || '',
      wasCapped: false,
      message: '',
      currentAgeText: '-',
    };
  }

  if (ageAtStart.isOver55) {
    return {
      allowed: false,
      adjustedEndDate: ageAtStart.maxRetirementDate,
      wasCapped: false,
      message: `PKWT tidak dapat diterbitkan: Usia tenaga kerja pada tanggal mulai kerja (${ageAtStart.formatted}) telah mencapai/melebihi batas maksimal 55 tahun (batas pensiun: ${ageAtStart.maxRetirementDate}).`,
      currentAgeText: ageAtStart.formatted,
    };
  }

  if (endDateStr && endDateStr > ageAtStart.maxRetirementDate) {
    return {
      allowed: true,
      adjustedEndDate: ageAtStart.maxRetirementDate,
      wasCapped: true,
      message: `Durasi PKWT disesuaikan otomatis hingga batas maksimal usia 55 tahun (${ageAtStart.maxRetirementDate}). Sisa masa kerja maksimal: ${ageAtStart.remainingUntil55Text}.`,
      currentAgeText: ageAtStart.formatted,
    };
  }

  return {
    allowed: true,
    adjustedEndDate: endDateStr || '',
    wasCapped: false,
    message: `Memenuhi syarat usia kerja (${ageAtStart.formatted}). Batas maksimal usia 55 tahun jatuh pada ${ageAtStart.maxRetirementDate}.`,
    currentAgeText: ageAtStart.formatted,
  };
}

// ============================================================================
// KALKULATOR IMT / BMI STANDAR POPULASI ASIA (WHO ASIA-PACIFIC / KEMENKES RI)
// ============================================================================

export interface AsiaBmiClassification {
  code: string;
  label: string;
  rangeText: string;
  min: number;
  max: number;
  riskNote: string;
  badgeColor: string;
}

export const ASIA_BMI_TABLE: AsiaBmiClassification[] = [
  {
    code: 'UNDERWEIGHT',
    label: 'Berat Badan Kurang (Underweight)',
    rangeText: '< 18,5',
    min: 0,
    max: 18.49,
    riskNote: 'Risiko malnutrisi & daya tahan fisik kurang optimal',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-300',
  },
  {
    code: 'NORMAL',
    label: 'Berat Badan Normal / Ideal',
    rangeText: '18,5 – 22,9',
    min: 18.5,
    max: 22.99,
    riskNote: 'Proporsional & ideal untuk tugas operasional lapangan',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  {
    code: 'OVERWEIGHT',
    label: 'Kelebihan Berat Badan (At Risk)',
    rangeText: '23,0 – 24,9',
    min: 23.0,
    max: 24.99,
    riskNote: 'Batas waspada (pre-obesitas populasi Asia)',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  {
    code: 'OBESE_1',
    label: 'Obesitas Tingkat I',
    rangeText: '25,0 – 29,9',
    min: 25.0,
    max: 29.99,
    riskNote: 'Risiko kardiovaskular & metabolik meningkat',
    badgeColor: 'bg-orange-100 text-orange-800 border-orange-300',
  },
  {
    code: 'OBESE_2',
    label: 'Obesitas Tingkat II',
    rangeText: '≥ 30,0',
    min: 30.0,
    max: 999,
    riskNote: 'Risiko kesehatan tinggi, memerlukan evaluasi medis',
    badgeColor: 'bg-red-100 text-red-800 border-red-300',
  },
];

export function calculateAsiaBmi(
  heightCm: number,
  weightKg: number
): {
  bmi: number;
  classification: AsiaBmiClassification;
} {
  if (!heightCm || heightCm <= 0 || !weightKg || weightKg <= 0) {
    return { bmi: 0, classification: ASIA_BMI_TABLE[1] };
  }
  const heightM = heightCm / 100;
  const rawBmi = weightKg / (heightM * heightM);
  const bmi = Math.round(rawBmi * 10) / 10;

  const found =
    ASIA_BMI_TABLE.find((row) => bmi >= row.min && bmi <= row.max) ||
    ASIA_BMI_TABLE[ASIA_BMI_TABLE.length - 1];

  return { bmi, classification: found };
}

// ============================================================================
// KALKULATOR TES JASMANI POLRI (KESAMAPTAAN A & B)
// ============================================================================

export type AgeGroupCode = 'GOL_I' | 'GOL_II' | 'GOL_III' | 'GOL_IV';

export function resolvePolriAgeGroup(ageYears: number): {
  code: AgeGroupCode;
  label: string;
} {
  if (ageYears <= 30) {
    return { code: 'GOL_I', label: 'Golongan I (18 – 30 Tahun)' };
  }
  if (ageYears <= 40) {
    return { code: 'GOL_II', label: 'Golongan II (31 – 40 Tahun)' };
  }
  if (ageYears <= 50) {
    return { code: 'GOL_III', label: 'Golongan III (41 – 50 Tahun)' };
  }
  return { code: 'GOL_IV', label: 'Golongan IV (51 – 58 Tahun)' };
}

function clampScore(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val * 100) / 100));
}

function interpolateLinear(
  value: number,
  minVal: number,
  maxVal: number,
  minScore = 40,
  maxScore = 100
): number {
  if (value <= minVal) {
    if (value <= 0) return 0;
    return clampScore((value / minVal) * minScore);
  }
  if (value >= maxVal) return maxScore;
  const ratio = (value - minVal) / (maxVal - minVal);
  return clampScore(minScore + ratio * (maxScore - minScore));
}

function interpolateInverse(
  seconds: number,
  bestSeconds: number,
  minPassSeconds: number
): number {
  if (!seconds || seconds <= 0) return 0;
  if (seconds <= bestSeconds) return 100;
  if (seconds >= minPassSeconds) {
    const excess = seconds - minPassSeconds;
    return clampScore(Math.max(10, 41 - excess * 8));
  }
  const ratio = (minPassSeconds - seconds) / (minPassSeconds - bestSeconds);
  return clampScore(41 + ratio * 59);
}

export interface SamaptaCalculationResult {
  ageGroupCode: AgeGroupCode;
  ageGroupLabel: string;
  nilaiSamaptaA: number;
  nilaiPullUpChinning: number;
  nilaiSitUp: number;
  nilaiPushUp: number;
  nilaiShuttleRun: number;
  rataRataSamaptaB: number;
  nilaiAkhirNkj: number;
  statusKelulusan: 'MEMENUHI SYARAT (MS)' | 'TIDAK MEMENUHI SYARAT (TMS)';
}

export function calculatePolriSamapta(params: {
  gender: 'LAKI-LAKI' | 'PEREMPUAN';
  ageYears: number;
  lariMeter: number;
  pullUpChinning: number;
  sitUp: number;
  pushUp: number;
  shuttleRunSec: number;
}): SamaptaCalculationResult {
  const isMale = params.gender !== 'PEREMPUAN';
  const grp = resolvePolriAgeGroup(params.ageYears || 25);

  // Standar acuan nilai 100 dan nilai batas bawah (41) per Gender & Golongan Umur
  const benchmarks: Record<
    AgeGroupCode,
    {
      runMin: number;
      runMax: number;
      pullMin: number;
      pullMax: number;
      sitMin: number;
      sitMax: number;
      pushMin: number;
      pushMax: number;
      shuttleBest: number;
      shuttleLimit: number;
    }
  > = isMale
    ? {
        GOL_I: {
          runMin: 2200,
          runMax: 3444,
          pullMin: 4,
          pullMax: 17,
          sitMin: 22,
          sitMax: 41,
          pushMin: 22,
          pushMax: 42,
          shuttleBest: 15.9,
          shuttleLimit: 19.5,
        },
        GOL_II: {
          runMin: 2000,
          runMax: 3200,
          pullMin: 3,
          pullMax: 15,
          sitMin: 19,
          sitMax: 38,
          pushMin: 19,
          pushMax: 38,
          shuttleBest: 16.4,
          shuttleLimit: 20.2,
        },
        GOL_III: {
          runMin: 1800,
          runMax: 2950,
          pullMin: 2,
          pullMax: 12,
          sitMin: 16,
          sitMax: 34,
          pushMin: 16,
          pushMax: 34,
          shuttleBest: 17.0,
          shuttleLimit: 21.0,
        },
        GOL_IV: {
          runMin: 1600,
          runMax: 2700,
          pullMin: 1,
          pullMax: 10,
          sitMin: 13,
          sitMax: 30,
          pushMin: 13,
          pushMax: 30,
          shuttleBest: 17.8,
          shuttleLimit: 22.0,
        },
      }
    : {
        GOL_I: {
          runMin: 1800,
          runMax: 3095,
          pullMin: 25, // Chinning
          pullMax: 65,
          sitMin: 20,
          sitMax: 42,
          pushMin: 16,
          pushMax: 37,
          shuttleBest: 17.2,
          shuttleLimit: 21.0,
        },
        GOL_II: {
          runMin: 1650,
          runMax: 2850,
          pullMin: 20,
          pullMax: 58,
          sitMin: 17,
          sitMax: 38,
          pushMin: 14,
          pushMax: 33,
          shuttleBest: 17.8,
          shuttleLimit: 21.8,
        },
        GOL_III: {
          runMin: 1500,
          runMax: 2600,
          pullMin: 15,
          pullMax: 50,
          sitMin: 14,
          sitMax: 33,
          pushMin: 11,
          pushMax: 28,
          shuttleBest: 18.5,
          shuttleLimit: 22.6,
        },
        GOL_IV: {
          runMin: 1350,
          runMax: 2400,
          pullMin: 10,
          pullMax: 42,
          sitMin: 11,
          sitMax: 28,
          pushMin: 9,
          pushMax: 24,
          shuttleBest: 19.3,
          shuttleLimit: 23.5,
        },
      };

  const b = benchmarks[grp.code];

  const nilaiSamaptaA = interpolateLinear(params.lariMeter, b.runMin, b.runMax, 41, 100);
  const nilaiPullUpChinning = interpolateLinear(
    params.pullUpChinning,
    b.pullMin,
    b.pullMax,
    41,
    100
  );
  const nilaiSitUp = interpolateLinear(params.sitUp, b.sitMin, b.sitMax, 41, 100);
  const nilaiPushUp = interpolateLinear(params.pushUp, b.pushMin, b.pushMax, 41, 100);
  const nilaiShuttleRun = interpolateInverse(
    params.shuttleRunSec,
    b.shuttleBest,
    b.shuttleLimit
  );

  const rataRataSamaptaB = clampScore(
    (nilaiPullUpChinning + nilaiSitUp + nilaiPushUp + nilaiShuttleRun) / 4
  );

  const nilaiAkhirNkj = clampScore((nilaiSamaptaA + rataRataSamaptaB) / 2);

  // Standar kelulusan Polri: NKJ >= 61 dan setiap item minimal >= 41
  const isPass =
    nilaiAkhirNkj >= 61 &&
    nilaiSamaptaA >= 41 &&
    nilaiPullUpChinning >= 41 &&
    nilaiSitUp >= 41 &&
    nilaiPushUp >= 41 &&
    nilaiShuttleRun >= 41;

  return {
    ageGroupCode: grp.code,
    ageGroupLabel: grp.label,
    nilaiSamaptaA,
    nilaiPullUpChinning,
    nilaiSitUp,
    nilaiPushUp,
    nilaiShuttleRun,
    rataRataSamaptaB,
    nilaiAkhirNkj,
    statusKelulusan: isPass
      ? 'MEMENUHI SYARAT (MS)'
      : 'TIDAK MEMENUHI SYARAT (TMS)',
  };
}
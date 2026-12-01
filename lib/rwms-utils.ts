export interface AgeCalculationResult {
  years: number;
  months: number;
  days: number;
  formatted: string;
  exact55DateIso: string;
  isOver55Now: boolean;
}

/**
 * Menghitung umur akurat dalam format "... Tahun, ... Bulan"
 * serta menentukan tanggal jatuh tempo batas usia maksimal 55 tahun.
 */
export function calculateExactAge(
  dobIso?: string | null,
  referenceDateIso?: string | null
): AgeCalculationResult | null {
  if (!dobIso) return null;
  const dob = new Date(dobIso);
  if (Number.isNaN(dob.getTime())) return null;

  const ref = referenceDateIso ? new Date(referenceDateIso) : new Date();
  if (Number.isNaN(ref.getTime())) return null;

  let years = ref.getFullYear() - dob.getFullYear();
  let months = ref.getMonth() - dob.getMonth();
  let days = ref.getDate() - dob.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(
      ref.getFullYear(),
      ref.getMonth(),
      0
    ).getDate();
    days += prevMonthLastDay;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const exact55 = new Date(
    dob.getFullYear() + 55,
    dob.getMonth(),
    dob.getDate()
  );
  const exact55DateIso = exact55.toISOString().split('T')[0];

  const isOver55Now =
    years > 55 || (years === 55 && (months > 0 || days > 0));

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    formatted: `${Math.max(0, years)} Tahun, ${Math.max(0, months)} Bulan`,
    exact55DateIso,
    isOver55Now,
  };
}

/**
 * Validasi Batas Maksimal Usia Kerja PKWT (55 Tahun)
 */
export function validatePkwtMaxAge55(
  dobIso?: string | null,
  startDateIso?: string | null,
  endDateIso?: string | null
): {
  allowed: boolean;
  needsCap: boolean;
  maxAllowedEndDate: string | null;
  ageAtStartText: string;
  message: string;
} {
  if (!dobIso) {
    return {
      allowed: true,
      needsCap: false,
      maxAllowedEndDate: endDateIso || null,
      ageAtStartText: 'Tanggal lahir belum tercatat',
      message: 'Tanggal lahir kandidat belum diisi di Data Diri.',
    };
  }

  const refStart = startDateIso || new Date().toISOString().split('T')[0];
  const ageAtStart = calculateExactAge(dobIso, refStart);

  if (!ageAtStart) {
    return {
      allowed: true,
      needsCap: false,
      maxAllowedEndDate: endDateIso || null,
      ageAtStartText: '-',
      message: '',
    };
  }

  if (ageAtStart.isOver55Now) {
    return {
      allowed: false,
      needsCap: false,
      maxAllowedEndDate: ageAtStart.exact55DateIso,
      ageAtStartText: ageAtStart.formatted,
      message: `PKWT TIDAK DAPAT DITERBITKAN: Usia tenaga kerja pada tanggal mulai kontrak sudah ${ageAtStart.formatted} (melebihi batas maksimal 55 tahun pada ${ageAtStart.exact55DateIso}).`,
    };
  }

  if (endDateIso && endDateIso > ageAtStart.exact55DateIso) {
    return {
      allowed: false,
      needsCap: true,
      maxAllowedEndDate: ageAtStart.exact55DateIso,
      ageAtStartText: ageAtStart.formatted,
      message: `Durasi PKWT melebihi batas usia 55 tahun! Tanggal akhir PKWT maksimal disesuaikan menjadi ${ageAtStart.exact55DateIso} (tepat usia 55 tahun).`,
    };
  }

  return {
    allowed: true,
    needsCap: false,
    maxAllowedEndDate: ageAtStart.exact55DateIso,
    ageAtStartText: ageAtStart.formatted,
    message: `Usia saat mulai PKWT: ${ageAtStart.formatted}. Batas maksimal kontrak s/d ${ageAtStart.exact55DateIso} (55 Tahun).`,
  };
}

/**
 * Kalkulator BMI / IMT Standar Populasi Asia (Kemenkes RI / WHO Asia-Pacific)
 */
export interface AsianBmiResult {
  bmi: number;
  category: string;
  badgeClass: string;
  recommendation: string;
}

export const ASIAN_BMI_CLASSIFICATION_TABLE = [
  {
    range: '< 18,5',
    category: 'Berat Badan Kurang (Underweight)',
    risk: 'Risiko malnutrisi & daya tahan fisik rendah',
  },
  {
    range: '18,5 – 22,9',
    category: 'Berat Badan Normal (Ideal Asia)',
    risk: 'Proporsional & ideal untuk tugas operasional',
  },
  {
    range: '23,0 – 24,9',
    category: 'Kelebihan Berat Badan (Overweight)',
    risk: 'Mulai berisiko metabolik ringan',
  },
  {
    range: '25,0 – 29,9',
    category: 'Obesitas Tingkat I',
    risk: 'Risiko kardiovaskular & mobilitas sedang',
  },
  {
    range: '≥ 30,0',
    category: 'Obesitas Tingkat II',
    risk: 'Risiko tinggi gangguan kesehatan & stamina',
  },
];

export function calculateAsianBMI(
  heightCm: number,
  weightKg: number
): AsianBmiResult | null {
  if (!heightCm || !weightKg || heightCm <= 50 || weightKg <= 20) return null;
  const heightM = heightCm / 100;
  const rawBmi = weightKg / (heightM * heightM);
  const bmi = Math.round(rawBmi * 10) / 10;

  if (bmi < 18.5) {
    return {
      bmi,
      category: 'Berat Badan Kurang (Underweight)',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      recommendation: 'Perlu peningkatan asupan nutrisi & massa otot.',
    };
  }
  if (bmi <= 22.9) {
    return {
      bmi,
      category: 'Berat Badan Normal (Ideal Asia)',
      badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      recommendation: 'Postur dan berat badan ideal sesuai standar Populasi Asia.',
    };
  }
  if (bmi <= 24.9) {
    return {
      bmi,
      category: 'Kelebihan Berat Badan (Overweight)',
      badgeClass: 'bg-yellow-100 text-yellow-900 border-yellow-300',
      recommendation: 'Disarankan pengaturan pola makan & olahraga rutin.',
    };
  }
  if (bmi <= 29.9) {
    return {
      bmi,
      category: 'Obesitas Tingkat I',
      badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
      recommendation: 'Perlu program penurunan berat badan terukur.',
    };
  }
  return {
    bmi,
    category: 'Obesitas Tingkat II',
    badgeClass: 'bg-red-100 text-red-900 border-red-300',
    recommendation: 'Evaluasi medis lanjutan disarankan sebelum penempatan berat.',
  };
}

/**
 * Kalkulator Tes Jasmani Polri (Kesamaptaan A & B)
 * Berdasarkan Jenis Kelamin dan 4 Golongan Umur Polri
 */
export type PolriAgeGroup = 'GOL_I' | 'GOL_II' | 'GOL_III' | 'GOL_IV';

export function getPolriAgeGroup(ageYears: number): {
  group: PolriAgeGroup;
  label: string;
} {
  if (ageYears <= 30) {
    return { group: 'GOL_I', label: 'Golongan I (18 – 30 Tahun)' };
  }
  if (ageYears <= 40) {
    return { group: 'GOL_II', label: 'Golongan II (31 – 40 Tahun)' };
  }
  if (ageYears <= 50) {
    return { group: 'GOL_III', label: 'Golongan III (41 – 50 Tahun)' };
  }
  return { group: 'GOL_IV', label: 'Golongan IV (≥ 51 Tahun)' };
}

function linearScore(
  val: number,
  minVal: number,
  maxVal: number,
  inverse = false
): number {
  if (!val || val <= 0) return 0;
  if (!inverse) {
    if (val >= maxVal) return 100;
    if (val <= minVal) return Math.max(0, Math.round((val / minVal) * 40));
    const ratio = (val - minVal) / (maxVal - minVal);
    return Math.min(100, Math.max(41, Math.round(41 + ratio * 59)));
  } else {
    // Semakin kecil detik shuttle run, semakin tinggi skor
    if (val <= maxVal) return 100;
    if (val >= minVal) return Math.max(0, Math.round((minVal / val) * 40));
    const ratio = (minVal - val) / (minVal - maxVal);
    return Math.min(100, Math.max(41, Math.round(41 + ratio * 59)));
  }
}

export interface KesamaptaanInput {
  gender: 'LAKI-LAKI' | 'PEREMPUAN';
  ageGroup: PolriAgeGroup;
  lari12MenitMeter: number;
  pullUpOrChinning: number;
  sitUp: number;
  pushUp: number;
  shuttleRunDetik: number;
}

export interface KesamaptaanOutput {
  nilaiA: number;
  nilaiPullUpChinning: number;
  nilaiSitUp: number;
  nilaiPushUp: number;
  nilaiShuttleRun: number;
  rataRataB: number;
  nilaiAkhirNKJ: number;
  statusKelulusan: 'LULUS (MEMENUHI SYARAT)' | 'TIDAK LULUS (TMS)';
}

export function calculatePolriKesamaptaan(
  input: KesamaptaanInput
): KesamaptaanOutput {
  const isMale = input.gender === 'LAKI-LAKI';

  // Benchmark Polri per Gender & Golongan Umur [min41, max100]
  const benchmarks: Record<
    PolriAgeGroup,
    {
      lari: [number, number];
      pull: [number, number];
      sit: [number, number];
      push: [number, number];
      shuttle: [number, number]; // [lambat41, cepat100]
    }
  > = isMale
    ? {
        GOL_I: {
          lari: [2000, 3444],
          pull: [4, 17],
          sit: [22, 42],
          push: [22, 42],
          shuttle: [19.8, 15.9],
        },
        GOL_II: {
          lari: [1850, 3200],
          pull: [3, 15],
          sit: [19, 38],
          push: [19, 38],
          shuttle: [20.5, 16.4],
        },
        GOL_III: {
          lari: [1700, 2950],
          pull: [2, 12],
          sit: [16, 34],
          push: [16, 34],
          shuttle: [21.3, 17.0],
        },
        GOL_IV: {
          lari: [1550, 2700],
          pull: [1, 10],
          sit: [13, 30],
          push: [13, 30],
          shuttle: [22.2, 17.8],
        },
      }
    : {
        GOL_I: {
          lari: [1650, 3095],
          pull: [25, 72], // Chinning perempuan
          sit: [18, 50],
          push: [15, 37],
          shuttle: [21.4, 17.2],
        },
        GOL_II: {
          lari: [1500, 2850],
          pull: [20, 65],
          sit: [15, 44],
          push: [12, 33],
          shuttle: [22.2, 17.9],
        },
        GOL_III: {
          lari: [1350, 2600],
          pull: [15, 58],
          sit: [12, 38],
          push: [10, 29],
          shuttle: [23.1, 18.6],
        },
        GOL_IV: {
          lari: [1200, 2350],
          pull: [10, 50],
          sit: [10, 32],
          push: [8, 25],
          shuttle: [24.0, 19.4],
        },
      };

  const b = benchmarks[input.ageGroup];

  const nilaiA = linearScore(input.lari12MenitMeter, b.lari[0], b.lari[1], false);
  const nilaiPullUpChinning = linearScore(
    input.pullUpOrChinning,
    b.pull[0],
    b.pull[1],
    false
  );
  const nilaiSitUp = linearScore(input.sitUp, b.sit[0], b.sit[1], false);
  const nilaiPushUp = linearScore(input.pushUp, b.push[0], b.push[1], false);
  const nilaiShuttleRun = linearScore(
    input.shuttleRunDetik,
    b.shuttle[0],
    b.shuttle[1],
    true
  );

  const rataRataB =
    Math.round(
      ((nilaiPullUpChinning + nilaiSitUp + nilaiPushUp + nilaiShuttleRun) / 4) *
        100
    ) / 100;

  const nilaiAkhirNKJ =
    Math.round(((nilaiA + rataRataB) / 2) * 100) / 100;

  // Standar Kelulusan Polri: NKJ >= 61 dan tidak ada nilai item < 41
  const hasZeroOrDeadScore =
    nilaiA < 41 ||
    nilaiPullUpChinning < 41 ||
    nilaiSitUp < 41 ||
    nilaiPushUp < 41 ||
    nilaiShuttleRun < 41;

  const statusKelulusan =
    nilaiAkhirNKJ >= 61 && !hasZeroOrDeadScore
      ? 'LULUS (MEMENUHI SYARAT)'
      : 'TIDAK LULUS (TMS)';

  return {
    nilaiA,
    nilaiPullUpChinning,
    nilaiSitUp,
    nilaiPushUp,
    nilaiShuttleRun,
    rataRataB,
    nilaiAkhirNKJ,
    statusKelulusan,
  };
}

/**
 * Auto-download dokumen Surat Tugas ke PC lokal dalam format .doc (MS Word / Browser)
 */
export function downloadSuratTugasFile(params: {
  suratTugasNumber: string;
  nip: string;
  fullName: string;
  nik?: string;
  clientName: string;
  siteName: string;
  branchName?: string;
  startDate: string;
  endDate?: string;
}) {
  const htmlContent = `
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>Surat Tugas - ${params.suratTugasNumber}</title>
<style>
  body { font-family: 'Times New Roman', serif; color: #1a1a1a; margin: 40px; line-height: 1.6; }
  .header { border-bottom: 3px double #3B261D; padding-bottom: 12px; margin-bottom: 24px; text-align: center; }
  .header h1 { margin: 0; font-size: 20pt; color: #3B261D; letter-spacing: 1px; }
  .header p { margin: 4px 0 0; font-size: 10pt; color: #6B4433; font-weight: bold; }
  .title { text-align: center; margin-bottom: 24px; }
  .title h2 { margin: 0; text-decoration: underline; font-size: 14pt; }
  .title p { margin: 4px 0 0; font-weight: bold; font-size: 11pt; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; }
  td { padding: 6px 8px; vertical-align: top; }
  .label { width: 32%; font-weight: bold; }
  .sign { margin-top: 48px; width: 100%; }
  .sign td { width: 50%; text-align: center; }
</style>
</head>
<body>
  <div class="header">
    <h1>PT. BANI ISMAIL INDONESIA</h1>
    <p>SISTEM REKRUTMEN & MANAJEMEN TENAGA KERJA OPERASIONAL</p>
  </div>
  <div class="title">
    <h2>SURAT TUGAS PENEMPATAN KERJA</h2>
    <p>Nomor: ${params.suratTugasNumber}</p>
  </div>
  <p>Yang bertanda tangan di bawah ini, Manajemen Operasional &amp; HR <strong>PT. Bani Ismail Indonesia</strong>, dengan ini menugaskan kepada:</p>
  <table>
    <tr><td class="label">Nomor Induk Pegawai (NIP)</td><td>: <strong>${params.nip}</strong></td></tr>
    <tr><td class="label">Nama Lengkap</td><td>: <strong>${params.fullName}</strong></td></tr>
    <tr><td class="label">NIK KTP</td><td>: ${params.nik || '-'}</td></tr>
    <tr><td class="label">Perusahaan Mitra (User)</td><td>: <strong>${params.clientName}</strong></td></tr>
    <tr><td class="label">Lokasi Penugasan (Site)</td><td>: <strong>${params.siteName}</strong> ${params.branchName ? `(${params.branchName})` : ''}</td></tr>
    <tr><td class="label">Periode Penugasan</td><td>: ${params.startDate} s/d ${params.endDate || 'Selesai'}</td></tr>
  </table>
  <p>Demikian Surat Tugas ini diterbitkan untuk dilaksanakan dengan penuh tanggung jawab sesuai Standar Operasional Prosedur (SOP) PT. Bani Ismail Indonesia dan Mitra Kerja.</p>
  <table class="sign">
    <tr>
      <td>Diterima Oleh,<br/><strong>Tenaga Kerja</strong><br/><br/><br/><br/><u><strong>${params.fullName}</strong></u><br/>NIP: ${params.nip}</td>
      <td>Ditetapkan di Jakarta,<br/><strong>PT. Bani Ismail Indonesia</strong><br/><br/><br/><br/><u><strong>Manajemen Operasional &amp; HR</strong></u></td>
    </tr>
  </table>
</body>
</html>`.trim();

  const blob = new Blob([htmlContent], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSt = params.suratTugasNumber.replace(/[^\w-]+/g, '_');
  const safeNip = (params.nip || 'KANDIDAT').replace(/[^\w-]+/g, '_');
  link.href = url;
  link.download = `Surat_Tugas_${safeNip}_${safeSt}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
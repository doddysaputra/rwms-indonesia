'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { invalidateBodyCheckBadgeCache } from '@/components/BodyCheckStakesBadge';
import { invalidateBodyCheckWarningCache } from '@/components/BodyCheckStakesWarning';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Eye,
  FileText,
  HeartPulse,
  Printer,
  RotateCcw,
  Search,
  Stethoscope,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';

interface BodyCheckProps {
  userRole?: string;
  userBranchId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

interface CandidateOption {
  id: string;
  nip: string;
  nik: string;
  full_name: string;
  branch_id?: string | null;
  branches?: { code?: string | null; name?: string | null } | null;
}

type StakesScore = 1 | 2 | 3 | 4;

type ComponentKey =
  | 'height'
  | 'bmi'
  | 'bloodPressure'
  | 'pulse'
  | 'generalCondition'
  | 'consciousness'
  | 'spinePosture'
  | 'legShape'
  | 'neurological'
  | 'skin'
  | 'varicose'
  | 'hemorrhoidHernia'
  | 'visualAcuity'
  | 'colorVision'
  | 'eyeAlignment'
  | 'earHygiene'
  | 'hearingFunction'
  | 'noseHygiene'
  | 'olfactoryFunction'
  | 'tonsilCondition'
  | 'toothColor'
  | 'dentalHealth';

const COMPONENT_LABELS: Record<ComponentKey, string> = {
  height: '1. Tinggi Badan',
  bmi: '2. Berat Badan & IMT (Kemenkes)',
  bloodPressure: '3. Tekanan Darah (AHA/ACC)',
  pulse: '4. Denyut Nadi',
  generalCondition: '5. Keadaan Umum',
  consciousness: '6. Tingkat Kesadaran',
  spinePosture: '7. Postur Tulang Belakang',
  legShape: '8. Bentuk Tulang Kaki',
  neurological: '9. Neurologis',
  skin: '10. Kesehatan & Warna Kulit',
  varicose: '11. Varises (CEAP)',
  hemorrhoidHernia: '12. Wasir & Hernia',
  visualAcuity: '13. Ketajaman Penglihatan (WHO/Snellen)',
  colorVision: '14. Pola Warna (Ishihara Plate)',
  eyeAlignment: '15. Kedudukan Bola Mata',
  earHygiene: '16. Kebersihan Telinga',
  hearingFunction: '17. Fungsi Telinga (WHO)',
  noseHygiene: '18. Kebersihan Hidung',
  olfactoryFunction: '19. Fungsi Penciuman',
  tonsilCondition: '20. Kondisi Amandel',
  toothColor: '21. Warna Gigi',
  dentalHealth: '22. Kesehatan, Kelengkapan & Susunan Gigi',
};

const GENERAL_CONDITION_OPTIONS = ['Sehat', 'Sakit Ringan', 'Sakit Sedang', 'Sakit Berat'];
const CONSCIOUSNESS_OPTIONS = ['Sadar (Compos Mentis)', 'Delirium (Penurunan Kesadaran)'];
const SPINE_POSTURE_OPTIONS = ['Normal/Tegap', 'Membungkuk', 'Skoliosis/Melengkung'];
const LEG_SHAPE_OPTIONS = ['Normal Lurus', 'Bentuk O', 'Bentuk X'];
const NEUROLOGICAL_OPTIONS = ['Normal', 'Tremor'];

const SKIN_CONDITION_OPTIONS = [
  'Normal',
  'Ada Penyakit Kulit',
  'Ada Tanda Lahir',
  'Ada Bekas Operasi',
  'Ada Bekas Tato',
  'Ada Bekas Tindik',
];
const SKIN_COLOR_OPTIONS = [
  'Kulit Putih',
  'Kulit Kuning',
  'Kulit Coklat/Sawo Matang',
  'Kulit Hitam',
];

const VARICOSE_OPTIONS = [
  'C0 (Normal)',
  'C1 (Halus)',
  'C2 (Menonjol)',
  'C3 (Bengkak)',
  'C4 (Kronis)',
  'C5 (Bekas Luka)',
  'C6 (Luka Aktif)',
];

const HEMORRHOID_HERNIA_OPTIONS = ['Normal', 'Ada Wasir', 'Ada Hernia'];

const VISUAL_ACUITY_OPTIONS = [
  'Normal',
  'Gangguan Sedang',
  'Gangguan Berat',
  'Buta',
  'Buta Total',
];
const COLOR_VISION_OPTIONS = [
  'Normal',
  'Protan/Deutan Berat',
  'Protan/Deutan Ringan',
  'Buta Warna Total',
];
const EYE_ALIGNMENT_OPTIONS = ['Sejajar', 'Deviasi/Juling'];

const EAR_HYGIENE_OPTIONS = ['Bersih', 'Kotor'];
const HEARING_FUNCTION_OPTIONS = [
  'Normal',
  'Tuli Ringan',
  'Tuli Sedang',
  'Tuli Sedang-Berat',
  'Tuli Berat',
  'Tuli Sangat Berat',
];
const NOSE_HYGIENE_OPTIONS = ['Bersih', 'Kotor'];
const OLFACTORY_OPTIONS = [
  'Normosmia/Normal',
  'Hiposmia/Samar',
  'Anosmia/Hilang Kemampuan',
  'Parosmia/Kakosmia (Salah Persepsi Bau)',
];
const TONSIL_OPTIONS = ['Normal', 'Peradangan'];
const TOOTH_COLOR_OPTIONS = ['Putih Bersih', 'Agak Kuning', 'Agak Coklat/Hitam'];
const DENTAL_HEALTH_OPTIONS = [
  'Normal Lengkap',
  'Susunan Rapih',
  'Ada Lubang/Karies',
  'Ada Hilang/Ompong',
];

function evaluateBmiKemenkes(heightCm: number, weightKg: number): {
  bmi: number | null;
  category: string;
  suggestedStakes: StakesScore;
} {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) {
    return { bmi: null, category: 'Belum dihitung', suggestedStakes: 1 };
  }
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(2));

  if (bmi < 18.5) {
    return {
      bmi,
      category: 'Underweight/Kurang',
      suggestedStakes: bmi < 17.0 ? 3 : 2,
    };
  }
  if (bmi <= 25.0) {
    return { bmi, category: 'Normal/Ideal', suggestedStakes: 1 };
  }
  if (bmi <= 27.0) {
    return { bmi, category: 'Overweight/Lebih', suggestedStakes: 2 };
  }
  if (bmi <= 30.0) {
    return { bmi, category: 'Obesitas I', suggestedStakes: 3 };
  }
  return { bmi, category: 'Obesitas II', suggestedStakes: 4 };
}

function evaluateBloodPressureAha(systolic: number, diastolic: number): {
  category: string;
  suggestedStakes: StakesScore;
} {
  if (!systolic || !diastolic || systolic <= 0 || diastolic <= 0) {
    return { category: 'Belum dihitung', suggestedStakes: 1 };
  }
  if (systolic < 90 || diastolic < 60) {
    return { category: 'Hipotensi/Rendah', suggestedStakes: 3 };
  }
  if (systolic > 180 || diastolic > 120) {
    return { category: 'Krisis Hipertensi', suggestedStakes: 4 };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return { category: 'Hipertensi 2', suggestedStakes: 4 };
  }
  if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) {
    return { category: 'Hipertensi 1', suggestedStakes: 3 };
  }
  if (systolic >= 120 && systolic <= 129 && diastolic < 80) {
    return { category: 'Meningkat', suggestedStakes: 2 };
  }
  return { category: 'Normal', suggestedStakes: 1 };
}

function evaluatePulse(bpm: number): {
  category: string;
  suggestedStakes: StakesScore;
} {
  if (!bpm || bpm <= 0) {
    return { category: 'Belum dihitung', suggestedStakes: 1 };
  }
  if (bpm < 60) {
    return { category: 'Bradikardia/Lemah', suggestedStakes: bpm < 50 ? 3 : 2 };
  }
  if (bpm <= 100) {
    return { category: 'Normal', suggestedStakes: 1 };
  }
  return { category: 'Takikardia/Tinggi', suggestedStakes: bpm > 120 ? 4 : 3 };
}

const DEFAULT_ITEM_STAKES: Record<ComponentKey, StakesScore> = {
  height: 1,
  bmi: 1,
  bloodPressure: 1,
  pulse: 1,
  generalCondition: 1,
  consciousness: 1,
  spinePosture: 1,
  legShape: 1,
  neurological: 1,
  skin: 1,
  varicose: 1,
  hemorrhoidHernia: 1,
  visualAcuity: 1,
  colorVision: 1,
  eyeAlignment: 1,
  earHygiene: 1,
  hearingFunction: 1,
  noseHygiene: 1,
  olfactoryFunction: 1,
  tonsilCondition: 1,
  toothColor: 1,
  dentalHealth: 1,
};

function getStakesDecision(overallStakes: StakesScore): {
  badgeText: string;
  recommendation: 'DIREKOMENDASIKAN' | 'DIPERTIMBANGKAN' | 'TIDAK DIREKOMENDASIKAN';
  description: string;
  cardClass: string;
  pillClass: string;
} {
  if (overallStakes <= 2) {
    return {
      badgeText: `STAKES ${overallStakes} — MEMENUHI SYARAT`,
      recommendation: 'DIREKOMENDASIKAN',
      description:
        'Kondisi sehat atau memiliki kelainan sangat ringan yang tidak mengganggu tugas.',
      cardClass: 'border-emerald-300 bg-emerald-50/80 text-emerald-950',
      pillClass: 'bg-emerald-600 text-white',
    };
  }
  if (overallStakes === 3) {
    return {
      badgeText: 'STAKES 3 — BATAS TOLERANSI',
      recommendation: 'DIPERTIMBANGKAN',
      description:
        'Kelainan sedang yang masih dalam batas toleransi tertentu tergantung kuota dan kebijakan panitia.',
      cardClass: 'border-amber-300 bg-amber-50/80 text-amber-950',
      pillClass: 'bg-amber-600 text-white',
    };
  }
  return {
    badgeText: 'STAKES 4 — TIDAK MEMENUHI SYARAT',
    recommendation: 'TIDAK DIREKOMENDASIKAN',
    description:
      'Kelainan berat atau kondisi yang dinyatakan langsung menggugurkan peserta pada hari pemeriksaan.',
    cardClass: 'border-red-300 bg-red-50/80 text-red-950',
    pillClass: 'bg-red-600 text-white',
  };
}

function StakesSelector({
  value,
  onChange,
}: {
  value: StakesScore;
  onChange: (val: StakesScore) => void;
}) {
  return (
    <div className="mt-1.5 flex items-center justify-between gap-1 rounded-lg bg-stone-50 px-2 py-1 border border-stone-200">
      <span className="text-[10px] font-bold uppercase tracking-wide text-stone-500">
        Skor STAKES:
      </span>
      <div className="flex items-center gap-1">
        {([1, 2, 3, 4] as StakesScore[]).map((score) => {
          const active = value === score;
          const activeColor =
            score === 1
              ? 'bg-emerald-600 text-white border-emerald-600'
              : score === 2
              ? 'bg-teal-600 text-white border-teal-600'
              : score === 3
              ? 'bg-amber-500 text-white border-amber-500'
              : 'bg-red-600 text-white border-red-600';
          return (
            <button
              key={score}
              type="button"
              onClick={() => onChange(score)}
              className={`h-5 w-6 rounded border text-[11px] font-extrabold transition ${
                active
                  ? activeColor
                  : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-100'
              }`}
              title={`Tetapkan STAKES ${score}`}
            >
              {score}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function BodyCheckModule({
  userBranchId = null,
  onNavigateToModule,
}: BodyCheckProps) {
  const supabase = createClient();

  const [candidates, setCandidates] = useState<CandidateOption[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [candidateId, setCandidateId] = useState('');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [examinerName, setExaminerName] = useState('');

  // 1. Antropometri, Tanda Vital, Fisik Umum, Ortopedi
  const [heightCm, setHeightCm] = useState('170');
  const [weightKg, setWeightKg] = useState('65');
  const [systolic, setSystolic] = useState('115');
  const [diastolic, setDiastolic] = useState('75');
  const [pulseBpm, setPulseBpm] = useState('76');
  const [generalCondition, setGeneralCondition] = useState('Sehat');
  const [consciousnessLevel, setConsciousnessLevel] = useState('Sadar (Compos Mentis)');
  const [spinePosture, setSpinePosture] = useState('Normal/Tegap');
  const [legShape, setLegShape] = useState('Normal Lurus');
  const [neurological, setNeurological] = useState('Normal');
  const [skinConditions, setSkinConditions] = useState<string[]>(['Normal']);
  const [varicoseCeap, setVaricoseCeap] = useState('C0 (Normal)');
  const [hemorrhoidHernia, setHemorrhoidHernia] = useState<string[]>(['Normal']);

  // 2. Mata (Ophthalmology)
  const [visualAcuity, setVisualAcuity] = useState('Normal');
  const [colorVision, setColorVision] = useState('Normal');
  const [eyeAlignment, setEyeAlignment] = useState('Sejajar');

  // 3. THT & Gigi
  const [earHygiene, setEarHygiene] = useState('Bersih');
  const [hearingFunction, setHearingFunction] = useState('Normal');
  const [noseHygiene, setNoseHygiene] = useState('Bersih');
  const [olfactoryFunction, setOlfactoryFunction] = useState('Normosmia/Normal');
  const [tonsilCondition, setTonsilCondition] = useState('Normal');
  const [toothColor, setToothColor] = useState('Putih Bersih');
  const [dentalHealth, setDentalHealth] = useState<string[]>([
    'Normal Lengkap',
    'Susunan Rapih',
  ]);

  // Catatan & STAKES per komponen
  const [notes, setNotes] = useState('');
  const [itemStakes, setItemStakes] = useState<Record<ComponentKey, StakesScore>>({
    ...DEFAULT_ITEM_STAKES,
  });

  // Filter tabel & Modal detail
  const [searchQuery, setSearchQuery] = useState('');
  const [recFilter, setRecFilter] = useState<string>('ALL');
  const [detailModalRecord, setDetailModalRecord] = useState<any | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Kalkulasi Otomatis Antropometri & Tanda Vital
  const bmiEval = useMemo(
    () => evaluateBmiKemenkes(Number(heightCm), Number(weightKg)),
    [heightCm, weightKg]
  );

  const bpEval = useMemo(
    () => evaluateBloodPressureAha(Number(systolic), Number(diastolic)),
    [systolic, diastolic]
  );

  const pulseEval = useMemo(() => evaluatePulse(Number(pulseBpm)), [pulseBpm]);

  // Sinkronisasi STAKES otomatis saat angka Antropometri / Tanda Vital berubah
  useEffect(() => {
    setItemStakes((prev) => ({
      ...prev,
      height: Number(heightCm) > 0 && Number(heightCm) < 160 ? 3 : 1,
      bmi: bmiEval.suggestedStakes,
    }));
  }, [heightCm, bmiEval.suggestedStakes]);

  useEffect(() => {
    setItemStakes((prev) => ({
      ...prev,
      bloodPressure: bpEval.suggestedStakes,
    }));
  }, [bpEval.suggestedStakes]);

  useEffect(() => {
    setItemStakes((prev) => ({
      ...prev,
      pulse: pulseEval.suggestedStakes,
    }));
  }, [pulseEval.suggestedStakes]);

  const setSingleStakes = (key: ComponentKey, score: StakesScore) => {
    setItemStakes((prev) => ({ ...prev, [key]: score }));
  };

  // Hitung STAKES Tertinggi & Keputusan Akhir
  const overallStakes = useMemo(() => {
    const values = Object.values(itemStakes);
    return (Math.max(...values) || 1) as StakesScore;
  }, [itemStakes]);

  const decision = useMemo(() => getStakesDecision(overallStakes), [overallStakes]);

  const flaggedItems = useMemo(() => {
    return (Object.keys(itemStakes) as ComponentKey[])
      .filter((k) => itemStakes[k] >= 3)
      .map((k) => ({
        key: k,
        label: COMPONENT_LABELS[k],
        score: itemStakes[k],
      }));
  }, [itemStakes]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let candQuery = supabase
        .from('candidates')
        .select('id, nip, nik, full_name, branch_id, branches(code, name)')
        .order('full_name', { ascending: true });

      if (userBranchId) {
        candQuery = candQuery.eq('branch_id', userBranchId);
      }

      let recQuery = supabase
        .from('body_check_records')
        .select(
          '*, candidates(id, nip, nik, full_name, branch_id, branches(code, name))'
        )
        .order('exam_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (userBranchId) {
        recQuery = recQuery.eq('branch_id', userBranchId);
      }

      const [candRes, recRes] = await Promise.all([candQuery, recQuery]);
      setCandidates((candRes.data as unknown as CandidateOption[]) || []);
      setRecords(recRes.data || []);
    } finally {
      setLoading(false);
    }
  }, [supabase, userBranchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const preselectId = window.sessionStorage.getItem('rwms_body_check_candidate_id');
    if (preselectId) {
      setCandidateId(preselectId);
      window.sessionStorage.removeItem('rwms_body_check_candidate_id');
    }
  }, [candidates]);

  const handleOpenCandidateProfile = (targetCandId: string) => {
    if (!targetCandId) return;
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('rwms_open_candidate_profile_id', targetCandId);
      window.dispatchEvent(
        new CustomEvent('rwms:navigate', {
          detail: { tab: 'talent-pool', recordId: targetCandId },
        })
      );
    }
    if (typeof onNavigateToModule === 'function') {
      onNavigateToModule('talent-pool', targetCandId);
    }
  };

  // Handler Checkbox Pintar
  const toggleSkinOption = (opt: string) => {
    setSkinConditions((prev) => {
      const exists = prev.includes(opt);
      let next: string[];

      if (opt === 'Normal') {
        if (exists) {
          next = prev.filter((i) => i !== 'Normal');
        } else {
          // Pertahankan pilihan warna kulit jika ada, hapus temuan kelainan
          const colorsOnly = prev.filter((i) => SKIN_COLOR_OPTIONS.includes(i));
          next = ['Normal', ...colorsOnly];
        }
      } else if (SKIN_COLOR_OPTIONS.includes(opt)) {
        next = exists ? prev.filter((i) => i !== opt) : [...prev, opt];
      } else {
        // Temuan kelainan kulit (penyakit kulit, tanda lahir, operasi, tato, tindik)
        if (exists) {
          next = prev.filter((i) => i !== opt);
        } else {
          next = [...prev.filter((i) => i !== 'Normal'), opt];
        }
      }

      // Hitung saran STAKES kulit
      if (next.includes('Ada Bekas Tato') || next.includes('Ada Penyakit Kulit')) {
        setSingleStakes('skin', 4);
      } else if (next.includes('Ada Bekas Tindik') || next.includes('Ada Bekas Operasi')) {
        setSingleStakes('skin', 3);
      } else if (next.includes('Ada Tanda Lahir')) {
        setSingleStakes('skin', 2);
      } else {
        setSingleStakes('skin', 1);
      }

      return next;
    });
  };

  const toggleHemorrhoidHernia = (opt: string) => {
    setHemorrhoidHernia((prev) => {
      const exists = prev.includes(opt);
      let next: string[];
      if (opt === 'Normal') {
        next = exists ? [] : ['Normal'];
      } else {
        next = exists
          ? prev.filter((i) => i !== opt)
          : [...prev.filter((i) => i !== 'Normal'), opt];
      }

      if (next.includes('Ada Hernia')) {
        setSingleStakes('hemorrhoidHernia', 4);
      } else if (next.includes('Ada Wasir')) {
        setSingleStakes('hemorrhoidHernia', 3);
      } else {
        setSingleStakes('hemorrhoidHernia', 1);
      }

      return next;
    });
  };

  const toggleDentalHealth = (opt: string) => {
    setDentalHealth((prev) => {
      const exists = prev.includes(opt);
      let next: string[];
      if (opt === 'Normal Lengkap') {
        next = exists
          ? prev.filter((i) => i !== 'Normal Lengkap')
          : ['Normal Lengkap', ...prev.filter((i) => i === 'Susunan Rapih')];
      } else if (opt === 'Susunan Rapih') {
        next = exists ? prev.filter((i) => i !== 'Susunan Rapih') : [...prev, 'Susunan Rapih'];
      } else {
        next = exists
          ? prev.filter((i) => i !== opt)
          : [...prev.filter((i) => i !== 'Normal Lengkap'), opt];
      }

      if (next.includes('Ada Hilang/Ompong')) {
        setSingleStakes('dentalHealth', 3);
      } else if (next.includes('Ada Lubang/Karies')) {
        setSingleStakes('dentalHealth', 2);
      } else {
        setSingleStakes('dentalHealth', 1);
      }

      return next;
    });
  };

  const resetAllNormal = () => {
    setHeightCm('170');
    setWeightKg('65');
    setSystolic('115');
    setDiastolic('75');
    setPulseBpm('76');
    setGeneralCondition('Sehat');
    setConsciousnessLevel('Sadar (Compos Mentis)');
    setSpinePosture('Normal/Tegap');
    setLegShape('Normal Lurus');
    setNeurological('Normal');
    setSkinConditions(['Normal']);
    setVaricoseCeap('C0 (Normal)');
    setHemorrhoidHernia(['Normal']);
    setVisualAcuity('Normal');
    setColorVision('Normal');
    setEyeAlignment('Sejajar');
    setEarHygiene('Bersih');
    setHearingFunction('Normal');
    setNoseHygiene('Bersih');
    setOlfactoryFunction('Normosmia/Normal');
    setTonsilCondition('Normal');
    setToothColor('Putih Bersih');
    setDentalHealth(['Normal Lengkap', 'Susunan Rapih']);
    setNotes('');
    setItemStakes({ ...DEFAULT_ITEM_STAKES });
  };

  const resetForm = () => {
    setEditingId(null);
    setCandidateId('');
    setExamDate(new Date().toISOString().slice(0, 10));
    setExaminerName('');
    resetAllNormal();
  };

  const handleEditRecord = (rec: any) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(rec.id);
    setCandidateId(rec.candidate_id || '');
    setExamDate(rec.exam_date || new Date().toISOString().slice(0, 10));
    setExaminerName(rec.examiner_name || '');

    setHeightCm(String(rec.height_cm ?? '170'));
    setWeightKg(String(rec.weight_kg ?? '65'));
    setSystolic(String(rec.systolic_mmhg ?? '115'));
    setDiastolic(String(rec.diastolic_mmhg ?? '75'));
    setPulseBpm(String(rec.pulse_bpm ?? '76'));

    setGeneralCondition(rec.general_condition || 'Sehat');
    setConsciousnessLevel(rec.consciousness_level || 'Sadar (Compos Mentis)');
    setSpinePosture(rec.spine_posture || 'Normal/Tegap');
    setLegShape(rec.leg_shape || 'Normal Lurus');
    setNeurological(rec.neurological || 'Normal');
    setSkinConditions(Array.isArray(rec.skin_conditions) ? rec.skin_conditions : ['Normal']);
    setVaricoseCeap(rec.varicose_ceap || 'C0 (Normal)');
    setHemorrhoidHernia(
      Array.isArray(rec.hemorrhoid_hernia) ? rec.hemorrhoid_hernia : ['Normal']
    );

    setVisualAcuity(rec.visual_acuity || 'Normal');
    setColorVision(rec.color_vision || 'Normal');
    setEyeAlignment(rec.eye_alignment || 'Sejajar');

    setEarHygiene(rec.ear_hygiene || 'Bersih');
    setHearingFunction(rec.hearing_function || 'Normal');
    setNoseHygiene(rec.nose_hygiene || 'Bersih');
    setOlfactoryFunction(rec.olfactory_function || 'Normosmia/Normal');
    setTonsilCondition(rec.tonsil_condition || 'Normal');
    setToothColor(rec.tooth_color || 'Putih Bersih');
    setDentalHealth(
      Array.isArray(rec.dental_health)
        ? rec.dental_health
        : ['Normal Lengkap', 'Susunan Rapih']
    );

    setNotes(rec.notes || '');
    if (rec.item_stakes && typeof rec.item_stakes === 'object') {
      setItemStakes({ ...DEFAULT_ITEM_STAKES, ...rec.item_stakes });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!candidateId) {
      setErrorMsg('Pilih personel/kandidat terlebih dahulu sebelum menyimpan hasil Cek Fisik.');
      return;
    }

    const selectedCand = candidates.find((c) => c.id === candidateId);
    const resolvedBranchId = selectedCand?.branch_id || userBranchId || null;

    const payload = {
      candidate_id: candidateId,
      branch_id: resolvedBranchId,
      exam_date: examDate,
      examiner_name: examinerName.trim() || null,
      height_cm: Number(heightCm) || null,
      weight_kg: Number(weightKg) || null,
      bmi_value: bmiEval.bmi,
      bmi_category: bmiEval.category,
      systolic_mmhg: Number(systolic) || null,
      diastolic_mmhg: Number(diastolic) || null,
      bp_category: bpEval.category,
      pulse_bpm: Number(pulseBpm) || null,
      pulse_category: pulseEval.category,
      general_condition: generalCondition,
      consciousness_level: consciousnessLevel,
      spine_posture: spinePosture,
      leg_shape: legShape,
      neurological,
      skin_conditions: skinConditions,
      varicose_ceap: varicoseCeap,
      hemorrhoid_hernia: hemorrhoidHernia,
      visual_acuity: visualAcuity,
      color_vision: colorVision,
      eye_alignment: eyeAlignment,
      ear_hygiene: earHygiene,
      hearing_function: hearingFunction,
      nose_hygiene: noseHygiene,
      olfactory_function: olfactoryFunction,
      tonsil_condition: tonsilCondition,
      tooth_color: toothColor,
      dental_health: dentalHealth,
      notes: notes.trim() || null,
      item_stakes: itemStakes,
      overall_stakes: overallStakes,
      recommendation: decision.recommendation,
      updated_at: new Date().toISOString(),
    };

    setSaving(true);
    try {
      const { error } = editingId
        ? await supabase.from('body_check_records').update(payload).eq('id', editingId)
        : await supabase.from('body_check_records').insert(payload);

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setSuccessMsg(
        `Hasil Cek Fisik (${decision.badgeText} — ${decision.recommendation}) berhasil disimpan.`
      );
      try {
          await fetch('/api/portal/sync-progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ candidateId }),
          });
        } catch {
          // abaikan error sinkronisasi latar belakang
        }
        invalidateBodyCheckBadgeCache(); invalidateBodyCheckWarningCache(); if (typeof window !== 'undefined') { window.dispatchEvent(new Event('rwms:body-check-updated')); }
      resetForm();
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    const { error } = await supabase.from('body_check_records').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    try {
          await fetch('/api/portal/sync-progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ candidateId }),
          });
        } catch {
          // abaikan error sinkronisasi latar belakang
        }
        invalidateBodyCheckBadgeCache(); invalidateBodyCheckWarningCache(); if (typeof window !== 'undefined') { window.dispatchEvent(new Event('rwms:body-check-updated')); }
    setSuccessMsg('Data pemeriksaan fisik dihapus.');
    await loadData();
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (recFilter !== 'ALL' && r.recommendation !== recFilter) return false;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      const nip = String(r.candidates?.nip || '').toLowerCase();
      const name = String(r.candidates?.full_name || '').toLowerCase();
      const exam = String(r.examiner_name || '').toLowerCase();
      return nip.includes(q) || name.includes(q) || exam.includes(q);
    });
  }, [records, recFilter, searchQuery]);

  const countRecommended = records.filter((r) => r.recommendation === 'DIREKOMENDASIKAN').length;
  const countConsidered = records.filter((r) => r.recommendation === 'DIPERTIMBANGKAN').length;
  const countRejected = records.filter(
    (r) => r.recommendation === 'TIDAK DIREKOMENDASIKAN'
  ).length;

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Ringkasan KPI Hasil Body Check */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-stone-500">Total Pemeriksaan</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-[#3B261D]">{records.length}</span>
            <span className="text-[11px] text-stone-500">Rekam Medis Fisik</span>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-emerald-700">
            STAKES 1 &amp; 2 (Direkomendasikan)
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-emerald-700">{countRecommended}</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              Memenuhi Syarat
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-amber-700">
            STAKES 3 (Dipertimbangkan)
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-amber-700">{countConsidered}</span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              Batas Toleransi
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-red-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-red-700">
            STAKES 4 (Tidak Direkomendasikan)
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-red-700">{countRejected}</span>
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
              Tidak Memenuhi Syarat
            </span>
          </div>
        </div>
      </div>

      {/* Formulir Input Cek Fisik (Body Check) */}
      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3B261D] text-[#E2A97E]">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#3B261D]">
                {editingId
                  ? 'Edit Hasil Pemeriksaan Fisik (Body Check)'
                  : 'Formulir Pemeriksaan Fisik (Body Check) & Penilaian STAKES'}
              </h2>
              <p className="text-xs text-stone-500">
                Setiap komponen memiliki skor STAKES 1–4 yang otomatis menyesuaikan hasil dan dapat disesuaikan pemeriksa.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={resetAllNormal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Preset Semua Normal (STAKES 1)</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                Batal Edit
              </button>
            )}
          </div>
        </div>

        {/* Identitas Peserta & Pemeriksa */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-4 text-xs sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="mb-1 block font-bold text-stone-700">
              Personel / Kandidat (NIP - Nama) *
            </label>
            <select
              required
              value={candidateId}
              onChange={(e) => setCandidateId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="">-- Pilih Personel / Kandidat --</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nip} — {c.full_name} {c.branches?.code ? `[${c.branches.code}]` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block font-bold text-stone-700">Tanggal Pemeriksaan *</label>
            <input
              type="date"
              required
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block font-bold text-stone-700">Dokter / Petugas Pemeriksa</label>
            <input
              type="text"
              value={examinerName}
              onChange={(e) => setExaminerName(e.target.value)}
              placeholder="Nama pemeriksa / klinik"
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>
        </div>

        {/* BAGIAN I: ANTROPOMETRI, TANDA VITAL, FISIK UMUM, ORTOPEDI */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
            <HeartPulse className="h-4 w-4 text-[#B87A68]" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3B261D]">
              I. Antropometri, Tanda Vital, Fisik Umum &amp; Ortopedi
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3.5 text-xs md:grid-cols-2 lg:grid-cols-4">
            {/* 1. Tinggi Badan */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                1. Tinggi Badan (Cm)
              </label>
              <input
                type="number"
                step="0.1"
                min="100"
                max="230"
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-1.5 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
              />
              <StakesSelector
                value={itemStakes.height}
                onChange={(v) => setSingleStakes('height', v)}
              />
            </div>

            {/* 2. Berat Badan & IMT Kemenkes */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                2. Berat Badan (Kg) &amp; IMT Kemenkes
              </label>
              <input
                type="number"
                step="0.1"
                min="30"
                max="200"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-1.5 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
              />
              <div className="mt-1.5 flex items-center justify-between rounded-md bg-amber-50 px-2 py-1 text-[11px] font-bold text-[#3B261D]">
                <span>IMT: {bmiEval.bmi ?? '-'}</span>
                <span
                  className={
                    bmiEval.category === 'Normal/Ideal'
                      ? 'text-emerald-700'
                      : bmiEval.category.includes('Obesitas')
                      ? 'text-red-700'
                      : 'text-amber-800'
                  }
                >
                  {bmiEval.category}
                </span>
              </div>
              <StakesSelector
                value={itemStakes.bmi}
                onChange={(v) => setSingleStakes('bmi', v)}
              />
            </div>

            {/* 3. Tekanan Darah AHA/ACC */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                3. Tekanan Darah (mmHg) — AHA/ACC
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="50"
                  max="260"
                  required
                  value={systolic}
                  onChange={(e) => setSystolic(e.target.value)}
                  placeholder="Sistolik"
                  className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                />
                <span className="font-bold text-stone-500">/</span>
                <input
                  type="number"
                  min="30"
                  max="160"
                  required
                  value={diastolic}
                  onChange={(e) => setDiastolic(e.target.value)}
                  placeholder="Diastolik"
                  className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between rounded-md bg-stone-100 px-2 py-1 text-[11px] font-bold">
                <span className="text-stone-600">Kategori:</span>
                <span
                  className={
                    bpEval.category === 'Normal'
                      ? 'text-emerald-700'
                      : bpEval.category.includes('Hipertensi 2') ||
                        bpEval.category === 'Krisis Hipertensi'
                      ? 'text-red-700'
                      : 'text-amber-800'
                  }
                >
                  {bpEval.category}
                </span>
              </div>
              <StakesSelector
                value={itemStakes.bloodPressure}
                onChange={(v) => setSingleStakes('bloodPressure', v)}
              />
            </div>

            {/* 4. Denyut Nadi */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                4. Denyut Nadi (Kali / menit)
              </label>
              <input
                type="number"
                min="30"
                max="220"
                required
                value={pulseBpm}
                onChange={(e) => setPulseBpm(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-1.5 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
              />
              <div className="mt-1.5 flex items-center justify-between rounded-md bg-stone-100 px-2 py-1 text-[11px] font-bold">
                <span className="text-stone-600">Status:</span>
                <span
                  className={
                    pulseEval.category === 'Normal' ? 'text-emerald-700' : 'text-amber-800'
                  }
                >
                  {pulseEval.category}
                </span>
              </div>
              <StakesSelector
                value={itemStakes.pulse}
                onChange={(v) => setSingleStakes('pulse', v)}
              />
            </div>

            {/* 5. Keadaan Umum */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">5. Keadaan Umum</label>
              <select
                value={generalCondition}
                onChange={(e) => {
                  const val = e.target.value;
                  setGeneralCondition(val);
                  setSingleStakes(
                    'generalCondition',
                    val === 'Sehat'
                      ? 1
                      : val === 'Sakit Ringan'
                      ? 2
                      : val === 'Sakit Sedang'
                      ? 3
                      : 4
                  );
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {GENERAL_CONDITION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.generalCondition}
                onChange={(v) => setSingleStakes('generalCondition', v)}
              />
            </div>

            {/* 6. Tingkat Kesadaran */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                6. Tingkat Kesadaran (Kualitatif)
              </label>
              <select
                value={consciousnessLevel}
                onChange={(e) => {
                  const val = e.target.value;
                  setConsciousnessLevel(val);
                  setSingleStakes('consciousness', val === 'Sadar (Compos Mentis)' ? 1 : 4);
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {CONSCIOUSNESS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.consciousness}
                onChange={(v) => setSingleStakes('consciousness', v)}
              />
            </div>

            {/* 7. Postur Tulang Belakang */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                7. Postur Tulang Belakang
              </label>
              <select
                value={spinePosture}
                onChange={(e) => {
                  const val = e.target.value;
                  setSpinePosture(val);
                  setSingleStakes(
                    'spinePosture',
                    val === 'Normal/Tegap' ? 1 : val === 'Membungkuk' ? 3 : 4
                  );
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {SPINE_POSTURE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.spinePosture}
                onChange={(v) => setSingleStakes('spinePosture', v)}
              />
            </div>

            {/* 8. Bentuk Tulang Kaki */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                8. Bentuk Tulang Kaki
              </label>
              <select
                value={legShape}
                onChange={(e) => {
                  const val = e.target.value;
                  setLegShape(val);
                  setSingleStakes('legShape', val === 'Normal Lurus' ? 1 : 3);
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {LEG_SHAPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.legShape}
                onChange={(v) => setSingleStakes('legShape', v)}
              />
            </div>

            {/* 9. Neurologis */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">9. Neurologis</label>
              <select
                value={neurological}
                onChange={(e) => {
                  const val = e.target.value;
                  setNeurological(val);
                  setSingleStakes('neurological', val === 'Normal' ? 1 : 3);
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {NEUROLOGICAL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.neurological}
                onChange={(v) => setSingleStakes('neurological', v)}
              />
            </div>

            {/* 11. Varises (CEAP) */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">11. Varises (CEAP)</label>
              <select
                value={varicoseCeap}
                onChange={(e) => {
                  const val = e.target.value;
                  setVaricoseCeap(val);
                  setSingleStakes(
                    'varicose',
                    val.startsWith('C0')
                      ? 1
                      : val.startsWith('C1')
                      ? 2
                      : val.startsWith('C2') || val.startsWith('C3')
                      ? 3
                      : 4
                  );
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {VARICOSE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.varicose}
                onChange={(v) => setSingleStakes('varicose', v)}
              />
            </div>

            {/* 12. Wasir & Hernia (Checkbox) */}
            <div className="rounded-xl border border-stone-200 p-3 md:col-span-2">
              <label className="mb-1.5 block font-bold text-stone-800">
                12. Wasir &amp; Hernia (Pilih yang sesuai)
              </label>
              <div className="flex flex-wrap gap-2">
                {HEMORRHOID_HERNIA_OPTIONS.map((opt) => {
                  const checked = hemorrhoidHernia.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                        checked
                          ? 'border-[#3B261D] bg-[#3B261D] text-white'
                          : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleHemorrhoidHernia(opt)}
                        className="h-3.5 w-3.5 accent-[#B87A68]"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              <StakesSelector
                value={itemStakes.hemorrhoidHernia}
                onChange={(v) => setSingleStakes('hemorrhoidHernia', v)}
              />
            </div>

            {/* 10. Kesehatan & Warna Kulit (Checkbox) */}
            <div className="rounded-xl border border-stone-200 p-3 md:col-span-2 lg:col-span-4">
              <label className="mb-1.5 block font-bold text-stone-800">
                10. Kesehatan &amp; Warna Kulit (Dapat pilih lebih dari satu)
              </label>
              <div className="flex flex-wrap gap-2">
                {[...SKIN_CONDITION_OPTIONS, ...SKIN_COLOR_OPTIONS].map((opt) => {
                  const checked = skinConditions.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                        checked
                          ? 'border-[#3B261D] bg-[#3B261D] text-white'
                          : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSkinOption(opt)}
                        className="h-3.5 w-3.5 accent-[#B87A68]"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              <StakesSelector
                value={itemStakes.skin}
                onChange={(v) => setSingleStakes('skin', v)}
              />
            </div>
          </div>
        </div>

        {/* BAGIAN II: MATA (OPHTHALMOLOGY) */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
            <Eye className="h-4 w-4 text-[#B87A68]" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3B261D]">
              II. Mata (Ophthalmology)
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3.5 text-xs md:grid-cols-3">
            {/* 1. Ketajaman Penglihatan */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                1. Ketajaman Penglihatan (Standar WHO/Snellen)
              </label>
              <select
                value={visualAcuity}
                onChange={(e) => {
                  const val = e.target.value;
                  setVisualAcuity(val);
                  setSingleStakes(
                    'visualAcuity',
                    val === 'Normal' ? 1 : val === 'Gangguan Sedang' ? 3 : 4
                  );
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {VISUAL_ACUITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.visualAcuity}
                onChange={(v) => setSingleStakes('visualAcuity', v)}
              />
            </div>

            {/* 2. Pola Warna (Ishihara Plate) */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                2. Pola Warna (Ishihara Plate)
              </label>
              <select
                value={colorVision}
                onChange={(e) => {
                  const val = e.target.value;
                  setColorVision(val);
                  setSingleStakes(
                    'colorVision',
                    val === 'Normal' ? 1 : val === 'Protan/Deutan Ringan' ? 3 : 4
                  );
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {COLOR_VISION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.colorVision}
                onChange={(v) => setSingleStakes('colorVision', v)}
              />
            </div>

            {/* 3. Kedudukan Bola Mata */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                3. Kedudukan Bola Mata
              </label>
              <select
                value={eyeAlignment}
                onChange={(e) => {
                  const val = e.target.value;
                  setEyeAlignment(val);
                  setSingleStakes('eyeAlignment', val === 'Sejajar' ? 1 : 3);
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {EYE_ALIGNMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.eyeAlignment}
                onChange={(v) => setSingleStakes('eyeAlignment', v)}
              />
            </div>
          </div>
        </div>

        {/* BAGIAN III: THT & GIGI */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
            <Activity className="h-4 w-4 text-[#B87A68]" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3B261D]">
              III. THT &amp; Gigi
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3.5 text-xs md:grid-cols-2 lg:grid-cols-3">
            {/* 1. Kebersihan Telinga */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                1. Kebersihan Telinga
              </label>
              <select
                value={earHygiene}
                onChange={(e) => {
                  const val = e.target.value;
                  setEarHygiene(val);
                  setSingleStakes('earHygiene', val === 'Bersih' ? 1 : 2);
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {EAR_HYGIENE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.earHygiene}
                onChange={(v) => setSingleStakes('earHygiene', v)}
              />
            </div>

            {/* 2. Fungsi Telinga (Standar WHO) */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                2. Fungsi Telinga (Standar WHO)
              </label>
              <select
                value={hearingFunction}
                onChange={(e) => {
                  const val = e.target.value;
                  setHearingFunction(val);
                  setSingleStakes(
                    'hearingFunction',
                    val === 'Normal' ? 1 : val === 'Tuli Ringan' ? 3 : 4
                  );
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {HEARING_FUNCTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.hearingFunction}
                onChange={(v) => setSingleStakes('hearingFunction', v)}
              />
            </div>

            {/* 3. Kebersihan Hidung */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">
                3. Kebersihan Hidung
              </label>
              <select
                value={noseHygiene}
                onChange={(e) => {
                  const val = e.target.value;
                  setNoseHygiene(val);
                  setSingleStakes('noseHygiene', val === 'Bersih' ? 1 : 2);
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {NOSE_HYGIENE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.noseHygiene}
                onChange={(v) => setSingleStakes('noseHygiene', v)}
              />
            </div>

            {/* 4. Fungsi Penciuman */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">4. Fungsi Penciuman</label>
              <select
                value={olfactoryFunction}
                onChange={(e) => {
                  const val = e.target.value;
                  setOlfactoryFunction(val);
                  setSingleStakes(
                    'olfactoryFunction',
                    val === 'Normosmia/Normal' ? 1 : val === 'Hiposmia/Samar' ? 2 : 3
                  );
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {OLFACTORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.olfactoryFunction}
                onChange={(v) => setSingleStakes('olfactoryFunction', v)}
              />
            </div>

            {/* 5. Kondisi Amandel */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">5. Kondisi Amandel</label>
              <select
                value={tonsilCondition}
                onChange={(e) => {
                  const val = e.target.value;
                  setTonsilCondition(val);
                  setSingleStakes('tonsilCondition', val === 'Normal' ? 1 : 2);
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {TONSIL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.tonsilCondition}
                onChange={(v) => setSingleStakes('tonsilCondition', v)}
              />
            </div>

            {/* 6. Warna Gigi */}
            <div className="rounded-xl border border-stone-200 p-3">
              <label className="mb-1 block font-bold text-stone-800">6. Warna Gigi</label>
              <select
                value={toothColor}
                onChange={(e) => {
                  const val = e.target.value;
                  setToothColor(val);
                  setSingleStakes(
                    'toothColor',
                    val === 'Putih Bersih' ? 1 : val === 'Agak Kuning' ? 2 : 3
                  );
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                {TOOTH_COLOR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <StakesSelector
                value={itemStakes.toothColor}
                onChange={(v) => setSingleStakes('toothColor', v)}
              />
            </div>

            {/* 7. Kesehatan, Kelengkapan & Susunan Gigi (Checkbox) */}
            <div className="rounded-xl border border-stone-200 p-3 md:col-span-2 lg:col-span-3">
              <label className="mb-1.5 block font-bold text-stone-800">
                7. Kesehatan, Kelengkapan &amp; Susunan Gigi (Dapat pilih lebih dari satu)
              </label>
              <div className="flex flex-wrap gap-2">
                {DENTAL_HEALTH_OPTIONS.map((opt) => {
                  const checked = dentalHealth.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                        checked
                          ? 'border-[#3B261D] bg-[#3B261D] text-white'
                          : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDentalHealth(opt)}
                        className="h-3.5 w-3.5 accent-[#B87A68]"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              <StakesSelector
                value={itemStakes.dentalHealth}
                onChange={(v) => setSingleStakes('dentalHealth', v)}
              />
            </div>
          </div>
        </div>

        {/* Catatan Tambahan Seputar Hasil Pemeriksaan Fisik */}
        <div className="space-y-1.5 text-xs">
          <label className="flex items-center gap-1.5 font-bold text-stone-800">
            <FileText className="h-4 w-4 text-[#B87A68]" />
            <span>Catatan Tambahan Seputar Hasil Pemeriksaan Fisik</span>
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Tuliskan catatan medis tambahan, lokasi bekas luka/operasi, riwayat kesehatan, atau rekomendasi tindak lanjut bila ada..."
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-stone-900 focus:border-[#B87A68] focus:outline-none"
          />
        </div>

        {/* Panel Kesimpulan Sistem Penilaian STAKES 1 - 4 */}
        <div className={`rounded-2xl border p-4 transition ${decision.cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${decision.pillClass}`}>
                  {decision.badgeText}
                </span>
                <span className="text-sm font-extrabold tracking-wide">
                  KEPUTUSAN: {decision.recommendation}
                </span>
              </div>
              <p className="text-xs opacity-90">{decision.description}</p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B261D] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#523629] disabled:opacity-50"
            >
              <ClipboardCheck className="h-4 w-4 text-[#E2A97E]" />
              <span>
                {saving
                  ? 'Menyimpan...'
                  : editingId
                  ? 'Simpan Perubahan Cek Fisik'
                  : 'Simpan Hasil Cek Fisik'}
              </span>
            </button>
          </div>

          {flaggedItems.length > 0 && (
            <div className="mt-3 border-t border-black/10 pt-2.5 text-xs">
              <span className="font-bold">Komponen dengan Catatan Toleransi / Gugur (STAKES 3–4): </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {flaggedItems.map((item) => (
                  <span
                    key={item.key}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      item.score === 4
                        ? 'bg-red-600 text-white'
                        : 'bg-amber-600 text-white'
                    }`}
                  >
                    {item.label} (STAKES {item.score})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </form>

      {/* Tabel Rekapitulasi Hasil Pemeriksaan Fisik */}
      <div className="rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#B87A68]" />
            <h3 className="text-sm font-extrabold text-[#3B261D]">
              Database Hasil Cek Fisik (Body Check)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={recFilter}
              onChange={(e) => setRecFilter(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="ALL">Semua Keputusan ({records.length})</option>
              <option value="DIREKOMENDASIKAN">DIREKOMENDASIKAN ({countRecommended})</option>
              <option value="DIPERTIMBANGKAN">DIPERTIMBANGKAN ({countConsidered})</option>
              <option value="TIDAK DIREKOMENDASIKAN">
                TIDAK DIREKOMENDASIKAN ({countRejected})
              </option>
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari NIP / Nama / Pemeriksa..."
                className="w-60 rounded-lg border border-stone-300 py-1.5 pl-8 pr-3 text-stone-900 focus:border-[#B87A68] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
            <thead className="bg-[#3B261D] uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">NIP</th>
                <th className="px-4 py-3">Nama Personel</th>
                <th className="px-4 py-3">TB / BB / IMT</th>
                <th className="px-4 py-3">Tensi &amp; Nadi</th>
                <th className="px-4 py-3">Skor &amp; Keputusan</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-stone-500">
                    Memuat data pemeriksaan fisik...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-stone-500">
                    Belum ada data pemeriksaan fisik yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const recStyle =
                    rec.recommendation === 'DIREKOMENDASIKAN'
                      ? 'bg-emerald-100 text-emerald-800'
                      : rec.recommendation === 'DIPERTIMBANGKAN'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-red-100 text-red-800';
                  return (
                    <tr key={rec.id} className="hover:bg-stone-50">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-bold">
                        <button
                          type="button"
                          onClick={() => handleOpenCandidateProfile(rec.candidate_id)}
                          title="Buka profil lengkap di Data Diri & Talent Pool"
                          className="text-[#9A6351] underline decoration-[#B87A68]/60 underline-offset-4 hover:text-[#3B261D]"
                        >
                          {rec.candidates?.nip || '-'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-stone-900">
                          {rec.candidates?.full_name || '-'}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          Tgl: {rec.exam_date}
                          {rec.examiner_name ? ` • Pemeriksa: ${rec.examiner_name}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-stone-800">
                          {rec.height_cm} cm / {rec.weight_kg} kg
                        </div>
                        <div className="text-[11px] text-stone-500">
                          IMT {rec.bmi_value} ({rec.bmi_category})
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-stone-800">
                          {rec.systolic_mmhg}/{rec.diastolic_mmhg} mmHg ({rec.bp_category})
                        </div>
                        <div className="text-[11px] text-stone-500">
                          Nadi: {rec.pulse_bpm}x/mnt ({rec.pulse_category})
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${recStyle}`}>
                          STAKES {rec.overall_stakes} • {rec.recommendation}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailModalRecord(rec)}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-semibold text-stone-700 hover:bg-stone-100"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Resume</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditRecord(rec)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#B87A68] bg-amber-50/70 px-2.5 py-1.5 font-semibold text-[#3B261D] hover:bg-[#3B261D] hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(rec.id)}
                            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-600 hover:text-white"
                            title="Hapus data pemeriksaan"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Resume Hasil Cek Fisik */}
      {detailModalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#3B261D]">
                  RESUME HASIL PEMERIKSAAN FISIK (BODY CHECK)
                </h3>
                <p className="text-xs text-stone-600">
                  {detailModalRecord.candidates?.nip} —{' '}
                  <strong>{detailModalRecord.candidates?.full_name}</strong> • Tanggal:{' '}
                  {detailModalRecord.exam_date}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#3B261D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#523629]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#E2A97E]" />
                  <span>Cetak</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailModalRecord(null)}
                  className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="space-y-1.5 rounded-xl border border-stone-200 p-3.5">
                <div className="font-extrabold text-[#3B261D]">
                  I. Antropometri, Tanda Vital &amp; Ortopedi
                </div>
                <div>
                  Tinggi / Berat: <strong>{detailModalRecord.height_cm} cm</strong> /{' '}
                  <strong>{detailModalRecord.weight_kg} kg</strong>
                </div>
                <div>
                  IMT Kemenkes: <strong>{detailModalRecord.bmi_value}</strong> (
                  {detailModalRecord.bmi_category})
                </div>
                <div>
                  Tekanan Darah:{' '}
                  <strong>
                    {detailModalRecord.systolic_mmhg}/{detailModalRecord.diastolic_mmhg} mmHg
                  </strong>{' '}
                  ({detailModalRecord.bp_category})
                </div>
                <div>
                  Denyut Nadi: <strong>{detailModalRecord.pulse_bpm}x/mnt</strong> (
                  {detailModalRecord.pulse_category})
                </div>
                <div>Keadaan Umum: {detailModalRecord.general_condition}</div>
                <div>Kesadaran: {detailModalRecord.consciousness_level}</div>
                <div>Postur Tulang Belakang: {detailModalRecord.spine_posture}</div>
                <div>Bentuk Tulang Kaki: {detailModalRecord.leg_shape}</div>
                <div>Neurologis: {detailModalRecord.neurological}</div>
                <div>
                  Kulit:{' '}
                  {Array.isArray(detailModalRecord.skin_conditions)
                    ? detailModalRecord.skin_conditions.join(', ')
                    : '-'}
                </div>
                <div>Varises (CEAP): {detailModalRecord.varicose_ceap}</div>
                <div>
                  Wasir &amp; Hernia:{' '}
                  {Array.isArray(detailModalRecord.hemorrhoid_hernia)
                    ? detailModalRecord.hemorrhoid_hernia.join(', ')
                    : '-'}
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5 rounded-xl border border-stone-200 p-3.5">
                  <div className="font-extrabold text-[#3B261D]">II. Mata (Ophthalmology)</div>
                  <div>Ketajaman Penglihatan: {detailModalRecord.visual_acuity}</div>
                  <div>Pola Warna (Ishihara): {detailModalRecord.color_vision}</div>
                  <div>Kedudukan Bola Mata: {detailModalRecord.eye_alignment}</div>
                </div>

                <div className="space-y-1.5 rounded-xl border border-stone-200 p-3.5">
                  <div className="font-extrabold text-[#3B261D]">III. THT &amp; Gigi</div>
                  <div>Kebersihan Telinga: {detailModalRecord.ear_hygiene}</div>
                  <div>Fungsi Telinga (WHO): {detailModalRecord.hearing_function}</div>
                  <div>Kebersihan Hidung: {detailModalRecord.nose_hygiene}</div>
                  <div>Fungsi Penciuman: {detailModalRecord.olfactory_function}</div>
                  <div>Kondisi Amandel: {detailModalRecord.tonsil_condition}</div>
                  <div>Warna Gigi: {detailModalRecord.tooth_color}</div>
                  <div>
                    Kesehatan &amp; Susunan Gigi:{' '}
                    {Array.isArray(detailModalRecord.dental_health)
                      ? detailModalRecord.dental_health.join(', ')
                      : '-'}
                  </div>
                </div>
              </div>
            </div>

            {detailModalRecord.notes && (
              <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
                <strong>Catatan Tambahan:</strong> {detailModalRecord.notes}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between rounded-xl bg-[#3B261D] px-4 py-3 text-xs text-white">
              <span>
                Skor Akhir: <strong>STAKES {detailModalRecord.overall_stakes}</strong>
              </span>
              <span className="font-extrabold text-[#E2A97E]">
                KEPUTUSAN: {detailModalRecord.recommendation}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
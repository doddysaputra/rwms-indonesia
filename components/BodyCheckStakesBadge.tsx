'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Stethoscope } from 'lucide-react';

export interface BodyCheckSummaryRecord {
  id: string;
  candidate_id: string;
  exam_date: string;
  height_cm: number | null;
  weight_kg: number | null;
  bmi_value: number | null;
  bmi_category: string | null;
  systolic_mmhg: number | null;
  diastolic_mmhg: number | null;
  bp_category: string | null;
  pulse_bpm: number | null;
  pulse_category: string | null;
  overall_stakes: number;
  recommendation: string;
  notes: string | null;
  candidates?: {
    id?: string | null;
    nip?: string | null;
    nik?: string | null;
    full_name?: string | null;
  } | null;
}

export interface BodyCheckStakesBadgeProps {
  candidateId?: string | null;
  nip?: string | null;
  nik?: string | null;
  fullName?: string | null;
  detailed?: boolean;
  onNavigate?: (tabKey: string, recordId?: string) => void;
}

let cachedRecords: BodyCheckSummaryRecord[] | null = null;
let cachedAtMs = 0;
let inflightPromise: Promise<BodyCheckSummaryRecord[]> | null = null;
const CACHE_TTL_MS = 3000;

export function invalidateBodyCheckBadgeCache(): void {
  cachedRecords = null;
  cachedAtMs = 0;
}

if (typeof window !== 'undefined') {
  const win = window as unknown as { __rwmsBodyCheckBadgeListenerAttached?: boolean };
  if (!win.__rwmsBodyCheckBadgeListenerAttached) {
    win.__rwmsBodyCheckBadgeListenerAttached = true;
    window.addEventListener('rwms:body-check-updated', () => {
      invalidateBodyCheckBadgeCache();
    });
  }
}

async function loadBodyCheckSummaries(forceRefresh = false): Promise<BodyCheckSummaryRecord[]> {
  const isFresh = cachedRecords !== null && Date.now() - cachedAtMs < CACHE_TTL_MS;
  if (isFresh && !forceRefresh) {
    return cachedRecords!;
  }
  if (inflightPromise && !forceRefresh) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('body_check_records')
        .select(
          'id, candidate_id, exam_date, height_cm, weight_kg, bmi_value, bmi_category, systolic_mmhg, diastolic_mmhg, bp_category, pulse_bpm, pulse_category, overall_stakes, recommendation, notes, candidates(id, nip, nik, full_name)'
        )
        .order('exam_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error || !data) {
        return cachedRecords ?? [];
      }

      cachedRecords = data as unknown as BodyCheckSummaryRecord[];
      cachedAtMs = Date.now();
      return cachedRecords;
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

function normalizeDigits(val?: string | null): string {
  return String(val || '').replace(/\D/g, '');
}

function normalizeName(val?: string | null): string {
  return String(val || '').trim().toLowerCase();
}

export default function BodyCheckStakesBadge({
  candidateId,
  nip,
  nik,
  fullName,
  detailed = false,
  onNavigate,
}: BodyCheckStakesBadgeProps) {
  const [records, setRecords] = useState<BodyCheckSummaryRecord[]>(cachedRecords ?? []);
  const [loaded, setLoaded] = useState<boolean>(cachedRecords !== null);

  useEffect(() => {
    let active = true;

    const sync = async (force = false) => {
      const list = await loadBodyCheckSummaries(force);
      if (active) {
        setRecords(list);
        setLoaded(true);
      }
    };

    sync(false);

    const handleUpdated = () => {
      sync(true);
    };
    window.addEventListener('rwms:body-check-updated', handleUpdated);
    return () => {
      active = false;
      window.removeEventListener('rwms:body-check-updated', handleUpdated);
    };
  }, []);

  const matchedRecord = React.useMemo(() => {
    if (!records.length) return null;

    const cleanCandId = String(candidateId || '').trim();
    if (cleanCandId) {
      const byId = records.find((r) => r.candidate_id === cleanCandId);
      if (byId) return byId;
    }

    const cleanNip = String(nip || '').trim().toUpperCase();
    if (cleanNip.length >= 4) {
      const byNip = records.find(
        (r) => String(r.candidates?.nip || '').trim().toUpperCase() === cleanNip
      );
      if (byNip) return byNip;
    }

    const cleanNik = normalizeDigits(nik);
    if (cleanNik.length >= 8) {
      const byNik = records.find(
        (r) => normalizeDigits(r.candidates?.nik) === cleanNik
      );
      if (byNik) return byNik;
    }

    const cleanName = normalizeName(fullName);
    if (cleanName.length >= 3) {
      const byName = records.find(
        (r) => normalizeName(r.candidates?.full_name) === cleanName
      );
      if (byName) return byName;
    }

    return null;
  }, [records, candidateId, nip, nik, fullName]);

  const handleOpenBodyCheck = (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetCandId = String(
      matchedRecord?.candidate_id || candidateId || ''
    ).trim();

    if (typeof window !== 'undefined') {
      if (targetCandId) {
        window.sessionStorage.setItem('rwms_body_check_candidate_id', targetCandId);
      }
      window.dispatchEvent(
        new CustomEvent('rwms:navigate', {
          detail: { tab: 'body-check', recordId: targetCandId || undefined },
        })
      );
    }

    if (typeof onNavigate === 'function') {
      onNavigate('body-check', targetCandId || undefined);
    }
  };

  if (!loaded) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-400">
        <Stethoscope className="h-2.5 w-2.5" />
        <span>Cek Fisik...</span>
      </span>
    );
  }

  if (!matchedRecord) {
    if (detailed) {
      return (
        <div className="my-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs text-stone-700">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-stone-500" />
            <div>
              <div className="font-bold text-[#3B261D]">
                Ringkasan Cek Fisik (Body Check): Belum Diperiksa
              </div>
              <div className="text-[11px] text-stone-500">
                Belum terdapat data pemeriksaan antropometri, tanda vital, mata, THT &amp; gigi.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleOpenBodyCheck}
            className="rounded-lg bg-[#3B261D] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#523629]"
          >
            Input Cek Fisik
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={handleOpenBodyCheck}
        title="Belum ada data Cek Fisik — klik untuk input pemeriksaan fisik"
        className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-semibold text-stone-500 transition hover:border-[#B87A68] hover:bg-amber-50/70 hover:text-[#3B261D]"
      >
        <Stethoscope className="h-2.5 w-2.5 text-stone-400" />
        <span>Belum Cek Fisik</span>
      </button>
    );
  }

  const stakes = Number(matchedRecord.overall_stakes || 1);
  const badgeStyle =
    stakes <= 2
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
      : stakes === 3
      ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
      : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100';

  const summaryTooltip = `Cek Fisik (${matchedRecord.exam_date}) • STAKES ${stakes} (${matchedRecord.recommendation}) • IMT: ${matchedRecord.bmi_value ?? '-'} (${matchedRecord.bmi_category ?? '-'}) • TD: ${matchedRecord.systolic_mmhg ?? '-'}/${matchedRecord.diastolic_mmhg ?? '-'} mmHg`;

  if (detailed) {
    return (
      <div className={`my-3 rounded-xl border p-3.5 text-xs ${badgeStyle}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-extrabold">
            <Stethoscope className="h-4 w-4 shrink-0" />
            <span>
              Hasil Cek Fisik (Body Check): STAKES {stakes} — {matchedRecord.recommendation}
            </span>
          </div>
          <button
            type="button"
            onClick={handleOpenBodyCheck}
            className="rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-bold text-[#3B261D] shadow-sm transition hover:bg-white"
          >
            Buka Modul Cek Fisik
          </button>
        </div>

        <div className="mt-2 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-3">
          <div className="rounded-lg bg-white/70 px-2.5 py-1.5">
            <span className="text-stone-500">Tgl Periksa: </span>
            <strong>{matchedRecord.exam_date}</strong>
          </div>
          <div className="rounded-lg bg-white/70 px-2.5 py-1.5">
            <span className="text-stone-500">TB / BB &amp; IMT: </span>
            <strong>
              {matchedRecord.height_cm ?? '-'} cm / {matchedRecord.weight_kg ?? '-'} kg
            </strong>{' '}
            ({matchedRecord.bmi_value ?? '-'} • {matchedRecord.bmi_category ?? '-'})
          </div>
          <div className="rounded-lg bg-white/70 px-2.5 py-1.5">
            <span className="text-stone-500">Tensi &amp; Nadi: </span>
            <strong>
              {matchedRecord.systolic_mmhg ?? '-'}/{matchedRecord.diastolic_mmhg ?? '-'} mmHg
            </strong>{' '}
            ({matchedRecord.bp_category ?? '-'}) • {matchedRecord.pulse_bpm ?? '-'}x/mnt
          </div>
        </div>

        {matchedRecord.notes && (
          <div className="mt-2 rounded-lg bg-white/60 px-2.5 py-1.5 text-[11px] italic">
            <strong>Catatan Pemeriksa:</strong> {matchedRecord.notes}
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleOpenBodyCheck}
      title={summaryTooltip}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold transition ${badgeStyle}`}
    >
      <Stethoscope className="h-2.5 w-2.5 shrink-0" />
      <span>
        STAKES {stakes} • {matchedRecord.recommendation}
      </span>
    </button>
  );
}
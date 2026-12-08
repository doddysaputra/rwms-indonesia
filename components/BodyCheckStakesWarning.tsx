'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';

export interface BodyCheckWarningRecord {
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

type BodyCheckRecordMap = Record<string, BodyCheckWarningRecord>;

let latestByCandidateCache: BodyCheckRecordMap = {};
let cacheInitialized = false;
let warnCachedAtMs = 0;
let fetchInflight: Promise<BodyCheckRecordMap> | null = null;
const WARN_CACHE_TTL_MS = 3000;

export function invalidateBodyCheckWarningCache(): void {
  latestByCandidateCache = {};
  cacheInitialized = false;
  warnCachedAtMs = 0;
}

export function getLatestBodyCheckForCandidate(
  candidateId?: string | null
): BodyCheckWarningRecord | undefined {
  const clean = String(candidateId || '').trim();
  if (!clean) return undefined;
  return latestByCandidateCache[clean];
}

if (typeof window !== 'undefined') {
  const win = window as unknown as { __rwmsBodyCheckWarnListenerAttached?: boolean };
  if (!win.__rwmsBodyCheckWarnListenerAttached) {
    win.__rwmsBodyCheckWarnListenerAttached = true;
    window.addEventListener('rwms:body-check-updated', () => {
      invalidateBodyCheckWarningCache();
    });
  }
}

async function fetchLatestBodyCheckMap(
  force = false
): Promise<BodyCheckRecordMap> {
  const isFresh = cacheInitialized && Date.now() - warnCachedAtMs < WARN_CACHE_TTL_MS;
  if (isFresh && !force) {
    return latestByCandidateCache;
  }
  if (fetchInflight && !force) {
    return fetchInflight;
  }

  fetchInflight = (async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('body_check_records')
        .select(
          'id, candidate_id, exam_date, height_cm, weight_kg, bmi_value, bmi_category, systolic_mmhg, diastolic_mmhg, bp_category, overall_stakes, recommendation, notes, candidates(id, nip, nik, full_name)'
        )
        .order('exam_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const nextMap: BodyCheckRecordMap = {};
        for (const row of data as unknown as BodyCheckWarningRecord[]) {
          if (row.candidate_id && !nextMap[row.candidate_id]) {
            nextMap[row.candidate_id] = row;
          }
        }
        latestByCandidateCache = nextMap;
        cacheInitialized = true;
        warnCachedAtMs = Date.now();
      }
      return latestByCandidateCache;
    } finally {
      fetchInflight = null;
    }
  })();

  return fetchInflight;
}

export function confirmStakesAction(
  candidateIds: Array<string | null | undefined>,
  actionLabel: string
): boolean {
  if (typeof window === 'undefined') return true;

  const uniqueIds = Array.from(
    new Set(
      candidateIds
        .map((id) => String(id || '').trim())
        .filter((id) => id.length > 0)
    )
  );
  if (uniqueIds.length === 0) return true;

  const stakes4List: BodyCheckWarningRecord[] = [];
  const stakes3List: BodyCheckWarningRecord[] = [];

  for (const id of uniqueIds) {
    const rec = latestByCandidateCache[id];
    if (!rec) continue;
    if (Number(rec.overall_stakes) === 4) {
      stakes4List.push(rec);
    } else if (Number(rec.overall_stakes) === 3) {
      stakes3List.push(rec);
    }
  }

  if (stakes4List.length > 0) {
    const names = stakes4List
      .map(
        (r) =>
          `- ${r.candidates?.nip || '-'} (${r.candidates?.full_name || 'Kandidat'}) [STAKES 4]`
      )
      .join('\n');
    return window.confirm(
      `PERINGATAN KERAS — STAKES 4 (TIDAK DIREKOMENDASIKAN):\n${names}\n\nHasil Cek Fisik menyatakan kandidat di atas memiliki kelainan berat / tidak memenuhi syarat.\nTetap lanjutkan proses ${actionLabel} atas persetujuan khusus manajemen?`
    );
  }

  if (stakes3List.length > 0) {
    const names = stakes3List
      .map(
        (r) =>
          `- ${r.candidates?.nip || '-'} (${r.candidates?.full_name || 'Kandidat'}) [STAKES 3]`
      )
      .join('\n');
    return window.confirm(
      `PERHATIAN — STAKES 3 (DIPERTIMBANGKAN):\n${names}\n\nHasil Cek Fisik kandidat berada pada batas toleransi (STAKES 3) dan memerlukan pertimbangan kebijakan/kuota.\nLanjutkan proses ${actionLabel}?`
    );
  }

  return true;
}

interface BodyCheckStakesWarningProps {
  candidateIds: Array<string | null | undefined>;
  contextLabel?: string;
}

export default function BodyCheckStakesWarning({
  candidateIds,
  contextLabel = 'penempatan',
}: BodyCheckStakesWarningProps) {
  const [recordMap, setRecordMap] = useState<BodyCheckRecordMap>(
    () => ({ ...latestByCandidateCache })
  );
  const [ready, setReady] = useState<boolean>(cacheInitialized);

  useEffect(() => {
    let active = true;

    const load = async (force = false) => {
      const map = await fetchLatestBodyCheckMap(force);
      if (active) {
        setRecordMap({ ...map });
        setReady(true);
      }
    };

    load(false);

    const onUpdated = () => load(true);
    window.addEventListener('rwms:body-check-updated', onUpdated);
    return () => {
      active = false;
      window.removeEventListener('rwms:body-check-updated', onUpdated);
    };
  }, []);

  const uniqueIds = useMemo(() => {
    return Array.from(
      new Set(
        candidateIds
          .map((id) => String(id || '').trim())
          .filter((id) => id.length > 0)
      )
    );
  }, [candidateIds]);

  if (!ready || uniqueIds.length === 0) {
    return null;
  }

  const stakes4Records: BodyCheckWarningRecord[] = [];
  const stakes3Records: BodyCheckWarningRecord[] = [];
  const stakes12Count = uniqueIds.filter((id) => {
    const r = recordMap[id];
    return r && Number(r.overall_stakes) <= 2;
  }).length;
  const uncheckedCount = uniqueIds.filter((id) => !recordMap[id]).length;

  for (const id of uniqueIds) {
    const rec = recordMap[id];
    if (!rec) continue;
    if (Number(rec.overall_stakes) === 4) {
      stakes4Records.push(rec);
    } else if (Number(rec.overall_stakes) === 3) {
      stakes3Records.push(rec);
    }
  }

  const openBodyCheck = (candId: string) => {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem('rwms_body_check_candidate_id', candId);
    window.dispatchEvent(
      new CustomEvent('rwms:navigate', {
        detail: { tab: 'body-check', recordId: candId },
      })
    );
  };

  if (
    stakes4Records.length === 0 &&
    stakes3Records.length === 0 &&
    uncheckedCount === 0 &&
    stakes12Count > 0
  ) {
    return (
      <div className="my-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs text-emerald-900">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          Hasil Cek Fisik terverifikasi: <strong>{stakes12Count} kandidat</strong> berstatus{' '}
          <strong>STAKES 1–2 (DIREKOMENDASIKAN)</strong> untuk {contextLabel}.
        </span>
      </div>
    );
  }

  return (
    <div className="my-2.5 space-y-2 text-xs">
      {stakes4Records.map((rec) => (
        <div
          key={rec.id}
          className="rounded-xl border-2 border-red-400 bg-red-50 p-3.5 text-red-950 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold text-red-800">
              <AlertOctagon className="h-4 w-4 shrink-0 text-red-600" />
              <span>
                PERINGATAN STAKES 4 — TIDAK DIREKOMENDASIKAN ({rec.candidates?.nip || '-'}{' '}
                — {rec.candidates?.full_name || 'Kandidat'})
              </span>
            </div>
            <button
              type="button"
              onClick={() => openBodyCheck(rec.candidate_id)}
              className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-800"
            >
              <Stethoscope className="h-3 w-3" />
              <span>Cek Detail Fisik</span>
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-red-900">
            Pemeriksaan <strong>{rec.exam_date}</strong> mencatat kelainan berat / tidak
            memenuhi syarat (IMT: {rec.bmi_value ?? '-'} [{rec.bmi_category ?? '-'}], TD:{' '}
            {rec.systolic_mmhg ?? '-'}/{rec.diastolic_mmhg ?? '-'} mmHg [
            {rec.bp_category ?? '-'}]).
            {rec.notes ? ` Catatan pemeriksa: "${rec.notes}".` : ''}
          </p>
        </div>
      ))}

      {stakes3Records.map((rec) => (
        <div
          key={rec.id}
          className="rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5 text-amber-950 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                PERHATIAN STAKES 3 — DIPERTIMBANGKAN ({rec.candidates?.nip || '-'} —{' '}
                {rec.candidates?.full_name || 'Kandidat'})
              </span>
            </div>
            <button
              type="button"
              onClick={() => openBodyCheck(rec.candidate_id)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-800"
            >
              <Stethoscope className="h-3 w-3" />
              <span>Cek Detail Fisik</span>
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-amber-900">
            Pemeriksaan <strong>{rec.exam_date}</strong> berada pada batas toleransi
            (IMT: {rec.bmi_value ?? '-'} [{rec.bmi_category ?? '-'}], TD:{' '}
            {rec.systolic_mmhg ?? '-'}/{rec.diastolic_mmhg ?? '-'} mmHg [
            {rec.bp_category ?? '-'}]). Penempatan memerlukan pertimbangan kebijakan/kuota.
            {rec.notes ? ` Catatan pemeriksa: "${rec.notes}".` : ''}
          </p>
        </div>
      ))}

      {uncheckedCount > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-[11px] text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Stethoscope className="h-3.5 w-3.5 text-stone-500" />
            <span>
              <strong>{uncheckedCount} kandidat</strong> terpilih belum memiliki riwayat
              pemeriksaan <strong>Cek Fisik (Body Check)</strong>.
            </span>
          </span>
          <button
            type="button"
            onClick={() => openBodyCheck(uniqueIds.find((id) => !recordMap[id]) || '')}
            className="font-bold text-[#9A6351] underline hover:text-[#3B261D]"
          >
            Input Cek Fisik
          </button>
        </div>
      )}
    </div>
  );
}

export function BodyCheckTableNote({
  candidateId,
  nip,
  nik,
  fullName,
}: {
  candidateId?: string | null;
  nip?: string | null;
  nik?: string | null;
  fullName?: string | null;
}) {
  const [recordMap, setRecordMap] = useState<BodyCheckRecordMap>(
    () => ({ ...latestByCandidateCache })
  );
  const [ready, setReady] = useState<boolean>(cacheInitialized);

  useEffect(() => {
    let active = true;
    const load = async (force = false) => {
      const map = await fetchLatestBodyCheckMap(force);
      if (active) {
        setRecordMap({ ...map });
        setReady(true);
      }
    };
    load(false);
    const onUpdated = () => load(true);
    window.addEventListener('rwms:body-check-updated', onUpdated);
    return () => {
      active = false;
      window.removeEventListener('rwms:body-check-updated', onUpdated);
    };
  }, []);

  if (!ready) return null;

  const cleanId = String(candidateId || '').trim();
  let rec: BodyCheckWarningRecord | undefined = cleanId
    ? recordMap[cleanId]
    : undefined;

  if (!rec && nip) {
    const cleanNip = String(nip).trim().toUpperCase();
    if (cleanNip.length >= 4) {
      rec = Object.values(recordMap).find(
        (r) => String(r.candidates?.nip || '').trim().toUpperCase() === cleanNip
      );
    }
  }

  if (!rec && nik) {
    const digits = String(nik).replace(/\D/g, '');
    if (digits.length >= 8) {
      rec = Object.values(recordMap).find(
        (r) => String(r.candidates?.nik || '').replace(/\D/g, '') === digits
      );
    }
  }

  if (!rec && fullName) {
    const cleanName = String(fullName).trim().toLowerCase();
    if (cleanName.length >= 3) {
      rec = Object.values(recordMap).find(
        (r) =>
          String(r.candidates?.full_name || '')
            .trim()
            .toLowerCase() === cleanName
      );
    }
  }

  if (!rec || Number(rec.overall_stakes) < 3) {
    return null;
  }

  const isStakes4 = Number(rec.overall_stakes) >= 4;
  const rawNotes = String(rec.notes || '');
  const waiverMatch = rawNotes.match(/\[WAIVER K3:[^\]]+\]/i);
  const waiverText = waiverMatch ? waiverMatch[0].replace(/^\[|\]$/g, '') : null;
  const cleanExaminerNotes = rawNotes.replace(/\|?\s*\[WAIVER K3:[^\]]+\]/gi, '').trim();

  const handleOpenBodyCheck = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem('rwms_body_check_candidate_id', rec!.candidate_id);
    window.dispatchEvent(
      new CustomEvent('rwms:navigate', {
        detail: { tab: 'body-check', recordId: rec!.candidate_id },
      })
    );
  };

  return (
    <button
      type="button"
      onClick={handleOpenBodyCheck}
      title="Klik untuk membuka detail pemeriksaan fisik di modul Cek Fisik"
      className={`mt-1.5 flex w-full max-w-xs flex-col items-start rounded-lg border px-2.5 py-1.5 text-left text-[11px] leading-snug transition ${
        isStakes4
          ? 'border-red-300 bg-red-50 text-red-900 hover:bg-red-100'
          : 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
      }`}
    >
      <span className="inline-flex items-center gap-1 font-extrabold">
        {isStakes4 ? (
          <AlertOctagon className="h-3 w-3 shrink-0 text-red-600" />
        ) : (
          <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
        )}
        <span>
          {isStakes4
            ? 'PERINGATAN STAKES 4 — Tidak Direkomendasikan'
            : 'PERHATIAN STAKES 3 — Dipertimbangkan'}
        </span>
      </span>
      <span className="mt-0.5 text-[10px] opacity-90">
        Cek Fisik {rec.exam_date}
        {cleanExaminerNotes
          ? `: "${cleanExaminerNotes}"`
          : ` (${rec.bmi_category || '-'}, TD ${rec.systolic_mmhg ?? '-'}/${rec.diastolic_mmhg ?? '-'})`}
      </span>
      {waiverText && (
        <span className="mt-1 inline-flex items-start gap-1 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900">
          <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
          <span>{waiverText}</span>
        </span>
      )}
    </button>
  );
}
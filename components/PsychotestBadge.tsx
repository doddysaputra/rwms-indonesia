'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { BrainCircuit } from 'lucide-react';

export interface PsychotestSummaryItem {
  id: string;
  candidate_id: string | null;
  candidate_nik: string | null;
  candidate_email: string | null;
  candidate_name: string | null;
  status: string | null;
  recommendation: string | null;
  total_score: number | null;
  tab_leave_count: number | null;
}

interface PsychotestBadgeProps {
  candidateId?: string | null;
  nik?: string | null;
  email?: string | null;
  fullName?: string | null;
}

let cachedPsychoList: PsychotestSummaryItem[] | null = null;
let cachedPsychoAt = 0;
let inflightPsycho: Promise<PsychotestSummaryItem[]> | null = null;

async function fetchPsychotestSummaries(
  force = false
): Promise<PsychotestSummaryItem[]> {
  if (cachedPsychoList && !force && Date.now() - cachedPsychoAt < 4000) {
    return cachedPsychoList;
  }
  if (inflightPsycho && !force) return inflightPsycho;

  inflightPsycho = (async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('psychotest_assessments')
        .select(
          'id, candidate_id, candidate_nik, candidate_email, candidate_name, status, recommendation, total_score, tab_leave_count'
        )
        .in('status', ['COMPLETED', 'DISQUALIFIED'])
        .order('completed_at', { ascending: false });

      if (error || !data) return cachedPsychoList ?? [];
      cachedPsychoList = data as PsychotestSummaryItem[];
      cachedPsychoAt = Date.now();
      return cachedPsychoList;
    } finally {
      inflightPsycho = null;
    }
  })();

  return inflightPsycho;
}

export default function PsychotestBadge({
  candidateId,
  nik,
  email,
  fullName,
}: PsychotestBadgeProps) {
  const [items, setItems] = useState<PsychotestSummaryItem[]>(
    cachedPsychoList ?? []
  );
  const [loaded, setLoaded] = useState<boolean>(cachedPsychoList !== null);

  useEffect(() => {
    let active = true;
    const sync = async (force = false) => {
      const list = await fetchPsychotestSummaries(force);
      if (active) {
        setItems(list);
        setLoaded(true);
      }
    };
    sync(false);

    const onUpdated = () => sync(true);
    window.addEventListener('rwms:psychotest-updated', onUpdated);
    return () => {
      active = false;
      window.removeEventListener('rwms:psychotest-updated', onUpdated);
    };
  }, []);

  const matched = React.useMemo(() => {
    if (!items.length) return null;
    const cid = String(candidateId || '').trim();
    if (cid) {
      const found = items.find((i) => String(i.candidate_id || '') === cid);
      if (found) return found;
    }
    const cleanNik = String(nik || '').replace(/\D/g, '');
    if (cleanNik.length >= 8) {
      const found = items.find(
        (i) => String(i.candidate_nik || '').replace(/\D/g, '') === cleanNik
      );
      if (found) return found;
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (cleanEmail) {
      const found = items.find(
        (i) => String(i.candidate_email || '').trim().toLowerCase() === cleanEmail
      );
      if (found) return found;
    }
    const cleanName = String(fullName || '').trim().toLowerCase();
    if (cleanName.length >= 3) {
      const found = items.find(
        (i) => String(i.candidate_name || '').trim().toLowerCase() === cleanName
      );
      if (found) return found;
    }
    return null;
  }, [items, candidateId, nik, email, fullName]);

  if (!loaded || !matched) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-semibold text-stone-500">
        <BrainCircuit className="h-2.5 w-2.5 text-stone-400" />
        <span>Belum Psikotes</span>
      </span>
    );
  }

  const isDisq =
    String(matched.status || '').toUpperCase() === 'DISQUALIFIED' ||
    Number(matched.tab_leave_count || 0) >= 2;
  const rec = String(matched.recommendation || '').toUpperCase();
  const scoreTxt =
    matched.total_score != null ? ` (${Number(matched.total_score).toFixed(0)})` : '';

  const styleCls = isDisq
    ? 'border-red-300 bg-red-50 text-red-800'
    : rec === 'DIREKOMENDASIKAN'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
    : rec === 'DIPERTIMBANGKAN'
    ? 'border-amber-200 bg-amber-50 text-amber-900'
    : 'border-red-200 bg-red-50 text-red-800';

  const label = isDisq
    ? 'Psikotes: Gugur Integritas'
    : rec === 'DIREKOMENDASIKAN'
    ? `Psikotes: Direkomendasikan${scoreTxt}`
    : rec === 'DIPERTIMBANGKAN'
    ? `Psikotes: Dipertimbangkan${scoreTxt}`
    : `Psikotes: Tidak Direkomendasikan${scoreTxt}`;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${styleCls}`}
    >
      <BrainCircuit className="h-2.5 w-2.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
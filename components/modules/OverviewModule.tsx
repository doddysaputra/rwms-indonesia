'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  FileSignature,
  Filter,
  RefreshCw,
  Stethoscope,
  Users,
} from 'lucide-react';

interface OverviewProps {
  onNavigate: (tab: any, recordId?: string) => void;
  userRole?: string;
  userBranchId?: string | null;
}

interface BranchMetric {
  id: string;
  code: string;
  name: string;
  minQuota: number;
  idealQuota: number;
  readyCount: number;
  reservedCount: number;
  deployedCount: number;
  openJoCount: number;
}

function hasCandidateStock(b: BranchMetric): boolean {
  return b.readyCount + b.reservedCount + b.deployedCount > 0;
}

export default function OverviewModule({
  onNavigate,
  userBranchId = null,
}: OverviewProps) {
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [branchFilter, setBranchFilter] = useState<'ALL' | 'LOW' | 'STOCK'>('ALL');
  const [hoveredBranchId, setHoveredBranchId] = useState<string | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const [stats, setStats] = useState({
    applicantsPending: 0,
    candidatesReady: 0,
    candidatesReserved: 0,
    candidatesDeployed: 0,
    openJobOrders: 0,
    activePkwt: 0,
    stakesRecommended: 0,
    stakesConsidered: 0,
    stakesRejected: 0,
    stakesTotalChecked: 0,
  });

  const [branches, setBranches] = useState<BranchMetric[]>([]);

  const fetchSummary = async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [appRes, candRes, joRes, pkwtRes, branchRes, bodyCheckRes] = await Promise.all([
        supabase.from('applicants').select('id, branch_id, screening_status'),
        supabase.from('candidates').select('id, branch_id, status, readiness_status'),
        supabase.from('job_orders').select('id, branch_id, status'),
        supabase.from('pkwt_contracts').select('id, branch_id, status'),
        supabase
          .from('branches')
          .select('id, code, name, min_pool_quota, ideal_pool_quota')
          .eq('is_active', true)
          .order('code', { ascending: true }),
        supabase
          .from('body_check_records')
          .select('id, candidate_id, branch_id, overall_stakes, recommendation, exam_date, created_at')
          .order('exam_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      const rawApps = userBranchId
        ? (appRes.data ?? []).filter((a: any) => a.branch_id === userBranchId)
        : (appRes.data ?? []);

      const rawCands = userBranchId
        ? (candRes.data ?? []).filter((c: any) => c.branch_id === userBranchId)
        : (candRes.data ?? []);

      const rawJos = userBranchId
        ? (joRes.data ?? []).filter((j: any) => j.branch_id === userBranchId)
        : (joRes.data ?? []);

      const rawPkwts = userBranchId
        ? (pkwtRes.data ?? []).filter((p: any) => p.branch_id === userBranchId)
        : (pkwtRes.data ?? []);

      const rawBodyChecks = userBranchId
        ? (bodyCheckRes.data ?? []).filter((bc: any) => bc.branch_id === userBranchId)
        : (bodyCheckRes.data ?? []);

      // Ambil hasil pemeriksaan Cek Fisik terbaru per kandidat
      const latestCheckByCandidate = new Map<string, any>();
      for (const rec of rawBodyChecks) {
        const cid = String(rec.candidate_id || '').trim();
        if (cid && !latestCheckByCandidate.has(cid)) {
          latestCheckByCandidate.set(cid, rec);
        }
      }

      let stakesRecommended = 0;
      let stakesConsidered = 0;
      let stakesRejected = 0;

      latestCheckByCandidate.forEach((rec) => {
        const score = Number(rec.overall_stakes || 1);
        if (score <= 2) {
          stakesRecommended += 1;
        } else if (score === 3) {
          stakesConsidered += 1;
        } else {
          stakesRejected += 1;
        }
      });

      const pendingApps = rawApps.filter((a: any) =>
        ['SUBMITTED', 'DOCUMENT_VERIFIED', 'SAMAPTA_SCHEDULED', 'PENDING'].includes(
          String(a.screening_status || 'SUBMITTED').toUpperCase()
        )
      ).length;

      const normalizedCands = rawCands.map((c: any) => ({
        ...c,
        readiness: String(c.readiness_status || 'READY').toUpperCase(),
      }));

      const activeJosList = rawJos.filter((j: any) =>
        ['OPEN', 'IN_PROGRESS', 'PARTIAL_RESERVED'].includes(
          String(j.status || 'OPEN').toUpperCase()
        )
      );

      const validPkwtCount = rawPkwts.filter(
        (p: any) =>
          !['TERMINATED', 'CANCELLED', 'EXPIRED'].includes(
            String(p.status || 'ACTIVE').toUpperCase()
          )
      ).length;

      setStats({
        applicantsPending: pendingApps,
        candidatesReady: normalizedCands.filter((c: any) => c.readiness === 'READY').length,
        candidatesReserved: normalizedCands.filter((c: any) => c.readiness === 'RESERVED').length,
        candidatesDeployed: normalizedCands.filter((c: any) => c.readiness === 'DEPLOYED').length,
        openJobOrders: activeJosList.length,
        activePkwt: validPkwtCount,
        stakesRecommended,
        stakesConsidered,
        stakesRejected,
        stakesTotalChecked: latestCheckByCandidate.size,
      });

      const scopedBranches = userBranchId
        ? (branchRes.data ?? []).filter((b: any) => b.id === userBranchId)
        : (branchRes.data ?? []);

      const metrics: BranchMetric[] = scopedBranches.map((b: any) => {
        const minQuota = Number(b.min_pool_quota ?? 10);
        const idealQuota = Number(b.ideal_pool_quota ?? 15);
        const bCands = normalizedCands.filter((c: any) => c.branch_id === b.id);
        const bJos = activeJosList.filter((j: any) => j.branch_id === b.id);

        return {
          id: b.id,
          code: b.code || '-',
          name: b.name || 'Cabang',
          minQuota,
          idealQuota,
          readyCount: bCands.filter((c: any) => c.readiness === 'READY').length,
          reservedCount: bCands.filter((c: any) => c.readiness === 'RESERVED').length,
          deployedCount: bCands.filter((c: any) => c.readiness === 'DEPLOYED').length,
          openJoCount: bJos.length,
        };
      });

      setBranches(metrics);
      const firstStockBranch = metrics.find(hasCandidateStock) || metrics[0] || null;
      if (firstStockBranch && !selectedBranchId) {
        setSelectedBranchId(firstStockBranch.id);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSummary(false);
    const onBodyCheckUpdated = () => fetchSummary(true);
    window.addEventListener('rwms:body-check-updated', onBodyCheckUpdated);
    return () => {
      window.removeEventListener('rwms:body-check-updated', onBodyCheckUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userBranchId]);

  const stockBranchesCount = useMemo(
    () => branches.filter(hasCandidateStock).length,
    [branches]
  );

  const lowStockBranchesCount = useMemo(
    () => branches.filter((b) => b.readyCount < b.minQuota).length,
    [branches]
  );

  const filteredBranches = useMemo(() => {
    if (branchFilter === 'LOW') {
      return branches.filter((b) => b.readyCount < b.minQuota);
    }
    if (branchFilter === 'STOCK') {
      return branches.filter(hasCandidateStock);
    }
    return branches;
  }, [branches, branchFilter]);

  const activeDetailBranch = useMemo(() => {
    if (filteredBranches.length === 0) return null;
    const candidateId = hoveredBranchId || selectedBranchId;
    return filteredBranches.find((b) => b.id === candidateId) || filteredBranches[0];
  }, [filteredBranches, hoveredBranchId, selectedBranchId]);

  const maxChartScale = useMemo(() => {
    const maxVal = Math.max(
      15,
      ...filteredBranches.map((b) =>
        Math.max(b.idealQuota, b.readyCount + b.reservedCount + b.deployedCount)
      )
    );
    return maxVal + 2;
  }, [filteredBranches]);

  const pipelineStages = [
    {
      label: 'Screening',
      count: stats.applicantsPending,
      color: 'bg-amber-500',
      tab: 'screening',
    },
    {
      label: 'READY',
      count: stats.candidatesReady,
      color: 'bg-emerald-600',
      tab: 'talent-pool',
    },
    {
      label: 'Reserved',
      count: stats.candidatesReserved,
      color: 'bg-sky-600',
      tab: 'job-orders',
    },
    {
      label: 'Deployed',
      count: stats.candidatesDeployed,
      color: 'bg-[#3B261D]',
      tab: 'placement-pkwt',
    },
  ];
  const totalPipeline = Math.max(
    1,
    pipelineStages.reduce((acc, s) => acc + s.count, 0)
  );

  const totalStakesDivisor = Math.max(1, stats.stakesTotalChecked);

  if (loading) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-8 text-sm text-stone-500">
        Memuat ringkasan interaktif...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Baris Atas: Tombol Sinkronisasi & Aksi Cepat ke Modul Utama */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('body-check')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-[#3B261D] transition hover:border-[#B87A68] hover:bg-amber-50/50"
          >
            <Stethoscope className="h-3.5 w-3.5 text-[#B87A68]" />
            <span>Cek Fisik</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('job-orders')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-[#3B261D] transition hover:border-[#B87A68] hover:bg-amber-50/50"
          >
            <Briefcase className="h-3.5 w-3.5 text-[#B87A68]" />
            <span>Job Order</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('placement-pkwt')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-[#3B261D] transition hover:border-[#B87A68] hover:bg-amber-50/50"
          >
            <FileSignature className="h-3.5 w-3.5 text-[#B87A68]" />
            <span>PKWT &amp; Surat Tugas</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('monitoring')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-[#3B261D] transition hover:border-[#B87A68] hover:bg-amber-50/50"
          >
            <Activity className="h-3.5 w-3.5 text-[#B87A68]" />
            <span>Monitoring</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => fetchSummary(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B261D] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#523629] disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#E2A97E] ${refreshing ? 'animate-spin' : ''}`}
          />
          <span>{refreshing ? 'Menyinkronkan...' : 'Sinkronkan Data'}</span>
        </button>
      </div>

      {/* 4 Kartu KPI Utama (Terintegrasi Langsung ke Modul Terkait) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('screening')}
          className="group rounded-xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-[#B87A68] hover:shadow"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Screening Pelamar</span>
            <Users className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-[#3B261D]">
              {stats.applicantsPending}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#B87A68] opacity-80 group-hover:opacity-100">
              Buka <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('talent-pool')}
          className="group rounded-xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-emerald-500 hover:shadow"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Talent Pool READY</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-emerald-700">
              {stats.candidatesReady}
            </span>
            <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700">
              {stats.candidatesReserved} Reserved
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('job-orders')}
          className="group rounded-xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-[#B87A68] hover:shadow"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Job Order Aktif</span>
            <ClipboardList className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-[#3B261D]">
              {stats.openJobOrders}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#B87A68] opacity-80 group-hover:opacity-100">
              Buka <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('placement-pkwt')}
          className="group rounded-xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-[#B87A68] hover:shadow"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Deployed &amp; PKWT</span>
            <FileSignature className="h-4 w-4 text-[#B87A68]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-[#3B261D]">
              {stats.candidatesDeployed}
            </span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-[#3B261D]">
              {stats.activePkwt} PKWT Aktif
            </span>
          </div>
        </button>
      </div>

      {/* Kartu Rekapitulasi Status Kesehatan Cek Fisik (STAKES 1 - 4) */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-[#B87A68]" />
            <span className="text-xs font-extrabold text-[#3B261D]">
              Rekapitulasi Status Kesehatan Cek Fisik (STAKES 1–4)
            </span>
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
              {stats.stakesTotalChecked} Personel Diperiksa
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('body-check')}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#9A6351] transition hover:text-[#3B261D]"
          >
            <span>Buka Modul Cek Fisik</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Bilah Proporsi Visual STAKES */}
        {stats.stakesTotalChecked > 0 && (
          <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
            {stats.stakesRecommended > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('body-check')}
                title={`STAKES 1 & 2 (Direkomendasikan): ${stats.stakesRecommended}`}
                style={{
                  width: `${Math.max(
                    6,
                    Math.round((stats.stakesRecommended / totalStakesDivisor) * 100)
                  )}%`,
                }}
                className="h-full bg-emerald-600 transition-opacity hover:opacity-85"
              />
            )}
            {stats.stakesConsidered > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('body-check')}
                title={`STAKES 3 (Dipertimbangkan): ${stats.stakesConsidered}`}
                style={{
                  width: `${Math.max(
                    6,
                    Math.round((stats.stakesConsidered / totalStakesDivisor) * 100)
                  )}%`,
                }}
                className="h-full bg-amber-500 transition-opacity hover:opacity-85"
              />
            )}
            {stats.stakesRejected > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('body-check')}
                title={`STAKES 4 (Tidak Direkomendasikan): ${stats.stakesRejected}`}
                style={{
                  width: `${Math.max(
                    6,
                    Math.round((stats.stakesRejected / totalStakesDivisor) * 100)
                  )}%`,
                }}
                className="h-full bg-red-600 transition-opacity hover:opacity-85"
              />
            )}
          </div>
        )}

        {/* 3 Sub-Kartu Status STAKES Interaktif */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate('body-check')}
            className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-left transition hover:border-emerald-400 hover:bg-emerald-50"
          >
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-900">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>STAKES 1 &amp; 2</span>
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-emerald-800">
                DIREKOMENDASIKAN
              </div>
            </div>
            <span className="text-xl font-extrabold text-emerald-700">
              {stats.stakesRecommended}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('body-check')}
            className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-left transition hover:border-amber-400 hover:bg-amber-50"
          >
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-950">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                <span>STAKES 3</span>
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-amber-900">
                DIPERTIMBANGKAN
              </div>
            </div>
            <span className="text-xl font-extrabold text-amber-700">
              {stats.stakesConsidered}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('body-check')}
            className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-left transition hover:border-red-400 hover:bg-red-50"
          >
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-red-950">
                <AlertOctagon className="h-3.5 w-3.5 text-red-600" />
                <span>STAKES 4</span>
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-red-800">
                TIDAK DIREKOMENDASIKAN
              </div>
            </div>
            <span className="text-xl font-extrabold text-red-700">
              {stats.stakesRejected}
            </span>
          </button>
        </div>
      </div>

      {/* Distribusi Pipeline Rekrutmen -> Penempatan */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-bold text-[#3B261D]">Pipeline Tenaga Kerja (Klik Tahap)</span>
          <span className="text-[11px] text-stone-500">
            Total {pipelineStages.reduce((a, b) => a + b.count, 0)} tercatat
          </span>
        </div>
        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-stone-100">
          {pipelineStages.map((stage) => {
            const pct = Math.max(
              stage.count > 0 ? 6 : 0,
              Math.round((stage.count / totalPipeline) * 100)
            );
            return (
              <button
                key={stage.label}
                type="button"
                onClick={() => onNavigate(stage.tab)}
                title={`${stage.label}: ${stage.count}`}
                style={{ width: `${pct}%` }}
                className={`${stage.color} h-full transition-opacity hover:opacity-85`}
              />
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          {pipelineStages.map((stage) => (
            <button
              key={stage.label}
              type="button"
              onClick={() => onNavigate(stage.tab)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-1 font-medium text-stone-700 transition hover:border-[#B87A68] hover:bg-stone-50"
            >
              <span className={`h-2.5 w-2.5 rounded-full ${stage.color}`} />
              <span>{stage.label}:</span>
              <strong className="text-[#3B261D]">{stage.count}</strong>
            </button>
          ))}
        </div>
      </div>

      {/* Grafik Batang Interaktif Stok Cabang + Panel Detail Terpilih */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#3B261D]">
                Grafik Stok Cabang vs Target (Min 10 / Ideal 15)
              </span>
            </div>

            <div className="flex items-center gap-1 text-[11px]">
              <Filter className="mr-1 h-3.5 w-3.5 text-stone-400" />
              <button
                type="button"
                onClick={() => setBranchFilter('ALL')}
                className={`rounded-md px-2 py-1 font-semibold ${
                  branchFilter === 'ALL'
                    ? 'bg-[#3B261D] text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                Semua ({branches.length})
              </button>
              <button
                type="button"
                onClick={() => setBranchFilter('LOW')}
                className={`rounded-md px-2 py-1 font-semibold ${
                  branchFilter === 'LOW'
                    ? 'bg-red-700 text-white'
                    : 'bg-red-50 text-red-700 hover:bg-red-100'
                }`}
              >
                &lt; Min ({lowStockBranchesCount})
              </button>
              <button
                type="button"
                onClick={() => setBranchFilter('STOCK')}
                className={`rounded-md px-2 py-1 font-semibold ${
                  branchFilter === 'STOCK'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                Ada Stok ({stockBranchesCount})
              </button>
            </div>
          </div>

          {/* Legenda Grafik */}
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-stone-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> READY
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Reserved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#3B261D]" /> Deployed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 border-t-2 border-dashed border-amber-500" /> Min (10)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 border-t-2 border-dotted border-emerald-700" /> Ideal (15)
            </span>
          </div>

          {/* SVG Bar Chart Dinamis */}
          <div className="w-full overflow-x-auto pb-1">
            {filteredBranches.length === 0 ? (
              <div className="rounded-lg border border-dashed border-stone-200 py-10 text-center text-xs text-stone-400">
                Tidak ada cabang pada filter ini.
              </div>
            ) : (
              <div style={{ minWidth: `${Math.max(420, filteredBranches.length * 72)}px` }}>
                <svg
                  viewBox={`0 0 ${Math.max(420, filteredBranches.length * 72)} 210`}
                  className="h-52 w-full select-none"
                >
                  {/* Garis Referensi Min (10) & Ideal (15) */}
                  {[10, 15].map((targetVal) => {
                    const yPos = 165 - (targetVal / maxChartScale) * 140;
                    return (
                      <g key={targetVal}>
                        <line
                          x1={32}
                          x2={Math.max(400, filteredBranches.length * 72 - 12)}
                          y1={yPos}
                          y2={yPos}
                          stroke={targetVal === 15 ? '#047857' : '#d97706'}
                          strokeDasharray={targetVal === 15 ? '2,3' : '5,4'}
                          strokeWidth={1.2}
                        />
                        <text
                          x={36}
                          y={yPos - 4}
                          fontSize="9"
                          fontWeight="700"
                          fill={targetVal === 15 ? '#047857' : '#b45309'}
                        >
                          {targetVal === 15 ? 'Ideal 15' : 'Min 10'}
                        </text>
                      </g>
                    );
                  })}

                  {/* Batang Bertumpuk per Cabang */}
                  {filteredBranches.map((b, idx) => {
                    const slotWidth = 68;
                    const x = 48 + idx * slotWidth;
                    const barWidth = 30;

                    const readyH = (b.readyCount / maxChartScale) * 140;
                    const resH = (b.reservedCount / maxChartScale) * 140;
                    const depH = (b.deployedCount / maxChartScale) * 140;

                    const yBase = 165;
                    const yReady = yBase - readyH;
                    const yRes = yReady - resH;
                    const yDep = yRes - depH;

                    const totalStock = b.readyCount + b.reservedCount + b.deployedCount;
                    const isSelected = activeDetailBranch?.id === b.id;

                    return (
                      <g
                        key={b.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredBranchId(b.id)}
                        onMouseLeave={() => setHoveredBranchId(null)}
                        onClick={() => {
                          setSelectedBranchId(b.id);
                        }}
                        onDoubleClick={() => onNavigate('talent-pool')}
                      >
                        {isSelected && (
                          <rect
                            x={x - 5}
                            y={14}
                            width={barWidth + 10}
                            height={176}
                            rx={6}
                            fill="#fdf8f3"
                            stroke="#b87a68"
                            strokeWidth={1.2}
                          />
                        )}

                        {/* READY */}
                        <rect
                          x={x}
                          y={yReady}
                          width={barWidth}
                          height={Math.max(0, readyH)}
                          rx={2}
                          fill="#059669"
                        />
                        {/* Reserved */}
                        <rect
                          x={x}
                          y={yRes}
                          width={barWidth}
                          height={Math.max(0, resH)}
                          fill="#0ea5e9"
                        />
                        {/* Deployed */}
                        <rect
                          x={x}
                          y={yDep}
                          width={barWidth}
                          height={Math.max(0, depH)}
                          fill="#3b261d"
                        />

                        {/* Total stok di atas batang */}
                        <text
                          x={x + barWidth / 2}
                          y={(yDep > 0 ? yDep : yReady) - 4}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill={b.readyCount < b.minQuota ? '#dc2626' : '#047857'}
                        >
                          {totalStock}
                        </text>

                        {/* Label Kode Cabang */}
                        <text
                          x={x + barWidth / 2}
                          y={181}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="700"
                          fill="#3b261d"
                        >
                          {b.code.replace('CAB-', '')}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>
        </div>

        {/* Panel Detail Cabang Interaktif (Terhubung ke Modul Asli) */}
        <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-4 shadow-sm lg:col-span-4">
          {activeDetailBranch ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-3">
                <div>
                  <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#3B261D]">
                    {activeDetailBranch.code}
                  </span>
                  <h3 className="mt-1.5 text-sm font-extrabold text-[#3B261D]">
                    {activeDetailBranch.name}
                  </h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    activeDetailBranch.readyCount < activeDetailBranch.minQuota
                      ? 'bg-red-50 text-red-700'
                      : activeDetailBranch.readyCount >= activeDetailBranch.idealQuota
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {activeDetailBranch.readyCount < activeDetailBranch.minQuota
                    ? 'Kurang Stok'
                    : activeDetailBranch.readyCount >= activeDetailBranch.idealQuota
                    ? 'Ideal'
                    : 'Aman'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-emerald-50/70 p-3">
                  <div className="text-[11px] text-emerald-800">Stok READY</div>
                  <div className="mt-0.5 text-lg font-extrabold text-emerald-700">
                    {activeDetailBranch.readyCount}
                    <span className="ml-1 text-[11px] font-normal text-stone-500">
                      / Min {activeDetailBranch.minQuota}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg bg-sky-50/70 p-3">
                  <div className="text-[11px] text-sky-800">Reserved</div>
                  <div className="mt-0.5 text-lg font-extrabold text-sky-700">
                    {activeDetailBranch.reservedCount}
                  </div>
                </div>

                <div className="rounded-lg bg-stone-100 p-3">
                  <div className="text-[11px] text-stone-600">Deployed</div>
                  <div className="mt-0.5 text-lg font-extrabold text-[#3B261D]">
                    {activeDetailBranch.deployedCount}
                  </div>
                </div>

                <div className="rounded-lg bg-amber-50/70 p-3">
                  <div className="text-[11px] text-amber-900">Job Order Aktif</div>
                  <div className="mt-0.5 text-lg font-extrabold text-[#3B261D]">
                    {activeDetailBranch.openJoCount}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-stone-400">
              Pilih cabang pada grafik untuk melihat detail.
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-stone-100 pt-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('talent-pool')}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#3B261D] px-3 py-2 font-semibold text-white transition hover:bg-[#523629]"
            >
              <span>Talent Pool</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#E2A97E]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('area-branch')}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-[#3B261D] transition hover:bg-stone-50"
            >
              <span>Area &amp; Cabang</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
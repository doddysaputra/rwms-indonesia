'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { AlertTriangle, CheckCircle2, Users, ClipboardList, FileSignature } from 'lucide-react';

export default function OverviewModule({ onNavigate, userBranchId = null }: { onNavigate: (tab: any) => void; userRole?: string; userBranchId?: string | null }) {
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    applicantsPending: 0,
    candidatesReady: 0,
    candidatesReserved: 0,
    candidatesDeployed: 0,
    openJobOrders: 0,
    activePkwt: 0,
  });
  const [branchHealth, setBranchHealth] = useState<any[]>([]);

  useEffect(() => {
    async function fetchSummary() {
      setLoading(true);
      const [appRes, candRes, joRes, pkwtRes, branchRes] = await Promise.all([
        supabase
          .from('applicants')
          .select('id, screening_status'),
        supabase
          .from('candidates')
          .select('id, branch_id, status, readiness_status'),
        supabase
          .from('job_orders')
          .select('id, status'),
        supabase
          .from('pkwt_contracts')
          .select('id, status'),
        supabase
          .from('branches')
          .select('id, code, name, min_pool_quota, ideal_pool_quota')
          .eq('is_active', true)
          .order('name', { ascending: true }),
      ]);

      const pendingApps = (appRes.data ?? []).filter((a: any) =>
        ['SUBMITTED', 'DOCUMENT_VERIFIED', 'SAMAPTA_SCHEDULED', 'PENDING'].includes(
          String(a.screening_status || 'SUBMITTED').toUpperCase()
        )
      ).length;

      const rawCands = userBranchId ? (candRes.data ?? []).filter((c: any) => c.branch_id === userBranchId) : (candRes.data ?? []);
      const cands = rawCands.map((c: any) => ({
        ...c,
        normalizedReadiness: String(c.readiness_status || 'READY').toUpperCase(),
      }));

      const activeJos = (joRes.data ?? []).filter((j: any) =>
        ['OPEN', 'IN_PROGRESS', 'PARTIAL_RESERVED'].includes(
          String(j.status || 'OPEN').toUpperCase()
        )
      ).length;

      const validPkwt = (pkwtRes.data ?? []).filter(
        (p: any) => !['TERMINATED', 'CANCELLED', 'EXPIRED'].includes(String(p.status || 'ACTIVE').toUpperCase())
      ).length;

      setStats({
        applicantsPending: pendingApps,
        candidatesReady: cands.filter((c: any) => c.normalizedReadiness === 'READY').length,
        candidatesReserved: cands.filter((c: any) => c.normalizedReadiness === 'RESERVED').length,
        candidatesDeployed: cands.filter((c: any) => c.normalizedReadiness === 'DEPLOYED').length,
        openJobOrders: activeJos,
        activePkwt: validPkwt,
      });

      const scopedBranches = userBranchId ? (branchRes.data ?? []).filter((b: any) => b.id === userBranchId) : (branchRes.data ?? []);
      const healthList = scopedBranches.map((b: any) => {
        const minQ = Number(b.min_pool_quota ?? 10);
        const idealQ = Number(b.ideal_pool_quota ?? 15);
        const readyCount = cands.filter(
          (c: any) => c.branch_id === b.id && c.normalizedReadiness === 'READY'
        ).length;
        return {
          ...b,
          min_pool_quota: minQ,
          ideal_pool_quota: idealQ,
          readyCount,
          isBelowMin: readyCount < minQ,
          isIdeal: readyCount >= idealQ,
        };
      });
      setBranchHealth(healthList);
      setLoading(false);
    }

    fetchSummary();
  }, [supabase]);

  if (loading) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-8 text-sm text-stone-500">
        Memuat ringkasan operasional dari PostgreSQL Supabase...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          onClick={() => onNavigate('screening')}
          className="cursor-pointer rounded-xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-[#B87A68]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Pelamar Tahap Screening</span>
            <Users className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#3B261D]">{stats.applicantsPending}</div>
          <div className="mt-1 text-xs text-stone-500">Menunggu verifikasi &amp; Samapta</div>
        </div>

        <div
          onClick={() => onNavigate('talent-pool')}
          className="cursor-pointer rounded-xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-[#B87A68]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Talent Pool READY</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{stats.candidatesReady}</div>
          <div className="mt-1 text-xs text-stone-500">
            Siap ditempatkan ({stats.candidatesReserved} reserved)
          </div>
        </div>

        <div
          onClick={() => onNavigate('job-orders')}
          className="cursor-pointer rounded-xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-[#B87A68]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Job Order Aktif</span>
            <ClipboardList className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#3B261D]">{stats.openJobOrders}</div>
          <div className="mt-1 text-xs text-stone-500">Permintaan klien &amp; stok berjalan</div>
        </div>

        <div
          onClick={() => onNavigate('placement-pkwt')}
          className="cursor-pointer rounded-xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-[#B87A68]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Personel Aktif &amp; PKWT</span>
            <FileSignature className="h-4 w-4 text-[#B87A68]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#3B261D]">{stats.candidatesDeployed}</div>
          <div className="mt-1 text-xs text-stone-500">{stats.activePkwt} kontrak PKWT aktif</div>
        </div>
      </div>

      {/* Monitoring Kesiapan Kuota Cabang (Min 10 / Ideal 15) */}
      <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-stone-100 pb-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#3B261D]">
              Status Kesiapan Talent Pool per Cabang (Standar Min. 10 / Ideal 15 Kandidat)
            </h2>
            <p className="text-xs text-stone-500">
              Cabang dengan stok kandidat READY di bawah 10 otomatis ditandai untuk prioritas rekrutmen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('talent-pool')}
            className="text-xs font-semibold text-[#B87A68] hover:underline"
          >
            Lihat Detail Talent Pool &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-[#3B261D] text-stone-100">
              <tr>
                <th className="px-3 py-2.5">Kode</th>
                <th className="px-3 py-2.5">Cabang / Regional</th>
                <th className="px-3 py-2.5">Stok READY</th>
                <th className="px-3 py-2.5">Target Min / Ideal</th>
                <th className="px-3 py-2.5">Status Kesiapan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {branchHealth.map((b) => (
                <tr key={b.id} className="hover:bg-stone-50">
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#3B261D]">{b.code}</td>
                  <td className="px-3 py-2.5 font-medium text-stone-900">{b.name}</td>
                  <td className="px-3 py-2.5 text-sm font-bold text-stone-900">{b.readyCount}</td>
                  <td className="px-3 py-2.5 text-stone-500">
                    {b.min_pool_quota} / {b.ideal_pool_quota}
                  </td>
                  <td className="px-3 py-2.5">
                    {b.isBelowMin ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 font-semibold text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> Kurang Stok (&lt;{b.min_pool_quota})
                      </span>
                    ) : b.isIdeal ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Ideal (&ge;{b.ideal_pool_quota})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                        Aman (Min. Terpenuhi)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
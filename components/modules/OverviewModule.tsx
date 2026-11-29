'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { AlertTriangle, CheckCircle2, Users, ClipboardList, Briefcase, FileSignature } from 'lucide-react';

export default function OverviewModule({ onNavigate }: { onNavigate: (tab: any) => void }) {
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
        supabase.from('applicants').select('id', { count: 'exact', head: true }).in('screening_status', ['SUBMITTED', 'DOCUMENT_VERIFIED', 'SAMAPTA_SCHEDULED']),
        supabase.from('candidates').select('id, branch_id, readiness_status'),
        supabase.from('job_orders').select('id', { count: 'exact', head: true }).in('status', ['OPEN', 'PARTIAL_RESERVED']),
        supabase.from('pkwt_contracts').select('id', { count: 'exact', head: true }).eq('status', 'ACTIVE'),
        supabase.from('branches').select('id, code, name, min_pool_quota, ideal_pool_quota').eq('is_active', true),
      ]);

      const cands = candRes.data ?? [];
      setStats({
        applicantsPending: appRes.count ?? 0,
        candidatesReady: cands.filter((c) => c.readiness_status === 'READY').length,
        candidatesReserved: cands.filter((c) => c.readiness_status === 'RESERVED').length,
        candidatesDeployed: cands.filter((c) => c.readiness_status === 'DEPLOYED').length,
        openJobOrders: joRes.count ?? 0,
        activePkwt: pkwtRes.count ?? 0,
      });

      const healthList = (branchRes.data ?? []).map((b) => {
        const readyCount = cands.filter((c) => c.branch_id === b.id && c.readiness_status === 'READY').length;
        return {
          ...b,
          readyCount,
          isBelowMin: readyCount < b.min_pool_quota,
          isIdeal: readyCount >= b.ideal_pool_quota,
        };
      });
      setBranchHealth(healthList);
      setLoading(false);
    }

    fetchSummary();
  }, []);

  if (loading) {
    return <div className="bg-white p-8 rounded-xl border border-slate-200 text-sm text-slate-500">Memuat ringkasan operasional dari PostgreSQL Supabase...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div onClick={() => onNavigate('screening')} className="cursor-pointer bg-white p-5 rounded-xl border border-slate-200 hover:border-emerald-400 transition">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Pelamar Tahap Screening</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{stats.applicantsPending}</div>
          <div className="text-xs text-slate-500 mt-1">Menunggu verifikasi &amp; Samapta</div>
        </div>

        <div onClick={() => onNavigate('talent_pool')} className="cursor-pointer bg-white p-5 rounded-xl border border-slate-200 hover:border-emerald-400 transition">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Talent Pool READY</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-2">{stats.candidatesReady}</div>
          <div className="text-xs text-slate-500 mt-1">Siap ditempatkan ({stats.candidatesReserved} reserved)</div>
        </div>

        <div onClick={() => onNavigate('job_orders')} className="cursor-pointer bg-white p-5 rounded-xl border border-slate-200 hover:border-emerald-400 transition">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Job Order Aktif</span>
            <ClipboardList className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{stats.openJobOrders}</div>
          <div className="text-xs text-slate-500 mt-1">Permintaan klien berjalan</div>
        </div>

        <div onClick={() => onNavigate('placement_pkwt')} className="cursor-pointer bg-white p-5 rounded-xl border border-slate-200 hover:border-emerald-400 transition">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Personel Aktif &amp; PKWT</span>
            <FileSignature className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{stats.candidatesDeployed}</div>
          <div className="text-xs text-slate-500 mt-1">{stats.activePkwt} kontrak PKWT aktif</div>
        </div>
      </div>

      {/* Monitoring Kesiapan Kuota Cabang (Min 10 / Ideal 15) */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Status Kesiapan Talent Pool per Cabang (Standar Min. 10 / Ideal 15 Kandidat)
            </h2>
            <p className="text-xs text-slate-500">
              Cabang dengan stok kandidat READY di bawah 10 otomatis ditandai untuk prioritas rekrutmen.
            </p>
          </div>
          <button
            onClick={() => onNavigate('talent_pool')}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Lihat Detail Talent Pool &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b">
              <tr>
                <th className="py-2.5 px-3">Kode</th>
                <th className="py-2.5 px-3">Cabang / Regional</th>
                <th className="py-2.5 px-3">Stok READY</th>
                <th className="py-2.5 px-3">Target Min / Ideal</th>
                <th className="py-2.5 px-3">Status Kesiapan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branchHealth.map((b) => (
                <tr key={b.id}>
                  <td className="py-2.5 px-3 font-mono font-semibold">{b.code}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">{b.name}</td>
                  <td className="py-2.5 px-3 font-bold text-sm">{b.readyCount}</td>
                  <td className="py-2.5 px-3 text-slate-500">
                    {b.min_pool_quota} / {b.ideal_pool_quota}
                  </td>
                  <td className="py-2.5 px-3">
                    {b.isBelowMin ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" /> Kurang Stok (&lt;{b.min_pool_quota})
                      </span>
                    ) : b.isIdeal ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ideal (&ge;{b.ideal_pool_quota})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-semibold">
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

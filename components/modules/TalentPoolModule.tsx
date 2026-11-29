'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function TalentPoolModule() {
  const supabase = createClient();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadPool() {
      setLoading(true);
      const [bRes, cRes] = await Promise.all([
        supabase.from('branches').select('*').eq('is_active', true),
        supabase.from('candidates').select('id, branch_id, readiness_status'),
      ]);

      const branches = bRes.data ?? [];
      const cands = cRes.data ?? [];

      const matrix = branches.map((b) => {
        const branchCands = cands.filter((c) => c.branch_id === b.id);
        const ready = branchCands.filter((c) => c.readiness_status === 'READY').length;
        const reserved = branchCands.filter((c) => c.readiness_status === 'RESERVED').length;
        const deployed = branchCands.filter((c) => c.readiness_status === 'DEPLOYED').length;
        const gapToMin = Math.max(0, b.min_pool_quota - ready);
        const gapToIdeal = Math.max(0, b.ideal_pool_quota - ready);

        return {
          ...b,
          ready,
          reserved,
          deployed,
          gapToMin,
          gapToIdeal,
        };
      });

      setRows(matrix);
      setLoading(false);
    }
    loadPool();
  }, []);

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
      <div className="border-b pb-3">
        <h2 className="text-base font-bold text-slate-900">
          Pengendalian Kuota Talent Pool per Cabang (Minimum 10 &bull; Ideal 15 Kandidat READY)
        </h2>
        <p className="text-xs text-slate-500">
          Menampilkan stok kandidat siap kerja secara real-time untuk menjaga SLA pemenuhan permintaan klien.
        </p>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Menghitung stok Talent Pool cabang...</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Cabang</th>
                <th className="py-2.5 px-3">READY</th>
                <th className="py-2.5 px-3">RESERVED</th>
                <th className="py-2.5 px-3">DEPLOYED</th>
                <th className="py-2.5 px-3">Kekurangan ke Min (10)</th>
                <th className="py-2.5 px-3">Kekurangan ke Ideal (15)</th>
                <th className="py-2.5 px-3">Status SLA</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-3 font-semibold text-slate-900">{r.name}</td>
                  <td className="py-3 px-3 font-bold text-emerald-700 text-sm">{r.ready}</td>
                  <td className="py-3 px-3 text-amber-700 font-semibold">{r.reserved}</td>
                  <td className="py-3 px-3 text-blue-700 font-semibold">{r.deployed}</td>
                  <td className="py-3 px-3 font-semibold text-red-600">
                    {r.gapToMin > 0 ? `-${r.gapToMin} orang` : '0'}
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    {r.gapToIdeal > 0 ? `-${r.gapToIdeal} orang` : '0'}
                  </td>
                  <td className="py-3 px-3">
                    {r.gapToMin > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" /> Wajib Rekrutmen Segera
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Kuota Minimum Terpenuhi
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

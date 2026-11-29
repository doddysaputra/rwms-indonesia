'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Activity } from 'lucide-react';
import type { Placement, WorkforceMonitoringLog } from '@/types/database.types';

export default function WorkforceMonitoringModule() {
  const supabase = createClient();
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [logs, setLogs] = useState<WorkforceMonitoringLog[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const [placementId, setPlacementId] = useState('');
  const [category, setCategory] = useState<WorkforceMonitoringLog['category']>('INSPECTION');
  const [severity, setSeverity] = useState<WorkforceMonitoringLog['severity']>('NORMAL');
  const [summary, setSummary] = useState('');
  const [actionTaken, setActionTaken] = useState('');

  async function loadAll() {
    const [pRes, lRes] = await Promise.all([
      supabase.from('placements').select('*, candidates(id, candidate_code, full_name), job_orders(clients(name))').eq('status', 'ACTIVE'),
      supabase.from('workforce_monitoring_logs').select('*, candidates(candidate_code, full_name), placements(site_location)').order('created_at', { ascending: false }),
    ]);
    setPlacements((pRes.data as any) ?? []);
    setLogs((lRes.data as any) ?? []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleRecordLog(e: React.FormEvent) {
    e.preventDefault();
    const plc = placements.find((p) => p.id === placementId);
    if (!plc) return;

    const { error } = await supabase.from('workforce_monitoring_logs').insert({
      placement_id: plc.id,
      candidate_id: plc.candidate_id,
      category,
      severity,
      summary: summary.trim(),
      action_taken: actionTaken.trim() || null,
    });

    if (error) {
      setMsg(`Gagal menyimpan log monitoring: ${error.message}`);
    } else {
      setMsg('Laporan monitoring lapangan berhasil disimpan ke PostgreSQL.');
      setSummary('');
      setActionTaken('');
      await loadAll();
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
          {msg}
        </div>
      )}

      <form onSubmit={handleRecordLog} className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-600" /> Catat Laporan Monitoring Personel Lapangan
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <select required value={placementId} onChange={(e) => setPlacementId(e.target.value)} className="border rounded-lg px-3 py-2">
            <option value="">-- Pilih Personel Aktif --</option>
            {placements.map((p) => (
              <option key={p.id} value={p.id}>
                {p.candidates?.full_name} — {p.site_location}
              </option>
            ))}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value as any)} className="border rounded-lg px-3 py-2">
            <option value="INSPECTION">Inspeksi / Sidak Korlap</option>
            <option value="ATTENDANCE">Kehadiran &amp; Shift</option>
            <option value="DISCIPLINE">Pembinaan / Disiplin</option>
            <option value="CLIENT_FEEDBACK">Evaluasi Klien</option>
            <option value="REPLACEMENT_REQ">Permintaan Penggantian</option>
          </select>
          <select value={severity} onChange={(e) => setSeverity(e.target.value as any)} className="border rounded-lg px-3 py-2">
            <option value="NORMAL">Normal / Baik</option>
            <option value="WARNING">Perlu Pembinaan (Warning)</option>
            <option value="CRITICAL">Kritis / Ganti Personel</option>
          </select>
          <input required placeholder="Ringkasan temuan lapangan..." value={summary} onChange={(e) => setSummary(e.target.value)} className="border rounded-lg px-3 py-2 sm:col-span-2" />
          <input placeholder="Tindak lanjut..." value={actionTaken} onChange={(e) => setActionTaken(e.target.value)} className="border rounded-lg px-3 py-2" />
        </div>
        <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2 rounded-lg">
          Simpan Log Monitoring
        </button>
      </form>

      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Log Monitoring Tenaga Kerja ({logs.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">Tanggal</th>
                <th className="py-2 px-3">Personel &amp; Site</th>
                <th className="py-2 px-3">Kategori</th>
                <th className="py-2 px-3">Tingkat</th>
                <th className="py-2 px-3">Ringkasan &amp; Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 px-3">{l.log_date}</td>
                  <td className="py-2 px-3 font-semibold">
                    {l.candidates?.full_name} <span className="text-slate-400">({l.placements?.site_location})</span>
                  </td>
                  <td className="py-2 px-3">{l.category}</td>
                  <td className="py-2 px-3">
                    <span className={`px-2 py-0.5 rounded font-semibold ${l.severity === 'CRITICAL' ? 'bg-red-50 text-red-700' : l.severity === 'WARNING' ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
                      {l.severity}
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <div>{l.summary}</div>
                    {l.action_taken && <div className="text-slate-500 text-[11px]">Aksi: {l.action_taken}</div>}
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

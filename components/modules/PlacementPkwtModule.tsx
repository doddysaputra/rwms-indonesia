'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { CheckCircle2, FileSignature } from 'lucide-react';
import type { CandidateReservation, PkwtContract, Placement } from '@/types/database.types';

export default function PlacementPkwtModule() {
  const supabase = createClient();
  const [activeReservations, setActiveReservations] = useState<CandidateReservation[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [contracts, setContracts] = useState<PkwtContract[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Form Konfirmasi Placement
  const [reservationId, setReservationId] = useState('');
  const [siteLocation, setSiteLocation] = useState('');
  const [deploymentDate, setDeploymentDate] = useState('');
  const [baseSalary, setBaseSalary] = useState(5200000);

  async function loadAll() {
    const [resQ, plcQ, pkwtQ] = await Promise.all([
      supabase.from('candidate_reservations').select('*, job_orders(jo_number, clients(name)), candidates(candidate_code, full_name)').eq('status', 'ACTIVE'),
      supabase.from('placements').select('*, candidates(candidate_code, full_name), job_orders(jo_number, clients(name)), branches(name)').order('created_at', { ascending: false }),
      supabase.from('pkwt_contracts').select('*, candidates(candidate_code, full_name), placements(site_location, job_orders(clients(name)))').order('created_at', { ascending: false }),
    ]);

    setActiveReservations((resQ.data as any) ?? []);
    setPlacements((plcQ.data as any) ?? []);
    setContracts((pkwtQ.data as any) ?? []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleConfirmPlacement(e: React.FormEvent) {
    e.preventDefault();
    const { data, error } = await supabase.rpc('confirm_placement_atomic', {
      p_reservation_id: reservationId,
      p_site_location: siteLocation.trim(),
      p_deployment_date: deploymentDate,
      p_base_salary: Number(baseSalary),
    });

    if (error) {
      setMsg(`Gagal mengonfirmasi penempatan: ${error.message}`);
    } else {
      setMsg(
        `Penempatan ${data?.placement_code} berhasil dikonfirmasi & kontrak PKWT ${data?.pkwt_number} diterbitkan otomatis.`
      );
      setReservationId('');
      setSiteLocation('');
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

      {/* Konfirmasi Penempatan + Otomatis PKWT */}
      <form onSubmit={handleConfirmPlacement} className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Konfirmasi Penempatan (Placement) &amp; Penerbitan PKWT Atomik
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <select required value={reservationId} onChange={(e) => setReservationId(e.target.value)} className="border rounded-lg px-3 py-2 lg:col-span-2">
            <option value="">-- Pilih Reservasi Aktif ({activeReservations.length}) --</option>
            {activeReservations.map((r) => (
              <option key={r.id} value={r.id}>
                [{r.job_orders?.jo_number}] {r.candidates?.full_name} &rarr; {r.job_orders?.clients?.name}
              </option>
            ))}
          </select>
          <input required placeholder="Lokasi Site / Unit Kerja" value={siteLocation} onChange={(e) => setSiteLocation(e.target.value)} className="border rounded-lg px-3 py-2" />
          <input type="date" required value={deploymentDate} onChange={(e) => setDeploymentDate(e.target.value)} className="border rounded-lg px-3 py-2" />
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3">
            <label className="text-slate-600 font-medium">Gaji Pokok PKWT (Rp):</label>
            <input type="number" required value={baseSalary} onChange={(e) => setBaseSalary(Number(e.target.value))} className="border rounded-lg px-3 py-2 w-48" />
            <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-5 py-2 rounded-lg">
              Konfirmasi Penempatan &amp; Terbitkan PKWT
            </button>
          </div>
        </div>
      </form>

      {/* Tabel Kontrak PKWT */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <FileSignature className="w-4 h-4 text-indigo-600" /> Daftar Kontrak PKWT ({contracts.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">Nomor PKWT</th>
                <th className="py-2 px-3">Personel</th>
                <th className="py-2 px-3">Klien &amp; Site</th>
                <th className="py-2 px-3">Periode Kontrak</th>
                <th className="py-2 px-3">Gaji Pokok</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {contracts.map((c) => (
                <tr key={c.id}>
                  <td className="py-2 px-3 font-mono font-semibold">{c.pkwt_number}</td>
                  <td className="py-2 px-3 font-medium">{c.candidates?.full_name}</td>
                  <td className="py-2 px-3">
                    {c.placements?.job_orders?.clients?.name} — {c.placements?.site_location}
                  </td>
                  <td className="py-2 px-3">
                    {c.start_date} s/d {c.end_date}
                  </td>
                  <td className="py-2 px-3 font-semibold">
                    Rp {Number(c.base_salary).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2 px-3">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">{c.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel Penempatan */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Riwayat Penempatan Aktif ({placements.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">Kode</th>
                <th className="py-2 px-3">Personel</th>
                <th className="py-2 px-3">Klien &amp; Lokasi</th>
                <th className="py-2 px-3">Tanggal Masuk</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {placements.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 px-3 font-mono">{p.placement_code}</td>
                  <td className="py-2 px-3 font-semibold">{p.candidates?.full_name}</td>
                  <td className="py-2 px-3">{p.job_orders?.clients?.name} — {p.site_location}</td>
                  <td className="py-2 px-3">{p.deployment_date}</td>
                  <td className="py-2 px-3">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">{p.status}</span>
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

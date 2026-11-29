'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ClipboardList, Lock } from 'lucide-react';
import type { Branch, Candidate, CandidateReservation, Client, JobOrder, Position } from '@/types/database.types';

export default function JobOrderReservationModule() {
  const supabase = createClient();
  const [jobOrders, setJobOrders] = useState<JobOrder[]>([]);
  const [readyCandidates, setReadyCandidates] = useState<Candidate[]>([]);
  const [reservations, setReservations] = useState<CandidateReservation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Form Job Order
  const [clientId, setClientId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [headcount, setHeadcount] = useState(5);
  const [startDate, setStartDate] = useState('');

  // Form Reservasi Atomik
  const [selectedJoId, setSelectedJoId] = useState('');
  const [selectedCandId, setSelectedCandId] = useState('');

  async function loadAll() {
    const [joRes, cRes, resList, clRes, bRes, pRes] = await Promise.all([
      supabase.from('job_orders').select('*, clients(name, sector), branches(name), positions(title)').order('created_at', { ascending: false }),
      supabase.from('candidates').select('*, branches(name), positions(title)').eq('readiness_status', 'READY'),
      supabase.from('candidate_reservations').select('*, job_orders(jo_number, clients(name), positions(title)), candidates(candidate_code, full_name, phone)').order('reserved_at', { ascending: false }),
      supabase.from('clients').select('*').eq('is_active', true),
      supabase.from('branches').select('*').eq('is_active', true),
      supabase.from('positions').select('*').eq('is_active', true),
    ]);

    setJobOrders((joRes.data as any) ?? []);
    setReadyCandidates((cRes.data as any) ?? []);
    setReservations((resList.data as any) ?? []);
    setClients((clRes.data as any) ?? []);
    setBranches((bRes.data as any) ?? []);
    setPositions((pRes.data as any) ?? []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateJobOrder(e: React.FormEvent) {
    e.preventDefault();
    const joNum = `JO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const { error } = await supabase.from('job_orders').insert({
      jo_number: joNum,
      client_id: clientId,
      branch_id: branchId,
      position_id: positionId,
      required_headcount: Number(headcount),
      target_start_date: startDate,
      status: 'OPEN',
    });

    if (error) {
      setMsg(`Gagal membuat Job Order: ${error.message}`);
    } else {
      setMsg(`Job Order ${joNum} berhasil diterbitkan.`);
      await loadAll();
    }
  }

  async function handleAtomicReservation(e: React.FormEvent) {
    e.preventDefault();
    const { data, error } = await supabase.rpc('reserve_candidate_atomic', {
      p_job_order_id: selectedJoId,
      p_candidate_id: selectedCandId,
      p_notes: 'Reservasi melalui modul Job Order Matching',
    });

    if (error) {
      setMsg(`Reservasi atomik ditolak: ${error.message}`);
    } else {
      setMsg(`Reservasi berhasil dikunci secara atomik (ID: ${data?.reservation_id}).`);
      setSelectedCandId('');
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Buat Job Order */}
        <form onSubmit={handleCreateJobOrder} className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-blue-600" /> Buat Permintaan Klien (Job Order)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <select required value={clientId} onChange={(e) => setClientId(e.target.value)} className="border rounded-lg px-3 py-2 sm:col-span-2">
              <option value="">-- Pilih Klien --</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select required value={branchId} onChange={(e) => setBranchId(e.target.value)} className="border rounded-lg px-3 py-2">
              <option value="">-- Pilih Cabang --</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select required value={positionId} onChange={(e) => setPositionId(e.target.value)} className="border rounded-lg px-3 py-2">
              <option value="">-- Pilih Posisi --</option>
              {positions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
            <input type="number" min={1} required value={headcount} onChange={(e) => setHeadcount(Number(e.target.value))} placeholder="Jumlah Kebutuhan" className="border rounded-lg px-3 py-2" />
            <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border rounded-lg px-3 py-2" />
          </div>
          <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-lg">
            Terbitkan Job Order
          </button>
        </form>

        {/* Reservasi Atomik */}
        <form onSubmit={handleAtomicReservation} className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-600" /> Reservasi Atomik Kandidat (Anti Double-Booking)
          </h2>
          <div className="space-y-3 text-xs">
            <select required value={selectedJoId} onChange={(e) => setSelectedJoId(e.target.value)} className="w-full border rounded-lg px-3 py-2">
              <option value="">-- Pilih Job Order Aktif --</option>
              {jobOrders
                .filter((j) => j.status === 'OPEN' || j.status === 'PARTIAL_RESERVED')
                .map((j) => (
                  <option key={j.id} value={j.id}>
                    [{j.jo_number}] {j.clients?.name} — {j.positions?.title} ({j.reserved_count}/{j.required_headcount})
                  </option>
                ))}
            </select>
            <select required value={selectedCandId} onChange={(e) => setSelectedCandId(e.target.value)} className="w-full border rounded-lg px-3 py-2">
              <option value="">-- Pilih Kandidat READY ({readyCandidates.length} tersedia) --</option>
              {readyCandidates.map((c) => (
                <option key={c.id} value={c.id}>
                  [{c.candidate_code}] {c.full_name} — {c.branches?.name} (Samapta: {c.samapta_score})
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2 rounded-lg">
            Kunci Reservasi Kandidat (RPC Atomik)
          </button>
        </form>
      </div>

      {/* Daftar Job Orders */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Daftar Job Order ({jobOrders.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">No. JO</th>
                <th className="py-2 px-3">Klien</th>
                <th className="py-2 px-3">Posisi &amp; Cabang</th>
                <th className="py-2 px-3">Kebutuhan / Reserved / Placed</th>
                <th className="py-2 px-3">Target Mulai</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {jobOrders.map((j) => (
                <tr key={j.id}>
                  <td className="py-2 px-3 font-mono font-semibold">{j.jo_number}</td>
                  <td className="py-2 px-3 font-medium">{j.clients?.name}</td>
                  <td className="py-2 px-3">
                    {j.positions?.title} <span className="text-slate-400">({j.branches?.name})</span>
                  </td>
                  <td className="py-2 px-3 font-semibold">
                    {j.required_headcount} / {j.reserved_count} / {j.placed_count}
                  </td>
                  <td className="py-2 px-3">{j.target_start_date}</td>
                  <td className="py-2 px-3">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">{j.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daftar Reservasi Aktif */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Riwayat Reservasi Kandidat ({reservations.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">Job Order</th>
                <th className="py-2 px-3">Kandidat</th>
                <th className="py-2 px-3">Status Reservasi</th>
                <th className="py-2 px-3">Batas Waktu</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {reservations.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 px-3 font-mono">{r.job_orders?.jo_number} — {r.job_orders?.clients?.name}</td>
                  <td className="py-2 px-3 font-semibold">{r.candidates?.full_name} ({r.candidates?.candidate_code})</td>
                  <td className="py-2 px-3">
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">{r.status}</span>
                  </td>
                  <td className="py-2 px-3">{new Date(r.expires_at).toLocaleDateString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';

interface ProvinceOption {
  id: string;
  name: string;
}

interface BranchOption {
  id: string;
  code?: string | null;
  name: string;
  province_id?: string | null;
}

interface ClientUserOption {
  id: string;
  user_code: string;
  user_name: string;
}

interface ClientSiteOption {
  id: string;
  client_user_id: string;
  province_id?: string | null;
  branch_id?: string | null;
  site_name: string;
}

interface CandidateOption {
  id: string;
  nip: string | null;
  full_name: string;
}

interface JobOrderRecord {
  id: string;
  job_order_code: string;
  position_title: string;
  quota_needed: number;
  status: string;
  province_id?: string | null;
  branch_id?: string | null;
  client_user_id?: string | null;
  client_site_id?: string | null;
  provinces?: { name?: string } | null;
  branches?: { name?: string } | null;
  client_users?: { user_code?: string; user_name?: string } | null;
  client_sites?: { site_name?: string } | null;
}

interface ReservationRecord {
  id: string;
  job_order_id: string;
  candidate_id: string;
  status: string;
  notes?: string | null;
  created_at: string;
  job_orders?: {
    job_order_code?: string;
    position_title?: string;
    client_users?: { user_name?: string } | null;
    client_sites?: { site_name?: string } | null;
  } | null;
  candidates?: {
    nip?: string | null;
    full_name?: string;
  } | null;
}

export default function JobOrderReservationModule() {
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<'job_orders' | 'reservations'>('job_orders');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Master Options
  const [provinces, setProvinces] = useState<ProvinceOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [clientUsers, setClientUsers] = useState<ClientUserOption[]>([]);
  const [clientSites, setClientSites] = useState<ClientSiteOption[]>([]);
  const [candidates, setCandidates] = useState<CandidateOption[]>([]);

  // Records
  const [jobOrders, setJobOrders] = useState<JobOrderRecord[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);

  // Form Job Order
  const [editingJobOrderId, setEditingJobOrderId] = useState<string | null>(null);
  const [jobOrderCode, setJobOrderCode] = useState<string>('');
  const [positionTitle, setPositionTitle] = useState<string>('');
  const [quotaNeeded, setQuotaNeeded] = useState<number>(1);
  const [jobOrderStatus, setJobOrderStatus] = useState<string>('OPEN');
  const [provinceId, setProvinceId] = useState<string>('');
  const [branchId, setBranchId] = useState<string>('');
  const [clientUserId, setClientUserId] = useState<string>('');
  const [clientSiteId, setClientSiteId] = useState<string>('');

  // Form Reservation
  const [editingReservationId, setEditingReservationId] = useState<string | null>(null);
  const [selectedJobOrderId, setSelectedJobOrderId] = useState<string>('');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const [reservationStatus, setReservationStatus] = useState<string>('RESERVED');
  const [reservationNotes, setReservationNotes] = useState<string>('');

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [
        provRes,
        branchRes,
        clientUserRes,
        clientSiteRes,
        candRes,
        joRes,
        resvRes,
      ] = await Promise.all([
        supabase.from('provinces').select('id, name').order('name', { ascending: true }),
        supabase.from('branches').select('id, code, name, province_id').order('name', { ascending: true }),
        supabase.from('client_users').select('id, user_code, user_name').order('user_name', { ascending: true }),
        supabase
          .from('client_sites')
          .select('id, client_user_id, province_id, branch_id, site_name')
          .order('site_name', { ascending: true }),
        supabase
          .from('candidates')
          .select('id, nip, full_name')
          .order('full_name', { ascending: true }),
        supabase
          .from('job_orders')
          .select(
            `
            id,
            job_order_code,
            position_title,
            quota_needed,
            status,
            province_id,
            branch_id,
            client_user_id,
            client_site_id,
            provinces ( name ),
            branches ( name ),
            client_users ( user_code, user_name ),
            client_sites!client_site_id( site_name )
          `
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('job_order_reservations')
          .select(
            `
            id,
            job_order_id,
            candidate_id,
            status,
            notes,
            created_at,
            job_orders (
              job_order_code,
              position_title,
              client_users ( user_name ),
              client_sites!client_site_id( site_name )
            ),
            candidates (
              nip,
              full_name
            )
          `
          )
          .order('created_at', { ascending: false }),
      ]);

      if (provRes.data) setProvinces(provRes.data as ProvinceOption[]);
      if (branchRes.data) setBranches(branchRes.data as BranchOption[]);
      if (clientUserRes.data) setClientUsers(clientUserRes.data as ClientUserOption[]);
      if (clientSiteRes.data) setClientSites(clientSiteRes.data as ClientSiteOption[]);
      if (candRes.data) setCandidates(candRes.data as CandidateOption[]);
      if (joRes.data) setJobOrders(joRes.data as unknown as JobOrderRecord[]);
      if (resvRes.data) setReservations(resvRes.data as unknown as ReservationRecord[]);

      if (joRes.error) throw joRes.error;
      if (resvRes.error) throw resvRes.error;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : `Gagal memuat data Job Order & Reservasi: ${(err as any)?.message || JSON.stringify(err)}`;
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Filter cascading dropdowns
  const filteredBranches = provinceId
    ? branches.filter((b) => !b.province_id || b.province_id === provinceId)
    : branches;

  const filteredSites = clientSites.filter((s) => {
    if (clientUserId && s.client_user_id !== clientUserId) return false;
    if (provinceId && s.province_id && s.province_id !== provinceId) return false;
    if (branchId && s.branch_id && s.branch_id !== branchId) return false;
    return true;
  });

  const resetJobOrderForm = () => {
    setEditingJobOrderId(null);
    setJobOrderCode('');
    setPositionTitle('');
    setQuotaNeeded(1);
    setJobOrderStatus('OPEN');
    setProvinceId('');
    setBranchId('');
    setClientUserId('');
    setClientSiteId('');
  };

  const resetReservationForm = () => {
    setEditingReservationId(null);
    setSelectedJobOrderId('');
    setSelectedCandidateId('');
    setReservationStatus('RESERVED');
    setReservationNotes('');
  };

  const handleSaveJobOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payload = {
        job_order_code: jobOrderCode.trim() || `JO-${Date.now()}`,
        position_title: positionTitle.trim(),
        quota_needed: Number(quotaNeeded) || 1,
        status: jobOrderStatus,
        province_id: provinceId || null,
        branch_id: branchId || null,
        client_user_id: clientUserId || null,
        client_site_id: clientSiteId || null,
      };

      if (editingJobOrderId) {
        const { error } = await supabase
          .from('job_orders')
          .update(payload)
          .eq('id', editingJobOrderId);
        if (error) throw error;
        setSuccessMsg('Data Job Order berhasil diperbarui.');
      } else {
        const { error } = await supabase.from('job_orders').insert(payload);
        if (error) throw error;
        setSuccessMsg('Job Order baru berhasil ditambahkan.');
      }

      resetJobOrderForm();
      await fetchAllData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan Job Order.';
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditJobOrder = (jo: JobOrderRecord) => {
    setEditingJobOrderId(jo.id);
    setJobOrderCode(jo.job_order_code || '');
    setPositionTitle(jo.position_title || '');
    setQuotaNeeded(jo.quota_needed || 1);
    setJobOrderStatus(jo.status || 'OPEN');
    setProvinceId(jo.province_id || '');
    setBranchId(jo.branch_id || '');
    setClientUserId(jo.client_user_id || '');
    setClientSiteId(jo.client_site_id || '');
    setActiveTab('job_orders');
  };

  const handleDeleteJobOrder = async (id: string) => {
    if (!window.confirm('Hapus Job Order ini?')) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const { error } = await supabase.from('job_orders').delete().eq('id', id);
      if (error) throw error;
      setSuccessMsg('Job Order berhasil dihapus.');
      await fetchAllData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus Job Order.';
      setErrorMsg(message);
    }
  };

  const handleSaveReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJobOrderId || !selectedCandidateId) {
      setErrorMsg('Pilih Job Order dan Kandidat terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payload = {
        job_order_id: selectedJobOrderId,
        candidate_id: selectedCandidateId,
        status: reservationStatus,
        notes: reservationNotes.trim() || null,
      };

      if (editingReservationId) {
        const { error } = await supabase
          .from('job_order_reservations')
          .update(payload)
          .eq('id', editingReservationId);
        if (error) throw error;
        setSuccessMsg('Data Reservasi Kandidat berhasil diperbarui.');
      } else {
        const { error } = await supabase.from('job_order_reservations').insert(payload);
        if (error) throw error;
        setSuccessMsg('Kandidat berhasil direservasi ke Job Order.');
      }

      resetReservationForm();
      await fetchAllData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan Reservasi Kandidat.';
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditReservation = (resv: ReservationRecord) => {
    setEditingReservationId(resv.id);
    setSelectedJobOrderId(resv.job_order_id);
    setSelectedCandidateId(resv.candidate_id);
    setReservationStatus(resv.status || 'RESERVED');
    setReservationNotes(resv.notes || '');
    setActiveTab('reservations');
  };

  const handleDeleteReservation = async (id: string) => {
    if (!window.confirm('Batalkan dan hapus reservasi kandidat ini?')) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const { error } = await supabase.from('job_order_reservations').delete().eq('id', id);
      if (error) throw error;
      setSuccessMsg('Reservasi kandidat berhasil dihapus.');
      await fetchAllData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus reservasi.';
      setErrorMsg(message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col gap-4 rounded-2xl border border-amber-200/70 bg-amber-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-stone-800">
            Job Order &amp; Reservasi Kandidat
          </h2>
          <p className="text-sm text-stone-600">
            Kelola permintaan tenaga kerja klien (Job Order) dan alokasi reservasi kandidat dari Talent Pool.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('job_orders')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'job_orders'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white text-stone-700 border border-stone-200 hover:bg-amber-50'
            }`}
          >
            <Briefcase className="h-4 w-4" />
            Job Orders ({jobOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reservations')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'reservations'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white text-stone-700 border border-stone-200 hover:bg-amber-50'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Reservasi ({reservations.length})
          </button>
        </div>
      </div>

      {/* Alert Messages */}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {activeTab === 'job_orders' ? (
        <div className="space-y-6">
          {/* Form Job Order */}
          <form
            onSubmit={handleSaveJobOrder}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-base font-semibold text-stone-800">
                {editingJobOrderId ? 'Edit Job Order' : 'Buat Job Order Baru'}
              </h3>
              {editingJobOrderId && (
                <button
                  type="button"
                  onClick={resetJobOrderForm}
                  className="text-xs font-medium text-stone-500 hover:text-stone-800"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Kode Job Order
                </label>
                <input
                  type="text"
                  value={jobOrderCode}
                  onChange={(e) => setJobOrderCode(e.target.value)}
                  placeholder="Contoh: JO-2026-001"
                  required
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Posisi / Jabatan
                </label>
                <input
                  type="text"
                  value={positionTitle}
                  onChange={(e) => setPositionTitle(e.target.value)}
                  placeholder="Contoh: Satpam Gada Pratama"
                  required
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Kebutuhan Kuota (Personel)
                </label>
                <input
                  type="number"
                  min={1}
                  value={quotaNeeded}
                  onChange={(e) => setQuotaNeeded(Number(e.target.value))}
                  required
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Status Job Order
                </label>
                <select
                  value={jobOrderStatus}
                  onChange={(e) => setJobOrderStatus(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="FULFILLED">FULFILLED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Provinsi
                </label>
                <select
                  value={provinceId}
                  onChange={(e) => {
                    setProvinceId(e.target.value);
                    setBranchId('');
                    setClientSiteId('');
                  }}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Pilih Provinsi --</option>
                  {provinces.map((prov) => (
                    <option key={prov.id} value={prov.id}>
                      {prov.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Area / Cabang
                </label>
                <select
                  value={branchId}
                  onChange={(e) => {
                    setBranchId(e.target.value);
                    setClientSiteId('');
                  }}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Pilih Cabang --</option>
                  {filteredBranches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.code ? `[${br.code}] ${br.name}` : br.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  User / Klien
                </label>
                <select
                  value={clientUserId}
                  onChange={(e) => {
                    setClientUserId(e.target.value);
                    setClientSiteId('');
                  }}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Pilih Klien --</option>
                  {clientUsers.map((cu) => (
                    <option key={cu.id} value={cu.id}>
                      {cu.user_code} - {cu.user_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Site / Lokasi Penempatan
                </label>
                <select
                  value={clientSiteId}
                  onChange={(e) => setClientSiteId(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Pilih Site --</option>
                  {filteredSites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.site_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {submitting
                  ? 'Menyimpan...'
                  : editingJobOrderId
                  ? 'Update Job Order'
                  : 'Simpan Job Order'}
              </button>
            </div>
          </form>

          {/* Tabel Job Order */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-200 text-sm">
                <thead className="bg-stone-50 text-left text-xs font-semibold uppercase text-stone-600">
                  <tr>
                    <th className="px-4 py-3">Kode JO</th>
                    <th className="px-4 py-3">Posisi</th>
                    <th className="px-4 py-3">Klien &amp; Site</th>
                    <th className="px-4 py-3">Wilayah</th>
                    <th className="px-4 py-3 text-center">Kuota</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                        Memuat data Job Order...
                      </td>
                    </tr>
                  ) : jobOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                        Belum ada data Job Order.
                      </td>
                    </tr>
                  ) : (
                    jobOrders.map((jo) => (
                      <tr key={jo.id} className="hover:bg-amber-50/40">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-stone-800">
                          {jo.job_order_code}
                        </td>
                        <td className="px-4 py-3 font-medium text-stone-800">
                          {jo.position_title}
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          <div className="font-medium text-stone-800">
                            {jo.client_users?.user_name || '-'}
                          </div>
                          <div className="text-xs text-stone-500">
                            {jo.client_sites?.site_name || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          <div>{jo.branches?.name || '-'}</div>
                          <div className="text-xs text-stone-400">
                            {jo.provinces?.name || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-stone-800">
                          {jo.quota_needed}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            {jo.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditJobOrder(jo)}
                              title="Edit"
                              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 hover:text-amber-700"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteJobOrder(jo.id)}
                              title="Hapus"
                              className="rounded-lg p-1.5 text-stone-600 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Form Reservasi Kandidat */}
          <form
            onSubmit={handleSaveReservation}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-base font-semibold text-stone-800">
                {editingReservationId ? 'Edit Reservasi Kandidat' : 'Reservasi Kandidat ke Job Order'}
              </h3>
              {editingReservationId && (
                <button
                  type="button"
                  onClick={resetReservationForm}
                  className="text-xs font-medium text-stone-500 hover:text-stone-800"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Pilih Job Order
                </label>
                <select
                  value={selectedJobOrderId}
                  onChange={(e) => setSelectedJobOrderId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Pilih Job Order --</option>
                  {jobOrders.map((jo) => (
                    <option key={jo.id} value={jo.id}>
                      {jo.job_order_code} - {jo.position_title} ({jo.client_users?.user_name || 'Klien'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Pilih Kandidat
                </label>
                <select
                  value={selectedCandidateId}
                  onChange={(e) => setSelectedCandidateId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Pilih Kandidat --</option>
                  {candidates.map((cand) => (
                    <option key={cand.id} value={cand.id}>
                      {cand.nip ? `[${cand.nip}] ` : ''}
                      {cand.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Status Reservasi
                </label>
                <select
                  value={reservationStatus}
                  onChange={(e) => setReservationStatus(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="RESERVED">RESERVED</option>
                  <option value="INTERVIEW_CLIENT">INTERVIEW_CLIENT</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Catatan
                </label>
                <input
                  type="text"
                  value={reservationNotes}
                  onChange={(e) => setReservationNotes(e.target.value)}
                  placeholder="Catatan plotting / interview"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4" />
                {submitting
                  ? 'Menyimpan...'
                  : editingReservationId
                  ? 'Update Reservasi'
                  : 'Simpan Reservasi'}
              </button>
            </div>
          </form>

          {/* Tabel Reservasi */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-200 text-sm">
                <thead className="bg-stone-50 text-left text-xs font-semibold uppercase text-stone-600">
                  <tr>
                    <th className="px-4 py-3">Kandidat</th>
                    <th className="px-4 py-3">Job Order</th>
                    <th className="px-4 py-3">Klien &amp; Site</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Catatan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                        Memuat data reservasi...
                      </td>
                    </tr>
                  ) : reservations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                        Belum ada reservasi kandidat.
                      </td>
                    </tr>
                  ) : (
                    reservations.map((resv) => (
                      <tr key={resv.id} className="hover:bg-amber-50/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-stone-800">
                            {resv.candidates?.full_name || '-'}
                          </div>
                          <div className="font-mono text-xs text-stone-500">
                            {resv.candidates?.nip || 'Tanpa NIP'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-semibold text-stone-700">
                            {resv.job_orders?.job_order_code || '-'}
                          </div>
                          <div className="text-stone-600">
                            {resv.job_orders?.position_title || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          <div className="font-medium text-stone-800">
                            {resv.job_orders?.client_users?.user_name || '-'}
                          </div>
                          <div className="text-xs text-stone-500">
                            {resv.job_orders?.client_sites?.site_name || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            {resv.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          {resv.notes || '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditReservation(resv)}
                              title="Edit"
                              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 hover:text-amber-700"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteReservation(resv.id)}
                              title="Hapus"
                              className="rounded-lg p-1.5 text-stone-600 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
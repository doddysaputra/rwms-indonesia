'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Globe2,
  MapPinned,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';

interface ProvinceRecord {
  id: string;
  code?: string | null;
  name: string;
  region?: string | null;
}

interface BranchRecord {
  id: string;
  code?: string | null;
  name: string;
  province_id?: string | null;
  city?: string | null;
  min_talent_pool_quota?: number | null;
  is_active?: boolean | null;
  provinces?: {
    id: string;
    name: string;
    region?: string | null;
  } | null;
}

interface AreaBranchModuleProps {
  focusedProvinceId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

const ITEMS_PER_PAGE = 8;

export default function AreaBranchModule({
  focusedProvinceId = null,
  onNavigateToModule,
}: AreaBranchModuleProps) {
  const supabase = createClient();

  const [provinces, setProvinces] = useState<ProvinceRecord[]>([]);
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [clientUsers, setClientUsers] = useState<any[]>([]);
  const [clientSites, setClientSites] = useState<any[]>([]);
  const [jobOrders, setJobOrders] = useState<any[]>([]);
  const [vacancies, setVacancies] = useState<any[]>([]);

  const [selectedProvinceFilter, setSelectedProvinceFilter] = useState(
    focusedProvinceId || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [branchProvinceId, setBranchProvinceId] = useState('');
  const [branchCity, setBranchCity] = useState('');
  const [branchQuota, setBranchQuota] = useState('10');
  const [branchIsActive, setBranchIsActive] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [provRes, brRes, userRes, siteRes, joRes, vacRes] = await Promise.all([
        supabase
          .from('provinces')
          .select('*')
          .order('code', { ascending: true }),
        supabase
          .from('branches')
          .select('*, provinces(id, name, region)')
          .order('name', { ascending: true }),
        supabase.from('client_users').select('id, user_code, user_name, province_id, branch_id'),
        supabase.from('client_sites').select('id, client_user_id, province_id, branch_id, site_name'),
        supabase.from('job_orders').select('id, province_id, branch_id, quota_needed, fulfilled_count, status'),
        supabase.from('job_vacancies').select('id, province_id, branch_id, quota, status'),
      ]);

      if (provRes.error) setErrorMsg(provRes.error.message);
      else setProvinces((provRes.data || []) as ProvinceRecord[]);

      if (brRes.error) setErrorMsg(brRes.error.message);
      else setBranches((brRes.data || []) as unknown as BranchRecord[]);

      if (!userRes.error && userRes.data) setClientUsers(userRes.data);
      if (!siteRes.error && siteRes.data) setClientSites(siteRes.data);
      if (!joRes.error && joRes.data) setJobOrders(joRes.data);
      if (!vacRes.error && vacRes.data) setVacancies(vacRes.data);

      if (focusedProvinceId) {
        setSelectedProvinceFilter(focusedProvinceId);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase, focusedProvinceId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedProvinceFilter, searchQuery]);

  const resetForm = () => {
    setEditingBranchId(null);
    setBranchCode('');
    setBranchName('');
    setBranchProvinceId('');
    setBranchCity('');
    setBranchQuota('10');
    setBranchIsActive(true);
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!branchName.trim() || !branchProvinceId) {
      setErrorMsg('Provinsi Area dan Nama Cabang wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: branchCode.trim().toUpperCase() || null,
        name: branchName.trim(),
        province_id: branchProvinceId,
        city: branchCity.trim() || null,
        min_talent_pool_quota: parseInt(branchQuota || '10', 10),
        is_active: branchIsActive,
      };

      if (editingBranchId) {
        const { error } = await supabase
          .from('branches')
          .update(payload)
          .eq('id', editingBranchId);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setSuccessMsg('Data Cabang Operasional berhasil diperbarui dan tersinkron ke seluruh modul.');
      } else {
        const { error } = await supabase.from('branches').insert(payload);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setSuccessMsg('Cabang operasional baru berhasil ditambahkan dan tersedia di Database User & Lowongan.');
      }

      resetForm();
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleEditBranch = (br: BranchRecord) => {
    setEditingBranchId(br.id);
    setBranchCode(br.code || '');
    setBranchName(br.name);
    setBranchProvinceId(br.province_id || '');
    setBranchCity(br.city || '');
    setBranchQuota(String(br.min_talent_pool_quota ?? 10));
    setBranchIsActive(br.is_active !== false);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleDeleteBranch = async (id: string) => {
    setErrorMsg(null);
    const { error } = await supabase.from('branches').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setSuccessMsg('Cabang operasional berhasil dihapus.');
    loadData();
  };

  const getProvinceStats = (provId: string) => {
    const branchCount = branches.filter((b) => b.province_id === provId).length;
    const userIds = new Set<string>();
    clientUsers.forEach((u) => {
      if (u.province_id === provId) userIds.add(u.id);
    });
    clientSites.forEach((s) => {
      if (s.province_id === provId && s.client_user_id) userIds.add(s.client_user_id);
    });
    const siteCount = clientSites.filter((s) => s.province_id === provId).length;
    const activeJoCount = jobOrders.filter(
      (jo) => jo.province_id === provId && jo.status !== 'CLOSED'
    ).length;
    const openVacancyCount = vacancies.filter(
      (v) => v.province_id === provId && v.status === 'OPEN'
    ).length;

    return {
      branchCount,
      userCount: userIds.size,
      siteCount,
      activeJoCount,
      openVacancyCount,
    };
  };

  const getBranchStats = (brId: string) => {
    const userIds = new Set<string>();
    clientUsers.forEach((u) => {
      if (u.branch_id === brId) userIds.add(u.id);
    });
    clientSites.forEach((s) => {
      if (s.branch_id === brId && s.client_user_id) userIds.add(s.client_user_id);
    });
    const siteCount = clientSites.filter((s) => s.branch_id === brId).length;
    const brJos = jobOrders.filter((jo) => jo.branch_id === brId);
    const activeJoCount = brJos.filter((jo) => jo.status !== 'CLOSED').length;
    const totalQuota = brJos.reduce((sum, jo) => sum + Number(jo.quota_needed || 0), 0);
    const totalFulfilled = brJos.reduce((sum, jo) => sum + Number(jo.fulfilled_count || 0), 0);
    const openVacancies = vacancies.filter(
      (v) => v.branch_id === brId && v.status === 'OPEN'
    ).length;

    return {
      userCount: userIds.size,
      siteCount,
      activeJoCount,
      totalQuota,
      totalFulfilled,
      openVacancies,
    };
  };

  const filteredBranches = branches.filter((b) => {
    if (selectedProvinceFilter && b.province_id !== selectedProvinceFilter) {
      return false;
    }
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (b.code || '').toLowerCase().includes(q) ||
      b.name.toLowerCase().includes(q) ||
      (b.city || '').toLowerCase().includes(q) ||
      (b.provinces?.name || '').toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(
    1,
    Math.ceil(filteredBranches.length / ITEMS_PER_PAGE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBranches = filteredBranches.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const selectedProvinceDetail = selectedProvinceFilter
    ? provinces.find((p) => p.id === selectedProvinceFilter)
    : null;
  const selectedProvinceStats = selectedProvinceFilter
    ? getProvinceStats(selectedProvinceFilter)
    : null;

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Ringkasan Area 38 Provinsi & Integrasi Dua Arah */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white/95 p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-[#B87A68]" />
            <div>
              <h2 className="text-base font-extrabold text-[#3B261D]">
                Area Operasional Nasional ({provinces.length} Provinsi)
              </h2>
              <p className="text-xs text-stone-500">
                Terintegrasi dua arah dengan Database User, Site Klien, Job Order &amp; Daftar Lowongan Kerja.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedProvinceFilter && (
              <>
                {onNavigateToModule && (
                  <button
                    type="button"
                    onClick={() => onNavigateToModule('client-users', selectedProvinceFilter)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#3B261D] px-3 py-1 text-xs font-bold text-[#E2A97E] hover:bg-[#523629]"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Lihat User Area Ini
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedProvinceFilter('')}
                  className="rounded-lg border border-[#B87A68] px-3 py-1 text-xs font-bold text-[#3B261D] hover:bg-[#B87A68]/10"
                >
                  Tampilkan Semua Provinsi
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {provinces.map((prov) => {
            const st = getProvinceStats(prov.id);
            const isSelected = selectedProvinceFilter === prov.id;
            return (
              <button
                key={prov.id}
                type="button"
                onClick={() =>
                  setSelectedProvinceFilter(isSelected ? '' : prov.id)
                }
                className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                  isSelected
                    ? 'border-[#3B261D] bg-[#3B261D] font-bold text-[#E2A97E]'
                    : st.branchCount > 0 || st.userCount > 0
                    ? 'border-[#B87A68]/50 bg-[#B87A68]/10 font-semibold text-[#3B261D] hover:bg-[#B87A68]/20'
                    : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                }`}
              >
                {prov.name} ({st.branchCount} Cab
                {st.userCount > 0 ? ` · ${st.userCount} User` : ''})
              </button>
            );
          })}
        </div>

        {selectedProvinceDetail && selectedProvinceStats && (
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#B87A68]/30 bg-[#FDF8F3] p-3.5 sm:grid-cols-5">
            <div>
              <div className="text-[11px] font-semibold text-stone-500">Area Terpilih</div>
              <div className="text-sm font-extrabold text-[#3B261D]">{selectedProvinceDetail.name}</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-stone-500">Cabang Operasional</div>
              <div className="text-sm font-extrabold text-[#3B261D]">{selectedProvinceStats.branchCount} Cabang</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-stone-500">User &amp; Site Terdaftar</div>
              <div className="text-sm font-extrabold text-[#3B261D]">
                {selectedProvinceStats.userCount} User · {selectedProvinceStats.siteCount} Site
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-stone-500">Job Order Aktif</div>
              <div className="text-sm font-extrabold text-amber-700">{selectedProvinceStats.activeJoCount} JO</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-stone-500">Lowongan Terbit</div>
              <div className="text-sm font-extrabold text-emerald-700">{selectedProvinceStats.openVacancyCount} OPEN</div>
            </div>
          </div>
        )}
      </div>

      {/* Form Tambah / Edit Cabang */}
      <form
        onSubmit={handleSaveBranch}
        className="rounded-3xl border border-[#B87A68]/20 bg-white/95 p-5 shadow-sm"
      >
        <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
          <div className="flex items-center gap-2">
            <MapPinned className="h-5 w-5 text-[#B87A68]" />
            <h3 className="text-base font-extrabold text-[#3B261D]">
              {editingBranchId
                ? 'Edit Cabang Operasional'
                : 'Tambah Cabang Operasional'}
            </h3>
          </div>
          {editingBranchId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-stone-300 px-3 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Kode Cabang
            </label>
            <input
              type="text"
              value={branchCode}
              onChange={(e) => setBranchCode(e.target.value.toUpperCase())}
              placeholder="CAB-XXX"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm uppercase text-stone-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Area (Provinsi) *
            </label>
            <select
              required
              value={branchProvinceId}
              onChange={(e) => setBranchProvinceId(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="">-- Pilih Provinsi --</option>
              {provinces.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Nama Cabang *
            </label>
            <input
              type="text"
              required
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="Cabang ..."
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Kota / Kabupaten
            </label>
            <input
              type="text"
              value={branchCity}
              onChange={(e) => setBranchCity(e.target.value)}
              placeholder="Kota / Kabupaten"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Kuota Min.
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={branchQuota}
              onChange={(e) =>
                setBranchQuota(e.target.value.replace(/\D/g, ''))
              }
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Status
            </label>
            <select
              value={branchIsActive ? 'AKTIF' : 'NONAKTIF'}
              onChange={(e) => setBranchIsActive(e.target.value === 'AKTIF')}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            >
              <option value="AKTIF">AKTIF</option>
              <option value="NONAKTIF">NONAKTIF</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#523629] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#E2A97E]" />
            <span>
              {editingBranchId ? 'Simpan Perubahan Cabang' : 'Simpan Cabang'}
            </span>
          </button>
        </div>
      </form>

      {/* Tabel Cabang dengan CRUD, Statistik Dua Arah & Paginasi */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <h3 className="text-sm font-extrabold text-[#3B261D]">
            Daftar Cabang Operasional PT. Bani Ismail Indonesia (
            {filteredBranches.length})
          </h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Kode / Cabang / Provinsi..."
              className="w-64 rounded-xl border border-stone-300 py-1.5 pl-9 pr-3 text-sm text-stone-900"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
            <thead className="bg-[#3B261D] text-xs uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">Kode Cabang</th>
                <th className="px-4 py-3">Nama Cabang &amp; Kota</th>
                <th className="px-4 py-3">Area (Provinsi)</th>
                <th className="px-4 py-3">User &amp; Site Terhubung</th>
                <th className="px-4 py-3">JO &amp; Lowongan Aktif</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-stone-500">
                    Memuat data area dan cabang...
                  </td>
                </tr>
              ) : paginatedBranches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-stone-500">
                    Tidak ada cabang pada filter terpilih.
                  </td>
                </tr>
              ) : (
                paginatedBranches.map((br) => {
                  const stats = getBranchStats(br.id);
                  return (
                    <tr key={br.id} className="hover:bg-[#FDF8F3]">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-[#3B261D]">
                        {br.code || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-stone-900">{br.name}</div>
                        <div className="text-xs text-stone-500">
                          {br.city || '-'} · Kuota Min: {br.min_talent_pool_quota ?? 10}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-stone-800">
                        {br.provinces?.name || '-'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 font-semibold text-stone-800">
                          {stats.userCount} User · {stats.siteCount} Site
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        <div className="font-semibold text-amber-800">
                          {stats.activeJoCount} JO ({stats.totalFulfilled}/{stats.totalQuota} Pers)
                        </div>
                        <div className="text-[11px] text-emerald-700">
                          {stats.openVacancies} Lowongan Terbit
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            br.is_active === false
                              ? 'bg-red-100 text-red-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {br.is_active === false ? 'NONAKTIF' : 'AKTIF'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {onNavigateToModule && (
                            <button
                              type="button"
                              onClick={() => onNavigateToModule('job-orders')}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                              title="Buka Job Order & Lowongan"
                            >
                              JO &amp; Lowongan
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEditBranch(br)}
                            className="rounded-lg border border-stone-300 p-1.5 text-stone-700 hover:border-[#B87A68]"
                            title="Edit Cabang"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBranch(br.id)}
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            title="Hapus Cabang"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Kontrol Paginasi Halaman */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 px-4 py-3 text-xs font-semibold text-[#5C3D30]">
          <span>
            Halaman {safePage} dari {totalPages} (Total {filteredBranches.length}{' '}
            Cabang)
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 hover:bg-stone-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 hover:bg-stone-100 disabled:opacity-40"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
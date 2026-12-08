'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Link2,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';

interface ProvinceItem {
  id: string;
  code?: string | null;
  name: string;
}

interface BranchItem {
  id: string;
  code?: string | null;
  name: string;
  province_id?: string | null;
}

interface ClientUserRecord {
  id: string;
  user_code: string;
  user_name: string;
  province_id?: string | null;
  branch_id?: string | null;
  created_at: string;
  provinces?: {
    id: string;
    name: string;
  } | null;
  branches?: {
    id: string;
    code?: string | null;
    name: string;
  } | null;
}

interface ClientSiteRecord {
  id: string;
  client_user_id: string;
  province_id: string | null;
  branch_id: string | null;
  site_name: string;
  client_users?: {
    id: string;
    user_code: string;
    user_name: string;
  } | null;
  provinces?: {
    id: string;
    name: string;
  } | null;
  branches?: {
    id: string;
    code?: string | null;
    name: string;
  } | null;
}

interface ClientUserModuleProps {
  userRole?: string;
  userBranchId?: string | null;
  focusedUserId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

export default function ClientUserModule({
  userRole = 'SUPER_ADMIN',
  userBranchId: scopedBranchId = null,
  focusedUserId = null,
  onNavigateToModule,
}: ClientUserModuleProps) {
  const supabase = createClient();

  const [users, setUsers] = useState<ClientUserRecord[]>([]);
  const [sites, setSites] = useState<ClientSiteRecord[]>([]);
  const [provinces, setProvinces] = useState<ProvinceItem[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [jobOrders, setJobOrders] = useState<any[]>([]);
  const [vacancies, setVacancies] = useState<any[]>([]);

  // Master Data User (Nama User manual + Dropdown Area User dari Area & Cabang -> Auto Kode User)
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserCode, setEditingUserCode] = useState<string>('');
  const [userNameInput, setUserNameInput] = useState('');
  const [userProvinceId, setUserProvinceId] = useState('');
  const [userBranchId, setUserBranchId] = useState('');

  // CRUD Site User (Juga terisi otomatis saat input Site manual di Job Order / Lowongan Kerja)
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedProvinceId, setSelectedProvinceId] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [siteNameInput, setSiteNameInput] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingUser, setSavingUser] = useState(false);
  const [savingSite, setSavingSite] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [userRes, siteRes, provRes, brRes, joRes, vacRes] = await Promise.all([
        supabase
          .from('client_users')
          .select('*, provinces(id, name), branches(id, code, name)')
          .order('user_code', { ascending: true }),
        supabase
          .from('client_sites')
          .select(
            '*, client_users(id, user_code, user_name), provinces(id, name), branches(id, code, name)'
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('provinces')
          .select('id, code, name')
          .order('name', { ascending: true }),
        supabase
          .from('branches').select('id, code, name, province_id').match(scopedBranchId ? { id: scopedBranchId } : {})
          .order('name', { ascending: true }),
        supabase
          .from('job_orders').select('id, client_user_id, client_site_id, quota_needed, fulfilled_count, status').match(userBranchId ? { branch_id: userBranchId } : {}),
        supabase
          .from('job_vacancies')
          .select('id, client_user_id, client_site_id, quota, status'),
      ]);

      if (userRes.error) {
        // Fallback jika relasi FK ke provinces/branches belum ter-cache PostgREST
        const fallbackUserRes = await supabase
          .from('client_users')
          .select('*')
          .order('user_code', { ascending: true });
        if (fallbackUserRes.error) setErrorMsg(fallbackUserRes.error.message);
        else setUsers((fallbackUserRes.data || []) as ClientUserRecord[]);
      } else {
        const uList = (userRes.data || []) as unknown as ClientUserRecord[];
        setUsers(uList);
        if (focusedUserId) {
          const matchedUser = uList.find((u) => u.id === focusedUserId);
          if (matchedUser) {
            setSelectedUserId(matchedUser.id);
            if (matchedUser.province_id) setSelectedProvinceId(matchedUser.province_id);
            if (matchedUser.branch_id) setSelectedBranchId(matchedUser.branch_id);
          }
        }
      }

      if (!siteRes.error && siteRes.data) {
        setSites((siteRes.data || []) as unknown as ClientSiteRecord[]);
      }
      if (!provRes.error && provRes.data) {
        setProvinces(provRes.data as ProvinceItem[]);
      }
      if (!brRes.error && brRes.data) {
        setBranches(brRes.data as BranchItem[]);
      }
      if (!joRes.error && joRes.data) {
        setJobOrders(joRes.data);
      }
      if (!vacRes.error && vacRes.data) {
        setVacancies(vacRes.data);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase, focusedUserId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Preview kode unik berikutnya secara otomatis
  const computeNextUserCode = () => {
    let maxNum = 0;
    users.forEach((u) => {
      const digits = String(u.user_code || '').replace(/\D/g, '');
      const parsed = parseInt(digits, 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    });
    return `USR-${String(maxNum + 1).padStart(3, '0')}`;
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!userNameInput.trim()) {
      setErrorMsg('Nama User wajib diisi.');
      return;
    }
    if (!userProvinceId) {
      setErrorMsg('Area User (Provinsi) wajib dipilih dari modul Area & Cabang.');
      return;
    }

    setSavingUser(true);
    try {
      if (editingUserId) {
        const { error } = await supabase
          .from('client_users')
          .update({
            user_name: userNameInput.trim(),
            province_id: userProvinceId,
            branch_id: userBranchId || null,
          })
          .eq('id', editingUserId);

        if (error) {
          setErrorMsg(error.message);
          return;
        }

        // Sinkronisasi dua arah: perbarui Area pada Job Order & Lowongan yang belum memiliki provinsi
        await Promise.all([
          supabase
            .from('job_orders')
            .update({ province_id: userProvinceId })
            .eq('client_user_id', editingUserId)
            .is('province_id', null),
          supabase
            .from('job_vacancies')
            .update({ province_id: userProvinceId })
            .eq('client_user_id', editingUserId)
            .is('province_id', null),
        ]);

        setEditingUserId(null);
        setEditingUserCode('');
        setUserNameInput('');
        setUserProvinceId('');
        setUserBranchId('');
        setSuccessMsg(
          'Master Data User berhasil diperbarui dan tersinkron otomatis ke Site, Job Order & Daftar Lowongan Kerja.'
        );
      } else {
        const autoCode = computeNextUserCode();
        const { data, error } = await supabase
          .from('client_users')
          .insert({
            user_code: autoCode,
            user_name: userNameInput.trim(),
            province_id: userProvinceId,
            branch_id: userBranchId || null,
          })
          .select('*')
          .single();

        if (error) {
          setErrorMsg(error.message);
          return;
        }

        const created = data as ClientUserRecord;
        setUserNameInput('');
        setUserProvinceId('');
        setUserBranchId('');
        setSelectedUserId(created.id);
        setSelectedProvinceId(created.province_id || userProvinceId);
        setSelectedBranchId(created.branch_id || userBranchId);
        setSuccessMsg(
          `User ${created.user_name} tersimpan dengan Kode Unik ${created.user_code}. Sekarang dapat langsung digunakan untuk membuat Job Order & Lowongan Kerja.`
        );
      }

      loadData();
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Hapus User ini beserta keterkaitan site-nya?')) return;
    setErrorMsg(null);
    const { error } = await supabase
      .from('client_users')
      .delete()
      .eq('id', userId);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    if (selectedUserId === userId) setSelectedUserId('');
    setSuccessMsg('User berhasil dihapus.');
    loadData();
  };

  const handleSelectUserForSite = (uid: string) => {
    setSelectedUserId(uid);
    const found = users.find((u) => u.id === uid);
    if (found?.province_id) {
      setSelectedProvinceId(found.province_id);
    }
    if (found?.branch_id) {
      setSelectedBranchId(found.branch_id);
    }
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedUserId || !selectedProvinceId || !selectedBranchId || !siteNameInput.trim()) {
      setErrorMsg('User, Area (Provinsi), Cabang, dan Nama Site wajib diisi.');
      return;
    }

    setSavingSite(true);
    try {
      const payload = {
        client_user_id: selectedUserId,
        province_id: selectedProvinceId,
        branch_id: selectedBranchId,
        site_name: siteNameInput.trim(),
      };

      if (editingSiteId) {
        const { error } = await supabase
          .from('client_sites')
          .update(payload)
          .eq('id', editingSiteId);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setEditingSiteId(null);
        setSiteNameInput('');
        setSuccessMsg('Data Site User berhasil diperbarui.');
      } else {
        const { error } = await supabase.from('client_sites').insert(payload);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setSiteNameInput('');
        setSuccessMsg('Site User berhasil ditambahkan dan siap dipilih di Job Order & Lowongan.');
      }

      loadData();
    } finally {
      setSavingSite(false);
    }
  };

  const handleEditSite = (s: ClientSiteRecord) => {
    setEditingSiteId(s.id);
    setSelectedUserId(s.client_user_id);
    setSelectedProvinceId(s.province_id || '');
    setSelectedBranchId(s.branch_id || '');
    setSiteNameInput(s.site_name);
  };

  const handleDeleteSite = async (siteId: string) => {
    setErrorMsg(null);
    const { error } = await supabase
      .from('client_sites')
      .delete()
      .eq('id', siteId);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setSuccessMsg('Site User berhasil dihapus.');
    loadData();
  };

  const [copyingPortalUserId, setCopyingPortalUserId] = useState<string | null>(null);

  const handleCopyClientPortalLink = async (
    clientUser: ClientUserRecord,
    openInNewTab = false
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setCopyingPortalUserId(clientUser.id);
    try {
      const res = await fetch('/api/client-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate-link',
          clientUserId: clientUser.id,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.portalPath) {
        setErrorMsg(json.message || 'Gagal membuat tautan Portal Klien.');
        return;
      }

      const fullUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${json.portalPath}`
          : json.portalPath;

      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl);
      }

      if (openInNewTab && typeof window !== 'undefined') {
        window.open(fullUrl, '_blank', 'noopener,noreferrer');
      }

      setSuccessMsg(
        `Tautan Portal Persetujuan Klien untuk ${clientUser.user_code} - ${clientUser.user_name} berhasil disalin ke clipboard! Siap dikirim ke PIC Klien.`
      );
    } finally {
      setCopyingPortalUserId(null);
    }
  };

  const getUserMetrics = (u: ClientUserRecord) => {
    const userSites = sites.filter((s) => s.client_user_id === u.id);
    const userJos = jobOrders.filter((jo) => jo.client_user_id === u.id);
    const activeJos = userJos.filter((jo) => jo.status !== 'CLOSED');
    const openVacancies = vacancies.filter(
      (v) => v.client_user_id === u.id && v.status === 'OPEN'
    );
    const totalQuota = userJos.reduce((sum, jo) => sum + Number(jo.quota_needed || 0), 0);
    const totalReserved = userJos.reduce((sum, jo) => sum + Number(jo.fulfilled_count || 0), 0);
    const resolvedProvinceName =
      u.provinces?.name ||
      provinces.find((p) => p.id === u.province_id)?.name ||
      userSites[0]?.provinces?.name ||
      '-';

    return {
      siteCount: userSites.length,
      activeJoCount: activeJos.length,
      openVacancyCount: openVacancies.length,
      totalQuota,
      totalReserved,
      resolvedProvinceName,
    };
  };

  const filteredUserBranches = userProvinceId
    ? branches.filter((b) => b.province_id === userProvinceId)
    : branches;

  const filteredBranches = selectedProvinceId
    ? branches.filter((b) => b.province_id === selectedProvinceId)
    : branches;

  const filteredSites = sites.filter((s) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (s.client_users?.user_code || '').toLowerCase().includes(q) ||
      (s.client_users?.user_name || '').toLowerCase().includes(q) ||
      s.site_name.toLowerCase().includes(q) ||
      (s.provinces?.name || '').toLowerCase().includes(q) ||
      (s.branches?.name || '').toLowerCase().includes(q)
    );
  });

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

      {/* Master Data User (Sumber Utama Pembuatan Job Order & Lowongan Kerja) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSaveUser}
          className="space-y-4 rounded-3xl border border-[#B87A68]/20 bg-white/95 p-5 shadow-sm lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#B87A68]" />
              <div>
                <h2 className="text-base font-extrabold text-[#3B261D]">
                  {editingUserId
                    ? 'Edit Master Data User'
                    : 'Master Data User (Sumber Utama Lowongan)'}
                </h2>
                <p className="text-[11px] text-stone-500">
                  Input Nama User &amp; pilih Area User — Kode User ter-generate otomatis.
                </p>
              </div>
            </div>
            <span
              className="rounded-lg bg-[#3B261D] px-2.5 py-1 font-mono text-xs font-bold text-[#E2A97E]"
              title="Kode Unik User Otomatis"
            >
              {editingUserId ? editingUserCode : computeNextUserCode()}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Nama User (Perusahaan / Instansi Klien) *
              </label>
              <input
                type="text"
                required
                value={userNameInput}
                onChange={(e) => setUserNameInput(e.target.value)}
                placeholder="Contoh: PT Bank Mandiri (Persero) Tbk"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Area User (Integrasi Area &amp; Cabang) *
              </label>
              <select
                required
                value={userProvinceId}
                onChange={(e) => {
                  setUserProvinceId(e.target.value);
                  setUserBranchId('');
                }}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
              >
                <option value="">-- Pilih Area (Provinsi) --</option>
                {provinces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Cabang Operasional Utama (Opsional)
              </label>
              <select
                value={userBranchId}
                onChange={(e) => setUserBranchId(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
              >
                <option value="">-- Semua / Pilih Cabang --</option>
                {(filteredUserBranches.length > 0 ? filteredUserBranches : branches).map(
                  (b) => (
                    <option key={b.id} value={b.id}>
                      {b.code ? `${b.code} - ${b.name}` : b.name}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            {editingUserId && (
              <button
                type="button"
                onClick={() => {
                  setEditingUserId(null);
                  setEditingUserCode('');
                  setUserNameInput('');
                  setUserProvinceId('');
                  setUserBranchId('');
                }}
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold text-stone-700"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={savingUser}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#523629]"
            >
              <Plus className="h-4 w-4 text-[#E2A97E]" />
              <span>
                {editingUserId
                  ? 'Simpan Perubahan User'
                  : 'Generate Kode & Simpan User'}
              </span>
            </button>
          </div>

          {/* Daftar Master User Terintegrasi */}
          <div className="border-t border-stone-100 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-extrabold text-[#3B261D]">
                Master User Terdaftar ({users.length})
              </p>
              <span className="text-[11px] text-stone-500">
                Klik User untuk kelola Site atau buat JO &amp; Lowongan
              </span>
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {users.map((u) => {
                const m = getUserMetrics(u);
                return (
                  <div
                    key={u.id}
                    className={`rounded-xl border p-2.5 text-xs transition ${
                      selectedUserId === u.id
                        ? 'border-[#B87A68] bg-[#FAF0E6] text-[#3B261D]'
                        : 'border-stone-200 bg-stone-50 text-stone-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectUserForSite(u.id)}
                        className="flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#3B261D] px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-[#E2A97E]">
                            {u.user_code}
                          </span>
                          <span className="font-bold text-stone-900">
                            {u.user_name}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-stone-600">
                          <span>Area: <strong>{m.resolvedProvinceName}</strong></span>
                          <span>•</span>
                          <span>{m.siteCount} Site</span>
                          <span>•</span>
                          <span>{m.activeJoCount} JO Aktif</span>
                          <span>•</span>
                          <span className="font-semibold text-emerald-700">
                            {m.openVacancyCount} Lowongan
                          </span>
                        </div>
                      </button>

                      <div className="inline-flex shrink-0 flex-wrap items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={copyingPortalUserId === u.id}
                          onClick={() => handleCopyClientPortalLink(u, false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-600 hover:text-white disabled:opacity-50"
                          title="Salin Tautan Portal Persetujuan Klien untuk dikirim ke PIC Perusahaan"
                        >
                          <Link2 className="h-3 w-3" />
                          <span>Link Portal</span>
                        </button>
                        <button
                          type="button"
                          disabled={copyingPortalUserId === u.id}
                          onClick={() => handleCopyClientPortalLink(u, true)}
                          className="rounded border border-sky-300 bg-white p-1 text-sky-700 hover:bg-sky-50 disabled:opacity-50"
                          title="Buka Pratinjau Portal Klien di Tab Baru"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </button>
                        {onNavigateToModule && (
                          <button
                            type="button"
                            onClick={() => onNavigateToModule('job-orders', u.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                            title="Buat Job Order & Terbitkan Lowongan untuk User ini"
                          >
                            <Briefcase className="h-3 w-3" />
                            <span>+ Lowongan</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUserId(u.id);
                            setEditingUserCode(u.user_code);
                            setUserNameInput(u.user_name);
                            setUserProvinceId(u.province_id || '');
                            setUserBranchId(u.branch_id || '');
                          }}
                          className="rounded border border-stone-300 bg-white p-1 text-stone-700 hover:border-[#B87A68]"
                          title="Edit User"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u.id)}
                          className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                          title="Hapus User"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </form>

        {/* Form & CRUD Site User Terintegrasi Area & Cabang */}
        <form
          onSubmit={handleSaveSite}
          className="space-y-4 rounded-3xl border border-[#B87A68]/20 bg-white/95 p-5 shadow-sm lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#B87A68]" />
              <div>
                <h2 className="text-base font-extrabold text-[#3B261D]">
                  {editingSiteId
                    ? 'Edit Site Penempatan User'
                    : 'Daftar & Tambah Site Penempatan User'}
                </h2>
                <p className="text-[11px] text-stone-500">
                  Otomatis terisi juga saat Site diinput manual pada modul Job Order &amp; Lowongan Kerja.
                </p>
              </div>
            </div>

            {editingSiteId && (
              <button
                type="button"
                onClick={() => {
                  setEditingSiteId(null);
                  setSiteNameInput('');
                }}
                className="rounded-lg border border-stone-300 px-3 py-1 text-xs font-bold text-stone-700"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Pilih User (Kode Unik - Nama User) *
              </label>
              <select
                required
                value={selectedUserId}
                onChange={(e) => handleSelectUserForSite(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
              >
                <option value="">-- Pilih User --</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.user_code} - {u.user_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Area Site (Provinsi) *
              </label>
              <select
                required
                value={selectedProvinceId}
                onChange={(e) => {
                  setSelectedProvinceId(e.target.value);
                  setSelectedBranchId('');
                }}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
              >
                <option value="">-- Pilih Area (Provinsi) --</option>
                {provinces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Cabang Operasional *
              </label>
              <select
                required
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
              >
                <option value="">-- Pilih Cabang --</option>
                {(filteredBranches.length > 0 ? filteredBranches : branches).map(
                  (b) => (
                    <option key={b.id} value={b.id}>
                      {b.code ? `${b.code} - ${b.name}` : b.name}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Nama Site Penempatan *
              </label>
              <input
                type="text"
                required
                value={siteNameInput}
                onChange={(e) => setSiteNameInput(e.target.value)}
                placeholder="Contoh: MANDIRI KC Jakarta Pulogadung"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSite}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B87A68] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#a66957]"
            >
              <Plus className="h-4 w-4" />
              <span>
                {editingSiteId ? 'Simpan Perubahan Site' : 'Simpan Site User'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Tabel Database User, Site, Area & Cabang Terintegrasi Dua Arah */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <h3 className="text-sm font-extrabold text-[#3B261D]">
            Database User, Site, Area &amp; Cabang Terintegrasi ({filteredSites.length} Site)
          </h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Kode User / Nama / Site / Area..."
              className="w-64 rounded-xl border border-stone-300 py-1.5 pl-9 pr-3 text-sm text-stone-900"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
            <thead className="bg-[#3B261D] text-xs uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">Kode Unik User</th>
                <th className="px-4 py-3">Nama User</th>
                <th className="px-4 py-3">Nama Site Penempatan</th>
                <th className="px-4 py-3">Area User (Provinsi)</th>
                <th className="px-4 py-3">Cabang Operasional</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-stone-500">
                    Memuat database user...
                  </td>
                </tr>
              ) : filteredSites.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-stone-500">
                    Belum ada data site user. Site juga akan terisi otomatis saat Anda menerbitkan Lowongan / Job Order.
                  </td>
                </tr>
              ) : (
                filteredSites.map((s) => (
                  <tr
                    key={s.id}
                    className={`hover:bg-[#FDF8F3] ${
                      selectedUserId === s.client_user_id ? 'bg-[#FAF0E6]/50' : ''
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-[#3B261D]">
                      {s.client_users?.user_code || '-'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">
                      {s.client_users?.user_name || '-'}
                    </td>
                    <td className="px-4 py-3 font-medium text-stone-800">
                      {s.site_name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-700">
                      {onNavigateToModule && s.province_id ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToModule('area-branch', s.province_id!)
                          }
                          className="underline decoration-[#B87A68] underline-offset-2 hover:text-[#B87A68]"
                        >
                          {s.provinces?.name || '-'}
                        </button>
                      ) : (
                        s.provinces?.name || '-'
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-700">
                      {s.branches?.name || '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {onNavigateToModule && (
                          <button
                            type="button"
                            onClick={() => onNavigateToModule('job-orders', s.client_user_id)}
                            className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                            title="Buat Job Order & Lowongan untuk Site ini"
                          >
                            + JO / Lowongan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleEditSite(s)}
                          className="rounded-lg border border-stone-300 p-1.5 text-stone-700 hover:border-[#B87A68]"
                          title="Edit Site"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSite(s.id)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Hapus Site"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
  );
}
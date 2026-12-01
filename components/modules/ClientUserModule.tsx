'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Edit3,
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
  created_at: string;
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
  focusedUserId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

export default function ClientUserModule({
  focusedUserId = null,
  onNavigateToModule,
}: ClientUserModuleProps) {
  const supabase = createClient();

  const [users, setUsers] = useState<ClientUserRecord[]>([]);
  const [sites, setSites] = useState<ClientSiteRecord[]>([]);
  const [provinces, setProvinces] = useState<ProvinceItem[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);

  // CRUD User
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userNameInput, setUserNameInput] = useState('');

  // CRUD Site User
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState(focusedUserId || '');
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
      const [userRes, siteRes, provRes, brRes] = await Promise.all([
        supabase
          .from('client_users')
          .select('*')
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
          .from('branches')
          .select('id, code, name, province_id')
          .order('name', { ascending: true }),
      ]);

      if (userRes.error) setErrorMsg(userRes.error.message);
      else {
        setUsers((userRes.data || []) as ClientUserRecord[]);
        if (focusedUserId) setSelectedUserId(focusedUserId);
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
    } finally {
      setLoading(false);
    }
  }, [supabase, focusedUserId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!userNameInput.trim()) {
      setErrorMsg('Nama User wajib diisi.');
      return;
    }

    setSavingUser(true);
    try {
      if (editingUserId) {
        const { error } = await supabase
          .from('client_users')
          .update({ user_name: userNameInput.trim() })
          .eq('id', editingUserId);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setEditingUserId(null);
        setUserNameInput('');
        setSuccessMsg('Nama User berhasil diperbarui di seluruh tabel terintegrasi.');
      } else {
        const { data, error } = await supabase
          .from('client_users')
          .insert({ user_name: userNameInput.trim() })
          .select('*')
          .single();

        if (error) {
          setErrorMsg(error.message);
          return;
        }

        const created = data as ClientUserRecord;
        setUserNameInput('');
        setSelectedUserId(created.id);
        setSuccessMsg(
          `User ${created.user_name} tersimpan dengan Kode Unik ${created.user_code}.`
        );
      }

      loadData();
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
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
    setSuccessMsg('User dan site terkait berhasil dihapus.');
    loadData();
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
        setSuccessMsg('Site User berhasil ditambahkan.');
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

  const filteredBranches = selectedProvinceId
    ? branches.filter((b) => b.province_id === selectedProvinceId)
    : branches;

  const filteredSites = sites.filter((s) => {
    if (selectedUserId && !searchQuery && s.client_user_id !== selectedUserId) {
      // Tetap tampilkan semua jika filter tidak dikunci, atau sorot yang dipilih
    }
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
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600"/>
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600"/>
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form & CRUD Kode Unik User Terdaftar */}
        <form
          onSubmit={handleSaveUser}
          className="space-y-4 rounded-3xl border border-[#B87A68]/20 bg-white/95 p-5 shadow-sm lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#B87A68]"/>
              <h2 className="text-base font-extrabold text-[#3B261D]">
                {editingUserId ? 'Edit User (Klien)' : 'Registrasi User (Klien)'}
              </h2>
            </div>
            <span className="rounded-lg bg-[#3B261D] px-2.5 py-1 font-mono text-xs font-bold text-[#E2A97E]">
              USR-XXX
            </span>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Nama User (Perusahaan Klien) *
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

          <div className="flex justify-end gap-2">
            {editingUserId && (
              <button
                type="button"
                onClick={() => {
                  setEditingUserId(null);
                  setUserNameInput('');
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
              <Plus className="h-4 w-4 text-[#E2A97E]"/>
              <span>
                {editingUserId
                  ? 'Simpan Perubahan User'
                  : 'Generate Kode & Simpan User'}
              </span>
            </button>
          </div>

          <div className="border-t border-stone-100 pt-3">
            <p className="mb-2 text-xs font-extrabold text-[#3B261D]">
              Kode Unik User Terdaftar ({users.length})
            </p>
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {users.map((u) => (
                <div
                  key={u.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                    selectedUserId === u.id
                      ? 'border-[#B87A68] bg-[#FAF0E6] font-bold text-[#3B261D]'
                      : 'border-stone-200 bg-stone-50 text-stone-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedUserId(u.id)}
                    className="flex-1 text-left"
                  >
                    <span className="mr-2 font-mono font-extrabold text-[#3B261D]">
                      {u.user_code}
                    </span>
                    <span>{u.user_name}</span>
                  </button>

                  <div className="ml-2 inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUserId(u.id);
                        setUserNameInput(u.user_name);
                      }}
                      className="rounded border border-stone-300 bg-white p-1 text-stone-700 hover:border-[#B87A68]"
                      title="Edit User"
                    >
                      <Edit3 className="h-3 w-3"/>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(u.id)}
                      className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                      title="Hapus User"
                    >
                      <Trash2 className="h-3 w-3"/>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Form & CRUD Site User Terintegrasi Area & Cabang */}
        <form
          onSubmit={handleSaveSite}
          className="space-y-4 rounded-3xl border border-[#B87A68]/20 bg-white/95 p-5 shadow-sm lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#B87A68]"/>
              <h2 className="text-base font-extrabold text-[#3B261D]">
                {editingSiteId
                  ? 'Edit Site User'
                  : 'Tambah Site User (Terintegrasi Area & Cabang)'}
              </h2>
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
                onChange={(e) => setSelectedUserId(e.target.value)}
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
                Area User (Provinsi) *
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
                Cabang User *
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
                Nama Site User *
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
              <Plus className="h-4 w-4"/>
              <span>
                {editingSiteId ? 'Simpan Perubahan Site' : 'Simpan Site User'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Tabel Database User, Site, Area & Cabang Terintegrasi dengan CRUD */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <h3 className="text-sm font-extrabold text-[#3B261D]">
            Database User, Site, Area &amp; Cabang Terintegrasi
          </h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400"/>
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
                <th className="px-4 py-3">Nama Site User</th>
                <th className="px-4 py-3">Area User (Provinsi)</th>
                <th className="px-4 py-3">Cabang User</th>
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
                    Belum ada data site user.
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
                        <button
                          type="button"
                          onClick={() => handleEditSite(s)}
                          className="rounded-lg border border-stone-300 p-1.5 text-stone-700 hover:border-[#B87A68]"
                          title="Edit Site"
                        >
                          <Edit3 className="h-3.5 w-3.5"/>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSite(s.id)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Hapus Site"
                        >
                          <Trash2 className="h-3.5 w-3.5"/>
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
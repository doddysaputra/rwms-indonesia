'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Edit3,
  KeyRound,
  Search,
  ShieldCheck,
  UserCog,
  UserPlus,
} from 'lucide-react';

interface BranchOption {
  id: string;
  code?: string | null;
  name: string;
}

interface StaffProfileRecord {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: string;
  branch_id?: string | null;
  is_active: boolean;
  created_at?: string;
  last_sign_in_at?: string | null;
  branches?: {
    id: string;
    code?: string | null;
    name: string;
  } | null;
}

const ROLE_OPTIONS = [
  {
    value: 'SUPER_ADMIN',
    label: 'SUPER_ADMIN — Super Admin Pusat (Akses Penuh & Manajemen Akun)',
    requiresBranch: false,
  },
  {
    value: 'DIREKSI',
    label: 'DIREKSI — Direksi (Monitoring Nasional & Semua Cabang)',
    requiresBranch: false,
  },
  {
    value: 'GM_OPERATIONAL',
    label: 'GM_OPERATIONAL — GM Operasional (Operasional Nasional)',
    requiresBranch: false,
  },
  {
    value: 'HR_MANAGER',
    label: 'HR_MANAGER — HR Manager Pusat (SDM, PKWT & Surat Tugas)',
    requiresBranch: false,
  },
  {
    value: 'BRANCH_ADMIN',
    label: 'BRANCH_ADMIN — Admin Cabang (Terkunci pada 1 Cabang)',
    requiresBranch: true,
  },
  {
    value: 'RECRUITER',
    label: 'RECRUITER — Staf Rekrutmen Cabang (Screening & Talent Pool)',
    requiresBranch: true,
  },
  {
    value: 'KORLAP',
    label: 'KORLAP — Koordinator Lapangan Cabang (Monitoring Personel)',
    requiresBranch: true,
  },
  {
    value: 'APPLICANT',
    label: 'APPLICANT — Pelamar Portal Publik (Diblokir dari Dashboard)',
    requiresBranch: false,
  },
];

const BRANCH_SCOPED_ROLES = new Set([
  'BRANCH_ADMIN',
  'ADMIN_CABANG',
  'RECRUITER',
  'KORLAP',
]);

export default function StaffAccountModule({
  currentUserEmail = '',
}: {
  currentUserEmail?: string;
}) {
  const supabase = createClient();

  const [accounts, setAccounts] = useState<StaffProfileRecord[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form Tambah / Ubah Akun Staf
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('BRANCH_ADMIN');
  const [branchId, setBranchId] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Filter tabel
  const [searchQuery, setSearchQuery] = useState('');
  const [roleGroupFilter, setRoleGroupFilter] = useState<'STAFF' | 'ALL' | 'APPLICANT'>('STAFF');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [branchRes, profileRes, authRpcRes] = await Promise.all([
        supabase
          .from('branches')
          .select('id, code, name')
          .eq('is_active', true)
          .order('name', { ascending: true }),
        supabase
          .from('user_profiles')
          .select('*, branches(id, code, name)')
          .order('created_at', { ascending: false }),
        supabase.rpc('admin_list_auth_users'),
      ]);

      const branchList = (branchRes.data as BranchOption[]) || [];
      setBranches(branchList);

      const profileRows = (profileRes.data as StaffProfileRecord[]) || [];
      const profileMap = new Map<string, StaffProfileRecord>();
      for (const p of profileRows) {
        profileMap.set(p.id, p);
      }

      // Gabungkan dengan auth.users apabila ada akun yang baru daftar dan belum masuk user_profiles
      const authUsers = (!authRpcRes.error && Array.isArray(authRpcRes.data)
        ? authRpcRes.data
        : []) as Array<{
        id: string;
        email: string;
        full_name: string;
        auth_role: string;
        created_at: string;
        last_sign_in_at: string | null;
      }>;

      const merged: StaffProfileRecord[] = [...profileRows];
      for (const au of authUsers) {
        const existing = profileMap.get(au.id);
        if (existing) {
          existing.last_sign_in_at = au.last_sign_in_at;
        } else {
          merged.push({
            id: au.id,
            full_name: au.full_name || au.email,
            email: au.email,
            phone: null,
            role: au.auth_role || 'APPLICANT',
            branch_id: null,
            is_active: true,
            created_at: au.created_at,
            last_sign_in_at: au.last_sign_in_at,
            branches: null,
          });
        }
      }

      setAccounts(merged);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setFullName('');
    setEmail('');
    setPassword('');
    setPhone('');
    setRole('BRANCH_ADMIN');
    setBranchId('');
    setIsActive(true);
  };

  const handleEditAccount = (acc: StaffProfileRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(acc.id);
    setFullName(acc.full_name || '');
    setEmail(acc.email || '');
    setPassword('');
    setPhone(acc.phone || '');
    setRole(String(acc.role || 'BRANCH_ADMIN').toUpperCase());
    setBranchId(acc.branch_id || '');
    setIsActive(acc.is_active !== false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const normalizedRole = role.toUpperCase();
    const isSelf =
      currentUserEmail &&
      email.trim().toLowerCase() === currentUserEmail.trim().toLowerCase();

    if (isSelf && (normalizedRole !== 'SUPER_ADMIN' || !isActive)) {
      setErrorMsg(
        'Perlindungan Keamanan: Anda tidak dapat menurunkan role atau menonaktifkan akun SUPER_ADMIN milik Anda sendiri.'
      );
      return;
    }

    if (BRANCH_SCOPED_ROLES.has(normalizedRole) && !branchId) {
      setErrorMsg(
        `Cabang Operasional wajib dipilih untuk role ${normalizedRole} agar data terkunci pada cabangnya.`
      );
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/admin/staff-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          role: normalizedRole,
          branchId: branchId || null,
          isActive,
          password: password.trim() || null,
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.ok) {
        setErrorMsg(result.message || 'Gagal menyimpan pengaturan akun staf.');
        return;
      }

      setSuccessMsg(result.message || 'Pengaturan akun staf berhasil disimpan.');
      resetForm();
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan akun.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleActive = async (acc: StaffProfileRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const isSelf =
      currentUserEmail &&
      acc.email.trim().toLowerCase() === currentUserEmail.trim().toLowerCase();
    if (isSelf) {
      setErrorMsg('Akun SUPER_ADMIN yang sedang aktif tidak dapat dinonaktifkan.');
      return;
    }

    const nextActive = !acc.is_active;
    const { error } = await supabase
      .from('user_profiles')
      .update({ is_active: nextActive, updated_at: new Date().toISOString() })
      .eq('id', acc.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setSuccessMsg(
      `Status akun ${acc.email} diubah menjadi ${nextActive ? 'AKTIF' : 'NONAKTIF'}.`
    );
    await loadData();
  };

  const filteredAccounts = accounts.filter((acc) => {
    const upperRole = String(acc.role || '').toUpperCase();
    if (roleGroupFilter === 'STAFF' && upperRole === 'APPLICANT') return false;
    if (roleGroupFilter === 'APPLICANT' && upperRole !== 'APPLICANT') return false;

    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (acc.full_name || '').toLowerCase().includes(q) ||
      (acc.email || '').toLowerCase().includes(q) ||
      upperRole.toLowerCase().includes(q) ||
      (acc.branches?.name || '').toLowerCase().includes(q) ||
      (acc.branches?.code || '').toLowerCase().includes(q)
    );
  });

  const internalStaffCount = accounts.filter(
    (a) => String(a.role || '').toUpperCase() !== 'APPLICANT'
  ).length;
  const branchAdminCount = accounts.filter((a) =>
    BRANCH_SCOPED_ROLES.has(String(a.role || '').toUpperCase())
  ).length;

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Header & Ringkasan Hak Akses */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 text-[#B87A68]" />
            <h1 className="text-base font-extrabold text-[#3B261D]">
              Manajemen Akun Staf, Role &amp; Pembatasan Cabang
            </h1>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Atur akun tim operasional Pusat maupun Cabang. Staf dengan role cabang otomatis terkunci hanya pada data cabang yang ditugaskan.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2">
            <span className="text-stone-500">Total Staf Internal: </span>
            <strong className="text-[#3B261D]">{internalStaffCount}</strong>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
            <span className="text-amber-800">Admin &amp; Tim Cabang: </span>
            <strong className="text-amber-950">{branchAdminCount}</strong>
          </div>
        </div>
      </div>

      {/* Form Tambah / Ubah Hak Akses Akun */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#B87A68]" />
            <h2 className="text-sm font-bold text-[#3B261D]">
              {editingId
                ? `Edit Hak Akses & Cabang: ${email}`
                : 'Tambah Akun Staf Baru / Atur Role Akun Terdaftar'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-stone-300 px-3 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="mb-1 block font-semibold text-stone-700">
              Nama Lengkap Staf *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1 block font-semibold text-stone-700">
              Email Login *
            </label>
            <input
              type="email"
              required
              readOnly={Boolean(editingId)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staf.cabang@baniismail.co.id"
              className={`w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none ${
                editingId ? 'bg-stone-100 text-stone-600' : 'bg-white'
              }`}
            />
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1 flex items-center gap-1 font-semibold text-stone-700">
              <KeyRound className="h-3.5 w-3.5 text-[#B87A68]" />
              <span>
                {editingId
                  ? 'Reset Password Baru (Kosongkan jika tetap)'
                  : 'Password Awal (Min. 6 karakter)'}
              </span>
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editingId ? '•••••••• (opsional)' : 'Minimal 6 karakter'}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="mb-1 block font-semibold text-stone-700">
              Role / Tingkatan Hak Akses *
            </label>
            <select
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1 block font-semibold text-stone-700">
              Cabang Operasional{' '}
              {BRANCH_SCOPED_ROLES.has(role.toUpperCase())
                ? '* (Wajib untuk Role Cabang)'
                : '(Opsional / Semua Cabang)'}
            </label>
            <select
              required={BRANCH_SCOPED_ROLES.has(role.toUpperCase())}
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="">
                {BRANCH_SCOPED_ROLES.has(role.toUpperCase())
                  ? '-- Pilih Cabang Operasional --'
                  : '-- Kantor Pusat (Akses Semua Cabang) --'}
              </option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code ? `[${b.code}] ${b.name}` : b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block font-semibold text-stone-700">
              No. WhatsApp / Status Akun
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812..."
                className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
              />
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-2 font-semibold text-stone-800">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-3.5 w-3.5 accent-emerald-600"
                />
                <span>Aktif</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-stone-500">
            Catatan: Pembuatan akun login baru langsung dari form ini menggunakan <code>SUPABASE_SERVICE_ROLE_KEY</code> pada environment server.
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#523629] disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4 text-[#E2A97E]" />
            <span>
              {saving
                ? 'Menyimpan...'
                : editingId
                ? 'Simpan Perubahan Akun'
                : 'Simpan & Aktifkan Akun Staf'}
            </span>
          </button>
        </div>
      </form>

      {/* Tabel Daftar Akun & Hak Akses */}
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRoleGroupFilter('STAFF')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                roleGroupFilter === 'STAFF'
                  ? 'bg-[#3B261D] text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Staf Internal ({internalStaffCount})
            </button>
            <button
              type="button"
              onClick={() => setRoleGroupFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                roleGroupFilter === 'ALL'
                  ? 'bg-[#3B261D] text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Semua Akun ({accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setRoleGroupFilter('APPLICANT')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                roleGroupFilter === 'APPLICANT'
                  ? 'bg-[#3B261D] text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Akun Pelamar ({accounts.length - internalStaffCount})
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama / email / role / cabang..."
              className="w-64 rounded-lg border border-stone-300 py-1.5 pl-8 pr-3 text-xs text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
            <thead className="bg-[#3B261D] uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">Nama &amp; Email</th>
                <th className="px-4 py-3">Role Sistem</th>
                <th className="px-4 py-3">Cakupan Cabang</th>
                <th className="px-4 py-3">Status Akses</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                    Memuat daftar akun dan hak akses...
                  </td>
                </tr>
              ) : filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                    Tidak ada akun yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const upperRole = String(acc.role || '').toUpperCase();
                  const isApplicant = upperRole === 'APPLICANT';
                  const isSuperAdmin = upperRole === 'SUPER_ADMIN';

                  return (
                    <tr key={acc.id} className="hover:bg-stone-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-stone-900">
                          {acc.full_name || '-'}
                        </div>
                        <div className="font-mono text-[11px] text-stone-600">
                          {acc.email}
                        </div>
                        {acc.phone && (
                          <div className="text-[11px] text-stone-400">{acc.phone}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                            isSuperAdmin
                              ? 'bg-[#3B261D] text-[#E2A97E]'
                              : isApplicant
                              ? 'bg-stone-100 text-stone-600'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {upperRole || 'BELUM DIATUR'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {acc.branches?.name ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-stone-800">
                            <Building2 className="h-3.5 w-3.5 text-[#B87A68]" />
                            {acc.branches.code
                              ? `[${acc.branches.code}] ${acc.branches.name}`
                              : acc.branches.name}
                          </span>
                        ) : isApplicant ? (
                          <span className="text-stone-400">Portal Pelamar Publik</span>
                        ) : (
                          <span className="font-semibold text-emerald-700">
                            Kantor Pusat (Semua Cabang)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {acc.is_active !== false ? (
                          <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            AKTIF
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                            NONAKTIF
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditAccount(acc)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#B87A68] bg-amber-50/70 px-2.5 py-1.5 font-semibold text-[#3B261D] hover:bg-[#3B261D] hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Atur Role &amp; Cabang</span>
                          </button>
                          {!isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => handleQuickToggleActive(acc)}
                              className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                                acc.is_active !== false
                                  ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white'
                              }`}
                            >
                              {acc.is_active !== false ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
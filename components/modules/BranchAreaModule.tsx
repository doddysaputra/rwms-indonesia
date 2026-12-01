'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Globe2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';

export default function BranchAreaModule() {
  const supabase = createClient();

  const [provinces, setProvinces] = useState<Array<{ id: string; name: string }>>(
    []
  );
  const [branches, setBranches] = useState<Array<Record<string, unknown>>>([]);
  const [selectedProvId, setSelectedProvId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Form Tambah / Edit Cabang
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [minQuota, setMinQuota] = useState<number>(10);

  // Paginasi Halaman
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10;

  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    const [provRes, brRes] = await Promise.all([
      supabase.from('provinces').select('id, name').order('name'),
      supabase
        .from('branches')
        .select('*, provinces(name)')
        .order('code', { ascending: true }),
    ]);

    if (provRes.data) setProvinces(provRes.data);
    if (brRes.data) setBranches(brRes.data);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setProvinceId('');
    setName('');
    setCity('');
    setMinQuota(10);
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setToast(null);

    if (!provinceId || !name.trim()) {
      setErrorMsg('Area (Provinsi) dan Nama Cabang wajib diisi.');
      return;
    }

    const generatedCode =
      code.trim().toUpperCase() ||
      `CAB-${name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 3)}-${Math.floor(10 + Math.random() * 89)}`;

    const payload = {
      code: generatedCode,
      province_id: provinceId,
      name: name.trim(),
      city: city.trim() || null,
      min_talent_pool_quota: minQuota,
    };

    if (editingId) {
      const { error } = await supabase
        .from('branches')
        .update(payload)
        .eq('id', editingId);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setToast('Cabang operasional berhasil diperbarui.');
    } else {
      const { error } = await supabase.from('branches').insert(payload);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setToast('Cabang operasional baru berhasil disimpan.');
    }

    resetForm();
    await loadData();
  };

  const handleDeleteBranch = async (id: string) => {
    await supabase.from('branches').delete().eq('id', id);
    setToast('Cabang operasional telah dihapus.');
    await loadData();
  };

  const filteredBranches = branches.filter((b) => {
    if (selectedProvId && String(b.province_id) !== selectedProvId) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const prov = b.provinces as { name?: string } | null;
    return (
      String(b.code || '').toLowerCase().includes(q) ||
      String(b.name || '').toLowerCase().includes(q) ||
      String(b.city || '').toLowerCase().includes(q) ||
      String(prov?.name || '').toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredBranches.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBranches = filteredBranches.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <div className="space-y-6">
      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-bold text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Filter 38 Provinsi */}
      <div className="rounded-3xl border border-[#B87A68]/25 bg-white/90 p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
            <Globe2 className="h-4 w-4 text-[#B87A68]" />
            <span>Area Operasional Nasional ({provinces.length} Provinsi)</span>
          </div>
          {selectedProvId && (
            <button
              type="button"
              onClick={() => {
                setSelectedProvId('');
                setCurrentPage(1);
              }}
              className="text-xs font-bold text-[#9A6351] underline"
            >
              Tampilkan Semua Provinsi
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {provinces.map((p) => {
            const count = branches.filter(
              (b) => String(b.province_id) === p.id
            ).length;
            const active = selectedProvId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedProvId(active ? '' : p.id);
                  setCurrentPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'border-[#3B261D] bg-[#3B261D] text-[#E2A97E]'
                    : count > 0
                    ? 'border-[#B87A68]/40 bg-[#FAF0E6] text-[#3B261D]'
                    : 'border-stone-200 bg-white text-stone-500'
                }`}
              >
                {p.name} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Form Tambah / Edit Cabang */}
      <form
        onSubmit={handleSaveBranch}
        className="rounded-3xl border border-[#B87A68]/25 bg-white/90 p-5 shadow-sm"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#3B261D]">
            {editingId ? 'Edit Cabang Operasional' : 'Tambah Cabang Operasional'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-stone-600 underline"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-xs font-bold">Kode Cabang</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CAB-XXX"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-xs font-bold uppercase"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Area (Provinsi) *</label>
            <select
              required
              value={provinceId}
              onChange={(e) => setProvinceId(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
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
            <label className="mb-1 block text-xs font-bold">Nama Cabang *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cabang Bekasi"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Kota / Kabupaten</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Kota Bekasi"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Kuota Min. Pool</label>
            <input
              type="number"
              min={1}
              value={minQuota}
              onChange={(e) => setMinQuota(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-xs font-bold"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#3B261D] px-4 py-2.5 text-xs font-extrabold text-[#E2A97E] hover:bg-[#54372A]"
            >
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'Update Cabang' : 'Simpan Cabang'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Tabel Daftar Cabang Operasional + CRUD + Paginasi */}
      <div className="rounded-3xl border border-[#B87A68]/25 bg-white/90 p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-[#3B261D]">
            Daftar Cabang Operasional PT. Bani Ismail Indonesia (
            {filteredBranches.length} Cabang)
          </h3>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#9A6351]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari kode / cabang / provinsi..."
              className="w-full rounded-xl border border-[#B87A68]/30 bg-[#FDF8F3] py-1.5 pl-8 pr-3 text-xs font-semibold"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#3B261D] text-[#E2A97E]">
              <tr>
                <th className="px-3 py-2.5">Kode Cabang</th>
                <th className="px-3 py-2.5">Nama Cabang</th>
                <th className="px-3 py-2.5">Area (Provinsi)</th>
                <th className="px-3 py-2.5">Kota / Kabupaten</th>
                <th className="px-3 py-2.5">Kuota Talent Pool</th>
                <th className="px-3 py-2.5 text-right">Aksi CRUD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {paginatedBranches.map((br) => {
                const prov = br.provinces as { name?: string } | null;
                return (
                  <tr key={String(br.id)} className="hover:bg-[#FAF0E6]/50">
                    <td className="px-3 py-2.5 font-mono font-extrabold text-[#9A6351]">
                      {String(br.code)}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#3B261D]">
                      {String(br.name)}
                    </td>
                    <td className="px-3 py-2.5">{prov?.name || '-'}</td>
                    <td className="px-3 py-2.5">{String(br.city || '-')}</td>
                    <td className="px-3 py-2.5 font-mono font-bold">
                      {String(br.min_talent_pool_quota || 10)} Personel
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(String(br.id));
                            setCode(String(br.code || ''));
                            setProvinceId(String(br.province_id || ''));
                            setName(String(br.name || ''));
                            setCity(String(br.city || ''));
                            setMinQuota(Number(br.min_talent_pool_quota || 10));
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="rounded-lg border border-amber-300 bg-amber-50 p-1.5 text-amber-800"
                          title="Edit Cabang"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBranch(String(br.id))}
                          className="rounded-lg border border-red-300 bg-red-50 p-1.5 text-red-700"
                          title="Hapus Cabang"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Kontrol Paginasi */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3 text-xs font-bold text-[#5C3D30]">
          <span>
            Halaman {safePage} dari {totalPages} ({filteredBranches.length} total
            cabang)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 disabled:opacity-40"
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
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';

interface CandidateOption {
  id: string;
  nip: string | null;
  full_name: string;
}

interface BankAccountRecord {
  id: string;
  candidate_id: string;
  bank_or_ewallet_name: string;
  account_number: string;
  account_holder_name: string;
  created_at: string;
  candidates?: {
    id: string;
    nip: string | null;
    full_name: string;
  } | null;
}

interface BankAccountModuleProps {
  focusedCandidateId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

const BANK_DAN_EWALLET_INDONESIA = [
  'Bank Mandiri',
  'Bank Rakyat Indonesia (BRI)',
  'Bank Negara Indonesia (BNI)',
  'Bank Central Asia (BCA)',
  'Bank Syariah Indonesia (BSI)',
  'Bank Tabungan Negara (BTN)',
  'CIMB Niaga',
  'Bank Danamon Indonesia',
  'Bank Permata',
  'OCBC Indonesia',
  'Panin Bank',
  'Maybank Indonesia',
  'Bank Mega',
  'Bank Sinarmas',
  'Bank BTPN / Jenius',
  'SeaBank Indonesia',
  'Bank Jago',
  'blu by BCA Digital',
  'Allo Bank Indonesia',
  'Bank Neo Commerce (BNC)',
  'Bank DBS Indonesia',
  'Bank UOB Indonesia',
  'Bank HSBC Indonesia',
  'Bank Commonwealth',
  'Bank Muamalat Indonesia',
  'Bank Mega Syariah',
  'BCA Syariah',
  'Bank DKI',
  'Bank BJB (Jawa Barat & Banten)',
  'Bank Jateng',
  'Bank Jatim',
  'Bank DIY',
  'Bank Sumut',
  'Bank Nagari (Sumatera Barat)',
  'Bank Riau Kepri Syariah',
  'Bank Sumsel Babel',
  'Bank Lampung',
  'Bank Jambi',
  'Bank Bengkulu',
  'Bank Aceh Syariah',
  'Bank Kalbar',
  'Bank Kalteng',
  'Bank Kalsel',
  'Bank Kaltimtara',
  'Bank Sulselbar',
  'Bank SulutGo',
  'Bank Sulteng',
  'Bank Sultra',
  'Bank BPD Bali',
  'Bank NTB Syariah',
  'Bank NTT',
  'Bank Maluku Malut',
  'Bank Papua',
  'GoPay',
  'OVO',
  'DANA',
  'ShopeePay',
  'LinkAja',
  'AstraPay',
  'i.saku',
];

export default function BankAccountModule({
  focusedCandidateId = null,
  onNavigateToModule,
}: BankAccountModuleProps) {
  const supabase = createClient();

  const [accounts, setAccounts] = useState<BankAccountRecord[]>([]);
  const [candidates, setCandidates] = useState<CandidateOption[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [candidateId, setCandidateId] = useState(focusedCandidateId || '');
  const [bankOrEwallet, setBankOrEwallet] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [accRes, candRes] = await Promise.all([
        supabase
          .from('employee_bank_accounts')
          .select('*, candidates(id, nip, full_name)')
          .order('created_at', { ascending: false }),
        supabase
          .from('candidates')
          .select('id, nip, full_name')
          .order('full_name', { ascending: true }),
      ]);

      if (accRes.error) {
        setErrorMsg(accRes.error.message);
      } else {
        setAccounts((accRes.data || []) as unknown as BankAccountRecord[]);
      }

      if (!candRes.error && candRes.data) {
        const list = candRes.data as CandidateOption[];
        setCandidates(list);
        if (focusedCandidateId) {
          setCandidateId(focusedCandidateId);
          const found = list.find((c) => c.id === focusedCandidateId);
          if (found && !accountHolderName) {
            setAccountHolderName(found.full_name.toUpperCase());
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, [supabase, focusedCandidateId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setCandidateId('');
    setBankOrEwallet('');
    setAccountNumber('');
    setAccountHolderName('');
  };

  const handleCandidateSelect = (selectedId: string) => {
    setCandidateId(selectedId);
    const found = candidates.find((c) => c.id === selectedId);
    if (found && !editingId) {
      setAccountHolderName(found.full_name.toUpperCase());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!candidateId) {
      setErrorMsg('Tenaga Kerja wajib dipilih.');
      return;
    }
    if (!bankOrEwallet) {
      setErrorMsg('Nama Bank / e-Wallet wajib dipilih.');
      return;
    }
    if (!accountNumber || !/^\d+$/.test(accountNumber)) {
      setErrorMsg('Nomor Rekening / e-Wallet wajib berupa angka.');
      return;
    }
    if (!accountHolderName.trim()) {
      setErrorMsg('Nama Pemilik Rekening / e-Wallet wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        candidate_id: candidateId,
        bank_or_ewallet_name: bankOrEwallet,
        account_number: accountNumber.replace(/\D/g, ''),
        account_holder_name: accountHolderName.toUpperCase().trim(),
      };

      if (editingId) {
        const { error } = await supabase
          .from('employee_bank_accounts')
          .update(payload)
          .eq('id', editingId);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setSuccessMsg('Data rekening berhasil diperbarui.');
      } else {
        const { error } = await supabase
          .from('employee_bank_accounts')
          .insert(payload);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setSuccessMsg('Data rekening berhasil disimpan.');
      }

      resetForm();
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item: BankAccountRecord) => {
    setEditingId(item.id);
    setCandidateId(item.candidate_id);
    setBankOrEwallet(item.bank_or_ewallet_name);
    setAccountNumber(item.account_number);
    setAccountHolderName(item.account_holder_name.toUpperCase());
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    const { error } = await supabase
      .from('employee_bank_accounts')
      .delete()
      .eq('id', id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    loadData();
  };

  const filteredAccounts = accounts.filter((acc) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (acc.candidates?.nip || '').toLowerCase().includes(q) ||
      (acc.candidates?.full_name || '').toLowerCase().includes(q) ||
      acc.bank_or_ewallet_name.toLowerCase().includes(q) ||
      acc.account_number.includes(q) ||
      acc.account_holder_name.toLowerCase().includes(q)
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

      {/* Form Input Rekening */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-[#B87A68]" />
            <h2 className="text-base font-bold text-[#3B261D]">
              {editingId ? 'Edit Rekening Tenaga Kerja' : 'Modul Rekening Tenaga Kerja'}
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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Tenaga Kerja (NIP / Nama) *
            </label>
            <select
              required
              value={candidateId}
              onChange={(e) => handleCandidateSelect(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="">-- Pilih Tenaga Kerja --</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nip ? `${c.nip} - ${c.full_name}` : c.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Nama Bank / e-Wallet *
            </label>
            <select
              required
              value={bankOrEwallet}
              onChange={(e) => setBankOrEwallet(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="">-- Pilih Bank / e-Wallet --</option>
              {BANK_DAN_EWALLET_INDONESIA.map((bank) => (
                <option key={bank} value={bank}>
                  {bank}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Nomor Rekening / e-Wallet *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={accountNumber}
              onChange={(e) =>
                setAccountNumber(e.target.value.replace(/\D/g, ''))
              }
              placeholder="Angka saja"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Nama Pemilik Rekening / e-Wallet (ALL-CAPS) *
            </label>
            <input
              type="text"
              required
              value={accountHolderName}
              onChange={(e) =>
                setAccountHolderName(e.target.value.toUpperCase())
              }
              placeholder="NAMA SESUAI REKENING"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm uppercase text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#523629] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#E2A97E]" />
            <span>{editingId ? 'Simpan Perubahan' : 'Simpan Rekening'}</span>
          </button>
        </div>
      </form>

      {/* Tabel Rekening */}
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <h3 className="text-sm font-bold text-[#3B261D]">
            Daftar Rekening & e-Wallet Tenaga Kerja
          </h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari NIP / Nama / Bank / No. Rek..."
              className="w-64 rounded-lg border border-stone-300 py-1.5 pl-9 pr-3 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
            <thead className="bg-[#3B261D] text-xs uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">NIP</th>
                <th className="px-4 py-3">Nama Tenaga Kerja</th>
                <th className="px-4 py-3">Nama Bank / e-Wallet</th>
                <th className="px-4 py-3">Nomor Rekening / e-Wallet</th>
                <th className="px-4 py-3">Nama Pemilik Rekening</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-stone-500">
                    Memuat data rekening...
                  </td>
                </tr>
              ) : filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-stone-500">
                    Belum ada data rekening.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-stone-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-[#3B261D]">
                      {onNavigateToModule ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToModule('talent-pool', acc.candidate_id)
                          }
                          className="underline decoration-[#B87A68] underline-offset-2 hover:text-[#B87A68]"
                        >
                          {acc.candidates?.nip || '-'}
                        </button>
                      ) : (
                        acc.candidates?.nip || '-'
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">
                      {acc.candidates?.full_name || '-'}
                    </td>
                    <td className="px-4 py-3 font-medium text-stone-800">
                      {acc.bank_or_ewallet_name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-stone-900">
                      {acc.account_number}
                    </td>
                    <td className="px-4 py-3 font-semibold uppercase text-stone-800">
                      {acc.account_holder_name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(acc)}
                          className="rounded-lg border border-stone-300 p-1.5 text-stone-700 hover:border-[#B87A68] hover:text-[#3B261D]"
                          title="Edit"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(acc.id)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Hapus"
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
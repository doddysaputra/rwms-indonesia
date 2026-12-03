'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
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
  userRole?: string;
  userBranchId?: string | null;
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

function mapBankToDropdown(rawBank: string): string {
  const clean = String(rawBank || '').trim();
  if (!clean) return '';
  const exact = BANK_DAN_EWALLET_INDONESIA.find(
    (b) => b.toLowerCase() === clean.toLowerCase()
  );
  if (exact) return exact;
  const abbrMatch = clean.match(/\(([^)]+)\)/);
  const shortCode = abbrMatch ? abbrMatch[1].trim().toLowerCase() : clean.toLowerCase();
  const partial = BANK_DAN_EWALLET_INDONESIA.find(
    (b) =>
      b.toLowerCase().includes(shortCode) ||
      clean.toLowerCase().includes(b.toLowerCase())
  );
  return partial || clean;
}

export default function BankAccountModule({
  userRole = 'SUPER_ADMIN',
  userBranchId = null,
  focusedCandidateId = null,
  onNavigateToModule,
}: BankAccountModuleProps) {
  const supabase = createClient();
  const isSyncingRef = useRef(false);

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
          .from('candidates').select('id, nip, full_name, bank_name, bank_account_number, bank_account_name').match(userBranchId ? { branch_id: userBranchId } : {})
          .order('full_name', { ascending: true }),
      ]);

      let currentAccounts = (accRes.data || []) as unknown as BankAccountRecord[];
      const candList = (!candRes.error && candRes.data
        ? candRes.data
        : []) as CandidateOption[];

      setCandidates(candList);

      // 1. Bersihkan otomatis baris duplikat pada employee_bank_accounts (1 kandidat = 1 rekening utama)
      if (!accRes.error && currentAccounts.length > 0) {
        const seenCandidateIds = new Set<string>();
        const duplicateIds: string[] = [];
        const uniqueAccounts: BankAccountRecord[] = [];

        for (const row of currentAccounts) {
          const cid = String(row.candidate_id || '').trim();
          if (cid && seenCandidateIds.has(cid)) {
            duplicateIds.push(row.id);
          } else {
            if (cid) seenCandidateIds.add(cid);
            uniqueAccounts.push(row);
          }
        }

        currentAccounts = uniqueAccounts;

        if (duplicateIds.length > 0) {
          await supabase
            .from('employee_bank_accounts')
            .delete()
            .in('id', duplicateIds);
        }
      }

      // 2. Auto-integrasi data rekening dari Talent Pool (dengan pengunci anti-duplikasi)
      if (!accRes.error && candList.length > 0 && !isSyncingRef.current) {
        isSyncingRef.current = true;
        try {
          let mutated = false;
          for (const c of candList) {
            const cBank = mapBankToDropdown(String(c.bank_name || ''));
            const cAcc = String(c.bank_account_number || '').replace(/\D/g, '');
            const cHolder = String(c.bank_account_name || c.full_name || '')
              .trim()
              .toUpperCase();

            if (!cBank && !cAcc) continue;

            const existing = currentAccounts.find(
              (r) => String(r.candidate_id) === String(c.id)
            );

            if (!existing && cBank && cAcc) {
              const { error: insErr } = await supabase
                .from('employee_bank_accounts')
                .insert({
                  candidate_id: c.id,
                  bank_or_ewallet_name: cBank,
                  account_number: cAcc,
                  account_holder_name: cHolder,
                });
              if (!insErr) mutated = true;
            } else if (
              existing &&
              ((!String(existing.bank_or_ewallet_name || '').trim() && cBank) ||
                (!String(existing.account_number || '').trim() && cAcc))
            ) {
              const { error: updErr } = await supabase
                .from('employee_bank_accounts')
                .update({
                  bank_or_ewallet_name: cBank || existing.bank_or_ewallet_name,
                  account_number: cAcc || existing.account_number,
                  account_holder_name: cHolder || existing.account_holder_name,
                })
                .eq('id', existing.id);
              if (!updErr) mutated = true;
            }
          }

          if (mutated) {
            const refreshed = await supabase
              .from('employee_bank_accounts')
              .select('*, candidates(id, nip, full_name)')
              .order('created_at', { ascending: false });
            if (!refreshed.error && refreshed.data) {
              const seenAfter = new Set<string>();
              currentAccounts = (refreshed.data as unknown as BankAccountRecord[]).filter((r) => {
                const cid = String(r.candidate_id || '').trim();
                if (!cid) return true;
                if (seenAfter.has(cid)) return false;
                seenAfter.add(cid);
                return true;
              });
            }
          }
        } finally {
          isSyncingRef.current = false;
        }
      }

      if (accRes.error) {
        setErrorMsg(accRes.error.message);
      } else {
        setAccounts(currentAccounts);
      }

      if (focusedCandidateId) {
        setCandidateId(focusedCandidateId);
        const found = candList.find((c) => c.id === focusedCandidateId);
        if (found && !accountHolderName) {
          setAccountHolderName(found.full_name.toUpperCase());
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
      setAccountHolderName(
        String(found.bank_account_name || found.full_name).toUpperCase()
      );
      if (found.bank_name) {
        setBankOrEwallet(mapBankToDropdown(found.bank_name));
      }
      if (found.bank_account_number) {
        setAccountNumber(String(found.bank_account_number).replace(/\D/g, ''));
      }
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
      const cleanAccountNum = accountNumber.replace(/\D/g, '');
      const cleanHolder = accountHolderName.toUpperCase().trim();
      const payload = {
        candidate_id: candidateId,
        bank_or_ewallet_name: bankOrEwallet,
        account_number: cleanAccountNum,
        account_holder_name: cleanHolder,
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
      } else {
        const existingForCand = accounts.find(
          (a) => String(a.candidate_id) === String(candidateId)
        );
        if (existingForCand) {
          const { error } = await supabase
            .from('employee_bank_accounts')
            .update(payload)
            .eq('id', existingForCand.id);
          if (error) {
            setErrorMsg(error.message);
            return;
          }
        } else {
          const { error } = await supabase
            .from('employee_bank_accounts')
            .insert(payload);

          if (error) {
            setErrorMsg(error.message);
            return;
          }
        }
      }

      // Auto-update ke Data Diri & Talent Pool (tabel candidates)
      await supabase
        .from('candidates')
        .update({
          bank_name: bankOrEwallet,
          bank_account_number: cleanAccountNum,
          bank_account_name: cleanHolder,
          updated_at: new Date().toISOString(),
        })
        .eq('id', candidateId);

      setSuccessMsg(
        editingId
          ? 'Data rekening berhasil diperbarui & disinkronkan ke Talent Pool.'
          : 'Data rekening berhasil disimpan & disinkronkan ke Talent Pool.'
      );

      resetForm();
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item: BankAccountRecord) => {
    setEditingId(item.id);
    setCandidateId(item.candidate_id);
    setBankOrEwallet(mapBankToDropdown(item.bank_or_ewallet_name));
    setAccountNumber(item.account_number);
    setAccountHolderName(item.account_holder_name.toUpperCase());
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    const targetRow = accounts.find((x) => x.id === id);

    const { error } = targetRow?.candidate_id
      ? await supabase
          .from('employee_bank_accounts')
          .delete()
          .eq('candidate_id', targetRow.candidate_id)
      : await supabase
          .from('employee_bank_accounts')
          .delete()
          .eq('id', id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    // Kosongkan data rekening di Talent Pool (candidates) jika rekening dihapus
    if (targetRow?.candidate_id) {
      await supabase
        .from('candidates')
        .update({
          bank_name: null,
          bank_account_number: null,
          bank_account_name: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetRow.candidate_id);
    }

    loadData();
  };

  const getCandidateMeta = (acc: BankAccountRecord) => {
    if (acc.candidates?.full_name || acc.candidates?.nip) {
      return acc.candidates;
    }
    return candidates.find((c) => String(c.id) === String(acc.candidate_id)) || null;
  };

  const filteredAccounts = accounts.filter((acc) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const meta = getCandidateMeta(acc);
    return (
      (meta?.nip || '').toLowerCase().includes(q) ||
      (meta?.full_name || '').toLowerCase().includes(q) ||
      (acc.bank_or_ewallet_name || '').toLowerCase().includes(q) ||
      (acc.account_number || '').includes(q) ||
      (acc.account_holder_name || '').toLowerCase().includes(q)
    );
  });

  const bankOptions =
    bankOrEwallet && !BANK_DAN_EWALLET_INDONESIA.includes(bankOrEwallet)
      ? [bankOrEwallet, ...BANK_DAN_EWALLET_INDONESIA]
      : BANK_DAN_EWALLET_INDONESIA;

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
              {bankOptions.map((bank) => (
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
                filteredAccounts.map((acc) => {
                  const meta = getCandidateMeta(acc);
                  return (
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
                            {meta?.nip || '-'}
                          </button>
                        ) : (
                          meta?.nip || '-'
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-stone-900">
                        {meta?.full_name || '-'}
                      </td>
                      <td className="px-4 py-3 font-medium text-stone-800">
                        {acc.bank_or_ewallet_name || '-'}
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
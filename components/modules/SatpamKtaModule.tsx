'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import IndonesianDatePicker, {
  formatTanggalIndonesia,
} from '@/components/ui/IndonesianDatePicker';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

interface CandidateOption {
  id: string;
  nip: string | null;
  full_name: string;
}

interface SatpamKtaRecord {
  id: string;
  candidate_id: string;
  kta_number: string;
  satpam_ijazah_number: string;
  kta_expiry_date: string;
  candidates?: {
    id: string;
    nip: string | null;
    full_name: string;
  } | null;
}

interface SatpamKtaModuleProps {
  userRole?: string;
  userBranchId?: string | null;
  focusedCandidateId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

function getTodayJakartaIso(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'Asia/Jakarta',
  });
}

function hitungStatusKta(expiryDateIso: string): 'AKTIF' | 'TIDAK AKTIF' {
  if (!expiryDateIso) return 'TIDAK AKTIF';
  const todayIso = getTodayJakartaIso();
  return expiryDateIso < todayIso ? 'TIDAK AKTIF' : 'AKTIF';
}

export default function SatpamKtaModule({
  userRole = 'SUPER_ADMIN',
  userBranchId = null,
  focusedCandidateId = null,
  onNavigateToModule,
}: SatpamKtaModuleProps) {
  const supabase = createClient();

  const [records, setRecords] = useState<SatpamKtaRecord[]>([]);
  const [candidates, setCandidates] = useState<CandidateOption[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [candidateId, setCandidateId] = useState(focusedCandidateId || '');
  const [ktaNumber, setKtaNumber] = useState('');
  const [satpamIjazahNumber, setSatpamIjazahNumber] = useState('');
  const [ktaExpiryDate, setKtaExpiryDate] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ktaRes, candRes] = await Promise.all([
        supabase
          .from('satpam_kta_records')
          .select('*, candidates(id, nip, full_name)')
          .order('created_at', { ascending: false }),
        supabase
          .from('candidates').select('id, nip, full_name, nik, kta_number, reg_kta_number, kta_expiry, kta_qualification').match(userBranchId ? { branch_id: userBranchId } : {})
          .order('full_name', { ascending: true }),
      ]);

      if (ktaRes.error) {
        setErrorMsg(ktaRes.error.message);
      } else {
        setRecords((ktaRes.data || []) as unknown as SatpamKtaRecord[]);
      }

      if (!candRes.error && candRes.data) {
        setCandidates(candRes.data as unknown as CandidateOption[]);
        if (focusedCandidateId) {
          setCandidateId(focusedCandidateId);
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
    setKtaNumber('');
    setSatpamIjazahNumber('');
    setKtaExpiryDate('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!candidateId) {
      setErrorMsg('Personel Satpam wajib dipilih.');
      return;
    }
    if (!ktaNumber || !/^\d+$/.test(ktaNumber)) {
      setErrorMsg('Nomor KTA wajib berupa angka.');
      return;
    }
    if (!satpamIjazahNumber || !/^\d+$/.test(satpamIjazahNumber)) {
      setErrorMsg('Nomor Ijazah Pendidikan Satpam wajib berupa angka.');
      return;
    }
    if (!ktaExpiryDate) {
      setErrorMsg('Masa Berlaku KTA wajib dipilih.');
      return;
    }

    setSaving(true);
    try {
      const cleanKtaNumber = ktaNumber.replace(/\D/g, '');
      const cleanIjazahNumber = satpamIjazahNumber.replace(/\D/g, '');
      const payload = {
        candidate_id: candidateId,
        kta_number: cleanKtaNumber,
        satpam_ijazah_number: cleanIjazahNumber,
        kta_expiry_date: ktaExpiryDate,
      };

      const existingRecord = records.find(
        (r) => String(r.candidate_id) === String(candidateId)
      );
      const targetRecordId =
        editingId || (existingRecord?.id ? String(existingRecord.id) : null);

      if (targetRecordId) {
        const { error } = await supabase
          .from('satpam_kta_records')
          .update(payload)
          .eq('id', targetRecordId);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
      } else {
        const { error } = await supabase
          .from('satpam_kta_records')
          .insert(payload);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
      }

      const { error: candidateSyncError } = await supabase
        .from('candidates')
        .update({
          kta_number: cleanKtaNumber || null,
          reg_kta_number: cleanIjazahNumber || null,
          kta_expiry: ktaExpiryDate || null,
        })
        .eq('id', candidateId);

      if (candidateSyncError) {
        setErrorMsg(
          'Data KTA tersimpan, namun gagal sinkron ke Data Diri & Talent Pool: ' +
            candidateSyncError.message
        );
        return;
      }

      setSuccessMsg(
        targetRecordId
          ? 'Data KTA Satpam berhasil diperbarui & disinkronkan ke Data Diri & Talent Pool.'
          : 'Data KTA Satpam berhasil disimpan & disinkronkan ke Data Diri & Talent Pool.'
      );

      resetForm();
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item: SatpamKtaRecord) => {
    setEditingId(item.id);
    setCandidateId(item.candidate_id);
    setKtaNumber(item.kta_number);
    setSatpamIjazahNumber(item.satpam_ijazah_number);
    setKtaExpiryDate(item.kta_expiry_date);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    const { error } = await supabase
      .from('satpam_kta_records')
      .delete()
      .eq('id', id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    loadData();
  };

  const previewStatus = ktaExpiryDate ? hitungStatusKta(ktaExpiryDate) : null;

  const filteredRecords = records.filter((rec) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (rec.candidates?.nip || '').toLowerCase().includes(q) ||
      (rec.candidates?.full_name || '').toLowerCase().includes(q) ||
      rec.kta_number.includes(q) ||
      rec.satpam_ijazah_number.includes(q)
    );
  });

  
  // KTA_TALENT_POOL_INTEGRATION_START
  const parseKtaDate = (val: any): Date | null => {
    const raw = String(val || '').trim();
    if (!raw || raw === '-' || raw.toLowerCase() === 'dd/mm/yyyy') return null;
    const dmy = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
    if (dmy) {
      const dt = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    const dt = new Date(raw);
    return Number.isNaN(dt.getTime()) ? null : dt;
  };

  const toIsoInputDate = (val: any): string => {
    const dt = parseKtaDate(val);
    if (!dt) return '';
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  };

  const formatKtaDateId = (val: any): string => {
    const dt = parseKtaDate(val);
    if (!dt) {
      const raw = String(val || '').trim();
      return raw && raw !== '-' ? raw : '-';
    }
    return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const buildActivationBadge = (expiryRaw: any): { label: string; badgeClass: string; isActive: boolean } => {
    const dt = parseKtaDate(expiryRaw);
    if (!dt) {
      return {
        label: 'TIDAK AKTIF / BELUM ADA KTA',
        badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
        isActive: false,
      };
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expDay = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    if (expDay >= today) {
      return {
        label: 'AKTIF',
        badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        isActive: true,
      };
    }
    return {
      label: 'TIDAK AKTIF / KADALUARSA',
      badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
      isActive: false,
    };
  };

  const integratedKtaRows = (() => {
    const poolList = Array.isArray(candidates) ? (candidates as any[]) : [];
    const savedList = Array.isArray(records) ? (records as any[]) : [];

    const recByCandId = new Map<string, any>();
    const recByNip = new Map<string, any>();
    const recByName = new Map<string, any>();
    const matchedRecs = new Set<any>();

    savedList.forEach((r: any) => {
      const cId = String(r?.candidate_id ?? '').trim();
      const nip = String(r?.candidates?.nip ?? r?.nip ?? '').trim().toUpperCase();
      const nm = String(r?.candidates?.full_name ?? r?.full_name ?? '').trim().toLowerCase();
      if (cId) recByCandId.set(cId, r);
      if (nip) recByNip.set(nip, r);
      if (nm) recByName.set(nm, r);
    });

    const rows: any[] = [];
    poolList.forEach((c: any, idx: number) => {
      const cId = String(c?.id ?? '').trim();
      const nip = String(c?.nip ?? '-').trim() || '-';
      const fullName = String(c?.full_name ?? '-').trim() || '-';
      const nik = String(c?.nik ?? '').trim();
      const nmKey = fullName.toLowerCase();

      const matchedRec =
        (cId && recByCandId.get(cId)) ||
        (nip !== '-' && recByNip.get(nip.toUpperCase())) ||
        (nmKey && nmKey !== '-' && recByName.get(nmKey)) ||
        null;

      if (matchedRec) matchedRecs.add(matchedRec);

      const ktaNumber = String(matchedRec?.kta_number || c?.kta_number || '-').trim() || '-';
      const satpamIjazahNumberVal = String(matchedRec?.satpam_ijazah_number || c?.reg_kta_number || '-').trim() || '-';
      const expiryRaw = String(matchedRec?.kta_expiry_date || c?.kta_expiry || '').trim();
      const act = buildActivationBadge(expiryRaw);

      rows.push({
        rowKey: cId || ('pool-' + idx),
        recordId: matchedRec?.id ? String(matchedRec.id) : null,
        candidateId: cId,
        nip,
        fullName,
        nik,
        ktaNumber,
        satpamIjazahNumber: satpamIjazahNumberVal,
        expiryRaw,
        expiryInput: toIsoInputDate(expiryRaw),
        expiryDisplay: formatKtaDateId(expiryRaw),
        activationLabel: act.label,
        activationBadgeClass: act.badgeClass,
        isActive: act.isActive,
      });
    });

    savedList.forEach((r: any, idx: number) => {
      if (matchedRecs.has(r)) return;
      const expiryRaw = String(r?.kta_expiry_date || '').trim();
      const act = buildActivationBadge(expiryRaw);
      rows.push({
        rowKey: String(r?.id ?? ('rec-' + idx)),
        recordId: r?.id ? String(r.id) : null,
        candidateId: String(r?.candidate_id ?? ''),
        nip: String(r?.candidates?.nip ?? r?.nip ?? '-').trim() || '-',
        fullName: String(r?.candidates?.full_name ?? r?.full_name ?? '-').trim() || '-',
        nik: '',
        ktaNumber: String(r?.kta_number || '-').trim() || '-',
        satpamIjazahNumber: String(r?.satpam_ijazah_number || '-').trim() || '-',
        expiryRaw,
        expiryInput: toIsoInputDate(expiryRaw),
        expiryDisplay: formatKtaDateId(expiryRaw),
        activationLabel: act.label,
        activationBadgeClass: act.badgeClass,
        isActive: act.isActive,
      });
    });

    return rows;
  })();

  const handleSelectKtaRow = (row: any) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(row.recordId ? String(row.recordId) : null);
    if (row.candidateId) {
      setCandidateId(String(row.candidateId));
    }
    setKtaNumber(row.ktaNumber && row.ktaNumber !== '-' ? String(row.ktaNumber) : '');
    setSatpamIjazahNumber(row.satpamIjazahNumber && row.satpamIjazahNumber !== '-' ? String(row.satpamIjazahNumber) : '');
    setKtaExpiryDate(row.expiryInput || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  // KTA_DROPDOWN_AUTOFILL_START
  const lastAutoFilledCandRef = React.useRef<string>('');

  useEffect(() => {
    const cid = String(candidateId || '').trim();
    if (!cid) {
      if (lastAutoFilledCandRef.current !== '') {
        lastAutoFilledCandRef.current = '';
        setEditingId(null);
        setKtaNumber('');
        setSatpamIjazahNumber('');
        setKtaExpiryDate('');
      }
      return;
    }
    if (integratedKtaRows.length === 0) return;
    if (lastAutoFilledCandRef.current === cid) return;

    const matched = integratedKtaRows.find(
      (r: any) => String(r.candidateId || '') === cid
    );
    lastAutoFilledCandRef.current = cid;
    setErrorMsg(null);

    if (matched) {
      setEditingId(matched.recordId ? String(matched.recordId) : null);
      setKtaNumber(
        matched.ktaNumber && matched.ktaNumber !== '-'
          ? String(matched.ktaNumber)
          : ''
      );
      setSatpamIjazahNumber(
        matched.satpamIjazahNumber && matched.satpamIjazahNumber !== '-'
          ? String(matched.satpamIjazahNumber)
          : ''
      );
      setKtaExpiryDate(matched.expiryInput || '');
    } else {
      setEditingId(null);
      setKtaNumber('');
      setSatpamIjazahNumber('');
      setKtaExpiryDate('');
    }
  }, [candidateId, integratedKtaRows]);
  // KTA_DROPDOWN_AUTOFILL_END
  // KTA_TALENT_POOL_INTEGRATION_END
  // KTA_SUMMARY_COUNTS_START
  const ktaSummaryCounts = (() => {
    const total = integratedKtaRows.length;
    const aktif = integratedKtaRows.filter((r: any) => Boolean(r.isActive)).length;
    const kadaluarsa = integratedKtaRows.filter((r: any) =>
      String(r.activationLabel || '').toUpperCase().includes('KADALUARSA')
    ).length;
    const belumAda = integratedKtaRows.filter(
      (r: any) => !r.isActive && !String(r.activationLabel || '').toUpperCase().includes('KADALUARSA')
    ).length;
    return { total, aktif, kadaluarsa, belumAda };
  })();
  // KTA_SUMMARY_COUNTS_END

  const handleOpenCandidateProfile = (row: any) => {
    const targetCandidateId = String(
      row?.candidate_id || row?.candidateId || row?.candidates?.id || row?.id || ''
    ).trim();
    const targetNip = String(row?.nip || row?.candidate_nip || '').trim();
    const lookupKey = targetCandidateId || targetNip;
    if (!lookupKey) return;

    if (typeof window !== 'undefined') {
      if (targetCandidateId) {
        window.sessionStorage.setItem('rwms_open_candidate_profile_id', targetCandidateId);
      }
      if (targetNip) {
        window.sessionStorage.setItem('rwms_open_candidate_nip', targetNip);
      }
      window.dispatchEvent(
        new CustomEvent('rwms:navigate', {
          detail: { tab: 'talent-pool', recordId: lookupKey },
        })
      );
    }

    if (typeof onNavigateToModule === 'function') {
      onNavigateToModule('talent-pool', lookupKey);
    }
  };

  return (    <div className="space-y-6">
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

      {/* Form Input KTA Satpam */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#B87A68]" />
            <h2 className="text-base font-bold text-[#3B261D]">
              {editingId
                ? 'Edit Kartu Tanda Anggota (Satpam)'
                : 'Modul Kartu Tanda Anggota (Khusus Satpam)'}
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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Personel Satpam (NIP / Nama) *
            </label>
            <select
              required
              value={candidateId}
              onChange={(e) => setCandidateId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="">-- Pilih Personel Satpam --</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nip ? `${c.nip} - ${c.full_name}` : c.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Nomor KTA *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={ktaNumber}
              onChange={(e) => setKtaNumber(e.target.value.replace(/\D/g, ''))}
              placeholder="Angka saja"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Nomor Ijazah Pendidikan Satpam *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={satpamIjazahNumber}
              onChange={(e) =>
                setSatpamIjazahNumber(e.target.value.replace(/\D/g, ''))
              }
              placeholder="Angka saja"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Masa Berlaku KTA *
            </label>
            <IndonesianDatePicker
              value={ktaExpiryDate}
              onChange={setKtaExpiryDate}
              placeholder="Pilih Tanggal Berlaku"
              minYear={2015}
              maxYear={new Date().getFullYear() + 10}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            {previewStatus && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-stone-600">
                  Status Masa Berlaku KTA:
                </span>
                <span
                  className={`rounded-full px-3 py-1 font-bold ${
                    previewStatus === 'AKTIF'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {previewStatus}
                </span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#523629] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#E2A97E]" />
            <span>{editingId ? 'Simpan Perubahan' : 'Simpan Data KTA'}</span>
          </button>
        </div>
      </form>

      {/* Tabel KTA Satpam */}
      <div data-kta-summary-cards="1" className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
  <button
    type="button"
    onClick={() => setStatusFilter('ALL')}
    className={'cursor-pointer rounded-2xl border bg-white p-4 text-left shadow-xs transition ' + (statusFilter === 'ALL' ? 'border-[#6F4E37] ring-2 ring-[#6F4E37]/20' : 'border-stone-200 hover:border-stone-300')}
  >
    <div className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">Total Personel</div>
    <div className="mt-1 flex items-baseline justify-between">
      <span className="text-2xl font-extrabold text-[#3B261D]">{ktaSummaryCounts.total}</span>
      <span className="text-[11px] font-medium text-stone-500">Terdaftar di Talent Pool</span>
    </div>
  </button>
  <button
    type="button"
    onClick={() => setStatusFilter('AKTIF')}
    className={'cursor-pointer rounded-2xl border bg-white p-4 text-left shadow-xs transition ' + (statusFilter === 'AKTIF' ? 'border-emerald-600 ring-2 ring-emerald-500/20' : 'border-emerald-200/80 hover:border-emerald-300')}
  >
    <div className="text-[11px] font-bold tracking-wider text-emerald-700 uppercase">KTA Aktif</div>
    <div className="mt-1 flex items-baseline justify-between">
      <span className="text-2xl font-extrabold text-emerald-700">{ktaSummaryCounts.aktif}</span>
      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Masa Berlaku Aktif</span>
    </div>
  </button>
  <button
    type="button"
    onClick={() => setStatusFilter('KADALUARSA')}
    className={'cursor-pointer rounded-2xl border bg-white p-4 text-left shadow-xs transition ' + (statusFilter === 'KADALUARSA' ? 'border-rose-600 ring-2 ring-rose-500/20' : 'border-rose-200/80 hover:border-rose-300')}
  >
    <div className="text-[11px] font-bold tracking-wider text-rose-700 uppercase">Kadaluarsa</div>
    <div className="mt-1 flex items-baseline justify-between">
      <span className="text-2xl font-extrabold text-rose-700">{ktaSummaryCounts.kadaluarsa}</span>
      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">Perlu Perpanjangan</span>
    </div>
  </button>
  <button
    type="button"
    onClick={() => setStatusFilter('BELUM_ADA')}
    className={'cursor-pointer rounded-2xl border bg-white p-4 text-left shadow-xs transition ' + (statusFilter === 'BELUM_ADA' ? 'border-slate-600 ring-2 ring-slate-500/20' : 'border-slate-200 hover:border-slate-300')}
  >
    <div className="text-[11px] font-bold tracking-wider text-slate-600 uppercase">Belum Ada KTA</div>
    <div className="mt-1 flex items-baseline justify-between">
      <span className="text-2xl font-extrabold text-slate-800">{ktaSummaryCounts.belumAda}</span>
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">Non-Satpam / Belum Input</span>
    </div>
  </button>
</div>
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <h3 className="text-sm font-bold text-[#3B261D]">
            Database KTA & Ijazah Pendidikan Satpam
          </h3>
          <div data-kta-filter-bar="1" className="flex flex-wrap items-center gap-2.5">
<select
  data-kta-status-filter="1"
  value={statusFilter}
  onChange={(e) => setStatusFilter(e.target.value)}
  aria-label="Filter Status Aktivasi KTA"
  className="h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold text-[#3B261D] shadow-xs outline-none transition focus:border-[#6F4E37] focus:ring-2 focus:ring-[#6F4E37]/20"
>
  <option value="ALL">Semua Status Aktivasi</option>
  <option value="AKTIF">Aktif</option>
  <option value="KADALUARSA">Tidak Aktif / Kadaluarsa</option>
  <option value="BELUM_ADA">Tidak Aktif / Belum Ada KTA</option>
</select>
<div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari NIP / Nama / No. KTA / Ijazah..."
              className="w-64 rounded-lg border border-stone-300 py-1.5 pl-9 pr-3 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>
</div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
            <thead className="bg-[#3B261D] text-xs uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">NIP</th>
                <th className="px-4 py-3">Nama Personel</th>
                <th className="px-4 py-3">Nomor KTA</th>
                <th className="px-4 py-3">Nomor Ijazah Satpam</th>
                <th className="px-4 py-3">Masa Berlaku KTA</th>
                <th className="px-4 py-3">Status Aktivasi</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody data-kta-integrated="1" className="divide-y divide-slate-100 bg-white text-xs">
  {(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    const filtered = integratedKtaRows.filter((r: any) => {
      if (statusFilter === 'AKTIF' && !r.isActive) return false;
      if (statusFilter === 'KADALUARSA' && !String(r.activationLabel || '').toUpperCase().includes('KADALUARSA')) return false;
      if (statusFilter === 'BELUM_ADA' && !String(r.activationLabel || '').toUpperCase().includes('BELUM ADA')) return false;
      if (!q) return true;
      return (
        String(r.nip || '').toLowerCase().includes(q) ||
        String(r.fullName || '').toLowerCase().includes(q) ||
        String(r.nik || '').toLowerCase().includes(q) ||
        String(r.ktaNumber || '').toLowerCase().includes(q) ||
        String(r.satpamIjazahNumber || '').toLowerCase().includes(q) ||
        String(r.activationLabel || '').toLowerCase().includes(q)
      );
    });
    if (filtered.length === 0) {
      return (
        <tr>
          <td colSpan={7} className="py-8 text-center text-sm text-slate-500">
            Belum ada data pelamar / KTA Satpam yang sesuai.
          </td>
        </tr>
      );
    }
    return filtered.map((r: any) => (
      <tr key={r.rowKey} className="hover:bg-slate-50/80">
        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold">
  <button
    type="button"
    onClick={() => handleOpenCandidateProfile(r)}
    title="Buka detail profil lengkap di Data Diri & Talent Pool"
    className="inline-flex items-center gap-1 text-[#9A6351] underline decoration-[#B87A68]/60 underline-offset-4 transition hover:text-[#3B261D] hover:decoration-[#3B261D]"
  >
    <span>{r.nip || r.candidate_nip || '-'}</span>
  </button>
</td>
        <td className="px-4 py-3">
          <div className="font-semibold text-slate-900">{r.fullName}</div>
          {r.nik ? <div className="text-[11px] text-slate-500">NIK: {r.nik}</div> : null}
        </td>
        <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-800">{r.ktaNumber}</td>
        <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-800">{r.satpamIjazahNumber}</td>
        <td className="whitespace-nowrap px-4 py-3 text-slate-700">{r.expiryDisplay}</td>
        <td className="whitespace-nowrap px-4 py-3">
          <span className={'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ' + r.activationBadgeClass}>
            {r.activationLabel}
          </span>
        </td>
        <td className="whitespace-nowrap px-4 py-3">
          <button
            type="button"
            onClick={() => handleSelectKtaRow(r)}
            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 transition hover:bg-slate-100"
          >
            Lengkapi / Edit KTA
          </button>
        </td>
      </tr>
    ));
  })()}
</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
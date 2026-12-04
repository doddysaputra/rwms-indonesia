'use client';
import BodyCheckStakesBadge from '@/components/BodyCheckStakesBadge';
import BodyCheckStakesWarning, { BodyCheckTableNote, confirmStakesAction } from '@/components/BodyCheckStakesWarning';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import IndonesianDatePicker, {
  formatTanggalIndonesia,
} from '@/components/ui/IndonesianDatePicker';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileSignature,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';

interface ActivePlacementItem {
  id: string;
  candidate_id: string;
  client_user_id?: string | null;
  client_site_id?: string | null;
  branch_id?: string | null;
  position_title?: string | null;
  site_location?: string | null;
  surat_tugas_number?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  status?: string | null;
  candidates?: {
    id: string;
    nip?: string | null;
    full_name: string;
    status?: string | null;
    readiness_status?: string | null;
  } | null;
  client_users?: {
    id: string;
    user_code?: string | null;
    user_name: string;
  } | null;
  client_sites?: {
    id: string;
    site_name: string;
    branches?: { name?: string } | null;
  } | null;
  branches?: {
    id: string;
    name: string;
  } | null;
  job_orders?: {
    id: string;
    job_order_code?: string | null;
    position_title?: string | null;
  } | null;
}

interface PkwtSummaryItem {
  id: string;
  placement_id?: string | null;
  candidate_id: string;
  pkwt_number: string;
  surat_tugas_number?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

interface MonitoringLogItem {
  id: string;
  placement_id?: string | null;
  candidate_id?: string | null;
  log_date?: string | null;
  category: string;
  severity: string;
  summary: string;
  action_taken?: string | null;
  created_at?: string | null;
  candidates?: {
    id?: string;
    nip?: string | null;
    full_name?: string | null;
  } | null;
  placements?: {
    id?: string;
    site_location?: string | null;
    position_title?: string | null;
    client_users?: { user_name?: string | null } | null;
    client_sites?: { site_name?: string | null } | null;
    branches?: { name?: string | null } | null;
  } | null;
}

function resolvePlacementLocation(pl?: {
  site_location?: string | null;
  position_title?: string | null;
  client_users?: { user_name?: string | null } | null;
  client_sites?: { site_name?: string | null; branches?: { name?: string } | null } | null;
  branches?: { name?: string | null } | null;
  job_orders?: { position_title?: string | null } | null;
} | null): string {
  if (!pl) return '-';
  if (pl.client_users?.user_name || pl.client_sites?.site_name) {
    const userPart = pl.client_users?.user_name || '';
    const sitePart = pl.client_sites?.site_name || '';
    const branchPart = pl.client_sites?.branches?.name
      ? ` (${pl.client_sites.branches.name})`
      : '';
    return `${[userPart, sitePart].filter(Boolean).join(' — ')}${branchPart}`;
  }
  if (pl.branches?.name) {
    const pos = pl.position_title || pl.job_orders?.position_title;
    return `Stok Internal ${pl.branches.name}${pos ? ` — ${pos}` : ''}`;
  }
  if (pl.site_location && pl.site_location.trim()) {
    return pl.site_location.trim();
  }
  if (pl.position_title && pl.position_title.trim()) {
    return pl.position_title.trim();
  }
  return 'Penempatan Aktif';
}

function getContractRemainingBadge(endDate?: string | null) {
  if (!endDate) {
    return {
      label: 'Aktif (PKWT Berjalan)',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  const end = new Date(`${endDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      label: `Berakhir (${Math.abs(diffDays)} hari lalu)`,
      cls: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  if (diffDays <= 30) {
    return {
      label: `Sisa ${diffDays} hari`,
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: `Aktif • Sisa ${diffDays} hari`,
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
}

const CATEGORY_LABELS: Record<string, string> = {
  INSPECTION: 'Inspeksi / Sidak Korlap',
  ATTENDANCE: 'Kehadiran & Shift',
  DISCIPLINE: 'Pembinaan / Disiplin',
  CLIENT_FEEDBACK: 'Evaluasi Klien',
  REPLACEMENT_REQ: 'Permintaan Penggantian',
};

export default function WorkforceMonitoringModule({ userRole = 'SUPER_ADMIN', userBranchId = null }: { userRole?: string; userBranchId?: string | null }) {
  const supabase = createClient();

  const [placements, setPlacements] = useState<ActivePlacementItem[]>([]);
  const [pkwtMap, setPkwtMap] = useState<Record<string, PkwtSummaryItem>>({});
  const [logs, setLogs] = useState<MonitoringLogItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form Laporan Monitoring
  const [placementId, setPlacementId] = useState('');
  const [logDate, setLogDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [category, setCategory] = useState('INSPECTION');
  const [severity, setSeverity] = useState('NORMAL');
  const [summary, setSummary] = useState('');
  const [actionTaken, setActionTaken] = useState('');

  // Filter Riwayat Log
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [pRes, pkwtRes, lRes] = await Promise.all([
        supabase
          .from('placements').select(
            '*, candidates(id, nip, full_name, status, readiness_status).match(userBranchId ? { branch_id: userBranchId } : {}), client_users(id, user_code, user_name), client_sites(id, site_name, branches(name)), branches(id, name), job_orders(id, job_order_code, position_title)'
          )
          .eq('status', 'ACTIVE')
          .order('created_at', { ascending: false }),
        supabase
          .from('pkwt_contracts').select(
            'id, placement_id, candidate_id, pkwt_number, surat_tugas_number, start_date, end_date'
          ).match(userBranchId ? { branch_id: userBranchId } : {})
          .order('created_at', { ascending: false }),
        supabase
          .from('workforce_monitoring_logs')
          .select(
            '*, candidates(id, nip, full_name), placements(id, site_location, position_title, client_users(user_name), client_sites(site_name), branches(name))'
          )
          .order('created_at', { ascending: false }),
      ]);

      let activeList: ActivePlacementItem[] = [];
      if (!pRes.error && pRes.data) {
        activeList = pRes.data as unknown as ActivePlacementItem[];
      } else {
        const fbP = await supabase
          .from('placements').select(
            '*, candidates(id, nip, full_name).match(userBranchId ? { branch_id: userBranchId } : {}), client_users(id, user_code, user_name), client_sites(id, site_name, branches(name))'
          )
          .eq('status', 'ACTIVE')
          .order('created_at', { ascending: false });
        activeList = (fbP.data as unknown as ActivePlacementItem[]) || [];
      }
      setPlacements(activeList);

      const mapByPlacementOrCandidate: Record<string, PkwtSummaryItem> = {};
      if (!pkwtRes.error && pkwtRes.data) {
        for (const item of pkwtRes.data as PkwtSummaryItem[]) {
          if (item.placement_id && !mapByPlacementOrCandidate[item.placement_id]) {
            mapByPlacementOrCandidate[item.placement_id] = item;
          }
          if (item.candidate_id && !mapByPlacementOrCandidate[item.candidate_id]) {
            mapByPlacementOrCandidate[item.candidate_id] = item;
          }
        }
      }
      setPkwtMap(mapByPlacementOrCandidate);

      if (!lRes.error && lRes.data) {
        setLogs(lRes.data as unknown as MonitoringLogItem[]);
      } else {
        const fbL = await supabase
          .from('workforce_monitoring_logs')
          .select('*, candidates(id, nip, full_name), placements(id, site_location)')
          .order('created_at', { ascending: false });
        setLogs((fbL.data as unknown as MonitoringLogItem[]) || []);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleRecordLog(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const plc = placements.find((p) => p.id === placementId);
    if (!plc) {
      setErrorMsg('Pilih Personel Aktif terlebih dahulu.');
      return;
    }

    if (!summary.trim()) {
      setErrorMsg('Ringkasan temuan lapangan wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('workforce_monitoring_logs').insert({
        placement_id: plc.id,
        candidate_id: plc.candidate_id,
        log_date: logDate || new Date().toISOString().slice(0, 10),
        category,
        severity,
        summary: summary.trim(),
        action_taken: actionTaken.trim() || null,
      });

      if (error) {
        setErrorMsg(`Gagal menyimpan log monitoring: ${error.message}`);
        return;
      }

      setSuccessMsg(
        `Laporan monitoring untuk ${plc.candidates?.full_name || 'personel'} berhasil disimpan.`
      );
      setSummary('');
      setActionTaken('');
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  const contractedCount = placements.filter(
    (pl) => Boolean(pkwtMap[pl.id] || pkwtMap[pl.candidate_id])
  ).length;
  const warningCount = logs.filter((l) => l.severity === 'WARNING').length;
  const criticalCount = logs.filter((l) => l.severity === 'CRITICAL').length;

  const filteredLogs = logs.filter((l) => {
    if (severityFilter !== 'ALL' && l.severity !== severityFilter) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const loc = resolvePlacementLocation(l.placements).toLowerCase();
    return (
      (l.candidates?.full_name || '').toLowerCase().includes(q) ||
      (l.candidates?.nip || '').toLowerCase().includes(q) ||
      loc.includes(q) ||
      (l.summary || '').toLowerCase().includes(q) ||
      (l.action_taken || '').toLowerCase().includes(q)
    );
  });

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

      {/* Kartu Ringkasan Monitoring Personel & Kontrak Aktif */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Personel Aktif (Deployed)
            </span>
            <UserCheck className="h-4 w-4 text-[#B87A68]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#3B261D]">
            {placements.length}
          </p>
          <p className="mt-0.5 text-xs text-stone-500">
            Penempatan kerja berstatus ACTIVE
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Terkontrak PKWT
            </span>
            <FileSignature className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {contractedCount}
          </p>
          <p className="mt-0.5 text-xs text-stone-500">
            Sudah terbit Nomor PKWT &amp; Surat Tugas
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Perlu Pembinaan (Warning)
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-700">
            {warningCount}
          </p>
          <p className="mt-0.5 text-xs text-stone-500">
            Catatan pembinaan / teguran lapangan
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Kritis / Ganti Personel
            </span>
            <ShieldAlert className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-red-700">
            {criticalCount}
          </p>
          <p className="mt-0.5 text-xs text-stone-500">
            Eskalasi penggantian atau pelanggaran berat
          </p>
        </div>
      </div>

      {/* Tabel Monitoring Personel Aktif & Kontrak PKWT */}
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#B87A68]" />
            <h2 className="text-sm font-bold text-[#3B261D]">
              Daftar Personel Aktif &amp; Masa Berlaku Kontrak PKWT ({placements.length})
            </h2>
          </div>
          <span className="text-xs text-stone-500">
            Tersinkron otomatis dengan modul PKWT &amp; Surat Tugas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
            <thead className="bg-[#3B261D] uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">NIP &amp; Personel</th>
                <th className="px-4 py-3">User / Site / Skema Penugasan</th>
                <th className="px-4 py-3">No. PKWT &amp; Surat Tugas</th>
                <th className="px-4 py-3">Masa Berlaku Kontrak</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                    Memuat data personel aktif...
                  </td>
                </tr>
              ) : placements.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                    Belum ada personel berstatus penempatan aktif.
                  </td>
                </tr>
              ) : (
                placements.map((pl) => {
                  const pkwt = pkwtMap[pl.id] || pkwtMap[pl.candidate_id];
                  const effectiveEnd = pkwt?.end_date || pl.end_date;
                  const effectiveStart = pkwt?.start_date || pl.start_date;
                  const badge = getContractRemainingBadge(effectiveEnd);

                  return (
                    <tr key={pl.id} className="hover:bg-stone-50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[#3B261D]">
                          {pl.candidates?.nip || '-'}
                        </div>
                        <div className="font-semibold text-stone-900">
                          {pl.candidates?.full_name || '-'}
                        </div>
                      <div className="mt-1"><BodyCheckStakesBadge candidateId={(pl as any).candidate_id || (pl as any).candidates?.id || (pl as any).id} nip={(pl as any).candidates?.nip || (pl as any).candidate_nip || (pl as any).nip} nik={(pl as any).candidates?.nik || (pl as any).candidate_nik || (pl as any).nik} fullName={(pl as any).candidates?.full_name || (pl as any).candidate_name || (pl as any).full_name} /></div><BodyCheckTableNote candidateId={(pl as any).candidate_id || (pl as any).candidates?.id || (pl as any).id} nip={(pl as any).candidates?.nip || (pl as any).candidate_nip || (pl as any).nip} nik={(pl as any).candidates?.nik || (pl as any).candidate_nik || (pl as any).nik} fullName={(pl as any).candidates?.full_name || (pl as any).candidate_name || (pl as any).full_name} /></td>
                      <td className="px-4 py-3 font-medium text-stone-700">
                        {resolvePlacementLocation(pl)}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <div className="font-bold text-[#3B261D]">
                          {pkwt?.pkwt_number || 'Belum terbit PKWT'}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          ST: {pkwt?.surat_tugas_number || pl.surat_tugas_number || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-stone-800">
                          {formatTanggalIndonesia(effectiveStart)} s/d{' '}
                          {formatTanggalIndonesia(effectiveEnd)}
                        </div>
                        <span
                          className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPlacementId(pl.id)}
                          className="rounded-lg border border-[#B87A68] bg-amber-50/60 px-3 py-1.5 font-semibold text-[#3B261D] transition hover:bg-[#3B261D] hover:text-white"
                        >
                          Pilih untuk Log
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Catat Laporan Monitoring Personel Lapangan */}
      <form
        onSubmit={handleRecordLog}
        className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#3B261D]">
          <Activity className="h-4 w-4 text-[#B87A68]" />
          <span>Catat Laporan Monitoring Personel Lapangan</span>
        </h2>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="mb-1 block font-semibold text-stone-700">
              Personel Aktif &amp; Lokasi Tugas *
            </label>
            <select
              required
              value={placementId}
              onChange={(e) => setPlacementId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="">-- Pilih Personel Aktif --</option>
              {placements.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.candidates?.nip ? `[${p.candidates.nip}] ` : ''}
                  {p.candidates?.full_name || '-'} — {resolvePlacementLocation(p)}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-stone-700">
              Tanggal Laporan *
            </label>
            <IndonesianDatePicker
              value={logDate}
              onChange={setLogDate}
              placeholder="Tanggal Log"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block font-semibold text-stone-700">
              Kategori Monitoring
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="INSPECTION">Inspeksi / Sidak Korlap</option>
              <option value="ATTENDANCE">Kehadiran &amp; Shift</option>
              <option value="DISCIPLINE">Pembinaan / Disiplin</option>
              <option value="CLIENT_FEEDBACK">Evaluasi Klien</option>
              <option value="REPLACEMENT_REQ">Permintaan Penggantian</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-stone-700">
              Tingkat / Status
            </label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="NORMAL">Normal / Baik</option>
              <option value="WARNING">Perlu Pembinaan (Warning)</option>
              <option value="CRITICAL">Kritis / Ganti Personel</option>
            </select>
          </div>

          <div className="sm:col-span-7">
            <input
              required
              placeholder="Ringkasan temuan lapangan..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-5">
            <input
              placeholder="Tindak lanjut..."
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#3B261D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#523629] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Log Monitoring'}
          </button>
        </div>
      </form>

      {/* Tabel Riwayat Log Monitoring Tenaga Kerja */}
      <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#3B261D]">
            Log Monitoring Tenaga Kerja ({filteredLogs.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:border-[#B87A68] focus:outline-none"
            >
              <option value="ALL">Semua Tingkat</option>
              <option value="NORMAL">Normal</option>
              <option value="WARNING">Warning</option>
              <option value="CRITICAL">Critical</option>
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari NIP / Nama / Lokasi / Temuan..."
                className="w-64 rounded-lg border border-stone-300 py-1.5 pl-8 pr-3 text-xs text-stone-900 focus:border-[#B87A68] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-stone-50 text-stone-600">
              <tr>
                <th className="px-3 py-2.5">Tanggal</th>
                <th className="px-3 py-2.5">Personel &amp; Lokasi Penugasan</th>
                <th className="px-3 py-2.5">Kategori</th>
                <th className="px-3 py-2.5">Tingkat</th>
                <th className="px-3 py-2.5">Ringkasan &amp; Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-stone-500">
                    Belum ada catatan log monitoring sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => {
                  const locText = resolvePlacementLocation(l.placements);
                  return (
                    <tr key={l.id} className="hover:bg-stone-50">
                      <td className="whitespace-nowrap px-3 py-2.5 text-stone-700">
                        {formatTanggalIndonesia(l.log_date)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-stone-900">
                          {l.candidates?.nip ? `${l.candidates.nip} • ` : ''}
                          {l.candidates?.full_name || '-'}
                        </div>
                        <div className="text-[11px] text-stone-500">{locText}</div>
                      <div className="mt-1"><BodyCheckStakesBadge candidateId={(l as any).candidate_id || (l as any).candidates?.id || (l as any).id} nip={(l as any).candidates?.nip || (l as any).candidate_nip || (l as any).nip} nik={(l as any).candidates?.nik || (l as any).candidate_nik || (l as any).nik} fullName={(l as any).candidates?.full_name || (l as any).candidate_name || (l as any).full_name} /></div><BodyCheckTableNote candidateId={(l as any).candidate_id || (l as any).candidates?.id || (l as any).id} nip={(l as any).candidates?.nip || (l as any).candidate_nip || (l as any).nip} nik={(l as any).candidates?.nik || (l as any).candidate_nik || (l as any).nik} fullName={(l as any).candidates?.full_name || (l as any).candidate_name || (l as any).full_name} /></td>
                      <td className="px-3 py-2.5 font-medium text-stone-700">
                        {CATEGORY_LABELS[l.category] || l.category}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            l.severity === 'CRITICAL'
                              ? 'bg-red-100 text-red-700'
                              : l.severity === 'WARNING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {l.severity}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-stone-900">{l.summary}</div>
                        {l.action_taken && (
                          <div className="mt-0.5 text-[11px] text-stone-500">
                            Aksi: {l.action_taken}
                          </div>
                        )}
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
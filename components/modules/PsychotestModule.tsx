'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import PsychogramReportModal, {
  type PsychogramAssessmentRecord,
} from '@/components/PsychogramReportModal';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Download,
  FileText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';

interface PsychotestModuleProps {
  userRole?: string;
  userBranchId?: string | null;
}

export default function PsychotestModule({
  userRole = 'SUPER_ADMIN',
  userBranchId = null,
}: PsychotestModuleProps) {
  const supabase = createClient();
  const [rows, setRows] = useState<PsychogramAssessmentRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [recFilter, setRecFilter] = useState<string>('ALL');
  const [selectedReport, setSelectedReport] =
    useState<PsychogramAssessmentRecord | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const canResetSession = ['SUPER_ADMIN', 'HR_MANAGER', 'DIREKSI'].includes(
    String(userRole || '').toUpperCase()
  );

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('psychotest_assessments')
      .select('*')
      .order('created_at', { ascending: false });

    if (userBranchId) {
      query = query.eq('branch_id', userBranchId);
    }

    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      setRows(data as PsychogramAssessmentRecord[]);
    }
    setLoading(false);
  }, [supabase, userBranchId]);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  const handleResetCandidateTest = async (row: PsychogramAssessmentRecord) => {
    if (!row.id) return;
    const confirmed = window.confirm(
      `Reset sesi Psikotes untuk ${row.candidate_name || 'kandidat ini'}? Kandidat akan diizinkan mengerjakan ulang Psikotes Online dari awal.`
    );
    if (!confirmed) return;

    await supabase.from('psychotest_assessments').delete().eq('id', row.id);

    if (row.candidate_id) {
      await supabase
        .from('candidates')
        .update({
          psychotest_status: null,
          psychotest_score: null,
          psychotest_completed_at: null,
        })
        .eq('id', row.candidate_id);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('rwms:psychotest-updated'));
    }

    setBannerMsg(
      `Sesi Psikotes milik ${row.candidate_name || 'kandidat'} berhasil di-reset.`
    );
    await loadAssessments();
  };

  const filtered = rows.filter((r) => {
    const rec = String(r.recommendation || '').toUpperCase();
    const isDisq =
      String(r.status || '').toUpperCase() === 'DISQUALIFIED' ||
      Number(r.tab_leave_count || 0) >= 2;

    if (recFilter === 'DISQUALIFIED' && !isDisq) return false;
    if (
      recFilter !== 'ALL' &&
      recFilter !== 'DISQUALIFIED' &&
      rec !== recFilter
    ) {
      return false;
    }

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.candidate_name || '').toLowerCase().includes(q) ||
      String(r.candidate_nik || '').toLowerCase().includes(q) ||
      String(r.position_title || '').toLowerCase().includes(q) ||
      String(r.vacancy_code || '').toLowerCase().includes(q)
    );
  });

  const totalCount = rows.length;
  const recommendedCount = rows.filter(
    (r) => String(r.recommendation || '').toUpperCase() === 'DIREKOMENDASIKAN'
  ).length;
  const consideredCount = rows.filter(
    (r) => String(r.recommendation || '').toUpperCase() === 'DIPERTIMBANGKAN'
  ).length;
  const rejectedOrDisqCount = rows.filter(
    (r) =>
      String(r.recommendation || '').toUpperCase() ===
        'TIDAK DIREKOMENDASIKAN' ||
      String(r.status || '').toUpperCase() === 'DISQUALIFIED'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header & KPI */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF0E6] px-3 py-1 text-xs font-extrabold text-[#3B261D]">
              <BrainCircuit className="h-3.5 w-3.5 text-[#B87A68]" />
              <span>Asesmen Psikologis Digital &amp; Generator Psikogram</span>
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-[#3B261D]">
              Hasil Psikotes Online &amp; Laporan Psikogram Kandidat
            </h2>
            <p className="text-xs text-stone-500">
              Monitoring hasil tes mandiri pelamar dari /portal, log integritas sesi, serta unduh laporan resmi Psikogram PDF.
            </p>
          </div>

          <button
            type="button"
            onClick={loadAssessments}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#B87A68]/35 bg-[#FDF8F3] px-4 py-2.5 text-xs font-extrabold text-[#3B261D] hover:bg-[#FAF0E6]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Muat Ulang Data</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <div className="text-[11px] font-bold text-stone-500">
              Total Peserta Tes
            </div>
            <div className="mt-1 text-2xl font-black text-[#3B261D]">
              {totalCount}
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="text-[11px] font-bold text-emerald-800">
              Direkomendasikan
            </div>
            <div className="mt-1 text-2xl font-black text-emerald-700">
              {recommendedCount}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="text-[11px] font-bold text-amber-900">
              Dipertimbangkan
            </div>
            <div className="mt-1 text-2xl font-black text-amber-700">
              {consideredCount}
            </div>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4">
            <div className="text-[11px] font-bold text-red-800">
              Tidak Direkomendasikan / Gugur
            </div>
            <div className="mt-1 text-2xl font-black text-red-700">
              {rejectedOrDisqCount}
            </div>
          </div>
        </div>
      </div>

      {bannerMsg && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Tabel Hasil & Psikogram */}
      <div className="rounded-3xl border border-[#B87A68]/20 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <h3 className="text-sm font-extrabold text-[#3B261D]">
            Daftar Peserta Psikotes ({filtered.length})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={recFilter}
              onChange={(e) => setRecFilter(e.target.value)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700"
            >
              <option value="ALL">Semua Rekomendasi</option>
              <option value="DIREKOMENDASIKAN">Direkomendasikan</option>
              <option value="DIPERTIMBANGKAN">Dipertimbangkan</option>
              <option value="TIDAK DIREKOMENDASIKAN">Tidak Direkomendasikan</option>
              <option value="DISQUALIFIED">Gugur Pelanggaran Integritas</option>
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari Nama / NIK / Posisi..."
                className="rounded-xl border border-stone-300 py-2 pr-3 pl-8 text-xs font-medium text-stone-800"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs font-semibold text-stone-500">
            Memuat data hasil psikotes...
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#3B261D] text-[#FDF8F3]">
                <tr>
                  <th className="px-3.5 py-3">Kandidat &amp; NIK</th>
                  <th className="px-3.5 py-3">Posisi &amp; Baterai Tes</th>
                  <th className="px-3.5 py-3 text-center">Skor Komposit</th>
                  <th className="px-3.5 py-3 text-center">Integritas Sesi</th>
                  <th className="px-3.5 py-3">Rekomendasi Akhir</th>
                  <th className="px-3.5 py-3 text-right">Laporan &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs text-stone-500"
                    >
                      Belum ada data hasil Psikotes Online yang sesuai filter.
                    </td>
                  </tr>
                )}
                {filtered.map((r) => {
                  const isDisq =
                    String(r.status || '').toUpperCase() === 'DISQUALIFIED' ||
                    Number(r.tab_leave_count || 0) >= 2;
                  const rec = String(
                    r.recommendation ||
                      (isDisq ? 'TIDAK DIREKOMENDASIKAN' : 'IN_PROGRESS')
                  ).toUpperCase();

                  return (
                    <tr key={r.id} className="hover:bg-stone-50/70">
                      <td className="px-3.5 py-3">
                        <div className="font-extrabold text-stone-900">
                          {r.candidate_name || '-'}
                        </div>
                        <div className="font-mono text-[11px] text-stone-500">
                          NIK: {r.candidate_nik || '-'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-stone-800">
                          {r.position_title || '-'}
                        </div>
                        <div className="text-[11px] text-[#7A5140]">
                          Baterai: {r.job_family || 'GENERAL'}
                          {r.vacancy_code ? ` • ${r.vacancy_code}` : ''}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-center font-mono text-sm font-black text-[#3B261D]">
                        {r.total_score != null
                          ? Number(r.total_score).toFixed(1)
                          : '-'}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        {isDisq ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-extrabold text-red-800">
                            <ShieldAlert className="h-3 w-3" />
                            Gugur ({r.tab_leave_count}x Keluar)
                          </span>
                        ) : Number(r.tab_leave_count || 0) > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                            1x Peringatan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            Valid (0 Pelanggaran)
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                            rec === 'DIREKOMENDASIKAN'
                              ? 'bg-emerald-100 text-emerald-800'
                              : rec === 'DIPERTIMBANGKAN'
                              ? 'bg-amber-100 text-amber-900'
                              : rec === 'IN_PROGRESS'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {rec === 'DIREKOMENDASIKAN' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : rec === 'DIPERTIMBANGKAN' ? (
                            <AlertTriangle className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          <span>
                            {rec === 'IN_PROGRESS'
                              ? 'SEDANG MENGERJAKAN'
                              : rec}
                          </span>
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedReport(r)}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#3B261D] px-3 py-1.5 text-[11px] font-extrabold text-[#E2A97E] hover:bg-[#523629]"
                          >
                            <FileText className="h-3 w-3" />
                            <span>Psikogram PDF</span>
                          </button>

                          {canResetSession && (
                            <button
                              type="button"
                              onClick={() => handleResetCandidateTest(r)}
                              title="Izinkan kandidat mengulang tes"
                              className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Reset</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedReport && (
        <PsychogramReportModal
          record={selectedReport}
          onClose={() => setSelectedReport(null)}
        />
      )}
    </div>
  );
}
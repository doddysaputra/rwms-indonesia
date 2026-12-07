'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AspectScoreItem,
  IntegrityLogEntry,
  SubtestResultItem,
} from '@/lib/psychotestEngine';

export interface PsychogramAssessmentRecord {
  id?: string;
  candidate_id?: string | null;
  candidate_nik?: string | null;
  candidate_email?: string | null;
  candidate_name?: string | null;
  position_title?: string | null;
  job_family?: string | null;
  vacancy_code?: string | null;
  status?: string | null;
  recommendation?: string | null;
  total_score?: number | null;
  aspect_scores?: Record<string, AspectScoreItem> | null;
  subtest_results?: SubtestResultItem[] | null;
  tab_leave_count?: number | null;
  integrity_logs?: IntegrityLogEntry[] | null;
  disqualified_reason?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
}

interface PsychogramReportModalProps {
  record: PsychogramAssessmentRecord;
  onClose: () => void;
}

function formatDateTimeIndo(raw?: string | null): string {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function PsychogramReportModal({
  record,
  onClose,
}: PsychogramReportModalProps) {
  const aspects = Object.values(record.aspect_scores || {});
  const subtests = Array.isArray(record.subtest_results)
    ? record.subtest_results
    : [];
  const isDisqualified =
    String(record.status || '').toUpperCase() === 'DISQUALIFIED' ||
    Number(record.tab_leave_count || 0) >= 2;
  const rec = String(
    record.recommendation ||
      (isDisqualified ? 'TIDAK DIREKOMENDASIKAN' : 'DIPERTIMBANGKAN')
  ).toUpperCase();

  const docNumber = `PSI/BII/${new Date(
    record.completed_at || Date.now()
  ).getFullYear()}/${String(record.id || '000000')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 6)
    .toUpperCase()}`;

  const handleDownloadPdfPrint = () => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;

    const aspectRowsHtml = aspects
      .map((a) => {
        const pct = Math.max(0, Math.min(100, Number(a.score || 0)));
        const barColor =
          pct >= 74 ? '#15803d' : pct >= 60 ? '#b45309' : '#b91c1c';
        return `
          <tr>
            <td style="padding:8px 10px;border:1px solid #d6d3d1;font-weight:700;color:#1c1917;">
              ${escapeHtml(a.aspect)}
              ${
                a.isCritical
                  ? '<span style="display:inline-block;margin-left:6px;padding:1px 6px;font-size:9px;background:#fef3c7;color:#92400e;border-radius:4px;">ASPEK KUNCI</span>'
                  : ''
              }
            </td>
            <td style="padding:8px 10px;border:1px solid #d6d3d1;text-align:center;font-weight:800;">
              ${a.scale5} / 5
            </td>
            <td style="padding:8px 10px;border:1px solid #d6d3d1;text-align:center;font-weight:800;color:${barColor};">
              ${pct.toFixed(1)}
            </td>
            <td style="padding:8px 10px;border:1px solid #d6d3d1;width:34%;">
              <div style="background:#e7e5e4;height:12px;border-radius:6px;overflow:hidden;position:relative;">
                <div style="background:${barColor};height:100%;width:${pct}%;"></div>
              </div>
              <div style="font-size:10px;color:#57534e;margin-top:3px;">${escapeHtml(
                a.predicate
              )}</div>
            </td>
          </tr>
          <tr>
            <td colspan="4" style="padding:6px 10px;border:1px solid #d6d3d1;background:#fafaf9;font-size:11px;color:#44403c;">
              <strong>Interpretasi:</strong> ${escapeHtml(a.interpretation)}
            </td>
          </tr>
        `;
      })
      .join('');

    const subtestRowsHtml = subtests
      .map(
        (s) => `
        <tr>
          <td style="padding:6px 10px;border:1px solid #d6d3d1;font-family:monospace;font-weight:700;">${escapeHtml(
            s.code
          )}</td>
          <td style="padding:6px 10px;border:1px solid #d6d3d1;">${escapeHtml(
            s.title
          )}</td>
          <td style="padding:6px 10px;border:1px solid #d6d3d1;text-align:center;">${
            s.answeredQuestions
          } / ${s.totalQuestions}</td>
          <td style="padding:6px 10px;border:1px solid #d6d3d1;text-align:center;font-weight:800;">${Number(
            s.score || 0
          ).toFixed(1)}</td>
        </tr>
      `
      )
      .join('');

    const recBg =
      rec === 'DIREKOMENDASIKAN'
        ? '#dcfce7'
        : rec === 'DIPERTIMBANGKAN'
        ? '#fef3c7'
        : '#fee2e2';
    const recColor =
      rec === 'DIREKOMENDASIKAN'
        ? '#166534'
        : rec === 'DIPERTIMBANGKAN'
        ? '#92400e'
        : '#991b1b';

    const printWin = window.open('', '_blank', 'width=920,height=1100');
    if (!printWin) {
      window.print();
      return;
    }

    printWin.document.open();
    printWin.document.write(`
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8" />
        <title>Laporan Psikogram - ${escapeHtml(record.candidate_name || 'Kandidat')}</title>
        <style>
          @page { size: A4 portrait; margin: 14mm 15mm; }
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #1c1917; font-size: 12px; line-height: 1.45; margin: 0; }
          .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #3B261D; padding-bottom: 10px; margin-bottom: 14px; }
          .brand { display: flex; align-items: center; gap: 12px; }
          .brand img { width: 52px; height: 52px; object-fit: contain; }
          .title-box { text-align: center; background: #FDF8F3; border: 1px solid #B87A68; padding: 8px; border-radius: 6px; margin-bottom: 14px; }
          .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 11.5px; }
          .meta-table td { padding: 5px 8px; border: 1px solid #d6d3d1; }
          .section-title { font-size: 12.5px; font-weight: 800; color: #3B261D; text-transform: uppercase; letter-spacing: 0.4px; margin: 14px 0 6px; border-left: 4px solid #B87A68; padding-left: 8px; }
          table.grid { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11.5px; }
          table.grid th { background: #3B261D; color: #FDF8F3; padding: 7px 10px; border: 1px solid #3B261D; text-align: left; }
          .rec-box { border: 2px solid ${recColor}; background: ${recBg}; color: ${recColor}; padding: 12px 14px; border-radius: 8px; margin-top: 12px; }
          .footer-sign { display: flex; justify-content: space-between; margin-top: 26px; font-size: 11px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="brand">
            <img src="${origin}/logo-bii.png" alt="Logo BII" />
            <div>
              <div style="font-size:16px;font-weight:800;color:#3B261D;">PT. BANI ISMAIL INDONESIA</div>
              <div style="font-size:11px;color:#7A5140;font-weight:600;">Human Capital Assessment &amp; Workforce Management System</div>
            </div>
          </div>
          <div style="text-align:right;font-size:10.5px;color:#57534e;">
            <div><strong>No. Dokumen:</strong> ${escapeHtml(docNumber)}</div>
            <div><strong>Status:</strong> RAHASIA / CONFIDENTIAL</div>
          </div>
        </div>

        <div class="title-box">
          <div style="font-size:14px;font-weight:800;color:#3B261D;">LAPORAN HASIL PEMERIKSAAN PSIKOLOGIS (PSIKOGRAM)</div>
          <div style="font-size:11px;color:#5C3D30;">Asesmen Berbasis Kompetensi Jabatan — RWMS Online Assessment</div>
        </div>

        <table class="meta-table">
          <tr>
            <td style="width:18%;background:#fafaf9;"><strong>Nama Lengkap</strong></td>
            <td style="width:32%;font-weight:700;">${escapeHtml(record.candidate_name || '-')}</td>
            <td style="width:20%;background:#fafaf9;"><strong>Posisi Dilamar</strong></td>
            <td style="width:30%;font-weight:700;">${escapeHtml(record.position_title || '-')}</td>
          </tr>
          <tr>
            <td style="background:#fafaf9;"><strong>NIK / Identitas</strong></td>
            <td style="font-family:monospace;">${escapeHtml(record.candidate_nik || '-')}</td>
            <td style="background:#fafaf9;"><strong>Rumpun Baterai</strong></td>
            <td>${escapeHtml(record.job_family || 'GENERAL')}</td>
          </tr>
          <tr>
            <td style="background:#fafaf9;"><strong>Email Akun</strong></td>
            <td>${escapeHtml(record.candidate_email || '-')}</td>
            <td style="background:#fafaf9;"><strong>Waktu Selesai</strong></td>
            <td>${escapeHtml(formatDateTimeIndo(record.completed_at))}</td>
          </tr>
          <tr>
            <td style="background:#fafaf9;"><strong>Skor Komposit</strong></td>
            <td style="font-weight:800;font-size:13px;">${Number(record.total_score || 0).toFixed(2)} / 100</td>
            <td style="background:#fafaf9;"><strong>Log Integritas</strong></td>
            <td>${
              isDisqualified
                ? `<strong style="color:#b91c1c;">PELANGGARAN (${record.tab_leave_count}x Keluar Halaman — GUGUR)</strong>`
                : `Valid (${Number(record.tab_leave_count || 0)}x Peringatan)`
            }</td>
          </tr>
        </table>

        <div class="section-title">I. Profil Psikogram &amp; Interpretasi Aspek Psikologis</div>
        <table class="grid">
          <thead>
            <tr>
              <th>Aspek Psikologis</th>
              <th style="text-align:center;width:12%;">Skala (1-5)</th>
              <th style="text-align:center;width:12%;">Skor</th>
              <th>Grafik Profil &amp; Kategori</th>
            </tr>
          </thead>
          <tbody>
            ${aspectRowsHtml || '<tr><td colspan="4" style="padding:10px;text-align:center;">Data aspek tidak tersedia.</td></tr>'}
          </tbody>
        </table>

        <div class="section-title">II. Rincian Capaian Per Subtes Online</div>
        <table class="grid">
          <thead>
            <tr>
              <th style="width:14%;">Kode</th>
              <th>Nama Subtes</th>
              <th style="text-align:center;width:18%;">Terjawab</th>
              <th style="text-align:center;width:14%;">Skor</th>
            </tr>
          </thead>
          <tbody>
            ${subtestRowsHtml}
          </tbody>
        </table>

        <div class="rec-box">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;">Kesimpulan &amp; Rekomendasi Akhir Penempatan:</div>
          <div style="font-size:16px;font-weight:900;margin:4px 0;">${escapeHtml(rec)}</div>
          ${
            record.disqualified_reason
              ? `<div style="font-size:11.5px;font-weight:700;">Alasan: ${escapeHtml(record.disqualified_reason)}</div>`
              : ''
          }
        </div>

        <div class="footer-sign">
          <div>
            <div>Dicetak otomatis melalui Sistem Rekrutmen &amp; Manajemen Tenaga Kerja</div>
            <div style="color:#78716c;">PT. Bani Ismail Indonesia — Verifikasi Digital RWMS</div>
          </div>
          <div style="text-align:center;min-width:200px;">
            <div>Jakarta, ${escapeHtml(
              new Date().toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })
            )}</div>
            <div style="margin-top:42px;border-top:1px solid #44403c;padding-top:4px;font-weight:700;">
              Tim Asesmen &amp; Human Capital
            </div>
          </div>
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 350);
          };
        </script>
      </body>
      </html>
    `);
    printWin.document.close();
  };

  if (typeof document === 'undefined') return null;

  return createPortal((
    <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-stone-950/65 px-4 pt-24 pb-8 backdrop-blur-xs sm:pt-28">
      <div className="flex max-h-[calc(100vh-8.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#B87A68]/30 bg-white shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B87A68]/20 bg-[#3B261D] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <img
              src="/logo-bii.png"
              alt="PT. Bani Ismail Indonesia"
              className="h-10 w-10 rounded-lg bg-white/95 p-1 object-contain"
            />
            <div>
              <h3 className="text-sm font-extrabold tracking-wide text-[#E2A97E] sm:text-base">
                Laporan Psikogram Hasil Psikotes Online
              </h3>
              <p className="text-[11px] text-stone-300">
                No. Dokumen: <span className="font-mono">{docNumber}</span> • PT. Bani Ismail Indonesia
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdfPrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download / Cetak Psikogram (PDF)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/10 p-2 text-stone-200 hover:bg-white/20"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          {/* Identitas & Rekomendasi */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-stone-200 bg-[#FDF8F3] p-4 md:grid-cols-3">
            <div className="space-y-1 md:col-span-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A5140]">
                Identitas Peserta Asesmen
              </div>
              <div className="text-lg font-extrabold text-[#3B261D]">
                {record.candidate_name || '-'}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
                <span>
                  NIK: <strong className="font-mono">{record.candidate_nik || '-'}</strong>
                </span>
                <span>
                  Posisi: <strong>{record.position_title || '-'}</strong>
                </span>
                <span>
                  Rumpun Tes: <strong>{record.job_family || 'GENERAL'}</strong>
                </span>
              </div>
              <div className="text-[11px] text-stone-500">
                Selesai pada: {formatDateTimeIndo(record.completed_at)}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-3.5 text-center">
              <div className="text-[11px] font-bold text-stone-500">
                Skor Komposit Psikotes
              </div>
              <div className="my-1 text-3xl font-black text-[#3B261D]">
                {Number(record.total_score || 0).toFixed(1)}
                <span className="text-xs font-semibold text-stone-400"> / 100</span>
              </div>
              <div
                className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  rec === 'DIREKOMENDASIKAN'
                    ? 'bg-emerald-100 text-emerald-800'
                    : rec === 'DIPERTIMBANGKAN'
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {rec === 'DIREKOMENDASIKAN' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : rec === 'DIPERTIMBANGKAN' ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                <span>{rec}</span>
              </div>
            </div>
          </div>

          {isDisqualified && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <div className="font-extrabold">
                  STATUS SESI: GUGUR PELANGGARAN INTEGRITAS
                </div>
                <p className="mt-1">
                  {record.disqualified_reason ||
                    'Peserta meninggalkan halaman ujian lebih dari batas toleransi sehingga sistem menghentikan sesi secara otomatis.'}
                </p>
              </div>
            </div>
          )}

          {/* Grafik Psikogram per Aspek */}
          <div>
            <h4 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
              <Award className="h-4 w-4 text-[#B87A68]" />
              <span>Profil Psikogram &amp; Grafik Aspek Psikologis</span>
            </h4>

            <div className="space-y-3">
              {aspects.map((asp) => {
                const pct = Math.max(0, Math.min(100, Number(asp.score || 0)));
                const barCls =
                  pct >= 74
                    ? 'bg-emerald-600'
                    : pct >= 60
                    ? 'bg-amber-500'
                    : 'bg-red-600';

                return (
                  <div
                    key={asp.aspect}
                    className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-stone-900">
                          {asp.aspect}
                        </span>
                        {asp.isCritical && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            Aspek Kunci Jabatan
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 font-bold text-stone-700">
                          Skala {asp.scale5} / 5 ({asp.predicate})
                        </span>
                        <span className="font-mono text-sm font-black text-[#3B261D]">
                          {pct.toFixed(1)}
                        </span>
                      </div>
                    </div>

                    {/* Visual Bar + Skala 1..5 */}
                    <div className="mt-2.5">
                      <div className="h-3 w-full overflow-hidden rounded-full bg-stone-200">
                        <div
                          className={`h-full rounded-full transition-all ${barCls}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-[10px] font-semibold text-stone-400">
                        <span>1 (Kurang)</span>
                        <span>2 (Cukup)</span>
                        <span>3 (Standar)</span>
                        <span>4 (Sangat Baik)</span>
                        <span>5 (Unggul)</span>
                      </div>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-stone-600">
                      {asp.interpretation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabel Subtes */}
          <div>
            <h4 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
              <FileText className="h-4 w-4 text-[#B87A68]" />
              <span>Rincian Nilai Per Subtes</span>
            </h4>
            <div className="overflow-x-auto rounded-2xl border border-stone-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#3B261D] text-[#FDF8F3]">
                  <tr>
                    <th className="px-3.5 py-2.5">Kode</th>
                    <th className="px-3.5 py-2.5">Subtes</th>
                    <th className="px-3.5 py-2.5 text-center">Soal Terjawab</th>
                    <th className="px-3.5 py-2.5 text-center">Skor Subtes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 bg-white">
                  {subtests.map((s) => (
                    <tr key={s.subtestId}>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-stone-700">
                        {s.code}
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold text-stone-900">
                        {s.title}
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        {s.answeredQuestions} / {s.totalQuestions}
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-mono font-extrabold text-[#3B261D]">
                        {Number(s.score || 0).toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="flex items-center justify-between border-t border-stone-200 bg-stone-50 px-5 py-3.5">
          <span className="text-[11px] font-semibold text-stone-500">
            Gunakan tombol di kanan untuk menyimpan laporan Psikogram sebagai file PDF.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdfPrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-4 py-2 text-xs font-extrabold text-[#E2A97E] hover:bg-[#523629]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Simpan PDF / Cetak</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  ), document.body);
}
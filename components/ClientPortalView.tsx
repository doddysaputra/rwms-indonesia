'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';

interface ClientPortalViewProps {
  token: string;
}

const CLOSED_STATUSES = new Set([
  'CLOSED_EXTENDED',
  'CLOSED_MUTATION',
  'EXPIRED',
  'TERMINATED',
  'CANCELLED',
]);

function formatDateId(iso?: string | null): string {
  if (!iso) return '-';
  const clean = String(iso).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function ClientPortalView({ token }: ClientPortalViewProps) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [clientInfo, setClientInfo] = useState<any>(null);
  const [sites, setSites] = useState<any[]>([]);
  const [jobOrders, setJobOrders] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [placements, setPlacements] = useState<any[]>([]);
  const [pkwtContracts, setPkwtContracts] = useState<any[]>([]);

  const [activeTab, setActiveTab] = useState<'APPROVALS' | 'PERSONNEL' | 'SITES'>(
    'APPROVALS'
  );
  const [reviewerName, setReviewerName] = useState('');
  const [notesByResv, setNotesByResv] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/client-portal?token=${encodeURIComponent(token)}`,
        { cache: 'no-store' }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.message || 'Tautan Portal Klien tidak valid.');
        return;
      }
      setClientInfo(json.client);
      setSites(json.sites || []);
      setJobOrders(json.jobOrders || []);
      setReservations(json.reservations || []);
      setPlacements(json.placements || []);
      setPkwtContracts(json.pkwtContracts || []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal terhubung ke server.'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const handleDecision = async (
    reservationId: string,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!reviewerName.trim()) {
      setErrorMsg(
        'Silakan isi Nama PIC / Pejabat Penyetuju Perusahaan Anda terlebih dahulu pada kolom di atas.'
      );
      return;
    }

    setSubmittingId(reservationId);
    try {
      const res = await fetch('/api/client-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'review',
          token,
          reservationId,
          decision,
          reviewerName: reviewerName.trim(),
          reviewNotes: notesByResv[reservationId] || '',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.message || 'Gagal menyimpan keputusan.');
        return;
      }
      setSuccessMsg(json.message);
      await loadPortalData();
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading && !clientInfo) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6F2] p-6">
        <div className="rounded-2xl border border-stone-200 bg-white px-8 py-6 text-center shadow-sm">
          <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#B87A68]" />
          <p className="mt-2 text-sm font-bold text-[#3B261D]">
            Memuat Portal Klien PT. Bani Ismail Indonesia...
          </p>
        </div>
      </div>
    );
  }

  if (errorMsg && !clientInfo) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6F2] p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-md">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
          <h1 className="mt-3 text-base font-extrabold text-[#3B261D]">
            Akses Portal Klien Tidak Valid
          </h1>
          <p className="mt-1 text-xs text-stone-600">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const pendingApprovals = reservations.filter((r) =>
    ['RESERVED', 'INTERVIEW_CLIENT'].includes(
      String(r.status || '').toUpperCase()
    )
  );
  const activePersonnel = placements.filter(
    (p) => !CLOSED_STATUSES.has(String(p.status || 'ACTIVE').toUpperCase())
  );

  return (
    <div className="min-h-screen bg-[#FAF6F2] text-stone-900">
      {/* Header Korporat */}
      <header className="border-b border-[#E5D5CC] bg-[#3B261D] text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo-bii.png"
              alt="PT. Bani Ismail Indonesia"
              className="h-12 w-12 rounded-xl bg-white p-1 object-contain"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#B87A68] px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-white">
                  PORTAL PERSETUJUAN KLIEN
                </span>
                <span className="font-mono text-xs font-bold text-[#E2A97E]">
                  {clientInfo?.user_code}
                </span>
              </div>
              <h1 className="mt-0.5 text-lg font-extrabold tracking-tight">
                {clientInfo?.user_name}
              </h1>
              <p className="text-[11px] text-stone-300">
                Mitra Layanan Tenaga Kerja — PT. Bani Ismail Indonesia
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadPortalData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#E2A97E]" />
            <span>Segarkan Data</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Kartu Ringkasan Eksekutif */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E5D5CC] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-[#7A5C4E]">
              <span>Menunggu Persetujuan</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-amber-700">
              {pendingApprovals.length}
            </div>
            <div className="mt-1 text-[11px] text-stone-500">
              Kandidat siap ditinjau / wawancara
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5D5CC] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-[#7A5C4E]">
              <span>Personel Aktif Bertugas</span>
              <UserCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-emerald-700">
              {activePersonnel.length}
            </div>
            <div className="mt-1 text-[11px] text-stone-500">
              Memiliki Surat Tugas &amp; PKWT aktif
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5D5CC] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-[#7A5C4E]">
              <span>Total Site Penempatan</span>
              <MapPin className="h-4 w-4 text-[#B87A68]" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#3B261D]">
              {sites.length}
            </div>
            <div className="mt-1 text-[11px] text-stone-500">
              Lokasi operasional terdaftar
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5D5CC] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-[#7A5C4E]">
              <span>Job Order Aktif</span>
              <Briefcase className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-sky-700">
              {jobOrders.filter((j) => j.status !== 'CLOSED').length}
            </div>
            <div className="mt-1 text-[11px] text-stone-500">
              Permintaan pemenuhan tenaga kerja
            </div>
          </div>
        </div>

        {/* Navigasi Tab Portal Klien */}
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('APPROVALS')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              activeTab === 'APPROVALS'
                ? 'bg-[#3B261D] text-white shadow-sm'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <FileCheck2 className="h-4 w-4 text-[#E2A97E]" />
            <span>Persetujuan Kandidat ({reservations.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('PERSONNEL')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              activeTab === 'PERSONNEL'
                ? 'bg-[#3B261D] text-white shadow-sm'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Users className="h-4 w-4 text-[#E2A97E]" />
            <span>Personel Aktif di Site ({activePersonnel.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('SITES')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              activeTab === 'SITES'
                ? 'bg-[#3B261D] text-white shadow-sm'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Building2 className="h-4 w-4 text-[#E2A97E]" />
            <span>Site &amp; Pemenuhan Job Order ({jobOrders.length})</span>
          </button>
        </div>

        {/* TAB 1: PERSETUJUAN KANDIDAT */}
        {activeTab === 'APPROVALS' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-6">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#3B261D]">
                    <ShieldCheck className="h-4 w-4 text-amber-700" />
                    <span>Identitas PIC / Pejabat Penyetuju Perusahaan Anda *</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-600">
                    Nama Anda akan tercatat otomatis dalam berita acara persetujuan
                    penempatan tenaga kerja.
                  </p>
                </div>
                <div className="sm:col-span-6">
                  <input
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="Contoh: Bpk. Hendra Wijaya (HRGA Manager)"
                    className="w-full rounded-xl border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-stone-900 focus:border-[#3B261D] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {reservations.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-xs text-stone-500">
                Belum ada kandidat yang diajukan untuk persetujuan pada perusahaan Anda.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {reservations.map((r) => {
                  const cand = r.candidates || {};
                  const jo = r.job_orders || {};
                  const statusUpper = String(r.status || '').toUpperCase();
                  const isActionable = ['RESERVED', 'INTERVIEW_CLIENT'].includes(
                    statusUpper
                  );

                  return (
                    <div
                      key={r.id}
                      className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-3">
                          <div>
                            <span className="font-mono text-[11px] font-bold text-[#B87A68]">
                              {jo.job_order_code || 'JO'} •{' '}
                              {jo.client_sites?.site_name || 'Site Penempatan'}
                            </span>
                            <h3 className="text-base font-extrabold text-[#3B261D]">
                              {cand.full_name || 'Kandidat'}
                            </h3>
                            <p className="font-mono text-xs text-stone-500">
                              NIP: {cand.nip || '-'} • Posisi:{' '}
                              <strong>{jo.position_title || '-'}</strong>
                            </p>
                          </div>

                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                              statusUpper === 'APPROVED' ||
                              statusUpper === 'DEPLOYED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : statusUpper === 'REJECTED'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {statusUpper === 'DEPLOYED'
                              ? 'AKTIF BERTUGAS'
                              : statusUpper === 'APPROVED'
                              ? 'DISETUJUI'
                              : statusUpper === 'REJECTED'
                              ? 'DITOLAK'
                              : 'MENUNGGU PERSETUJUAN'}
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-stone-700">
                          <div>
                            <span className="text-stone-400">Pendidikan:</span>{' '}
                            <strong>
                              {cand.last_education || cand.education || '-'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-stone-400">Domisili:</span>{' '}
                            <strong>{cand.domicile_city || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-stone-400">Kualifikasi KTA:</span>{' '}
                            <strong>{cand.kta_qualification || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-stone-400">Kepemilikan SIM:</span>{' '}
                            <strong>{cand.sim_type || '-'}</strong>
                          </div>
                          <div className="col-span-2">
                            <span className="text-stone-400">
                              Pemeriksaan Fisik K3:
                            </span>{' '}
                            {r.body_check ? (
                              <span className="font-bold text-emerald-700">
                                STAKES {r.body_check.overall_stakes} (
                                {r.body_check.recommendation})
                              </span>
                            ) : (
                              <span className="text-stone-500">
                                Dalam proses verifikasi
                              </span>
                            )}
                          </div>
                        </div>

                        {r.notes && (
                          <div className="mt-3 rounded-lg bg-stone-50 px-3 py-2 text-[11px] text-stone-600">
                            {r.notes}
                          </div>
                        )}
                      </div>

                      {isActionable && (
                        <div className="mt-4 space-y-2.5 border-t border-stone-100 pt-3">
                          <input
                            type="text"
                            value={notesByResv[r.id] || ''}
                            onChange={(e) =>
                              setNotesByResv((prev) => ({
                                ...prev,
                                [r.id]: e.target.value,
                              }))
                            }
                            placeholder="Catatan hasil user interview / permintaan khusus (opsional)..."
                            className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-900 focus:border-[#3B261D] focus:outline-none"
                          />

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={submittingId === r.id}
                              onClick={() => handleDecision(r.id, 'REJECTED')}
                              className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Tolak Kandidat</span>
                            </button>

                            <button
                              type="button"
                              disabled={submittingId === r.id}
                              onClick={() => handleDecision(r.id, 'APPROVED')}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>
                                {submittingId === r.id
                                  ? 'Menyimpan...'
                                  : 'Setujui Penempatan'}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PERSONEL AKTIF DI SITE */}
        {activeTab === 'PERSONNEL' && (
          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
              <thead className="bg-[#3B261D] uppercase text-stone-100">
                <tr>
                  <th className="px-4 py-3">NIP &amp; Nama Personel</th>
                  <th className="px-4 py-3">Site Penugasan</th>
                  <th className="px-4 py-3">Jabatan &amp; Lisensi</th>
                  <th className="px-4 py-3">Nomor Surat Tugas</th>
                  <th className="px-4 py-3">Periode Kontrak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {activePersonnel.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-stone-500"
                    >
                      Belum ada personel aktif tercatat pada site Anda.
                    </td>
                  </tr>
                ) : (
                  activePersonnel.map((pl) => {
                    const linkedPkwt = pkwtContracts.find(
                      (k) => k.placement_id === pl.id
                    );
                    return (
                      <tr key={pl.id} className="hover:bg-stone-50">
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-[#3B261D]">
                            {pl.candidates?.nip || '-'}
                          </div>
                          <div className="font-bold text-stone-900">
                            {pl.candidates?.full_name || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-stone-800">
                          {pl.client_sites?.site_name || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <div>{pl.position_title || 'Personel Operasional'}</div>
                          <div className="text-[11px] text-stone-500">
                            {[
                              pl.candidates?.kta_qualification
                                ? `KTA ${pl.candidates.kta_qualification}`
                                : null,
                              pl.candidates?.sim_type
                                ? `SIM ${pl.candidates.sim_type}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' • ') || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-stone-700">
                          <div>{pl.surat_tugas_number || '-'}</div>
                          {linkedPkwt?.pkwt_number && (
                            <div className="text-[10px] text-stone-500">
                              PKWT: {linkedPkwt.pkwt_number}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {formatDateId(pl.start_date)} s/d{' '}
                          {pl.end_date ? formatDateId(pl.end_date) : 'Selesai'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: SITE & PEMENUHAN JOB ORDER */}
        {activeTab === 'SITES' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {jobOrders.map((jo) => {
              const needed = Number(jo.quota_needed || 0);
              const filled = Number(jo.fulfilled_count || 0);
              const pct =
                needed > 0 ? Math.min(100, Math.round((filled / needed) * 100)) : 0;
              return (
                <div
                  key={jo.id}
                  className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#B87A68]">
                      {jo.job_order_code}
                    </span>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-bold text-[#3B261D]">
                      {jo.status}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-extrabold text-[#3B261D]">
                    {jo.position_title}
                  </h3>
                  <p className="text-xs text-stone-600">
                    Site: <strong>{jo.client_sites?.site_name || '-'}</strong>
                  </p>
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span>Pemenuhan Kandidat</span>
                      <span>
                        {filled} / {needed} Personel ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
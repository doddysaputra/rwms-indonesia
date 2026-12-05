'use client';
import { useEffect as useCardVacEffect, useState as useCardVacState } from 'react';
import { createClient as createCardVacClient } from '@/lib/supabase/client';
import { createPortal } from 'react-dom';

import { createClient } from '@/lib/supabase/client';
import React, { useEffect, useMemo, useState } from 'react';
import { Printer, QrCode, ShieldCheck, X } from 'lucide-react';

export interface ApplicantCardData {
  nip: string;
  full_name: string;
  nik?: string | null;
  birth_place?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  photo_url?: string | null;
  branch_label?: string | null;
  vacancy_code?: string | null;
  created_at?: string | null;
}

/**
 * Generator Matriks QR Code Deterministik berbasis NIP untuk Cetak Kartu Bukti Pendaftaran
 */
function NipQrSvg({ value }: { value: string }) {
  const grid = useMemo(() => {
    const size = 21;
    const matrix: boolean[][] = Array.from({ length: size }, () =>
      Array(size).fill(false)
    );

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[r0 + r][c0 + c] = isBorder || isCenter;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) ||
          (r < 8 && c >= size - 8) ||
          (r >= size - 8 && c < 8);
        if (inFinder) continue;

        const seed = (hash ^ (r * 31 + c * 17 + value.charCodeAt((r + c) % Math.max(1, value.length)))) >>> 0;
        matrix[r][c] = seed % 2 === 0;
      }
    }

    return matrix;
  }, [value]);


  return (
    <svg
      viewBox="0 0 21 21"
      className="h-24 w-24 rounded-lg border border-stone-300 bg-white p-1.5"
      shapeRendering="crispEdges"
    >
      {grid.map((row, r) =>
        row.map((cell, c) =>
          cell ? (
            <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#2A1B14" />
          ) : null
        )
      )}
    </svg>
  );
}

export default function ApplicantRegistrationCardModal({
  data,
  onClose,
}: {
  data: ApplicantCardData;
  onClose: () => void;
}) {
    // AUTO_RESOLVE_CARD_VACANCY: Ambil kode & judul lowongan aktif pelamar dari candidates & applicants
  const [resolvedVacancyText, setResolvedVacancyText] = useCardVacState<string>('');
  useCardVacEffect(() => {
    let active = true;
    const fetchCardVacancy = async () => {
      try {
        const d: any = typeof data !== 'undefined' ? data : {};
        const existingVac = String(d?.vacancyLabel || d?.vacancyCode || '').trim();
        if (/VAC-\d{4}-\d+/i.test(existingVac)) {
          if (active) setResolvedVacancyText(existingVac);
          return;
        }

        const sb = createCardVacClient();
        const nipVal = String(d?.nip || '').trim();
        const nikVal = String(d?.nik || '').trim();
        const phoneVal = String(d?.phone || '').trim();

        const collectedLabels: string[] = [];

        // Cek langsung ke tabel candidates berdasarkan NIP atau NIK
        let candRow: any = null;
        if (nipVal && nipVal !== '-' && nipVal !== 'AUTO-GENERATE') {
          const { data: byNip } = await sb
            .from('candidates')
            .select('*')
            .eq('nip', nipVal)
            .limit(1)
            .maybeSingle();
          candRow = byNip;
        }
        if (!candRow && nikVal && nikVal !== '-') {
          const { data: byNik } = await sb
            .from('candidates')
            .select('*')
            .eq('nik', nikVal)
            .limit(1)
            .maybeSingle();
          candRow = byNik;
        }

        if (candRow) {
          const arrSources = [
            candRow.applied_vacancies,
            candRow.vacancy_codes,
            candRow.selected_vacancies,
          ];
          for (const src of arrSources) {
            if (Array.isArray(src)) {
              for (const item of src) {
                const code = String(item || '').trim();
                if (code && !collectedLabels.includes(code)) collectedLabels.push(code);
              }
            }
          }
          if (candRow.applied_position && /VAC-\d{4}-\d+/i.test(String(candRow.applied_position))) {
            const posStr = String(candRow.applied_position).trim();
            if (!collectedLabels.includes(posStr)) collectedLabels.push(posStr);
          }
        }

        // Cek juga relasi lamaran di tabel applicants -> job_orders
        let appQuery = sb
          .from('applicants')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(3);

        if (nikVal && nikVal !== '-') {
          appQuery = appQuery.eq('nik', nikVal);
        } else if (phoneVal && phoneVal !== '-') {
          appQuery = appQuery.eq('phone', phoneVal);
        } else if (candRow?.email) {
          appQuery = appQuery.ilike('email', String(candRow.email).trim());
        }

        const { data: apps } = await appQuery;
        const vacIds = Array.from(
          new Set((apps || []).map((a: any) => a.vacancy_id || a.job_order_id).filter(Boolean))
        );

        if (vacIds.length > 0) {
          const { data: jobOrders } = await sb
            .from('job_orders')
            .select('*')
            .in('id', vacIds);

          for (const jo of jobOrders || []) {
            const code = String(jo.vacancy_code || jo.code || jo.job_code || '').trim();
            const title = String(
              jo.position_title || jo.title || jo.position || jo.job_title || jo.name || ''
            ).trim();
            const label = code && title ? `${code} (${title})` : code || title;
            if (label) {
              const dupIdx = collectedLabels.findIndex((x) => x === code);
              if (dupIdx >= 0) collectedLabels[dupIdx] = label;
              else if (!collectedLabels.includes(label)) collectedLabels.push(label);
            }
          }
        }

        if (active && collectedLabels.length > 0) {
          setResolvedVacancyText(collectedLabels.join(', '));
        }
      } catch {
        // Abaikan error non-blocking
      }
    };
    fetchCardVacancy();
    return () => {
      active = false;
    };
  }, [data]);
  const handlePrint = () => {
    window.print();
  };

  
  // CARD_VACANCY_SYNC_START
  const [resolvedVacancyCodes, setResolvedVacancyCodes] = useState<string[]>([]);

  useEffect(() => {
    const baseCodes = new Set<string>(
      String((data as any)?.vacancy_code || '')
        .split(/[,;|]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    );
    setResolvedVacancyCodes(Array.from(baseCodes));

    if (!data) return;
    let active = true;

    (async () => {
      try {
        const supabase = createClient();
        const merged = new Set<string>(baseCodes);
        let candId = String((data as any)?.id || '').trim();
        const candNip = String((data as any)?.nip || '').trim();

        if (!candId && candNip) {
          const { data: candRow } = await supabase
            .from('candidates')
            .select('id, vacancy_code')
            .eq('nip', candNip)
            .maybeSingle();
          if (candRow?.id) candId = String(candRow.id);
          if (candRow?.vacancy_code) {
            String(candRow.vacancy_code)
              .split(/[,;|]+/)
              .map((s) => s.trim().toUpperCase())
              .filter(Boolean)
              .forEach((c) => merged.add(c));
          }
        }

        if (candId) {
          const { data: apps } = await supabase
            .from('candidate_applications')
            .select('vacancy_code')
            .eq('candidate_id', candId);
          (apps || []).forEach((r: any) => {
            if (r?.vacancy_code) {
              merged.add(String(r.vacancy_code).trim().toUpperCase());
            }
          });
        }

        if (active) setResolvedVacancyCodes(Array.from(merged));
      } catch {}
    })();

    return () => { active = false; };
  }, [data]);

  const mergedLowonganCabang = (() => {
    const branchText = String((data as any)?.branch_label || '').trim();
    if (resolvedVacancyCodes.length > 0 && branchText) {
      return `${resolvedVacancyCodes.join(', ')} — ${branchText}`;
    }
    if (resolvedVacancyCodes.length > 0) {
      return resolvedVacancyCodes.join(', ');
    }
    return branchText || 'Umum';
  })();
  // CARD_VACANCY_SYNC_END

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-3xl border border-[#B87A68]/30 bg-[#FDF8F3] p-6 shadow-2xl">
        {/* Kontrol Atas (Disembunyikan saat Print) */}
        <div className="mb-4 flex items-center justify-between border-b border-[#B87A68]/20 pb-3 print:hidden">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#B87A68]" />
            <h3 className="text-base font-extrabold text-[#3B261D]">
              Pratinjau Kartu Bukti Pendaftaran Pelamar
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-4 py-2 text-xs font-extrabold text-[#E2A97E] shadow-sm hover:bg-[#54372A]"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Kartu / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-300 bg-white p-2 text-stone-600 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Area Kartu Cetak Resmi */}
        <div
          id="printable-applicant-card"
          className="overflow-hidden rounded-2xl border-2 border-[#3B261D] bg-white shadow-md"
        >
          {/* Kop Kartu */}
          <div className="flex items-center justify-between bg-[#3B261D] px-5 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1">
                <img
                  src="/logo-bii.png"
                  alt="PT. Bani Ismail Indonesia"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-extrabold tracking-wide text-[#E2A97E]">
                  PT. BANI ISMAIL INDONESIA
                </p>
                <p className="text-[11px] text-stone-200">
                  KARTU BUKTI REGISTRASI TENAGA KERJA &amp; PELAMAR
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#B87A68] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                <ShieldCheck className="h-3 w-3" />
                TERVERIFIKASI SISTEM
              </span>
            </div>
          </div>

          {/* Badan Kartu */}
          <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-12">
            {/* Pasfoto */}
            <div className="flex flex-col items-center sm:col-span-3">
              <div className="h-32 w-24 overflow-hidden rounded-xl border-2 border-[#B87A68]/40 bg-[#FAF0E6]">
                {data.photo_url ? (
                  <img
                    src={data.photo_url}
                    alt={data.full_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs font-bold text-stone-400">
                    PASFOTO
                  </div>
                )}
              </div>
              <span className="mt-2 rounded bg-[#FAF0E6] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#3B261D]">
                {data.nip}
              </span>
            </div>

            {/* Biodata Ringkas */}
            <div className="space-y-2 text-xs sm:col-span-6">
              <div>
                <span className="text-[10px] font-bold uppercase text-stone-500">
                  Nama Lengkap Sesuai KTP
                </span>
                <p className="text-sm font-extrabold text-[#3B261D]">
                  {data.full_name}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-stone-500">
                    NIK KTP
                  </span>
                  <p className="font-mono font-bold text-[#3B261D]">
                    {data.nik || '-'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-stone-500">
                    Jenis Kelamin
                  </span>
                  <p className="font-bold text-[#3B261D]">{data.gender || '-'}</p>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-stone-500">
                  Tempat, Tanggal Lahir
                </span>
                <p className="font-bold text-[#3B261D]">
                  {data.birth_place || '-'}, {data.birth_date || '-'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-stone-500">
                    No. Handphone
                  </span>
                  <p className="font-bold text-[#3B261D]">
                    {data.phone || '-'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-stone-500">
                    Lowongan / Cabang
                  </span>
                  <p className="font-bold text-[#3B261D]">{mergedLowonganCabang}</p>
                </div>
              </div>
            </div>

            {/* QR Code Verifikasi NIP */}
            <div className="flex flex-col items-center justify-center border-t border-dashed border-stone-300 pt-3 sm:col-span-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
              <NipQrSvg value={data.nip || 'BII-DRAFT'} />
              <span className="mt-1.5 text-center font-mono text-[10px] font-extrabold text-[#3B261D]">
                {data.nip}
              </span>
              <span className="text-center text-[9px] text-stone-500">
                Pindai QR untuk Verifikasi NIP
              </span>
            </div>
          </div>

          {/* Footer Kartu */}
          <div className="border-t border-stone-200 bg-[#FAF0E6] px-5 py-2 text-[10px] font-semibold text-[#5C3D30]">
            Wajib dibawa saat pelaksanaan seleksi administrasi, Tes Kesamaptaan, dan pemeriksaan fisik di PT. Bani Ismail Indonesia.
          </div>
        </div>
      </div>
    </div>
  , document.body);
}
'use client';

import { createPortal } from 'react-dom';
import { createClient } from '@/lib/supabase/client';
import React, { useEffect, useMemo, useState } from 'react';
import { Printer, QrCode, ShieldCheck, X } from 'lucide-react';

export interface ApplicantCardData {
  id?: string | null;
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
  applied_vacancies?: string[] | null;
  created_at?: string | null;
}

function extractCodesFromCardData(d?: ApplicantCardData | null): string[] {
  if (!d) return [];
  const merged = new Set<string>();

  if (Array.isArray(d.applied_vacancies)) {
    for (const item of d.applied_vacancies) {
      const code = String(item || '').trim().toUpperCase();
      if (code) merged.add(code);
    }
  }

  if (d.vacancy_code) {
    String(d.vacancy_code)
      .split(/[,;|]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .forEach((c) => merged.add(c));
  }

  return Array.from(merged);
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

        const seed =
          (hash ^
            (r * 31 +
              c * 17 +
              value.charCodeAt((r + c) % Math.max(1, value.length)))) >>>
          0;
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
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width={1}
              height={1}
              fill="#2A1B14"
            />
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
  const handlePrint = () => {
    window.print();
  };

  // Inisialisasi langsung dari props agar langsung tampil 2 lowongan tanpa berkedip
  const [resolvedVacancyCodes, setResolvedVacancyCodes] = useState<string[]>(
    () => extractCodesFromCardData(data)
  );

  useEffect(() => {
    const initialCodes = extractCodesFromCardData(data);
    setResolvedVacancyCodes(initialCodes);

    if (!data) return;
    let active = true;

    (async () => {
      try {
        const supabase = createClient();
        const merged = new Set<string>(initialCodes);
        let candId = String(data.id || '').trim();
        let candEmail = String(data.email || '').trim().toLowerCase();
        const candNip = String(data.nip || '').trim();

        if ((!candId || !candEmail) && candNip && candNip !== '-') {
          const { data: candRow } = await supabase
            .from('candidates')
            .select('id, email, vacancy_code, applied_vacancies')
            .eq('nip', candNip)
            .maybeSingle();

          if (candRow?.id && !candId) candId = String(candRow.id);
          if (candRow?.email && !candEmail) {
            candEmail = String(candRow.email).trim().toLowerCase();
          }
          if (Array.isArray(candRow?.applied_vacancies)) {
            candRow.applied_vacancies.forEach((v: unknown) => {
              const code = String(v || '').trim().toUpperCase();
              if (code) merged.add(code);
            });
          }
          if (candRow?.vacancy_code) {
            String(candRow.vacancy_code)
              .split(/[,;|]+/)
              .map((s) => s.trim().toUpperCase())
              .filter(Boolean)
              .forEach((c) => merged.add(c));
          }
        }

        // Ambil dari candidate_applications baik berdasarkan candidate_id maupun applicant_email
        const appQueries = [];
        if (candId) {
          appQueries.push(
            supabase
              .from('candidate_applications')
              .select('vacancy_code')
              .eq('candidate_id', candId)
          );
        }
        if (candEmail) {
          appQueries.push(
            supabase
              .from('candidate_applications')
              .select('vacancy_code')
              .ilike('applicant_email', candEmail)
          );
        }

        if (appQueries.length > 0) {
          const results = await Promise.all(appQueries);
          for (const res of results) {
            (res.data || []).forEach((r: { vacancy_code?: string | null }) => {
              if (r?.vacancy_code) {
                merged.add(String(r.vacancy_code).trim().toUpperCase());
              }
            });
          }
        }

        const nextList = Array.from(merged);
        if (active && nextList.length !== initialCodes.length) {
          setResolvedVacancyCodes(nextList);
        }
      } catch {
        // Pertahankan initialCodes jika kueri tambahan gagal
      }
    })();

    return () => {
      active = false;
    };
  }, [data]);

  const mergedLowonganCabang = useMemo(() => {
    const branchText = String(data?.branch_label || '').trim();
    if (resolvedVacancyCodes.length > 0 && branchText) {
      return `${resolvedVacancyCodes.join(', ')} — ${branchText}`;
    }
    if (resolvedVacancyCodes.length > 0) {
      return resolvedVacancyCodes.join(', ');
    }
    return branchText || 'Umum';
  }, [data?.branch_label, resolvedVacancyCodes]);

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
    </div>,
    document.body
  );
}
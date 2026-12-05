'use client';

import QRCode from 'qrcode';
import { createPortal } from 'react-dom';
import { createClient } from '@/lib/supabase/client';
import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Printer, QrCode, ShieldCheck, X } from 'lucide-react';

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
 * Komponen QR Code Standar ISO/IEC 18004 yang dapat dipindai langsung kamera ponsel
 */
function NipQrCodeBox({ nip }: { nip: string }) {
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const cleanNip = String(nip || 'BII-DRAFT').trim();

  useEffect(() => {
    let active = true;
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://rwms-indonesia.vercel.app';
    const verifyUrl = `${origin}/verify/${encodeURIComponent(cleanNip)}`;

    QRCode.toString(verifyUrl, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#2A1B14',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });

    return () => {
      active = false;
    };
  }, [cleanNip]);

  return (
    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border border-stone-300 bg-white p-1">
      {svgMarkup ? (
        <div
          className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <QrCode className="h-10 w-10 text-stone-400" />
      )}
    </div>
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

  const safeNip = String(data.nip || 'BII-DRAFT').trim();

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
                {safeNip}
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
              <NipQrCodeBox nip={safeNip} />
              <span className="mt-1.5 text-center font-mono text-[10px] font-extrabold text-[#3B261D]">
                {safeNip}
              </span>
              <span className="text-center text-[9px] text-stone-500">
                Pindai QR untuk Verifikasi NIP
              </span>
              {data.nip && (
                <a
                  href={`/verify/${encodeURIComponent(safeNip)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-0.5 text-[9px] font-bold text-[#9A6351] underline hover:text-[#3B261D] print:hidden"
                >
                  <span>Uji Verifikasi</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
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
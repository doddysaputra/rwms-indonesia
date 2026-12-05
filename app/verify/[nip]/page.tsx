import React from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { GlobalCopyrightFooter } from '@/components/BrandChrome';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  FileCheck2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

interface VerificationPayload {
  found: boolean;
  queried_nip?: string;
  nip?: string;
  full_name?: string;
  masked_nik?: string;
  gender?: string;
  photo_url?: string | null;
  status?: string;
  readiness_status?: string;
  kta_qualification?: string;
  samapta_score?: number;
  samapta_grade?: string;
  branch_label?: string;
  applied_vacancies?: string[];
  registered_at?: string | null;
  placement?: {
    surat_tugas_number?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    status?: string | null;
  } | null;
}

function formatIndoDate(raw?: string | null): string {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export default async function VerifyNipPage({
  params,
}: {
  params: Promise<{ nip: string }>;
}) {
  const { nip: rawParamNip } = await params;
  const decodedNip = decodeURIComponent(rawParamNip || '').trim().toUpperCase();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });

  let result: VerificationPayload = { found: false, queried_nip: decodedNip };

  if (decodedNip) {
    const { data, error } = await supabase.rpc('verify_candidate_by_nip', {
      p_nip: decodedNip,
    });

    if (!error && data) {
      result = data as VerificationPayload;
    }
  }

  const checkedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });

  const vacancies = Array.isArray(result.applied_vacancies)
    ? result.applied_vacancies
    : [];

  return (
    <div className="relative flex min-h-screen flex-col bg-gradient-to-br from-[#FDF8F3] via-[#FAF0E6] to-[#F3EBE2] text-[#3B261D]">
      {/* Header Resmi */}
      <header className="border-b border-[#B87A68]/20 bg-[#FDF8F3]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#B87A68]/30 bg-white p-1 shadow-sm">
              <img
                src="/logo-bii.png"
                alt="PT. Bani Ismail Indonesia"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <span className="block text-sm font-extrabold tracking-tight text-[#3B261D] sm:text-base">
                PT. Bani Ismail Indonesia
              </span>
              <span className="block text-[10px] font-semibold tracking-wide text-[#9A6351]">
                VERIFIKASI KEASLIAN QR NIP TENAGA KERJA &amp; PELAMAR
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#B87A68]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#3B261D] shadow-sm transition hover:bg-[#FAF0E6]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#B87A68]" />
            <span>Beranda</span>
          </Link>
        </div>
      </header>

      {/* Konten Utama */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center px-4 py-8 sm:px-6">
        {result.found ? (
          <div className="w-full overflow-hidden rounded-3xl border-2 border-[#3B261D] bg-white shadow-xl">
            {/* Banner Status Terverifikasi */}
            <div className="flex flex-col justify-between gap-3 bg-[#3B261D] px-6 py-4 text-white sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-extrabold tracking-wider text-[#E2A97E]">
                    IDENTITAS TERVERIFIKASI SISTEM RWMS
                  </p>
                  <p className="text-[11px] text-stone-300">
                    Data resmi tercatat di database PT. Bani Ismail Indonesia
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white sm:self-center">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>VALID / ASLI</span>
              </span>
            </div>

            {/* Detail Identitas Kandidat */}
            <div className="p-6 sm:p-7">
              <div className="flex flex-col items-center gap-5 border-b border-[#B87A68]/20 pb-6 sm:flex-row sm:items-start">
                <div className="h-32 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-[#B87A68]/40 bg-[#FAF0E6] shadow-xs">
                  {result.photo_url ? (
                    <img
                      src={result.photo_url}
                      alt={result.full_name || 'Pasfoto Kandidat'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-extrabold text-[#9A6351]">
                      PASFOTO
                    </div>
                  )}
                </div>

                <div className="flex-1 text-center sm:text-left">
                  <span className="inline-block rounded-lg bg-[#3B261D] px-3 py-1 font-mono text-xs font-extrabold tracking-wide text-[#E2A97E]">
                    NIP: {result.nip}
                  </span>
                  <h1 className="mt-2 text-xl font-extrabold text-[#3B261D] sm:text-2xl">
                    {result.full_name}
                  </h1>
                  <p className="mt-1 text-xs font-semibold text-[#7A5140]">
                    NIK KTP (Disamarkan):{' '}
                    <span className="font-mono font-bold text-[#3B261D]">
                      {result.masked_nik || '-'}
                    </span>{' '}
                    • Jenis Kelamin:{' '}
                    <span className="font-bold text-[#3B261D]">
                      {result.gender || '-'}
                    </span>
                  </p>

                  <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#8F9E8B]/50 bg-[#EDF3EC] px-3 py-1 text-xs font-extrabold text-[#3B261D]">
                      <UserCheck className="h-3.5 w-3.5 text-[#4E6B4B]" />
                      <span>Status Akun: {result.status}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#B87A68]/40 bg-[#FAF0E6] px-3 py-1 text-xs font-extrabold text-[#3B261D]">
                      <FileCheck2 className="h-3.5 w-3.5 text-[#B87A68]" />
                      <span>Kesiapan: {result.readiness_status}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Grid Informasi Kualifikasi & Lowongan */}
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#E5D5CC] bg-[#FDF8F3] p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#9A6351]">
                    <Award className="h-3.5 w-3.5" />
                    <span>Kualifikasi KTA / Lisensi</span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-[#3B261D]">
                    {result.kta_qualification || 'Non-Gada / Umum'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5D5CC] bg-[#FDF8F3] p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#9A6351]">
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Hasil Kesamaptaan Jasmani</span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-[#3B261D]">
                    {Number(result.samapta_score || 0) > 0
                      ? `Nilai ${result.samapta_score} (${result.samapta_grade || 'Lulus'})`
                      : 'Belum Dinilai / Terjadwal'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5D5CC] bg-[#FDF8F3] p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#9A6351]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Cabang Pendaftaran</span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-[#3B261D]">
                    {result.branch_label || '-'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5D5CC] bg-[#FDF8F3] p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#9A6351]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Tanggal Registrasi</span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-[#3B261D]">
                    {formatIndoDate(result.registered_at)}
                  </p>
                </div>
              </div>

              {/* Kode Lowongan Dilamar */}
              <div className="mt-4 rounded-2xl border border-[#E5D5CC] bg-[#FDF8F3] p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#9A6351]">
                  <Briefcase className="h-3.5 w-3.5" />
                  <span>Kode Lowongan Terdaftar</span>
                </div>
                {vacancies.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {vacancies.map((code) => (
                      <span
                        key={code}
                        className="rounded-lg border border-[#B87A68]/40 bg-white px-3 py-1 font-mono text-xs font-extrabold text-[#3B261D]"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-xs font-semibold text-[#7A5140]">
                    Pendaftaran Umum / Talent Pool
                  </p>
                )}
              </div>

              {/* Informasi Penempatan Aktif jika ada */}
              {result.placement && (
                <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
                    <Building2 className="h-4 w-4 text-emerald-700" />
                    <span>
                      Penempatan / Surat Tugas Aktif:{' '}
                      {result.placement.surat_tugas_number || '-'}
                    </span>
                  </div>
                </div>
              )}

              {/* Footer Waktu Pengecekan */}
              <div className="mt-6 border-t border-stone-200 pt-4 text-center text-[11px] font-semibold text-[#7A5140]">
                Diverifikasi secara real-time melalui RWMS Indonesia pada{' '}
                <span className="font-bold text-[#3B261D]">{checkedAt} WIB</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-lg rounded-3xl border-2 border-red-300 bg-white p-8 text-center shadow-lg">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <ShieldAlert className="h-8 w-8" />
            </div>
            <h1 className="mt-4 text-lg font-extrabold text-[#3B261D]">
              NIP Tidak Ditemukan di Sistem
            </h1>
            <p className="mt-2 text-xs font-semibold leading-relaxed text-[#5C3D30]">
              Nomor Induk Pegawai / Pelamar{' '}
              <span className="rounded bg-red-50 px-2 py-0.5 font-mono font-extrabold text-red-800">
                {decodedNip || '-'}
              </span>{' '}
              tidak terdaftar pada database resmi PT. Bani Ismail Indonesia.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#3B261D] px-5 py-2.5 text-xs font-extrabold text-[#E2A97E]"
            >
              Kembali ke Halaman Utama
            </Link>
          </div>
        )}
      </main>

      <GlobalCopyrightFooter variant="light" />
    </div>
  );
}
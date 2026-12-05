'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';

function GeometricStarOrnament({
  className = '',
  idSuffix = 'auth',
}: {
  className?: string;
  idSuffix?: string;
}) {
  const gradId = `bii-auth-grad-${idSuffix}`;
  const glowId = `bii-auth-glow-${idSuffix}`;

  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="40"
          y1="200"
          x2="360"
          y2="200"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#859783" />
          <stop offset="48%" stopColor="#C8A27A" />
          <stop offset="100%" stopColor="#E4AE7E" />
        </linearGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      <g stroke={`url(#${gradId})`} strokeWidth="4.5" strokeLinejoin="round">
        <rect x="82" y="82" width="236" height="236" rx="4" />
        <rect
          x="82"
          y="82"
          width="236"
          height="236"
          rx="4"
          transform="rotate(45 200 200)"
        />
      </g>

      <g
        stroke={`url(#${gradId})`}
        strokeWidth="2.5"
        strokeLinejoin="round"
        opacity="0.8"
      >
        <rect x="96" y="96" width="208" height="208" rx="3" />
        <rect
          x="96"
          y="96"
          width="208"
          height="208"
          rx="3"
          transform="rotate(45 200 200)"
        />
      </g>

      <g
        stroke={`url(#${gradId})`}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M135 135 C180 135, 220 180, 265 265" />
        <path d="M265 135 C265 180, 220 220, 135 265" />
        <path d="M135 265 C135 220, 180 180, 265 135" />
        <path d="M265 265 C220 265, 180 220, 135 135" />
      </g>

      <g stroke={`url(#${gradId})`} strokeWidth="5" strokeLinecap="round">
        <line x1="184" y1="184" x2="216" y2="216" />
        <line x1="216" y1="184" x2="184" y2="216" />
      </g>

      <g fill={`url(#${gradId})`} opacity="0.85">
        <path d="M200 54 C207 68, 207 82, 200 94 C193 82, 193 68, 200 54 Z" />
        <path d="M200 346 C207 332, 207 318, 200 306 C193 318, 193 332, 200 346 Z" />
        <path d="M54 200 C68 193, 82 193, 94 200 C82 207, 68 207, 54 200 Z" />
        <path d="M346 200 C332 193, 318 193, 306 200 C318 207, 332 207, 346 200 Z" />
        <path d="M115 115 C130 116, 141 125, 146 138 C133 135, 122 126, 115 115 Z" />
        <path d="M285 115 C270 116, 259 125, 254 138 C267 135, 278 126, 285 115 Z" />
        <path d="M115 285 C130 284, 141 275, 146 262 C133 265, 122 274, 115 285 Z" />
        <path d="M285 285 C270 284, 259 275, 254 262 C267 265, 278 274, 285 285 Z" />
      </g>

      <g fill="#FFF9F0" filter={`url(#${glowId})`}>
        <circle cx="200" cy="34" r="3.5" className="bii-twinkle-1" />
        <circle cx="366" cy="200" r="3.5" className="bii-twinkle-2" />
        <circle cx="200" cy="366" r="3" className="bii-twinkle-3" />
        <circle cx="34" cy="200" r="3" className="bii-twinkle-1" />
      </g>
    </svg>
  );
}

function AuthLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const nextUrl = searchParams.get('next') || '/dashboard';
const initialMode =
  searchParams.get('mode') === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (target: 'login' | 'register') => {
    setMode(target);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMsg('Nama lengkap wajib diisi.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Kata sandi minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { data: authData, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMsg(
            error.message === 'Invalid login credentials'
              ? 'Email atau kata sandi tidak sesuai.'
              : error.message
          );
          return;
        }

        let targetPath = nextUrl;
        if (authData?.user?.id) {
          const { data: profById } = await supabase
            .from('user_profiles')
            .select('role')
            .eq('id', authData.user.id)
            .maybeSingle();

          let role = String(profById?.role || '').toUpperCase().trim();
          if (!role && authData.user.email) {
            const { data: profByEmail } = await supabase
              .from('user_profiles')
              .select('role')
              .ilike('email', authData.user.email.trim())
              .maybeSingle();
            role = String(profByEmail?.role || '').toUpperCase().trim();
          }

          const isApplicantRole =
            !role || role === 'PELAMAR' || role === 'APPLICANT' || role === 'CANDIDATE';

          if (isApplicantRole) {
            targetPath = nextUrl.startsWith('/portal') ? nextUrl : '/portal';
          } else {
            targetPath = nextUrl.startsWith('/dashboard') ? nextUrl : '/dashboard';
          }
        }

        setRedirecting(true);
        window.location.assign(targetPath);
        return;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim().toUpperCase(),
            },
          },
        });

        if (error) {
          setErrorMsg(error.message);
          return;
        }

        if (data.session) {
          setRedirecting(true);
          window.location.assign(nextUrl.startsWith('/portal') ? nextUrl : '/portal');
          return;
        } else {
          setSuccessMsg(
            'Akun berhasil didaftarkan. Silakan periksa email Anda untuk verifikasi sebelum masuk.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-gradient-to-br from-[#FDF8F3] via-[#FAF0E6] to-[#F3EBE2] text-[#3B261D]">
      <style jsx global>{`
        @keyframes biiAuthSpin {
          0% {
            transform: rotate(0deg) scale(1);
          }
          50% {
            transform: rotate(180deg) scale(1.03);
          }
          100% {
            transform: rotate(360deg) scale(1);
          }
        }
        @keyframes biiTwinkle {
          0%,
          100% {
            opacity: 0.25;
            transform: scale(0.85);
          }
          50% {
            opacity: 1;
            transform: scale(1.35);
          }
        }
        .bii-auth-orbit {
          animation: biiAuthSpin 75s linear infinite;
          transform-origin: center;
        }
        .bii-twinkle-1 {
          animation: biiTwinkle 3.2s ease-in-out infinite;
        }
        .bii-twinkle-2 {
          animation: biiTwinkle 4.1s ease-in-out 1.1s infinite;
        }
        .bii-twinkle-3 {
          animation: biiTwinkle 3.7s ease-in-out 2s infinite;
        }
      `}</style>

      {/* Latar Belakang Pastel Hangat & Ornamen Bintang Geometris */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#E8EFE7]/75 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-[460px] w-[460px] rounded-full bg-[#F8DEC8]/70 blur-3xl" />

        <div className="absolute -right-28 -top-20 h-[520px] w-[520px] opacity-[0.22]">
          <GeometricStarOrnament
            className="bii-auth-orbit h-full w-full"
            idSuffix="tr"
          />
        </div>

        <div className="absolute -bottom-28 -left-24 h-[440px] w-[440px] opacity-[0.18]">
          <GeometricStarOrnament
            className="bii-auth-orbit h-full w-full"
            idSuffix="bl"
          />
        </div>
      </div>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#B87A68]/20 bg-[#FDF8F3]/85 text-[#3B261D] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#B87A68]/30 bg-white/90 p-1 shadow-sm">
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
                SISTEM REKRUTMEN &amp; MANAJEMEN TENAGA KERJA
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#B87A68]/30 bg-white/90 px-3.5 py-2 text-xs font-bold text-[#3B261D] shadow-sm transition hover:border-[#B87A68] hover:bg-[#FAF0E6]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#B87A68]" />
            <span>Beranda</span>
          </Link>
        </div>
      </header>

      {/* Main Centered Auth Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md rounded-3xl border border-[#B87A68]/25 bg-white/90 p-6 shadow-xl shadow-[#3B261D]/5 backdrop-blur-md sm:p-8">
          {/* Identitas Perusahaan di Atas Form */}
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#B87A68]/30 bg-[#FDF8F3] p-2 shadow-sm">
              <img
                src="/logo-bii.png"
                alt="PT. Bani Ismail Indonesia"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#8F9E8B]/40 bg-[#EDF3EC] px-3 py-1 text-[11px] font-bold text-[#3B261D]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#6B8068]" />
              <span>RWMS Indonesia</span>
            </div>

            <h1 className="mt-2.5 text-xl font-extrabold text-[#3B261D]">
              PT. Bani Ismail Indonesia
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-[#7A5140]">
              Sistem Rekrutmen &amp; Manajemen Tenaga Kerja
            </p>
          </div>

          {/* Switcher Mode: Masuk Sistem / Daftar Akun */}
          <div className="mt-6 grid grid-cols-2 rounded-xl border border-[#B87A68]/20 bg-[#FAF0E6]/70 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                mode === 'login'
                  ? 'bg-[#3B261D] text-[#E2A97E] shadow-sm'
                  : 'text-[#5C3D30] hover:text-[#3B261D]'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Masuk Sistem</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                mode === 'register'
                  ? 'bg-[#3B261D] text-[#E2A97E] shadow-sm'
                  : 'text-[#5C3D30] hover:text-[#3B261D]'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Daftar Akun</span>
            </button>
          </div>

          {/* Notifikasi Error / Sukses */}
          {errorMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Formulir Autentikasi */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#9A6351]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama Lengkap Sesuai KTP"
                    className="w-full rounded-xl border border-[#B87A68]/35 bg-white py-2.5 pl-9 pr-3 text-sm text-[#3B261D] placeholder:text-stone-400 focus:border-[#B87A68] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                Alamat Email *
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#9A6351]" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl border border-[#B87A68]/35 bg-white py-2.5 pl-9 pr-3 text-sm text-[#3B261D] placeholder:text-stone-400 focus:border-[#B87A68] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                Kata Sandi *
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#9A6351]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#B87A68]/35 bg-white py-2.5 pl-9 pr-10 text-sm text-[#3B261D] placeholder:text-stone-400 focus:border-[#B87A68] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 text-stone-500 hover:text-[#3B261D]"
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Konfirmasi Kata Sandi *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#9A6351]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full rounded-xl border border-[#B87A68]/35 bg-white py-2.5 pl-9 pr-3 text-sm text-[#3B261D] placeholder:text-stone-400 focus:border-[#B87A68] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || redirecting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#B87A68] to-[#9E6250] px-5 py-3 text-sm font-extrabold text-white shadow-md shadow-[#B87A68]/25 transition hover:brightness-105 disabled:opacity-50"
            >
              {mode === 'login' ? (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>{redirecting ? 'Mengalihkan...' : loading ? 'Memproses...' : 'Masuk ke Sistem'}</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>{redirecting ? 'Mengalihkan...' : loading ? 'Mendaftarkan...' : 'Buat Akun Baru'}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      {/* Footer Copyright */}
      <footer className="relative z-10 border-t border-[#B87A68]/20 bg-white/80 py-4 text-center text-xs font-semibold text-[#5C3D30] backdrop-blur-sm">
        <a href="https://www.linkedin.com/in/doddysaputra/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-current/50 underline-offset-4 transition hover:opacity-80">Doddy Saputra Ismail</a> - 2026. All Rights Reserved.
      </footer>
    </div>
  );
}

export default function AuthLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FDF8F3] text-sm font-bold text-[#3B261D]">
          Memuat halaman...
        </div>
      }
    >
      <AuthLoginForm />
    </Suspense>
  );
}
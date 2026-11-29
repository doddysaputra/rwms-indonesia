# RWMS Indonesia — Recruitment & Workforce Management System

Sistem terpadu untuk pengelolaan siklus rekrutmen, verifikasi kompetensi & lisensi (Gada Pratama/Madya/Utama, SIM), pemenuhan kuota *Talent Pool* cabang (minimum 10, ideal 15 kandidat siap kerja per cabang), *Job Order* klien, reservasi kandidat atomik, penempatan (*Placement*), kontrak **PKWT**, dan *Workforce Monitoring*.

## Arsitektur Teknologi
- **Frontend & Backend:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Database, Auth, Storage & RLS:** Supabase (PostgreSQL + `@supabase/ssr`)
- **Hosting & CI/CD:** Vercel

## Struktur Direktori
```text
rwms-indonesia/
├── app/
│   ├── (public)/
│   │   ├── page.tsx                  # Landing page & daftar lowongan aktif
│   │   └── portal/page.tsx           # Portal Pelamar Publik & unggah berkas privat
│   ├── (dashboard)/
│   │   ├── layout.tsx                # Guard autentikasi & validasi RBAC
│   │   └── dashboard/page.tsx        # Entry point DashboardClientShell
│   ├── auth/
│   │   ├── login/page.tsx            # Autentikasi Staf & Pelamar
│   │   └── callback/route.ts         # Callback Supabase Auth
│   ├── globals.css
│   └── layout.tsx
├── components/
│   ├── DashboardClientShell.tsx      # Shell utama, header, & diagnostik koneksi Supabase
│   └── modules/                      # Modul operasional terhubung ke PostgreSQL Supabase
├── lib/supabase/
│   ├── client.ts                     # Browser client & utilitas Uji Koneksi Publishable Key
│   ├── server.ts                     # Server client SSR
│   └── middleware.ts                 # Pembaruan token sesi otomatis
├── supabase/migrations/
│   ├── 001_init_rwms_production.sql  # 17 tabel relasional inti & seed master data
│   ├── 002_rls_policies.sql          # Kebijakan Row-Level Security (10 Role RBAC)
│   └── 003_storage_and_rpc.sql       # Bucket privat & transaksi atomik RPC
└── types/database.types.ts           # Definisi tipe TypeScript database
```

## Langkah Instalasi Lokal
1. Ekstrak arsip proyek dan masuk ke folder proyek:
   ```bash
   cd rwms-indonesia
   npm install
   ```
2. Pastikan file `.env.local` sudah berisi kredensial proyek Supabase Anda:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://cqohpwwjxyqvtxuslcro.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_HpZ4SbpX6pq-hx1BajW9DQ_LHAqetyU
   ```
3. Jalankan skrip SQL di **Supabase SQL Editor** secara berurutan:
   - `supabase/migrations/001_init_rwms_production.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_storage_and_rpc.sql`
4. Jalankan server pengembangan lokal:
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` di browser Anda.

## Panduan Deployment ke Vercel
1. Buat repository baru di GitHub (misalnya `rwms-indonesia`) dan push seluruh kode proyek (`.env.local` otomatis diabaikan oleh `.gitignore`).
2. Buka dashboard Vercel (`https://vercel.com/bani-ismail`), pilih **Add New... -> Project**, lalu import repository GitHub `rwms-indonesia`.
3. Pada bagian **Environment Variables**, masukkan:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://cqohpwwjxyqvtxuslcro.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_HpZ4SbpX6pq-hx1BajW9DQ_LHAqetyU`
4. Klik **Deploy**.
5. Setelah mendapatkan domain Vercel (misalnya `https://rwms-indonesia.vercel.app`), buka dashboard Supabase -> **Authentication -> URL Configuration**, lalu daftarkan URL tersebut di **Site URL** dan `https://rwms-indonesia.vercel.app/**` di **Redirect URLs**.

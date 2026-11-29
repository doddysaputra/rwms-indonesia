'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  UserCheck,
  Users,
  ShieldCheck,
  ClipboardList,
  Briefcase,
  FileSignature,
  Activity,
  Database,
  LogOut,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { createClient, testSupabaseConnection, type SupabaseDiagnosticsResult } from '@/lib/supabase/client';
import type { UserProfile } from '@/types/database.types';

import OverviewModule from './modules/OverviewModule';
import VacancyScreeningModule from './modules/VacancyScreeningModule';
import CandidateLicenseModule from './modules/CandidateLicenseModule';
import TalentPoolModule from './modules/TalentPoolModule';
import JobOrderReservationModule from './modules/JobOrderReservationModule';
import PlacementPkwtModule from './modules/PlacementPkwtModule';
import WorkforceMonitoringModule from './modules/WorkforceMonitoringModule';

type TabKey =
  | 'overview'
  | 'screening'
  | 'candidates'
  | 'talent_pool'
  | 'job_orders'
  | 'placement_pkwt'
  | 'monitoring';

interface Props {
  userEmail: string;
  profile: UserProfile;
}

export default function DashboardClientShell({ userEmail, profile }: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [testingConn, setTestingConn] = useState(false);
  const [diagResult, setDiagResult] = useState<SupabaseDiagnosticsResult | null>(null);
  const [showDiagModal, setShowDiagModal] = useState(false);

  const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Ringkasan Eksekutif', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'screening', label: 'Lowongan & Screening', icon: <UserCheck className="w-4 h-4" /> },
    { key: 'candidates', label: 'Kandidat & Lisensi', icon: <ShieldCheck className="w-4 h-4" /> },
    { key: 'talent_pool', label: 'Talent Pool Cabang', icon: <Users className="w-4 h-4" /> },
    { key: 'job_orders', label: 'Job Order & Reservasi', icon: <ClipboardList className="w-4 h-4" /> },
    { key: 'placement_pkwt', label: 'Placement & PKWT', icon: <FileSignature className="w-4 h-4" /> },
    { key: 'monitoring', label: 'Workforce Monitoring', icon: <Activity className="w-4 h-4" /> },
  ];

  async function handleRunConnectionTest() {
    setTestingConn(true);
    setShowDiagModal(true);
    const res = await testSupabaseConnection();
    setDiagResult(res);
    setTestingConn(false);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/auth/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Header Utama Aplikasi */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center font-bold text-white shrink-0">
              RW
            </div>
            <div>
              <h1 className="font-bold text-sm sm:text-base tracking-tight leading-tight">
                RWMS Indonesia — Recruitment &amp; Workforce Management
              </h1>
              <p className="text-[11px] text-slate-400">
                Operasional Terpadu &bull; Role: <span className="text-emerald-400 font-semibold">{profile.role}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleRunConnectionTest}
              disabled={testingConn}
              className="inline-flex items-center gap-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 px-3 py-2 rounded-lg transition"
            >
              <Database className="w-3.5 h-3.5" />
              {testingConn ? 'Menguji...' : 'Uji Koneksi Supabase'}
            </button>

            <Link
              href="/portal"
              target="_blank"
              className="hidden md:inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white px-2.5 py-2 rounded-lg border border-slate-700"
            >
              Portal Pelamar <ExternalLink className="w-3 h-3" />
            </Link>

            <div className="hidden sm:block text-right pl-2 border-l border-slate-700">
              <div className="text-xs font-semibold text-white">{profile.full_name}</div>
              <div className="text-[11px] text-slate-400">{userEmail}</div>
            </div>

            <button
              onClick={handleLogout}
              title="Keluar"
              className="p-2 rounded-lg bg-slate-800 hover:bg-red-600/80 text-slate-200 hover:text-white transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-navigasi Modul Operasional */}
        <div className="bg-slate-800/90 border-t border-slate-700/80 overflow-x-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 py-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Konten Modul Aktif */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'overview' && <OverviewModule onNavigate={setActiveTab} />}
        {activeTab === 'screening' && <VacancyScreeningModule />}
        {activeTab === 'candidates' && <CandidateLicenseModule />}
        {activeTab === 'talent_pool' && <TalentPoolModule />}
        {activeTab === 'job_orders' && <JobOrderReservationModule />}
        {activeTab === 'placement_pkwt' && <PlacementPkwtModule />}
        {activeTab === 'monitoring' && <WorkforceMonitoringModule />}
      </main>

      {/* Modal Diagnostik Koneksi Supabase */}
      {showDiagModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-600" /> Diagnostik Koneksi PostgreSQL &amp; Auth Supabase
              </h3>
              <button
                onClick={() => setShowDiagModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900 px-2 py-1"
              >
                Tutup
              </button>
            </div>

            {testingConn || !diagResult ? (
              <div className="py-8 text-center text-sm text-slate-500">
                Memverifikasi endpoint <code>/auth/v1/health</code> dan query RLS <code>public.branches</code>...
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div
                  className={`p-3.5 rounded-lg border flex items-start gap-2.5 ${
                    diagResult.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {diagResult.ok ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                  )}
                  <div className="space-y-1">
                    <div className="font-bold">
                      Status: {diagResult.ok ? 'TERHUBUNG' : 'GAGAL'} (HTTP {diagResult.httpStatus}) &bull;{' '}
                      {diagResult.latencyMs} ms
                    </div>
                    <div>{diagResult.message}</div>
                    <div className="text-[11px] opacity-80">Endpoint: {diagResult.endpointTested}</div>
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700 mb-1">Response Body dari Supabase:</div>
                  <pre className="bg-slate-900 text-slate-100 p-3 rounded-lg overflow-x-auto max-h-56 text-[11px]">
                    {diagResult.responseBody}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

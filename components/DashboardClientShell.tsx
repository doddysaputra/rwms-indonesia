'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import OverviewModule from '@/components/modules/OverviewModule';
import TalentPoolModule from '@/components/modules/TalentPoolModule';
import BankAccountModule from '@/components/modules/BankAccountModule';
import SatpamKtaModule from '@/components/modules/SatpamKtaModule';
import BodyCheckModule from '@/components/modules/BodyCheckModule';
import CandidateLicenseModule from '@/components/modules/CandidateLicenseModule';
import PsychotestModule from '@/components/modules/PsychotestModule';
import VacancyScreeningModule from '@/components/modules/VacancyScreeningModule';
import ClientUserModule from '@/components/modules/ClientUserModule';
import AreaBranchModule from '@/components/modules/AreaBranchModule';
import JobOrderReservationModule from '@/components/modules/JobOrderReservationModule';
import PlacementPkwtModule from '@/components/modules/PlacementPkwtModule';
import WorkforceMonitoringModule from '@/components/modules/WorkforceMonitoringModule';
import StaffAccountModule from '@/components/modules/StaffAccountModule';
import {
  Activity,
  BrainCircuit,
  Briefcase,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileSignature,
  Globe2,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  Stethoscope,
  ShieldCheck,
  UserCog,
  Users,
  Wifi,
} from 'lucide-react';

interface DashboardClientShellProps {
  userRole?: string;
  userEmail?: string;
  profile?: any;
}

type TabKey =
  | 'overview'
  | 'talent-pool'
  | 'bank-accounts'
  | 'satpam-kta'
  | 'body-check' | 'licenses' | 'psychotest'
  | 'screening'
  | 'client-users'
  | 'area-branch'
  | 'job-orders'
  | 'placement-pkwt'
  | 'monitoring'
  | 'staff-accounts';

const NAV_TABS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { key: 'talent-pool', label: 'Data Diri & Talent Pool', icon: Users },
  { key: 'bank-accounts', label: 'Modul Rekening', icon: CreditCard },
  { key: 'satpam-kta', label: 'KTA Satpam', icon: ShieldCheck },
  { key: 'body-check', label: 'Cek Fisik', icon: Stethoscope },
  { key: 'licenses', label: 'Lisensi & Samapta', icon: ShieldAlert },
  { key: 'psychotest', label: 'Psikotes Online', icon: BrainCircuit },
  { key: 'screening', label: 'Screening Pelamar', icon: ClipboardCheck },
  { key: 'client-users', label: 'Database User', icon: Building2 },
  { key: 'area-branch', label: 'Area & Cabang', icon: Globe2 },
  { key: 'job-orders', label: 'Job Order, Reservasi & Lowongan', icon: Briefcase },
  { key: 'placement-pkwt', label: 'PKWT & Surat Tugas', icon: FileSignature },
  { key: 'monitoring', label: 'Monitoring Tenaga Kerja', icon: Activity },
  { key: 'staff-accounts', label: 'Manajemen Akun', icon: UserCog },
];

export default function DashboardClientShell({
  userEmail = '',
  userRole,
  profile,
}: DashboardClientShellProps) {
  const effectiveRole = String(profile?.role || userRole || 'RECRUITER').toUpperCase();
  const userBranchId: string | null = profile?.branch_id || null;
  const userBranchLabel: string | null = profile?.branches?.code || profile?.branches?.name || null;
  const isHqLevel = !userBranchId && ['SUPER_ADMIN', 'DIREKSI', 'GM_OPERATIONAL', 'HR_MANAGER'].includes(effectiveRole);
  const router = useRouter();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [focusedRecordId, setFocusedRecordId] = useState<string | null>(null);
  const [connStatus, setConnStatus] = useState<string | null>(null);

  const navScrollRef = useRef<HTMLDivElement | null>(null);
  const isDraggingNavRef = useRef(false);
  const hasDraggedNavRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollLeftRef = useRef(0);
  const [isDraggingNav, setIsDraggingNav] = useState(false);

  useEffect(() => {
    const el = navScrollRef.current;
    if (!el) return;

    const handleNativeWheel = (e: WheelEvent) => {
      if (e.deltaY !== 0 || e.deltaX !== 0) {
        e.preventDefault();
        e.stopPropagation();
        el.scrollLeft += e.deltaY !== 0 ? e.deltaY : e.deltaX;
      }
    };

    el.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleNativeWheel);
    };
  }, []);

  const handleNavMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = navScrollRef.current;
    if (!el || e.button !== 0) return;
    isDraggingNavRef.current = true;
    hasDraggedNavRef.current = false;
    setIsDraggingNav(true);
    dragStartXRef.current = e.pageX - el.offsetLeft;
    dragStartScrollLeftRef.current = el.scrollLeft;
  };

  const handleNavMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = navScrollRef.current;
    if (!isDraggingNavRef.current || !el) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = x - dragStartXRef.current;
    if (Math.abs(walk) > 5) {
      hasDraggedNavRef.current = true;
    }
    el.scrollLeft = dragStartScrollLeftRef.current - walk * 1.25;
  };

  const stopNavDragging = () => {
    if (!isDraggingNavRef.current) return;
    isDraggingNavRef.current = false;
    setIsDraggingNav(false);
    setTimeout(() => {
      hasDraggedNavRef.current = false;
    }, 50);
  };

  useEffect(() => {
    const onGlobalNavigate = (event: Event) => {
      const custom = event as CustomEvent<{ tab?: string; recordId?: string }>;
      const targetTab = custom.detail?.tab;
      if (!targetTab) return;
      const normalizedTab = targetTab.replace(/_/g, '-') as TabKey;
      setFocusedRecordId(custom.detail?.recordId || null);
      setActiveTab(normalizedTab);
    };
    window.addEventListener('rwms:navigate', onGlobalNavigate);
    return () => window.removeEventListener('rwms:navigate', onGlobalNavigate);
  }, []);

  const handleNavigateToModule = (tabKey: string, recordId?: string) => {
    setFocusedRecordId(recordId || null);
    setActiveTab(tabKey.replace(/_/g, '-') as TabKey);
  };

  const handleTestSupabase = async () => {
    setConnStatus('Menguji...');
    const { error } = await supabase.from('provinces').select('id').limit(1);
    if (error) {
      setConnStatus(`ERROR: ${error.message}`);
    } else {
      setConnStatus('TERHUBUNG (HTTP 200)');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/auth/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-100 text-stone-900">
      {/* Top Header PT. Bani Ismail Indonesia */}
      <header className="sticky top-0 z-30 border-b border-[#B87A68]/20 bg-[#FDF8F3]/85 text-[#3B261D] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/logo-bii.png"
              alt="PT. Bani Ismail Indonesia"
              className="h-11 w-11 object-contain"
            />
            <div>
              <span className="block text-base font-bold tracking-wide text-[#E2A97E]">
                PT. Bani Ismail Indonesia
              </span>
              <span className="block text-xs text-[#9A6351]">
                Sistem Rekrutmen & Manajemen Tenaga Kerja
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleTestSupabase}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#B87A68]/50 bg-[#523629] px-3 py-1.5 text-xs font-semibold text-stone-100 hover:bg-[#B87A68]"
            >
              <Wifi className="h-3.5 w-3.5 text-[#E2A97E]" />
              <span>{connStatus || 'Uji Koneksi Supabase'}</span>
            </button>

            <span className="rounded-lg bg-[#B87A68]/20 px-2.5 py-1 text-xs font-bold text-[#E2A97E]">
              {effectiveRole}{userBranchLabel ? ' • ' + userBranchLabel : ''}
            </span>

            {userEmail && (
              <span className="hidden text-xs text-[#9A6351] md:inline">
                {userEmail}
              </span>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B87A68] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#a66957]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="border-t border-white/10 bg-[#2E1D16]">
          <div ref={navScrollRef} onMouseDown={handleNavMouseDown} onMouseMove={handleNavMouseMove} onMouseUp={stopNavDragging} onMouseLeave={stopNavDragging} className={`mx-auto flex max-w-7xl select-none gap-1 overflow-x-auto bii-tab-scroll px-4 py-2 sm:px-6 ${isDraggingNav ? 'cursor-grabbing' : 'cursor-grab'}`}> 
            {NAV_TABS.filter((tab) => { if (tab.key === 'staff-accounts') return effectiveRole === 'SUPER_ADMIN'; if (tab.key === 'area-branch') return isHqLevel; return true; }).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={(e) => {
                    if (hasDraggedNavRef.current) {
                      e.preventDefault();
                      return;
                    }
                    setFocusedRecordId(null);
                    setActiveTab(tab.key);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-[#B87A68] text-white shadow'
                      : 'text-[#9A6351] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Module Workspace */}
      {userBranchId && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-900">
          Mode Isolasi Cabang Aktif ({effectiveRole} • {userBranchLabel || 'Cabang Terkait'}) — Data otomatis difilter sesuai wilayah kerja Anda.
        </div>
      )}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'overview' && <OverviewModule onNavigate={handleNavigateToModule} userRole={effectiveRole} userBranchId={userBranchId} />}

        {activeTab === 'talent-pool' && (
          <TalentPoolModule
            userRole={effectiveRole}
            userBranchId={userBranchId}
            focusedCandidateId={focusedRecordId}
            onNavigateToModule={handleNavigateToModule}
          />
        )}

        {activeTab === 'bank-accounts' && (
          <BankAccountModule
            userRole={effectiveRole}
            userBranchId={userBranchId}
            focusedCandidateId={focusedRecordId}
            onNavigateToModule={handleNavigateToModule}
          />
        )}

        {activeTab === 'satpam-kta' && (
          <SatpamKtaModule
            userRole={effectiveRole}
            userBranchId={userBranchId}
            focusedCandidateId={focusedRecordId}
            onNavigateToModule={handleNavigateToModule}
          />
        )}

        {activeTab === 'body-check' && (
          <BodyCheckModule
            userRole={effectiveRole}
            userBranchId={userBranchId}
            onNavigateToModule={handleNavigateToModule}
          />
        )}

        {activeTab === 'licenses' && <CandidateLicenseModule userRole={effectiveRole} userBranchId={userBranchId} onNavigate={handleNavigateToModule} />}

        {activeTab === 'psychotest' && <PsychotestModule userRole={effectiveRole} userBranchId={userBranchId} />}

        {activeTab === 'screening' && <VacancyScreeningModule userRole={effectiveRole} userBranchId={userBranchId} onNavigateToModule={handleNavigateToModule} />}

        {activeTab === 'client-users' && (
          <ClientUserModule
            focusedUserId={focusedRecordId}
            onNavigateToModule={handleNavigateToModule}
          />
        )}

        {activeTab === 'area-branch' && (
          <AreaBranchModule
            focusedProvinceId={focusedRecordId}
            onNavigateToModule={handleNavigateToModule}
          />
        )}

        {activeTab === 'job-orders' && <JobOrderReservationModule userRole={effectiveRole} userBranchId={userBranchId} focusedUserId={focusedRecordId} onNavigateToModule={handleNavigateToModule} />}

        {activeTab === 'placement-pkwt' && (
          <PlacementPkwtModule userRole={effectiveRole} userBranchId={userBranchId} focusedReservationId={focusedRecordId} onNavigateToModule={handleNavigateToModule} />
        )}

        {activeTab === 'monitoring' && <WorkforceMonitoringModule userRole={effectiveRole} userBranchId={userBranchId} />}

        {activeTab === 'staff-accounts' && effectiveRole === 'SUPER_ADMIN' && (
          <StaffAccountModule currentUserEmail={userEmail} />
        )}
      </main>

      {/* Global Copyright Footer */}
      <footer className="relative z-10 border-t border-[#B87A68]/20 bg-white/80 py-4 text-center text-xs font-semibold text-[#5C3D30] backdrop-blur-sm"><a href="https://www.linkedin.com/in/doddysaputra/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-current/50 underline-offset-4 transition hover:opacity-80">Doddy Saputra Ismail</a> - 2026. All Rights Reserved.</footer>
    </div>
  );
}

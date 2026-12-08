'use client';
import BodyCheckStakesWarning, {
  BodyCheckTableNote,
  confirmStakesAction,
  getLatestBodyCheckForCandidate,
  invalidateBodyCheckWarningCache,
} from '@/components/BodyCheckStakesWarning';
import BodyCheckStakesBadge from '@/components/BodyCheckStakesBadge';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { AuditLogEntry, recordAuditLog } from '@/lib/auditTrail';
import IndonesianDatePicker, {
  formatTanggalIndonesia,
} from '@/components/ui/IndonesianDatePicker';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  FileSignature,
  Layers,
  Link2,
  LogOut,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';

interface CandidateOption {
  id: string;
  nip: string | null;
  full_name: string;
  nik?: string | null;
  ktp_number?: string | null;
  domicile_city?: string | null;
  email?: string | null;
  branch_id?: string | null;
  status?: string | null;
  readiness_status?: string | null;
}

interface ClientUserOption {
  id: string;
  user_code: string;
  user_name: string;
}

interface ClientSiteOption {
  id: string;
  client_user_id: string;
  site_name: string;
  provinces?: { name?: string } | null;
  branches?: { name?: string } | null;
}

interface BranchOption {
  id: string;
  code?: string | null;
  name: string;
  provinces?: { name?: string } | null;
}

interface ReservationOption {
  id: string;
  job_order_id: string;
  candidate_id: string;
  status: string;
  notes?: string | null;
  job_orders?: {
    id?: string;
    job_order_code?: string;
    vacancy_code?: string | null;
    position_title?: string;
    client_user_id?: string | null;
    client_site_id?: string | null;
    branch_id?: string | null;
    client_users?: { id?: string; user_code?: string; user_name?: string } | null;
    client_sites?: { id?: string; site_name?: string } | null;
    branches?: { id?: string; name?: string } | null;
  } | null;
  candidates?: {
    id?: string;
    nip?: string | null;
    full_name?: string;
  } | null;
}

interface PlacementRecord {
  id: string;
  candidate_id: string;
  client_user_id?: string | null;
  client_site_id?: string | null;
  branch_id?: string | null;
  job_order_id?: string | null;
  reservation_id?: string | null;
  position_title?: string | null;
  surat_tugas_number?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  status?: string | null;
  candidates?: {
    id: string;
    nip: string | null;
    full_name: string;
    branch_id?: string | null;
  } | null;
  client_users?: {
    id: string;
    user_code: string;
    user_name: string;
  } | null;
  client_sites?: {
    id: string;
    site_name: string;
    provinces?: { name?: string } | null;
    branches?: { name?: string } | null;
  } | null;
  branches?: {
    id: string;
    name: string;
    provinces?: { name?: string } | null;
  } | null;
  job_orders?: {
    id: string;
    job_order_code: string;
    position_title?: string | null;
  } | null;
}

interface PkwtRecord {
  id: string;
  pkwt_number: string;
  placement_id?: string | null;
  candidate_id: string;
  client_user_id?: string | null;
  client_site_id?: string | null;
  branch_id?: string | null;
  job_order_id?: string | null;
  reservation_id?: string | null;
  position_title?: string | null;
  surat_tugas_number?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  issued_date?: string | null;
  status?: string | null;
  candidates?: {
    id: string;
    nip: string | null;
    full_name: string;
    nik?: string | null;
    ktp_number?: string | null;
    domicile_address_detail?: string | null;
    domicile_city?: string | null;
    email?: string | null;
    branch_id?: string | null;
  } | null;
  client_users?: {
    id: string;
    user_code: string;
    user_name: string;
  } | null;
  client_sites?: {
    id: string;
    site_name: string;
    provinces?: { name?: string } | null;
    branches?: { name?: string } | null;
  } | null;
  branches?: {
    id: string;
    name: string;
    provinces?: { name?: string } | null;
  } | null;
  job_orders?: {
    id: string;
    job_order_code: string;
    position_title?: string | null;
  } | null;
}

type LifecycleCategory =
  | 'ACTIVE'
  | 'EXPIRING_SOON'
  | 'EXPIRING_CRITICAL'
  | 'OVERDUE'
  | 'CLOSED';

interface ContractLifecycleInfo {
  category: LifecycleCategory;
  isClosed: boolean;
  rawStatus: string;
  daysRemaining: number | null;
  badgeLabel: string;
  badgeClass: string;
}

const CLOSED_CONTRACT_STATUSES = new Set([
  'CLOSED_EXTENDED',
  'CLOSED_MUTATION',
  'EXPIRED',
  'TERMINATED',
  'CANCELLED',
]);

function parseIsoDateOnly(iso?: string | null): Date | null {
  if (!iso) return null;
  const clean = String(iso).slice(0, 10);
  const parts = clean.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function addDaysIso(iso?: string | null, days = 1): string {
  const base = parseIsoDateOnly(iso) || new Date();
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  const y = next.getFullYear();
  const m = String(next.getMonth() + 1).padStart(2, '0');
  const d = String(next.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getClosedStatusLabel(status: string): string {
  switch (status) {
    case 'CLOSED_EXTENDED':
      return 'DIPERPANJANG (ADDENDUM)';
    case 'CLOSED_MUTATION':
      return 'MUTASI SITE / PENEMPATAN';
    case 'EXPIRED':
      return 'HABIS KONTRAK';
    case 'TERMINATED':
      return 'TERMINASI / BERHENTI';
    case 'CANCELLED':
      return 'DIBATALKAN';
    default:
      return 'NONAKTIF / SELESAI';
  }
}

function computeTenureSummary(
  startDate?: string | null,
  endDate?: string | null
): { totalDays: number; months: number; remDays: number; compensationRatioText: string } | null {
  const start = parseIsoDateOnly(startDate);
  const end = parseIsoDateOnly(endDate) || new Date();
  if (!start) return null;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return null;
  const totalDays = Math.floor(diffMs / 86400000) + 1;
  const months = Math.floor(totalDays / 30);
  const remDays = totalDays % 30;
  const effectiveMonths = Math.max(1, Math.round((totalDays / 30) * 10) / 10);
  return {
    totalDays,
    months,
    remDays,
    compensationRatioText: `${effectiveMonths} / 12 × 1 Bulan Upah`,
  };
}

interface PlacementPkwtModuleProps {
  userRole?: string;
  userBranchId?: string | null;
  focusedReservationId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

function broadcastDashboardSync() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('rwms:data-updated'));
  }
}

async function triggerPortalSyncAll() {
  try {
    await fetch('/api/portal/sync-progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syncAll: true }),
    });
  } catch {
    // Abaikan jika offline
  }
}

export default function PlacementPkwtModule({
  userBranchId = null,
  focusedReservationId = null,
  onNavigateToModule,
}: PlacementPkwtModuleProps) {
  const supabase = createClient();

  const [candidates, setCandidates] = useState<CandidateOption[]>([]);
  const [clientUsers, setClientUsers] = useState<ClientUserOption[]>([]);
  const [clientSites, setClientSites] = useState<ClientSiteOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [reservations, setReservations] = useState<ReservationOption[]>([]);
  const [placements, setPlacements] = useState<PlacementRecord[]>([]);
  const [pkwtList, setPkwtList] = useState<PkwtRecord[]>([]);

  // Integrasi Reservasi Job Order
  const [selectedReservationId, setSelectedReservationId] = useState('');
  const [selectedJobOrderId, setSelectedJobOrderId] = useState('');
  const [isInternalPlacement, setIsInternalPlacement] = useState(false);

  // Form Penempatan Kerja
  const [placeCandidateId, setPlaceCandidateId] = useState('');
  const [placeUserId, setPlaceUserId] = useState('');
  const [placeSiteId, setPlaceSiteId] = useState('');
  const [placeBranchId, setPlaceBranchId] = useState('');
  const [placePositionTitle, setPlacePositionTitle] = useState('');
  const [placeStartDate, setPlaceStartDate] = useState('');
  const [placeEndDate, setPlaceEndDate] = useState('');
  const [waiverApprover, setWaiverApprover] = useState('');
  const [waiverReason, setWaiverReason] = useState('');

  // Form Penerbitan PKWT (terintegrasi Penempatan Kerja)
  const [selectedPlacementId, setSelectedPlacementId] = useState('');
  const [pkwtStartDate, setPkwtStartDate] = useState('');
  const [pkwtEndDate, setPkwtEndDate] = useState('');

  // Modal Edit CRUD PKWT & Surat Tugas
  const [editingPkwt, setEditingPkwt] = useState<PkwtRecord | null>(null);
  const [editPkwtNumber, setEditPkwtNumber] = useState('');
  const [editSuratTugasNumber, setEditSuratTugasNumber] = useState('');
  const [editIsInternal, setEditIsInternal] = useState(false);
  const [editClientUserId, setEditClientUserId] = useState('');
  const [editClientSiteId, setEditClientSiteId] = useState('');
  const [editBranchId, setEditBranchId] = useState('');
  const [editPositionTitle, setEditPositionTitle] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [updatingPkwt, setUpdatingPkwt] = useState(false);
  const [deletingPkwtId, setDeletingPkwtId] = useState<string | null>(null);

  // Modal Perpanjangan (Addendum) / Mutasi Site
  const [renewTarget, setRenewTarget] = useState<PkwtRecord | null>(null);
  const [renewMode, setRenewMode] = useState<'EXTEND' | 'MUTATION'>('EXTEND');
  const [renewIsInternal, setRenewIsInternal] = useState(false);
  const [renewClientUserId, setRenewClientUserId] = useState('');
  const [renewClientSiteId, setRenewClientSiteId] = useState('');
  const [renewBranchId, setRenewBranchId] = useState('');
  const [renewPositionTitle, setRenewPositionTitle] = useState('');
  const [renewStartDate, setRenewStartDate] = useState('');
  const [renewEndDate, setRenewEndDate] = useState('');
  const [savingRenew, setSavingRenew] = useState(false);

  // Modal Offboarding / Penyelesaian Kontrak
  const [offboardTarget, setOffboardTarget] = useState<PkwtRecord | null>(null);
  const [offboardReason, setOffboardReason] = useState<
    'EXPIRED' | 'RESIGN' | 'BLACKLIST'
  >('EXPIRED');
  const [offboardDate, setOffboardDate] = useState('');
  const [offboardNotes, setOffboardNotes] = useState('');
  const [savingOffboard, setSavingOffboard] = useState(false);

  // Modal Audit Trail Log
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditTableMissing, setAuditTableMissing] = useState(false);

  const handleOpenAuditLogs = async () => {
    setShowAuditModal(true);
    setLoadingAudit(true);
    try {
      const res = await fetch('/api/audit-trail?module=PKWT_PLACEMENT');
      const json = await res.json();
      setAuditTableMissing(Boolean(json?.tableMissing));
      setAuditLogs(Array.isArray(json?.logs) ? json.logs : []);
    } finally {
      setLoadingAudit(false);
    }
  };

  // Filter Radar & Pencarian
  const [lifecycleFilter, setLifecycleFilter] = useState<
    'ALL' | 'ACTIVE_ONLY' | 'RADAR_H30' | 'OVERDUE' | 'CLOSED'
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewDoc, setPreviewDoc] = useState<PkwtRecord | null>(null);

  const [loading, setLoading] = useState(true);
  const [savingPlacement, setSavingPlacement] = useState(false);
  const [savingPkwt, setSavingPkwt] = useState(false);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const applyReservationToForm = useCallback((resv: ReservationOption) => {
    const jo = resv.job_orders;
    const internalMode = !jo?.client_user_id;

    setSelectedReservationId(resv.id);
    setSelectedJobOrderId(resv.job_order_id || jo?.id || '');
    setPlaceCandidateId(resv.candidate_id || '');
    setIsInternalPlacement(internalMode);
    setPlacePositionTitle(jo?.position_title || '');

    if (internalMode) {
      setPlaceUserId('');
      setPlaceSiteId('');
      setPlaceBranchId(jo?.branch_id || '');
    } else {
      setPlaceUserId(jo?.client_user_id || '');
      setPlaceSiteId(jo?.client_site_id || '');
      setPlaceBranchId(jo?.branch_id || '');
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    setPlaceStartDate((prev) => prev || todayIso);

    const candName = resv.candidates?.full_name || 'Kandidat';
    const joCode = jo?.job_order_code || 'Job Order';
    setSuccessMsg(
      `Data reservasi ${candName} (${joCode}) otomatis dimuat ke form Penempatan Kerja & Surat Tugas. Lengkapi tanggal kontrak lalu simpan.`
    );
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      let candQuery = supabase
        .from('candidates')
        .select(
          'id, nip, full_name, nik, ktp_number, domicile_city, email, branch_id, status, readiness_status'
        )
        .order('full_name', { ascending: true });
      if (userBranchId) {
        candQuery = candQuery.eq('branch_id', userBranchId);
      }

      let branchQuery = supabase
        .from('branches')
        .select('id, code, name, provinces(name)')
        .order('name', { ascending: true });
      if (userBranchId) {
        branchQuery = branchQuery.eq('id', userBranchId);
      }

      let plQuery = supabase
        .from('placements')
        .select(
          '*, candidates(id, nip, full_name, branch_id), client_users(id, user_code, user_name), client_sites(id, site_name, provinces(name), branches(name)), branches(id, name, provinces(name)), job_orders(id, job_order_code, position_title)'
        )
        .order('created_at', { ascending: false });
      if (userBranchId) {
        plQuery = plQuery.eq('branch_id', userBranchId);
      }

      let pkwtQuery = supabase
        .from('pkwt_contracts')
        .select(
          '*, candidates(id, nip, full_name, nik, ktp_number, domicile_address_detail, domicile_city, email, branch_id), client_users(id, user_code, user_name), client_sites(id, site_name, provinces(name), branches(name)), branches(id, name, provinces(name)), job_orders(id, job_order_code, position_title)'
        )
        .order('created_at', { ascending: false });
      if (userBranchId) {
        pkwtQuery = pkwtQuery.eq('branch_id', userBranchId);
      }

      const [candRes, usrRes, siteRes, branchRes, resvRes, plRes, pkwtRes] =
        await Promise.all([
          candQuery,
          supabase
            .from('client_users')
            .select('id, user_code, user_name')
            .order('user_code', { ascending: true }),
          supabase
            .from('client_sites')
            .select(
              'id, client_user_id, site_name, provinces(name), branches(name)'
            )
            .order('site_name', { ascending: true }),
          branchQuery,
          supabase
            .from('job_order_reservations')
            .select(
              `
              id,
              job_order_id,
              candidate_id,
              status,
              notes,
              job_orders (
                id,
                job_order_code,
                vacancy_code,
                position_title,
                client_user_id,
                client_site_id,
                branch_id,
                client_users ( id, user_code, user_name ),
                client_sites!client_site_id( id, site_name ),
                branches ( id, name )
              ),
              candidates ( id, nip, full_name )
            `
            )
            .order('created_at', { ascending: false }),
          plQuery,
          pkwtQuery,
        ]);

      if (!candRes.error && candRes.data)
        setCandidates(candRes.data as CandidateOption[]);
      if (!usrRes.error && usrRes.data)
        setClientUsers(usrRes.data as ClientUserOption[]);
      if (!siteRes.error && siteRes.data)
        setClientSites(siteRes.data as unknown as ClientSiteOption[]);
      if (!branchRes.error && branchRes.data)
        setBranches(branchRes.data as unknown as BranchOption[]);

      const loadedReservations = (!resvRes.error && resvRes.data
        ? (resvRes.data as unknown as ReservationOption[])
        : []) as ReservationOption[];
      setReservations(loadedReservations);

      if (!plRes.error && plRes.data) {
        setPlacements(plRes.data as unknown as PlacementRecord[]);
      } else if (plRes.error) {
        let fbPlQuery = supabase
          .from('placements')
          .select(
            '*, candidates(id, nip, full_name, branch_id), client_users(id, user_code, user_name), client_sites(id, site_name, provinces(name), branches(name))'
          )
          .order('created_at', { ascending: false });
        if (userBranchId) fbPlQuery = fbPlQuery.eq('branch_id', userBranchId);
        const fbPl = await fbPlQuery;
        if (fbPl.data) setPlacements(fbPl.data as unknown as PlacementRecord[]);
      }

      if (!pkwtRes.error && pkwtRes.data) {
        setPkwtList(pkwtRes.data as unknown as PkwtRecord[]);
      } else if (pkwtRes.error) {
        let fbPkwtQuery = supabase
          .from('pkwt_contracts')
          .select(
            '*, candidates(id, nip, full_name, nik, ktp_number, domicile_address_detail, domicile_city, email, branch_id), client_users(id, user_code, user_name), client_sites(id, site_name, provinces(name), branches(name))'
          )
          .order('created_at', { ascending: false });
        if (userBranchId) fbPkwtQuery = fbPkwtQuery.eq('branch_id', userBranchId);
        const fbPkwt = await fbPkwtQuery;
        if (fbPkwt.data)
          setPkwtList(fbPkwt.data as unknown as PkwtRecord[]);
      }

      let incomingResvId = focusedReservationId || '';
      if (!incomingResvId && typeof window !== 'undefined') {
        incomingResvId =
          window.sessionStorage.getItem('pending_pkwt_reservation_id') || '';
        if (incomingResvId) {
          window.sessionStorage.removeItem('pending_pkwt_reservation_id');
        }
      }

      if (incomingResvId && loadedReservations.length > 0) {
        const targetResv = loadedReservations.find(
          (r) => r.id === incomingResvId
        );
        if (targetResv) {
          applyReservationToForm(targetResv);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [supabase, userBranchId, focusedReservationId, applyReservationToForm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getContractLifecycle = useCallback(
    (row: PkwtRecord): ContractLifecycleInfo => {
      const linkedPl = row.placement_id
        ? placements.find((p) => p.id === row.placement_id)
        : undefined;
      const effectiveStatus = String(
        row.status || linkedPl?.status || 'ACTIVE'
      )
        .trim()
        .toUpperCase();

      if (CLOSED_CONTRACT_STATUSES.has(effectiveStatus)) {
        return {
          category: 'CLOSED',
          isClosed: true,
          rawStatus: effectiveStatus,
          daysRemaining: null,
          badgeLabel: getClosedStatusLabel(effectiveStatus),
          badgeClass:
            'border border-stone-300 bg-stone-100 text-stone-700',
        };
      }

      const endObj = parseIsoDateOnly(row.end_date);
      if (!endObj) {
        return {
          category: 'ACTIVE',
          isClosed: false,
          rawStatus: effectiveStatus,
          daysRemaining: null,
          badgeLabel: 'AKTIF • BERJALAN',
          badgeClass:
            'border border-emerald-300 bg-emerald-50 text-emerald-800',
        };
      }

      const now = new Date();
      const todayOnly = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
      );
      const daysRemaining = Math.ceil(
        (endObj.getTime() - todayOnly.getTime()) / 86400000
      );

      if (daysRemaining < 0) {
        return {
          category: 'OVERDUE',
          isClosed: false,
          rawStatus: effectiveStatus,
          daysRemaining,
          badgeLabel: `LEWAT END DATE (${Math.abs(daysRemaining)} HARI)`,
          badgeClass: 'border border-red-300 bg-red-50 text-red-800',
        };
      }

      if (daysRemaining <= 14) {
        return {
          category: 'EXPIRING_CRITICAL',
          isClosed: false,
          rawStatus: effectiveStatus,
          daysRemaining,
          badgeLabel:
            daysRemaining === 0
              ? 'BERAKHIR HARI INI'
              : `KRITIS H-${daysRemaining} • SEGERA HABIS`,
          badgeClass: 'border border-red-300 bg-red-50 text-red-800',
        };
      }

      if (daysRemaining <= 30) {
        return {
          category: 'EXPIRING_SOON',
          isClosed: false,
          rawStatus: effectiveStatus,
          daysRemaining,
          badgeLabel: `RADAR H-${daysRemaining} • AKAN BERAKHIR`,
          badgeClass: 'border border-amber-300 bg-amber-50 text-amber-900',
        };
      }

      return {
        category: 'ACTIVE',
        isClosed: false,
        rawStatus: effectiveStatus,
        daysRemaining,
        badgeLabel: `AKTIF • SISA ${daysRemaining} HARI`,
        badgeClass:
          'border border-emerald-300 bg-emerald-50 text-emerald-800',
      };
    },
    [placements]
  );

  const isPkwtActive = useCallback(
    (row: PkwtRecord): boolean => !getContractLifecycle(row).isClosed,
    [getContractLifecycle]
  );

  const isPlacementActive = useCallback(
    (pl: PlacementRecord): boolean => {
      const st = String(pl.status || 'ACTIVE').trim().toUpperCase();
      return !CLOSED_CONTRACT_STATUSES.has(st);
    },
    []
  );

  const getResolvedBranchName = useCallback(
    (row: PkwtRecord): string => {
      if (row.branches?.name) return row.branches.name;
      if (row.client_sites?.branches?.name) return row.client_sites.branches.name;

      const linkedPlacement = row.placement_id
        ? placements.find((p) => p.id === row.placement_id)
        : undefined;
      if (linkedPlacement?.branches?.name) return linkedPlacement.branches.name;

      const candObj = candidates.find((c) => c.id === row.candidate_id);
      const effectiveBranchId =
        row.branch_id ||
        linkedPlacement?.branch_id ||
        row.candidates?.branch_id ||
        candObj?.branch_id ||
        null;

      if (effectiveBranchId) {
        const foundBr = branches.find((b) => b.id === effectiveBranchId);
        if (foundBr?.name) return foundBr.name;
      }
      return '';
    },
    [branches, placements, candidates]
  );

  const getResolvedLocationText = useCallback(
    (row: PkwtRecord, separator = ' • '): string => {
      const branchName = getResolvedBranchName(row);
      const posTitle = String(
        row.position_title || row.job_orders?.position_title || ''
      ).trim();

      if (row.client_user_id && row.client_sites?.site_name) {
        return branchName
          ? `${row.client_sites.site_name} (${branchName})`
          : row.client_sites.site_name;
      }

      const parts = [branchName, posTitle].filter((v) => v.length > 0);
      return parts.length > 0
        ? parts.join(separator)
        : 'Penempatan Operasional Cabang';
    },
    [getResolvedBranchName]
  );

  const handleSelectReservationDropdown = (resvId: string) => {
    setSelectedReservationId(resvId);
    if (!resvId) {
      setSelectedJobOrderId('');
      return;
    }
    const found = reservations.find((r) => r.id === resvId);
    if (found) {
      applyReservationToForm(found);
    }
  };

  const handleCreatePlacement = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!placeCandidateId || !placeStartDate) {
      setErrorMsg('Tenaga Kerja dan Start Date Penempatan wajib diisi.');
      return;
    }

    if (isInternalPlacement) {
      if (!placeBranchId) {
        setErrorMsg(
          'Cabang Operasional wajib dipilih untuk penempatan Kebutuhan Stok Internal Cabang.'
        );
        return;
      }
    } else if (!placeUserId || !placeSiteId) {
      setErrorMsg(
        'User (Database User) dan Site User wajib diisi untuk penempatan klien.'
      );
      return;
    }

    // Validasi Single Active Surat Tugas & PKWT
    const existingActivePl = placements.find(
      (pl) => pl.candidate_id === placeCandidateId && isPlacementActive(pl)
    );
    const existingActivePkwt = pkwtList.find(
      (pk) => pk.candidate_id === placeCandidateId && isPkwtActive(pk)
    );

    if (existingActivePl || existingActivePkwt) {
      const refDoc =
        existingActivePkwt?.pkwt_number ||
        existingActivePl?.surat_tugas_number ||
        'Aktif';
      setErrorMsg(
        `Penempatan ditolak: Tenaga kerja ini masih memiliki Surat Tugas / PKWT aktif (${refDoc}). Gunakan tombol "Perpanjang / Mutasi" atau "Selesai / Offboard" pada kontrak aktifnya terlebih dahulu.`
      );
      return;
    }

        const stakesRecForCandidate = getLatestBodyCheckForCandidate(placeCandidateId);
    const needsStakesWaiver = Boolean(
      stakesRecForCandidate && Number(stakesRecForCandidate.overall_stakes) >= 3
    );

    if (needsStakesWaiver && (!waiverApprover.trim() || !waiverReason.trim())) {
      setErrorMsg(
        `Kandidat ini memiliki hasil Cek Fisik STAKES ${stakesRecForCandidate?.overall_stakes}. Wajib mengisi Nama Pejabat Pemberi Persetujuan dan Justifikasi / Mitigasi K3 pada formulir Log Persetujuan Khusus sebelum menerbitkan Surat Tugas.`
      );
      return;
    }

    if (!confirmStakesAction([placeCandidateId], 'penempatan kerja')) {
      return;
    }

    setSavingPlacement(true);
    try {
      const insertPayload: Record<string, unknown> = {
        candidate_id: placeCandidateId,
        client_user_id: isInternalPlacement ? null : placeUserId,
        client_site_id: isInternalPlacement ? null : placeSiteId,
        branch_id: placeBranchId || null,
        job_order_id: selectedJobOrderId || null,
        reservation_id: selectedReservationId || null,
        position_title: placePositionTitle.trim() || null,
        start_date: placeStartDate,
        end_date: placeEndDate || null,
        status: 'ACTIVE',
      };

      const { data, error } = await supabase
        .from('placements')
        .insert(insertPayload)
        .select('*')
        .single();

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      await supabase
        .from('candidates')
        .update({
          readiness_status: 'DEPLOYED',
          status: 'AKTIF',
          ...(placeBranchId ? { branch_id: placeBranchId } : {}),
        })
        .eq('id', placeCandidateId);

      if (selectedReservationId) {
        await supabase
          .from('job_order_reservations')
          .update({ status: 'DEPLOYED' })
          .eq('id', selectedReservationId);

        await supabase
          .from('job_order_reservations')
          .update({
            status: 'CLOSED_DEPLOYED',
            notes:
              'Otomatis dinonaktifkan: kandidat telah aktif penempatan kerja pada jalur lain.',
          })
          .eq('candidate_id', placeCandidateId)
          .neq('id', selectedReservationId)
          .in('status', ['RESERVED', 'INTERVIEW_CLIENT', 'APPROVED']);
      } else {
        await supabase
          .from('job_order_reservations')
          .update({
            status: 'CLOSED_DEPLOYED',
            notes:
              'Otomatis dinonaktifkan: kandidat telah aktif penempatan kerja pada jalur lain.',
          })
          .eq('candidate_id', placeCandidateId)
          .in('status', ['RESERVED', 'INTERVIEW_CLIENT', 'APPROVED']);
      }

      if (data?.id) {
        setSelectedPlacementId(data.id);
        setPkwtStartDate(data.start_date || placeStartDate);
        setPkwtEndDate(data.end_date || placeEndDate || '');
      }

            if (needsStakesWaiver && stakesRecForCandidate?.id) {
        const todayIsoAudit = new Date().toISOString().slice(0, 10);
        const stRef = data?.surat_tugas_number || '-';
        const waiverTag = `[WAIVER K3: Disetujui ${waiverApprover.trim()} (${todayIsoAudit}) | ST: ${stRef} | Mitigasi: ${waiverReason.trim()}]`;
        const prevNotes = String(stakesRecForCandidate.notes || '').trim();
        const mergedNotes = prevNotes ? `${prevNotes} | ${waiverTag}` : waiverTag;

        await supabase
          .from('body_check_records')
          .update({ notes: mergedNotes })
          .eq('id', stakesRecForCandidate.id);

        invalidateBodyCheckWarningCache();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('rwms:body-check-updated'));
        }
      }

      setWaiverApprover('');
      setWaiverReason('');
      setSelectedReservationId('');
      setSelectedJobOrderId('');
      setPlaceCandidateId('');
      setPlaceUserId('');
      setPlaceSiteId('');
      setPlaceBranchId('');
      setPlacePositionTitle('');
      setPlaceStartDate('');
      setPlaceEndDate('');
      setIsInternalPlacement(false);

      setSuccessMsg(
        `Penempatan Kerja aktif. Nomor Surat Tugas otomatis terbit: ${
          data?.surat_tugas_number || '-'
        }. Data penempatan sudah otomatis dipilih pada Form 2 (Penerbitan Kontrak PKWT) di sebelah kanan!`
      );
      const candInfo = candidates.find((c) => c.id === placeCandidateId);
      const candLabel = candInfo
        ? `${candInfo.nip || '-'} - ${candInfo.full_name}`
        : placeCandidateId;

      if (needsStakesWaiver && stakesRecForCandidate) {
        await recordAuditLog({
          module: 'PKWT_PLACEMENT',
          action: 'STAKES_WAIVER_APPROVED',
          entityType: 'body_check_records',
          entityId: stakesRecForCandidate.id,
          referenceNumber: data?.surat_tugas_number || '-',
          targetName: candLabel,
          details: `Dispensasi STAKES ${stakesRecForCandidate.overall_stakes} disetujui oleh ${waiverApprover.trim()} | Mitigasi: ${waiverReason.trim()}`,
        });
      }

      await recordAuditLog({
        module: 'PKWT_PLACEMENT',
        action: 'ISSUE_PLACEMENT',
        entityType: 'placements',
        entityId: data?.id || null,
        referenceNumber: data?.surat_tugas_number || '-',
        targetName: candLabel,
        details: `Penempatan kerja aktif (${isInternalPlacement ? 'Stok Internal Cabang' : 'Penempatan Klien'}) periode ${placeStartDate} s/d ${placeEndDate || 'Selesai'}`,
      });

      await triggerPortalSyncAll();
      broadcastDashboardSync();
      await loadData();
    } finally {
      setSavingPlacement(false);
    }
  };

  const handleSelectPlacementForPkwt = (placementId: string) => {
    setSelectedPlacementId(placementId);
    const found = placements.find((p) => p.id === placementId);
    if (found) {
      setPkwtStartDate(found.start_date || '');
      setPkwtEndDate(found.end_date || '');
    }
  };

  const handleIssuePkwt = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedPlacementId) {
      setErrorMsg('Pilih Penempatan Kerja terlebih dahulu.');
      return;
    }

    const placement = placements.find((p) => p.id === selectedPlacementId);
    if (!placement) {
      setErrorMsg('Data Penempatan Kerja tidak ditemukan.');
      return;
    }

    const existingActivePkwt = pkwtList.find(
      (pk) => pk.candidate_id === placement.candidate_id && isPkwtActive(pk)
    );
    if (existingActivePkwt) {
      setErrorMsg(
        `Penerbitan PKWT ditolak: Tenaga kerja ini sudah memiliki kontrak PKWT aktif (${existingActivePkwt.pkwt_number}). Satu kandidat hanya diperbolehkan memiliki 1 PKWT aktif.`
      );
      return;
    }

    setSavingPkwt(true);
    try {
      const { data, error } = await supabase
        .from('pkwt_contracts')
        .insert({
          placement_id: placement.id,
          candidate_id: placement.candidate_id,
          client_user_id: placement.client_user_id || null,
          client_site_id: placement.client_site_id || null,
          branch_id: placement.branch_id || null,
          job_order_id: placement.job_order_id || null,
          reservation_id: placement.reservation_id || null,
          position_title: placement.position_title || null,
          surat_tugas_number: placement.surat_tugas_number || null,
          start_date: pkwtStartDate || placement.start_date || null,
          end_date: pkwtEndDate || placement.end_date || null,
        })
        .select('*')
        .single();

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      await supabase
        .from('candidates')
        .update({
          readiness_status: 'DEPLOYED',
          status: 'AKTIF',
        })
        .eq('id', placement.candidate_id);

      setSelectedPlacementId('');
      setPkwtStartDate('');
      setPkwtEndDate('');
      setSuccessMsg(
        `PKWT berhasil diterbitkan dengan Nomor: ${data?.pkwt_number || '-'}.`
      );
      await recordAuditLog({
        module: 'PKWT_PLACEMENT',
        action: 'ISSUE_PKWT',
        entityType: 'pkwt_contracts',
        entityId: data?.id || null,
        referenceNumber: data?.pkwt_number || '-',
        targetName: `${placement.candidates?.nip || '-'} - ${placement.candidates?.full_name || '-'}`,
        details: `Terbit PKWT baru (ST: ${placement.surat_tugas_number || '-'}) periode ${pkwtStartDate || placement.start_date || '-'} s/d ${pkwtEndDate || placement.end_date || 'Selesai'}`,
      });

      await triggerPortalSyncAll();
      broadcastDashboardSync();
      await loadData();
    } finally {
      setSavingPkwt(false);
    }
  };

  // ============================================================================
  // PRIORITAS #1A: PERPANJANGAN (ADDENDUM) / MUTASI SITE 1-KLIK
  // ============================================================================
  const handleOpenRenewOrMutate = (
    row: PkwtRecord,
    defaultMode: 'EXTEND' | 'MUTATION' = 'EXTEND'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const isInternal = !row.client_user_id;
    const candObj = candidates.find((c) => c.id === row.candidate_id);
    const linkedPl = row.placement_id
      ? placements.find((p) => p.id === row.placement_id)
      : undefined;

    setRenewTarget(row);
    setRenewMode(defaultMode);
    setRenewIsInternal(isInternal);
    setRenewClientUserId(row.client_user_id || '');
    setRenewClientSiteId(row.client_site_id || '');
    setRenewBranchId(
      row.branch_id ||
        linkedPl?.branch_id ||
        row.candidates?.branch_id ||
        candObj?.branch_id ||
        ''
    );
    setRenewPositionTitle(
      row.position_title || row.job_orders?.position_title || ''
    );
    const suggestedStart = row.end_date
      ? addDaysIso(row.end_date, 1)
      : new Date().toISOString().slice(0, 10);
    setRenewStartDate(suggestedStart);
    setRenewEndDate('');
  };

  const handleSaveRenewOrMutate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewTarget) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!renewStartDate) {
      setErrorMsg('Start Date kontrak baru wajib diisi.');
      return;
    }

    if (renewIsInternal) {
      if (!renewBranchId) {
        setErrorMsg(
          'Cabang Operasional wajib dipilih untuk skema Stok Internal Cabang.'
        );
        return;
      }
    } else if (!renewClientUserId || !renewClientSiteId) {
      setErrorMsg('User Klien dan Site User wajib diisi untuk penempatan klien.');
      return;
    }

    setSavingRenew(true);
    try {
      const closedStatus =
        renewMode === 'EXTEND' ? 'CLOSED_EXTENDED' : 'CLOSED_MUTATION';
      const oldCloseDate = renewTarget.end_date || addDaysIso(renewStartDate, -1);

      // 1. Tutup penempatan lama
      if (renewTarget.placement_id) {
        await supabase
          .from('placements')
          .update({
            status: closedStatus,
            end_date: oldCloseDate,
          })
          .eq('id', renewTarget.placement_id);
      }

      // 2. Jika tabel pkwt_contracts memiliki kolom status, tandai kontrak lama selesai
      if ('status' in renewTarget) {
        await supabase
          .from('pkwt_contracts')
          .update({
            status: closedStatus,
            end_date: oldCloseDate,
          })
          .eq('id', renewTarget.id);
      }

      // 3. Terbitkan penempatan baru (auto-generate Surat Tugas baru)
      const { data: newPl, error: plErr } = await supabase
        .from('placements')
        .insert({
          candidate_id: renewTarget.candidate_id,
          client_user_id: renewIsInternal ? null : renewClientUserId,
          client_site_id: renewIsInternal ? null : renewClientSiteId,
          branch_id: renewBranchId || null,
          job_order_id: renewMode === 'EXTEND' ? renewTarget.job_order_id || null : null,
          reservation_id: null,
          position_title: renewPositionTitle.trim() || null,
          start_date: renewStartDate,
          end_date: renewEndDate || null,
          status: 'ACTIVE',
        })
        .select('*')
        .single();

      if (plErr || !newPl) {
        setErrorMsg(plErr?.message || 'Gagal menerbitkan Surat Tugas baru.');
        return;
      }

      // 4. Terbitkan kontrak PKWT baru (auto-generate Nomor PKWT baru)
      const { data: newPkwt, error: pkErr } = await supabase
        .from('pkwt_contracts')
        .insert({
          placement_id: newPl.id,
          candidate_id: renewTarget.candidate_id,
          client_user_id: renewIsInternal ? null : renewClientUserId,
          client_site_id: renewIsInternal ? null : renewClientSiteId,
          branch_id: renewBranchId || null,
          job_order_id: renewMode === 'EXTEND' ? renewTarget.job_order_id || null : null,
          reservation_id: null,
          position_title: renewPositionTitle.trim() || null,
          surat_tugas_number: newPl.surat_tugas_number || null,
          start_date: renewStartDate,
          end_date: renewEndDate || null,
        })
        .select('*')
        .single();

      if (pkErr) {
        setErrorMsg(pkErr.message);
        return;
      }

      // 5. Pastikan status kandidat tetap AKTIF & DEPLOYED serta cabang terupdate
      await supabase
        .from('candidates')
        .update({
          status: 'AKTIF',
          readiness_status: 'DEPLOYED',
          ...(renewBranchId ? { branch_id: renewBranchId } : {}),
        })
        .eq('id', renewTarget.candidate_id);

      const actionLabel =
        renewMode === 'EXTEND' ? 'Perpanjangan (Addendum)' : 'Mutasi Site';
      setRenewTarget(null);
      setSuccessMsg(
        `${actionLabel} berhasil! Kontrak lama ${renewTarget.pkwt_number} ditutup (${getClosedStatusLabel(
          closedStatus
        )}), dan terbit PKWT baru ${newPkwt?.pkwt_number || '-'} / Surat Tugas ${
          newPl?.surat_tugas_number || '-'
        }.`
      );
      await recordAuditLog({
        module: 'PKWT_PLACEMENT',
        action: renewMode === 'EXTEND' ? 'RENEW_PKWT' : 'MUTATE_PKWT',
        entityType: 'pkwt_contracts',
        entityId: newPkwt?.id || null,
        referenceNumber: `${renewTarget.pkwt_number} -> ${newPkwt?.pkwt_number || '-'}`,
        targetName: `${renewTarget.candidates?.nip || '-'} - ${renewTarget.candidates?.full_name || '-'}`,
        details: `${actionLabel}: Kontrak lama ditutup (${closedStatus}), terbit ST baru ${newPl?.surat_tugas_number || '-'} periode ${renewStartDate} s/d ${renewEndDate || 'Selesai'}`,
      });

      await triggerPortalSyncAll();
      broadcastDashboardSync();
      await loadData();
    } finally {
      setSavingRenew(false);
    }
  };

  // ============================================================================
  // PRIORITAS #1B: OFFBOARDING / PENYELESAIAN KONTRAK
  // ============================================================================
  const handleOpenOffboard = (row: PkwtRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setOffboardTarget(row);
    setOffboardReason('EXPIRED');
    setOffboardDate(
      row.end_date || new Date().toISOString().slice(0, 10)
    );
    setOffboardNotes('');
  };

  const handleSaveOffboard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offboardTarget) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!offboardDate) {
      setErrorMsg('Tanggal efektif berakhirnya kontrak wajib diisi.');
      return;
    }

    setSavingOffboard(true);
    try {
      const closedStatus =
        offboardReason === 'EXPIRED' ? 'EXPIRED' : 'TERMINATED';

      if (offboardTarget.placement_id) {
        await supabase
          .from('placements')
          .update({
            status: closedStatus,
            end_date: offboardDate,
          })
          .eq('id', offboardTarget.placement_id);
      }

      if ('status' in offboardTarget) {
        await supabase
          .from('pkwt_contracts')
          .update({
            status: closedStatus,
            end_date: offboardDate,
          })
          .eq('id', offboardTarget.id);
      }

      if (offboardTarget.reservation_id) {
        await supabase
          .from('job_order_reservations')
          .update({
            status: 'COMPLETED',
            notes: offboardNotes.trim() || `Kontrak selesai (${closedStatus})`,
          })
          .eq('id', offboardTarget.reservation_id);
      }

      if (offboardTarget.candidate_id) {
        const nextCandPatch =
          offboardReason === 'BLACKLIST'
            ? { status: 'REJECTED', readiness_status: 'TERMINATED' }
            : { status: 'AKTIF', readiness_status: 'READY' };

        await supabase
          .from('candidates')
          .update(nextCandPatch)
          .eq('id', offboardTarget.candidate_id);
      }

      const candName = offboardTarget.candidates?.full_name || 'Tenaga Kerja';
      const oldPkwtNo = offboardTarget.pkwt_number;
      setOffboardTarget(null);
      setSuccessMsg(
        offboardReason === 'BLACKLIST'
          ? `Kontrak ${oldPkwtNo} (${candName}) diakhiri dengan status TERMINASI / BLACKLIST dan akun dikunci dari penempatan ulang.`
          : `Kontrak ${oldPkwtNo} (${candName}) telah diselesaikan (${getClosedStatusLabel(
              closedStatus
            )}). Personel otomatis kembali berstatus READY di Talent Pool.`
      );
      await recordAuditLog({
        module: 'PKWT_PLACEMENT',
        action: 'OFFBOARD_PKWT',
        entityType: 'pkwt_contracts',
        entityId: offboardTarget.id,
        referenceNumber: oldPkwtNo,
        targetName: `${offboardTarget.candidates?.nip || '-'} - ${candName}`,
        details: `Offboarding (${offboardReason}) efektif ${offboardDate}${offboardNotes.trim() ? ` | Catatan: ${offboardNotes.trim()}` : ''}`,
      });

      await triggerPortalSyncAll();
      broadcastDashboardSync();
      await loadData();
    } finally {
      setSavingOffboard(false);
    }
  };

  const handleOpenEditPkwt = (row: PkwtRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const isInternal = !row.client_user_id;
    const candObj = candidates.find((c) => c.id === row.candidate_id);
    const linkedPl = row.placement_id
      ? placements.find((p) => p.id === row.placement_id)
      : undefined;

    setEditingPkwt(row);
    setEditPkwtNumber(row.pkwt_number || '');
    setEditSuratTugasNumber(row.surat_tugas_number || '');
    setEditIsInternal(isInternal);
    setEditClientUserId(row.client_user_id || '');
    setEditClientSiteId(row.client_site_id || '');
    setEditBranchId(
      row.branch_id ||
        linkedPl?.branch_id ||
        row.candidates?.branch_id ||
        candObj?.branch_id ||
        ''
    );
    setEditPositionTitle(
      row.position_title || row.job_orders?.position_title || ''
    );
    setEditStartDate(row.start_date || '');
    setEditEndDate(row.end_date || '');
  };

  const handleSaveEditPkwt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPkwt) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!editPkwtNumber.trim()) {
      setErrorMsg('Nomor PKWT wajib diisi.');
      return;
    }

    if (editIsInternal) {
      if (!editBranchId) {
        setErrorMsg(
          'Pilih Cabang Operasional untuk penempatan Stok Internal Cabang.'
        );
        return;
      }
    } else if (!editClientUserId || !editClientSiteId) {
      setErrorMsg('Pilih User Klien dan Site User untuk penempatan klien.');
      return;
    }

    setUpdatingPkwt(true);
    try {
      const updateFields = {
        pkwt_number: editPkwtNumber.trim(),
        surat_tugas_number: editSuratTugasNumber.trim() || null,
        client_user_id: editIsInternal ? null : editClientUserId,
        client_site_id: editIsInternal ? null : editClientSiteId,
        branch_id: editBranchId || null,
        position_title: editPositionTitle.trim() || null,
        start_date: editStartDate || null,
        end_date: editEndDate || null,
      };

      const { error } = await supabase
        .from('pkwt_contracts')
        .update(updateFields)
        .eq('id', editingPkwt.id);

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (editingPkwt.placement_id) {
        await supabase
          .from('placements')
          .update({
            client_user_id: updateFields.client_user_id,
            client_site_id: updateFields.client_site_id,
            branch_id: updateFields.branch_id,
            position_title: updateFields.position_title,
            surat_tugas_number: updateFields.surat_tugas_number,
            start_date: updateFields.start_date,
            end_date: updateFields.end_date,
          })
          .eq('id', editingPkwt.placement_id);
      }

      if (editingPkwt.candidate_id && editBranchId) {
        await supabase
          .from('candidates')
          .update({ branch_id: editBranchId })
          .eq('id', editingPkwt.candidate_id);
      }

      const savedNo = editPkwtNumber.trim();
      setEditingPkwt(null);
      setSuccessMsg(`Kontrak PKWT ${savedNo} & Surat Tugas berhasil diperbarui.`);
      await recordAuditLog({
        module: 'PKWT_PLACEMENT',
        action: 'EDIT_PKWT',
        entityType: 'pkwt_contracts',
        entityId: editingPkwt.id,
        referenceNumber: savedNo,
        targetName: `${editingPkwt.candidates?.nip || '-'} - ${editingPkwt.candidates?.full_name || '-'}`,
        details: `Pembaruan data PKWT & Surat Tugas (${editSuratTugasNumber.trim() || '-'})`,
      });

      await triggerPortalSyncAll();
      broadcastDashboardSync();
      await loadData();
    } finally {
      setUpdatingPkwt(false);
    }
  };

  const handleDeletePkwt = async (row: PkwtRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (typeof window !== 'undefined') {
      const ok = window.confirm(
        `Hapus kontrak PKWT ${row.pkwt_number} (${row.candidates?.full_name || 'Tenaga Kerja'}) beserta Surat Tugas terkait?\n\nStatus penempatan tenaga kerja dan statistik modul Ringkasan akan otomatis diperbarui.`
      );
      if (!ok) return;
    }

    setDeletingPkwtId(row.id);
    try {
      const { error } = await supabase
        .from('pkwt_contracts')
        .delete()
        .eq('id', row.id);

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (row.placement_id) {
        const { data: siblingPkwt } = await supabase
          .from('pkwt_contracts')
          .select('id')
          .eq('placement_id', row.placement_id);

        if (!siblingPkwt || siblingPkwt.length === 0) {
          await supabase.from('placements').delete().eq('id', row.placement_id);
        }
      }

      if (row.reservation_id) {
        await supabase
          .from('job_order_reservations')
          .update({ status: 'APPROVED' })
          .eq('id', row.reservation_id)
          .eq('status', 'DEPLOYED');
      }

      if (row.candidate_id) {
        const [{ data: remPkwt }, { data: remPl }, { data: activeResv }] =
          await Promise.all([
            supabase
              .from('pkwt_contracts')
              .select('id')
              .eq('candidate_id', row.candidate_id),
            supabase
              .from('placements')
              .select('id')
              .eq('candidate_id', row.candidate_id)
              .eq('status', 'ACTIVE'),
            supabase
              .from('job_order_reservations')
              .select('id, status')
              .eq('candidate_id', row.candidate_id)
              .in('status', ['RESERVED', 'INTERVIEW_CLIENT', 'APPROVED']),
          ]);

        const hasRemainingDeployment =
          (remPkwt && remPkwt.length > 0) || (remPl && remPl.length > 0);

        if (!hasRemainingDeployment) {
          const nextReadiness =
            activeResv && activeResv.length > 0 ? 'RESERVED' : 'READY';
          await supabase
            .from('candidates')
            .update({ readiness_status: nextReadiness })
            .eq('id', row.candidate_id);
        }
      }

      setSuccessMsg(
        `Kontrak PKWT ${row.pkwt_number} berhasil dihapus dan status tenaga kerja serta Ringkasan telah diperbarui.`
      );
      await recordAuditLog({
        module: 'PKWT_PLACEMENT',
        action: 'DELETE_PKWT',
        entityType: 'pkwt_contracts',
        entityId: row.id,
        referenceNumber: row.pkwt_number,
        targetName: `${row.candidates?.nip || '-'} - ${row.candidates?.full_name || '-'}`,
        details: `Penghapusan kontrak PKWT & Surat Tugas (${row.surat_tugas_number || '-'})`,
      });

      await triggerPortalSyncAll();
      broadcastDashboardSync();
      await loadData();
    } finally {
      setDeletingPkwtId(null);
    }
  };

  const handleSendSuratTugasEmail = async (row: PkwtRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const defaultEmail = (row.candidates?.email || 'doddy77saputra@gmail.com').trim();
    let targetEmail = defaultEmail;
    if (typeof window !== 'undefined') {
      const prompted = window.prompt(
        `Konfirmasi alamat email tujuan Surat Tugas untuk ${row.candidates?.full_name || 'Tenaga Kerja'} (Mode Sandbox Resend hanya menerima doddy77saputra@gmail.com sebelum domain diverifikasi):`,
        defaultEmail
      );
      if (!prompted || !prompted.trim()) return;
      targetEmail = prompted.trim();

      if (row.candidate_id && targetEmail !== (row.candidates?.email || '').trim()) {
        await supabase
          .from('candidates')
          .update({ email: targetEmail })
          .eq('id', row.candidate_id);
      }
    }

    setSendingEmailId(row.id);
    try {
      const clientLabel = row.client_users?.user_name
        ? `${row.client_users.user_code} - ${row.client_users.user_name}`
        : 'Kebutuhan Stok Internal Cabang';
      const siteLabel = getResolvedLocationText(row, ' - ');

      const response = await fetch('/api/send-surat-tugas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: targetEmail,
          fullName: row.candidates?.full_name || '-',
          nip: row.candidates?.nip || '-',
          pkwtNumber: row.pkwt_number,
          suratTugasNumber: row.surat_tugas_number || '-',
          clientName: clientLabel,
          siteName: siteLabel,
          startDate: formatTanggalIndonesia(row.start_date),
          endDate: row.end_date ? formatTanggalIndonesia(row.end_date) : 'Selesai',
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.sent) {
        setErrorMsg(result.message || 'Gagal mengirim email Surat Tugas.');
        return;
      }

      if (result.provider === 'queued' && result.mailtoUrl && typeof window !== 'undefined') {
        window.open(result.mailtoUrl, '_blank');
      }

      setSuccessMsg(result.message || `Surat Tugas terkirim ke ${targetEmail}.`);
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim email.'
      );
    } finally {
      setSendingEmailId(null);
    }
  };

  const filteredSitesByUser = placeUserId
    ? clientSites.filter((s) => s.client_user_id === placeUserId)
    : clientSites;

  const editFilteredSitesByUser = editClientUserId
    ? clientSites.filter((s) => s.client_user_id === editClientUserId)
    : clientSites;

  const renewFilteredSitesByUser = renewClientUserId
    ? clientSites.filter((s) => s.client_user_id === renewClientUserId)
    : clientSites;

  const eligibleReservationsForPkwt = reservations.filter((r) =>
    ['APPROVED', 'RESERVED', 'INTERVIEW_CLIENT'].includes(
      String(r.status || '').toUpperCase()
    )
  );

  // Statistik Radar Kontrak
  const radarStats = pkwtList.reduce(
    (acc, item) => {
      const lc = getContractLifecycle(item);
      if (lc.isClosed) {
        acc.closed += 1;
      } else {
        acc.active += 1;
        if (
          lc.category === 'EXPIRING_SOON' ||
          lc.category === 'EXPIRING_CRITICAL'
        ) {
          acc.radarH30 += 1;
        }
        if (lc.category === 'OVERDUE') {
          acc.overdue += 1;
        }
      }
      return acc;
    },
    { active: 0, radarH30: 0, overdue: 0, closed: 0 }
  );

  const filteredPkwt = pkwtList.filter((item) => {
    const lc = getContractLifecycle(item);
    if (lifecycleFilter === 'ACTIVE_ONLY' && lc.isClosed) return false;
    if (
      lifecycleFilter === 'RADAR_H30' &&
      lc.category !== 'EXPIRING_SOON' &&
      lc.category !== 'EXPIRING_CRITICAL'
    ) {
      return false;
    }
    if (lifecycleFilter === 'OVERDUE' && lc.category !== 'OVERDUE') return false;
    if (lifecycleFilter === 'CLOSED' && !lc.isClosed) return false;

    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const resolvedBranch = getResolvedBranchName(item).toLowerCase();
    return (
      (item.pkwt_number || '').toLowerCase().includes(q) ||
      (item.surat_tugas_number || '').toLowerCase().includes(q) ||
      (item.candidates?.nip || '').toLowerCase().includes(q) ||
      (item.candidates?.full_name || '').toLowerCase().includes(q) ||
      (item.client_users?.user_name || '').toLowerCase().includes(q) ||
      (item.client_sites?.site_name || '').toLowerCase().includes(q) ||
      resolvedBranch.includes(q) ||
      (item.position_title || '').toLowerCase().includes(q)
    );
  });

  const offboardTenure = offboardTarget
    ? computeTenureSummary(offboardTarget.start_date, offboardDate)
    : null;

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Langkah A: Penempatan Kerja & Generate Nomor Surat Tugas */}
        <form
          onSubmit={handleCreatePlacement}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-[#B87A68]" />
              <h2 className="text-base font-bold text-[#3B261D]">
                1. Penempatan Kerja &amp; Surat Tugas
              </h2>
            </div>
            <span className="rounded-lg bg-stone-100 px-2.5 py-1 font-mono text-[11px] font-bold text-[#3B261D]">
              AUTO: XXX/ST/BII/ROMAWI/TAHUN
            </span>
          </div>

          <div className="rounded-xl border border-amber-300/80 bg-amber-50/60 p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#3B261D]">
                <Link2 className="h-3.5 w-3.5 text-amber-700" />
                <span>Tarik Otomatis dari Reservasi Job Order</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-amber-900">
                <input
                  type="checkbox"
                  checked={isInternalPlacement}
                  onChange={(e) => {
                    setIsInternalPlacement(e.target.checked);
                    if (e.target.checked) {
                      setPlaceUserId('');
                      setPlaceSiteId('');
                    }
                  }}
                  className="h-3.5 w-3.5 accent-amber-600"
                />
                <Layers className="h-3 w-3 text-amber-700" />
                <span>Stok Internal Cabang</span>
              </label>
            </div>
            <select
              value={selectedReservationId}
              onChange={(e) => handleSelectReservationDropdown(e.target.value)}
              className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#3B261D] focus:outline-none"
            >
              <option value="">
                -- Pilih Reservasi Job Order ({eligibleReservationsForPkwt.length} tersedia) atau isi manual --
              </option>
              {eligibleReservationsForPkwt.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.status}] {r.job_orders?.job_order_code || 'JO'} •{' '}
                  {r.candidates?.nip ? `${r.candidates.nip} - ` : ''}
                  {r.candidates?.full_name || 'Kandidat'} (
                  {r.job_orders?.client_users?.user_name
                    ? `${r.job_orders.client_users.user_name} - ${r.job_orders.client_sites?.site_name || 'Site'}`
                    : `Stok Internal ${r.job_orders?.branches?.name || 'Cabang'}`}
                  )
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Tenaga Kerja (NIP / Nama) *
              </label>
              <select
                required
                value={placeCandidateId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setPlaceCandidateId(cid);
                  const cObj = candidates.find((c) => c.id === cid);
                  if (cObj?.branch_id && !placeBranchId) {
                    setPlaceBranchId(cObj.branch_id);
                  }
                }}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                <option value="">-- Pilih Tenaga Kerja --</option>
                {candidates
                  .filter(
                    (c) =>
                      String(c.status || '').toUpperCase() !== 'REJECTED' &&
                      !placements.some(
                        (pl) => pl.candidate_id === c.id && isPlacementActive(pl)
                      ) &&
                      !pkwtList.some(
                        (pk) => pk.candidate_id === c.id && isPkwtActive(pk)
                      )
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nip ? `${c.nip} - ${c.full_name}` : c.full_name}
                    </option>
                  ))}
              </select>
                            {placeCandidateId && (
                <>
                  <BodyCheckStakesWarning
                    candidateIds={[placeCandidateId]}
                    contextLabel="penempatan kerja"
                  />
                  {(() => {
                    const stRec = getLatestBodyCheckForCandidate(placeCandidateId);
                    if (!stRec || Number(stRec.overall_stakes) < 3) return null;
                    return (
                      <div className="mt-2.5 space-y-2.5 rounded-xl border-2 border-amber-400 bg-amber-50/90 p-3.5 text-xs">
                        <div className="font-extrabold text-[#3B261D]">
                          Log Persetujuan Khusus (STAKES {stRec.overall_stakes} Waiver — Wajib Diisi)
                        </div>
                        <p className="text-[11px] text-amber-950">
                          Penempatan personel dengan STAKES {stRec.overall_stakes} wajib mencatat pejabat
                          pemberi dispensasi dan mitigasi penugasan K3.
                        </p>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-stone-800">
                              Pejabat Pemberi Persetujuan *
                            </label>
                            <input
                              type="text"
                              required
                              value={waiverApprover}
                              onChange={(e) => setWaiverApprover(e.target.value)}
                              placeholder="Contoh: Doddy Saputra (GM Operasional)"
                              className="w-full rounded-lg border border-amber-400 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-[#3B261D] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-stone-800">
                              Justifikasi &amp; Mitigasi Penugasan K3 *
                            </label>
                            <input
                              type="text"
                              required
                              value={waiverReason}
                              onChange={(e) => setWaiverReason(e.target.value)}
                              placeholder="Contoh: Pos jaga statis ringan, kontrol tensi bulanan"
                              className="w-full rounded-lg border border-amber-400 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-[#3B261D] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>

            {isInternalPlacement ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Cabang Operasional (Stok Internal) *
                  </label>
                  <select
                    required
                    value={placeBranchId}
                    onChange={(e) => setPlaceBranchId(e.target.value)}
                    className="w-full rounded-lg border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                  >
                    <option value="">-- Pilih Cabang Operasional --</option>
                    {branches.map((br) => (
                      <option key={br.id} value={br.id}>
                        {br.code ? `[${br.code}] ${br.name}` : br.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Jabatan / Posisi Penugasan
                  </label>
                  <input
                    type="text"
                    value={placePositionTitle}
                    onChange={(e) => setPlacePositionTitle(e.target.value)}
                    placeholder="Contoh: Satpam RSUD Depok"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    User (Database User) *
                  </label>
                  <select
                    required
                    value={placeUserId}
                    onChange={(e) => {
                      setPlaceUserId(e.target.value);
                      setPlaceSiteId('');
                    }}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
                  >
                    <option value="">-- Pilih User --</option>
                    {clientUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.user_code} - {u.user_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Site User *
                  </label>
                  <select
                    required
                    value={placeSiteId}
                    onChange={(e) => setPlaceSiteId(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
                  >
                    <option value="">-- Pilih Site User --</option>
                    {filteredSitesByUser.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.site_name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Start Date Penempatan *
              </label>
              <IndonesianDatePicker
                value={placeStartDate}
                onChange={setPlaceStartDate}
                placeholder="Pilih Start Date"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                End Date Penempatan
              </label>
              <IndonesianDatePicker
                value={placeEndDate}
                onChange={setPlaceEndDate}
                placeholder="Pilih End Date"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPlacement}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B261D] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#523629] disabled:opacity-50"
            >
              <Plus className="h-4 w-4 text-[#E2A97E]" />
              <span>Simpan Penempatan &amp; Generate Surat Tugas</span>
            </button>
          </div>
        </form>

        {/* Langkah B: Penerbitan PKWT Terintegrasi Penempatan & Database User */}
        <form
          onSubmit={handleIssuePkwt}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <FileSignature className="h-5 w-5 text-[#B87A68]" />
              <h2 className="text-base font-bold text-[#3B261D]">
                2. Penerbitan Kontrak PKWT
              </h2>
            </div>
            <span className="rounded-lg bg-[#3B261D] px-2.5 py-1 font-mono text-[11px] font-bold text-[#E2A97E]">
              AUTO: 001/PKWT/BII/ROMAWI/TAHUN
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Data Penempatan Kerja Aktif *
              </label>
              <select
                required
                value={selectedPlacementId}
                onChange={(e) => handleSelectPlacementForPkwt(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                <option value="">-- Pilih Penempatan Kerja --</option>
                {placements
                  .filter(
                    (pl) =>
                      isPlacementActive(pl) &&
                      !pkwtList.some(
                        (k) =>
                          isPkwtActive(k) &&
                          (k.placement_id === pl.id ||
                            k.candidate_id === pl.candidate_id)
                      )
                  )
                  .map((pl) => {
                    const plBranch =
                      pl.branches?.name ||
                      branches.find((b) => b.id === pl.branch_id)?.name ||
                      'Cabang';
                    return (
                      <option key={pl.id} value={pl.id}>
                        {pl.candidates?.nip || '-'} •{' '}
                        {pl.candidates?.full_name || '-'} →{' '}
                        {pl.client_users?.user_name
                          ? `${pl.client_users.user_name} (${pl.client_sites?.site_name || '-'})`
                          : `Stok Internal ${plBranch}${
                              pl.position_title ? ` (${pl.position_title})` : ''
                            }`}
                      </option>
                    );
                  })}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Start Date PKWT (Terintegrasi Penempatan)
              </label>
              <IndonesianDatePicker
                value={pkwtStartDate}
                onChange={setPkwtStartDate}
                placeholder="Start Date PKWT"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                End Date PKWT (Terintegrasi Penempatan)
              </label>
              <IndonesianDatePicker
                value={pkwtEndDate}
                onChange={setPkwtEndDate}
                placeholder="End Date PKWT"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
                <span className="font-semibold text-stone-600">
                  Nomor Surat Tugas Terkait:{' '}
                </span>
                <span className="font-mono font-bold text-[#3B261D]">
                  {placements.find((p) => p.id === selectedPlacementId)
                    ?.surat_tugas_number || 'Otomatis dari Penempatan Kerja'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPkwt}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B87A68] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#a66957] disabled:opacity-50"
            >
              <FileSignature className="h-4 w-4" />
              <span>Generate Nomor &amp; Terbitkan PKWT</span>
            </button>
          </div>
        </form>
      </div>

      {/* Tabel PKWT & Surat Tugas + Radar Siklus Kontrak H-30 */}
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#3B261D]">
              Daftar Kontrak PKWT &amp; Surat Tugas PT. Bani Ismail Indonesia
            </h3>
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-[#3B261D]">
              {filteredPkwt.length} Kontrak
            </span>
            <button
              type="button"
              onClick={handleOpenAuditLogs}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B261D]/30 bg-[#FAF0E6] px-2.5 py-1 text-xs font-bold text-[#3B261D] transition hover:bg-[#3B261D] hover:text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Log Audit Aktivitas</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setLifecycleFilter('ALL')}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  lifecycleFilter === 'ALL'
                    ? 'bg-[#3B261D] text-white'
                    : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                }`}
              >
                Semua ({pkwtList.length})
              </button>
              <button
                type="button"
                onClick={() => setLifecycleFilter('ACTIVE_ONLY')}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  lifecycleFilter === 'ACTIVE_ONLY'
                    ? 'bg-emerald-700 text-white'
                    : 'border border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                Aktif ({radarStats.active})
              </button>
              <button
                type="button"
                onClick={() => setLifecycleFilter('RADAR_H30')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                  lifecycleFilter === 'RADAR_H30'
                    ? 'bg-amber-600 text-white'
                    : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                <Clock className="h-3 w-3" />
                <span>Radar H-30 ({radarStats.radarH30})</span>
              </button>
              <button
                type="button"
                onClick={() => setLifecycleFilter('OVERDUE')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                  lifecycleFilter === 'OVERDUE'
                    ? 'bg-red-600 text-white'
                    : 'border border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Lewat End Date ({radarStats.overdue})</span>
              </button>
              <button
                type="button"
                onClick={() => setLifecycleFilter('CLOSED')}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  lifecycleFilter === 'CLOSED'
                    ? 'bg-stone-700 text-white'
                    : 'border border-stone-300 bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Riwayat / Selesai ({radarStats.closed})
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari No. PKWT / ST / NIP / User / Site..."
                className="w-64 rounded-lg border border-stone-300 py-1.5 pl-9 pr-3 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
            <thead className="bg-[#3B261D] text-xs uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">Nomor PKWT &amp; Siklus</th>
                <th className="px-4 py-3">Nomor Surat Tugas</th>
                <th className="px-4 py-3">NIP &amp; Tenaga Kerja</th>
                <th className="px-4 py-3">User &amp; Site / Skema Penempatan</th>
                <th className="px-4 py-3">Periode PKWT</th>
                <th className="px-4 py-3 text-right">Siklus &amp; Aksi CRUD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-stone-500">
                    Memuat data PKWT...
                  </td>
                </tr>
              ) : filteredPkwt.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-stone-500">
                    Tidak ada kontrak PKWT yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredPkwt.map((row) => {
                  const lifecycle = getContractLifecycle(row);
                  return (
                    <tr
                      key={row.id}
                      className={
                        lifecycle.isClosed
                          ? 'bg-stone-50/75 opacity-80 hover:bg-stone-100/70'
                          : 'hover:bg-stone-50'
                      }
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="font-mono text-xs font-bold text-[#3B261D]">
                          {row.pkwt_number}
                        </div>
                        <span
                          className={`mt-1 inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-extrabold ${lifecycle.badgeClass}`}
                        >
                          {lifecycle.badgeLabel}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-stone-700">
                        {row.surat_tugas_number || '-'}
                        <div className="mt-1">
                          <BodyCheckStakesBadge
                            candidateId={row.candidate_id || row.candidates?.id}
                            nip={row.candidates?.nip}
                            nik={row.candidates?.nik}
                            fullName={row.candidates?.full_name}
                          />
                        </div>
                        <BodyCheckTableNote
                          candidateId={row.candidate_id || row.candidates?.id}
                          nip={row.candidates?.nip}
                          nik={row.candidates?.nik}
                          fullName={row.candidates?.full_name}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold text-[#3B261D]">
                          {onNavigateToModule ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigateToModule('talent-pool', row.candidate_id)
                              }
                              className="underline decoration-[#B87A68] underline-offset-2 hover:text-[#B87A68]"
                            >
                              {row.candidates?.nip || '-'}
                            </button>
                          ) : (
                            row.candidates?.nip || '-'
                          )}
                        </div>
                        <div className="font-semibold text-stone-900">
                          {row.candidates?.full_name || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {row.client_user_id && row.client_users?.user_name ? (
                          <>
                            <div className="font-bold text-[#3B261D]">
                              {onNavigateToModule ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onNavigateToModule(
                                      'client-users',
                                      row.client_user_id!
                                    )
                                  }
                                  className="underline decoration-[#B87A68] underline-offset-2 hover:text-[#B87A68]"
                                >
                                  {row.client_users.user_code} -{' '}
                                  {row.client_users.user_name}
                                </button>
                              ) : (
                                `${row.client_users.user_code} - ${row.client_users.user_name}`
                              )}
                            </div>
                            <div className="text-stone-600">
                              {getResolvedLocationText(row, ' • ')}
                            </div>
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-bold text-amber-800">
                              <Building2 className="h-3 w-3" />
                              Kebutuhan Stok Internal Cabang
                            </span>
                            <div className="mt-1 font-medium text-stone-700">
                              {getResolvedLocationText(row, ' • ')}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-800">
                        {formatTanggalIndonesia(row.start_date)} s/d{' '}
                        {formatTanggalIndonesia(row.end_date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {!lifecycle.isClosed && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenRenewOrMutate(row, 'EXTEND')
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-900 transition hover:bg-emerald-600 hover:text-white"
                                title="Perpanjang Kontrak (Addendum) atau Mutasi Site"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span>Perpanjang / Mutasi</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenOffboard(row)}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-600 hover:text-white"
                                title="Selesaikan Kontrak / Offboarding Personel"
                              >
                                <LogOut className="h-3.5 w-3.5" />
                                <span>Selesai / Offboard</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSendSuratTugasEmail(row)}
                            disabled={sendingEmailId === row.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#B87A68] bg-amber-50/70 px-2.5 py-1.5 text-xs font-semibold text-[#3B261D] transition hover:bg-[#B87A68] hover:text-white disabled:opacity-50"
                            title="Kirim Surat Tugas & PKWT via Email"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>
                              {sendingEmailId === row.id
                                ? 'Mengirim...'
                                : 'Kirim Email'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(row)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#3B261D] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#523629]"
                            title="Pratinjau & Cetak PKWT"
                          >
                            <Printer className="h-3.5 w-3.5 text-[#E2A97E]" />
                            <span>Pratinjau Cetak</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditPkwt(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-[#3B261D] hover:bg-stone-100"
                            title="Edit Data PKWT & Surat Tugas"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePkwt(row)}
                            disabled={deletingPkwtId === row.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
                            title="Hapus Kontrak PKWT & Surat Tugas"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>
                              {deletingPkwtId === row.id
                                ? 'Menghapus...'
                                : 'Hapus'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal 1-Klik Perpanjangan (Addendum) / Mutasi Site */}
      {renewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveRenewOrMutate}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <ArrowRightLeft className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#3B261D]">
                    Perpanjangan Kontrak (Addendum) / Mutasi Site
                  </h3>
                  <p className="text-xs text-stone-600">
                    Personel: <strong>{renewTarget.candidates?.nip || '-'}</strong> —{' '}
                    <strong>{renewTarget.candidates?.full_name || '-'}</strong> (PKWT
                    Lama: <span className="font-mono">{renewTarget.pkwt_number}</span>)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRenewTarget(null)}
                className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
              Sistem akan otomatis menutup kontrak lama (
              <strong>{renewTarget.pkwt_number}</strong>) dan menerbitkan{' '}
              <strong>Nomor Surat Tugas &amp; Nomor PKWT baru</strong> sehingga
              aturan <em>1 PKWT Aktif</em> tetap terjaga.
            </div>

            <div className="grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-bold text-stone-700">
                  Jenis Tindak Lanjut Kontrak *
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setRenewMode('EXTEND')}
                    className={`rounded-xl border px-3 py-2.5 text-left font-bold transition ${
                      renewMode === 'EXTEND'
                        ? 'border-[#3B261D] bg-[#FAF0E6] text-[#3B261D]'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    1. Perpanjangan Kontrak (Addendum)
                    <span className="mt-0.5 block text-[11px] font-normal text-stone-500">
                      Memperpanjang masa kerja di penempatan yang sama
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenewMode('MUTATION')}
                    className={`rounded-xl border px-3 py-2.5 text-left font-bold transition ${
                      renewMode === 'MUTATION'
                        ? 'border-[#3B261D] bg-[#FAF0E6] text-[#3B261D]'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    2. Mutasi Site / Pindah Penempatan
                    <span className="mt-0.5 block text-[11px] font-normal text-stone-500">
                      Memindahkan personel ke User/Site atau Cabang lain
                    </span>
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 font-bold text-[#3B261D]">
                  <input
                    type="checkbox"
                    checked={renewIsInternal}
                    onChange={(e) => {
                      setRenewIsInternal(e.target.checked);
                      if (e.target.checked) {
                        setRenewClientUserId('');
                        setRenewClientSiteId('');
                      }
                    }}
                    className="h-3.5 w-3.5 accent-amber-600"
                  />
                  <span>Skema Kebutuhan Stok Internal Cabang (Non-User Klien)</span>
                </label>
              </div>

              {renewIsInternal ? (
                <>
                  <div>
                    <label className="mb-1 block font-bold text-stone-700">
                      Cabang Operasional *
                    </label>
                    <select
                      required
                      value={renewBranchId}
                      onChange={(e) => setRenewBranchId(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                    >
                      <option value="">-- Pilih Cabang Operasional --</option>
                      {branches.map((br) => (
                        <option key={br.id} value={br.id}>
                          {br.code ? `[${br.code}] ${br.name}` : br.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-stone-700">
                      Jabatan / Posisi Penugasan
                    </label>
                    <input
                      type="text"
                      value={renewPositionTitle}
                      onChange={(e) => setRenewPositionTitle(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block font-bold text-stone-700">
                      User Klien *
                    </label>
                    <select
                      required
                      value={renewClientUserId}
                      onChange={(e) => {
                        setRenewClientUserId(e.target.value);
                        setRenewClientSiteId('');
                      }}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                    >
                      <option value="">-- Pilih User Klien --</option>
                      {clientUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.user_code} - {u.user_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-stone-700">
                      Site User *
                    </label>
                    <select
                      required
                      value={renewClientSiteId}
                      onChange={(e) => setRenewClientSiteId(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                    >
                      <option value="">-- Pilih Site User --</option>
                      {renewFilteredSitesByUser.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.site_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  Start Date Kontrak Baru *
                </label>
                <IndonesianDatePicker
                  value={renewStartDate}
                  onChange={setRenewStartDate}
                  placeholder="Pilih Start Date Baru"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  End Date Kontrak Baru
                </label>
                <IndonesianDatePicker
                  value={renewEndDate}
                  onChange={setRenewEndDate}
                  placeholder="Pilih End Date Baru"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-stone-200 pt-3">
              <button
                type="button"
                onClick={() => setRenewTarget(null)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingRenew}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {savingRenew
                    ? 'Memproses...'
                    : renewMode === 'EXTEND'
                    ? 'Terbitkan Perpanjangan PKWT'
                    : 'Simpan Mutasi & Terbitkan PKWT'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Offboarding / Penyelesaian Kontrak */}
      {offboardTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveOffboard}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
                  <LogOut className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#3B261D]">
                    Penyelesaian Kontrak / Offboarding Personel
                  </h3>
                  <p className="text-xs text-stone-600">
                    {offboardTarget.candidates?.nip || '-'} —{' '}
                    <strong>{offboardTarget.candidates?.full_name || '-'}</strong> (
                    <span className="font-mono">{offboardTarget.pkwt_number}</span>)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOffboardTarget(null)}
                className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  Alasan Penyelesaian Kontrak *
                </label>
                <select
                  value={offboardReason}
                  onChange={(e) =>
                    setOffboardReason(
                      e.target.value as 'EXPIRED' | 'RESIGN' | 'BLACKLIST'
                    )
                  }
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                >
                  <option value="EXPIRED">
                    Habis Kontrak Normal (EXPIRED) → Kembalikan READY ke Talent Pool
                  </option>
                  <option value="RESIGN">
                    Mengundurkan Diri / Resign Baik-Baik → Kembalikan READY ke Talent Pool
                  </option>
                  <option value="BLACKLIST">
                    Terminasi Pelanggaran / Blacklist → Nonaktifkan Akun Permanen
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  Tanggal Efektif Berakhir Kontrak *
                </label>
                <IndonesianDatePicker
                  value={offboardDate}
                  onChange={setOffboardDate}
                  placeholder="Pilih Tanggal Berakhir"
                />
              </div>

              {offboardTenure && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-amber-950">
                  <p className="font-extrabold">
                    Referensi Masa Kerja &amp; Uang Kompensasi PKWT (PP No. 35/2021):
                  </p>
                  <p className="mt-1">
                    Masa Kerja Aktual:{' '}
                    <strong>
                      {offboardTenure.months} Bulan {offboardTenure.remDays} Hari
                    </strong>{' '}
                    ({offboardTenure.totalDays} hari kalender) • Formula Kompensasi:{' '}
                    <strong>{offboardTenure.compensationRatioText}</strong>
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  Catatan HR / Berita Acara Offboarding
                </label>
                <textarea
                  rows={2}
                  value={offboardNotes}
                  onChange={(e) => setOffboardNotes(e.target.value)}
                  placeholder="Contoh: Kontrak selesai dengan baik, serah terima inventaris lengkap."
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-stone-200 pt-3">
              <button
                type="button"
                onClick={() => setOffboardTarget(null)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingOffboard}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  offboardReason === 'BLACKLIST'
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#3B261D] hover:bg-[#523629]'
                }`}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>
                  {savingOffboard
                    ? 'Memproses...'
                    : 'Selesaikan Kontrak & Perbarui Status'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Edit Kontrak PKWT & Surat Tugas */}
      {editingPkwt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEditPkwt}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#3B261D]">
                  Edit Kontrak PKWT &amp; Surat Tugas
                </h3>
                <p className="text-xs text-stone-600">
                  Personel: <strong>{editingPkwt.candidates?.nip || '-'}</strong> —{' '}
                  <strong>{editingPkwt.candidates?.full_name || '-'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPkwt(null)}
                className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  Nomor PKWT *
                </label>
                <input
                  type="text"
                  required
                  value={editPkwtNumber}
                  onChange={(e) => setEditPkwtNumber(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  Nomor Surat Tugas
                </label>
                <input
                  type="text"
                  value={editSuratTugasNumber}
                  onChange={(e) => setEditSuratTugasNumber(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 font-bold text-[#3B261D]">
                  <input
                    type="checkbox"
                    checked={editIsInternal}
                    onChange={(e) => {
                      setEditIsInternal(e.target.checked);
                      if (e.target.checked) {
                        setEditClientUserId('');
                        setEditClientSiteId('');
                      }
                    }}
                    className="h-3.5 w-3.5 accent-amber-600"
                  />
                  <span>Skema Kebutuhan Stok Internal Cabang (Non-User Klien)</span>
                </label>
              </div>

              {editIsInternal ? (
                <>
                  <div>
                    <label className="mb-1 block font-bold text-stone-700">
                      Cabang Operasional *
                    </label>
                    <select
                      required
                      value={editBranchId}
                      onChange={(e) => setEditBranchId(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                    >
                      <option value="">-- Pilih Cabang Operasional --</option>
                      {branches.map((br) => (
                        <option key={br.id} value={br.id}>
                          {br.code ? `[${br.code}] ${br.name}` : br.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-stone-700">
                      Jabatan / Posisi Penugasan
                    </label>
                    <input
                      type="text"
                      value={editPositionTitle}
                      onChange={(e) => setEditPositionTitle(e.target.value)}
                      placeholder="Contoh: Driver Ambulance RSUD"
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900 focus:border-[#B87A68] focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block font-bold text-stone-700">
                      User Klien *
                    </label>
                    <select
                      required
                      value={editClientUserId}
                      onChange={(e) => {
                        setEditClientUserId(e.target.value);
                        setEditClientSiteId('');
                      }}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                    >
                      <option value="">-- Pilih User Klien --</option>
                      {clientUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.user_code} - {u.user_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-stone-700">
                      Site User *
                    </label>
                    <select
                      required
                      value={editClientSiteId}
                      onChange={(e) => setEditClientSiteId(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900 focus:border-[#B87A68] focus:outline-none"
                    >
                      <option value="">-- Pilih Site User --</option>
                      {editFilteredSitesByUser.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.site_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  Start Date PKWT
                </label>
                <IndonesianDatePicker
                  value={editStartDate}
                  onChange={setEditStartDate}
                  placeholder="Pilih Start Date"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-stone-700">
                  End Date PKWT
                </label>
                <IndonesianDatePicker
                  value={editEndDate}
                  onChange={setEditEndDate}
                  placeholder="Pilih End Date"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-stone-200 pt-3">
              <button
                type="button"
                onClick={() => setEditingPkwt(null)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={updatingPkwt}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B261D] px-4 py-2 text-xs font-bold text-white hover:bg-[#523629] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-[#E2A97E]" />
                <span>{updatingPkwt ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Pratinjau Cetak PKWT & Surat Tugas Berkop PT. Bani Ismail Indonesia */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-8 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3 print:hidden">
              <span className="text-sm font-bold text-[#3B261D]">
                Pratinjau Dokumen Resmi
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B261D] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#523629]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#E2A97E]" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-4 border-b-2 border-[#3B261D] pb-4">
              <img
                src="/logo-bii.png"
                alt="PT. Bani Ismail Indonesia"
                className="h-16 w-16 object-contain"
              />
              <div>
                <h1 className="text-xl font-extrabold tracking-wide text-[#3B261D]">
                  PT. BANI ISMAIL INDONESIA
                </h1>
                <p className="text-xs font-semibold text-[#B87A68]">
                  MANAJEMEN SUMBER DAYA MANUSIA &amp; PENEMPATAN TENAGA KERJA
                </p>
              </div>
            </div>

            <div className="mt-6 text-center">
              <h2 className="text-base font-bold uppercase underline">
                PERJANJIAN KERJA WAKTU TERTENTU (PKWT) &amp; SURAT TUGAS
              </h2>
              <p className="mt-1 font-mono text-xs font-bold text-stone-800">
                Nomor PKWT: {previewDoc.pkwt_number}
              </p>
              <p className="font-mono text-xs font-semibold text-stone-700">
                Nomor Surat Tugas: {previewDoc.surat_tugas_number || '-'}
              </p>
            </div>

            <div className="mt-6 space-y-3 text-sm text-stone-800">
              <p>
                Yang bertanda tangan di bawah ini mewakili{' '}
                <strong>PT. Bani Ismail Indonesia</strong> menugaskan dan
                mengikat perjanjian kerja waktu tertentu dengan tenaga kerja:
              </p>

              <table className="w-full border border-stone-300 text-xs">
                <tbody>
                  <tr className="border-b border-stone-200">
                    <td className="w-1/3 bg-stone-50 px-3 py-2 font-semibold">
                      NIP
                    </td>
                    <td className="px-3 py-2 font-mono font-bold">
                      {previewDoc.candidates?.nip || '-'}
                    </td>
                  </tr>
                  <tr className="border-b border-stone-200">
                    <td className="bg-stone-50 px-3 py-2 font-semibold">
                      Nama Lengkap
                    </td>
                    <td className="px-3 py-2 font-bold">
                      {previewDoc.candidates?.full_name || '-'}
                    </td>
                  </tr>
                  <tr className="border-b border-stone-200">
                    <td className="bg-stone-50 px-3 py-2 font-semibold">
                      NIK KTP
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {previewDoc.candidates?.nik ||
                        previewDoc.candidates?.ktp_number ||
                        '-'}
                    </td>
                  </tr>
                  <tr className="border-b border-stone-200">
                    <td className="bg-stone-50 px-3 py-2 font-semibold">
                      User / Skema Penugasan
                    </td>
                    <td className="px-3 py-2 font-semibold">
                      {previewDoc.client_users?.user_name
                        ? `${previewDoc.client_users.user_code} - ${previewDoc.client_users.user_name}`
                        : 'Kebutuhan Stok Internal Cabang'}
                    </td>
                  </tr>
                  <tr className="border-b border-stone-200">
                    <td className="bg-stone-50 px-3 py-2 font-semibold">
                      Site / Cabang Penugasan
                    </td>
                    <td className="px-3 py-2">
                      {getResolvedLocationText(previewDoc, ' — ')}
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-stone-50 px-3 py-2 font-semibold">
                      Masa Berlaku Kontrak
                    </td>
                    <td className="px-3 py-2 font-semibold">
                      {formatTanggalIndonesia(previewDoc.start_date)} s/d{' '}
                      {formatTanggalIndonesia(previewDoc.end_date)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-8 text-center text-xs">
              <div>
                <p className="font-semibold">PIHAK PERTAMA,</p>
                <p className="font-bold text-[#3B261D]">
                  PT. BANI ISMAIL INDONESIA
                </p>
                <div className="h-16" />
                <p className="font-bold underline">
                  Manajemen Operasional &amp; HR
                </p>
              </div>
              <div>
                <p className="font-semibold">PIHAK KEDUA,</p>
                <p className="font-bold">TENAGA KERJA</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  {previewDoc.candidates?.full_name || '-'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal Audit Trail Log Aktivitas */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF0E6] text-[#3B261D]">
                  <ShieldCheck className="h-5 w-5 text-[#9E6250]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#3B261D]">
                    Audit Trail Log — Penempatan, PKWT &amp; Persetujuan K3
                  </h3>
                  <p className="text-xs text-stone-600">
                    Rekam jejak otomatis siapa melakukan perubahan apa dan kapan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 text-xs">
              {auditTableMissing && (
                <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
                  <p className="font-extrabold">
                    Tabel database <code>system_audit_logs</code> belum diaktifkan di Supabase.
                  </p>
                  <p className="mt-1">
                    Jalankan perintah SQL berikut pada <strong>Supabase SQL Editor</strong> agar seluruh
                    riwayat audit tersimpan permanen:
                  </p>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-stone-900 p-3 font-mono text-[11px] text-emerald-300">
{`CREATE TABLE IF NOT EXISTS public.system_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid NULL,
  actor_email text NOT NULL,
  actor_name text NULL,
  actor_role text NULL,
  module text NOT NULL,
  action text NOT NULL,
  entity_type text NULL,
  entity_id text NULL,
  reference_number text NULL,
  target_name text NULL,
  details text NULL
);`}
                  </pre>
                </div>
              )}

              {loadingAudit ? (
                <div className="py-10 text-center text-stone-500">
                  Memuat riwayat audit aktivitas...
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="py-10 text-center text-stone-500">
                  Belum ada catatan audit tercatat. Setiap penerbitan, perpanjangan, mutasi,
                  offboarding, dan persetujuan STAKES akan otomatis muncul di sini.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-stone-200">
                  <table className="min-w-full divide-y divide-stone-200 text-left">
                    <thead className="bg-[#3B261D] text-[11px] uppercase text-stone-100">
                      <tr>
                        <th className="px-3.5 py-2.5">Waktu</th>
                        <th className="px-3.5 py-2.5">Aktor / Staf</th>
                        <th className="px-3.5 py-2.5">Aksi</th>
                        <th className="px-3.5 py-2.5">Referensi &amp; Personel</th>
                        <th className="px-3.5 py-2.5">Detail Aktivitas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-stone-50">
                          <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-stone-600">
                            {new Date(log.created_at).toLocaleString('id-ID')}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-bold text-[#3B261D]">
                              {log.actor_name || log.actor_email}
                            </div>
                            <div className="text-[10px] font-semibold text-stone-500">
                              {log.actor_role || 'STAFF'}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5">
                            <span className="rounded-md border border-stone-300 bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#3B261D]">
                              {log.action}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-mono text-[11px] font-bold text-[#3B261D]">
                              {log.reference_number || '-'}
                            </div>
                            <div className="text-[11px] text-stone-700">
                              {log.target_name || '-'}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-[11px] text-stone-700">
                            {log.details || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
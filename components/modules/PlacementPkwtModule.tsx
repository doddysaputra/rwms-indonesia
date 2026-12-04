'use client';
import BodyCheckStakesWarning, { BodyCheckTableNote, confirmStakesAction } from '@/components/BodyCheckStakesWarning';
import BodyCheckStakesBadge from '@/components/BodyCheckStakesBadge';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import IndonesianDatePicker, {
  formatTanggalIndonesia,
} from '@/components/ui/IndonesianDatePicker';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileSignature,
  Layers,
  Link2,
  Mail,
  Plus,
  Printer,
  Search,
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
  candidates?: {
    id: string;
    nip: string | null;
    full_name: string;
    nik?: string | null;
  ktp_number?: string | null;
    domicile_address_detail?: string | null;
    domicile_city?: string | null;
    email?: string | null;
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

interface PlacementPkwtModuleProps {
  userRole?: string;
  userBranchId?: string | null;
  focusedReservationId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

export default function PlacementPkwtModule({
  userRole = 'SUPER_ADMIN',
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

  // Form Penerbitan PKWT (terintegrasi Penempatan Kerja)
  const [selectedPlacementId, setSelectedPlacementId] = useState('');
  const [pkwtStartDate, setPkwtStartDate] = useState('');
  const [pkwtEndDate, setPkwtEndDate] = useState('');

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
      const [candRes, usrRes, siteRes, branchRes, resvRes, plRes, pkwtRes] =
        await Promise.all([
          supabase
            .from('candidates').select('id, nip, full_name, nik, ktp_number, domicile_city, branch_id').match(userBranchId ? { branch_id: userBranchId } : {})
            .order('full_name', { ascending: true }),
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
          supabase
            .from('branches').select('id, code, name, provinces(name).match(userBranchId ? { id: userBranchId } : {})')
            .order('name', { ascending: true }),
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
          supabase
            .from('placements').select(
              '*, candidates(id, nip, full_name).match(userBranchId ? { branch_id: userBranchId } : {}), client_users(id, user_code, user_name), client_sites(id, site_name, provinces(name), branches(name)), branches(id, name, provinces(name)), job_orders(id, job_order_code, position_title)'
            )
            .order('created_at', { ascending: false }),
          supabase
            .from('pkwt_contracts').select(
              '*, candidates(id, nip, full_name, nik, ktp_number, domicile_address_detail, domicile_city, email).match(userBranchId ? { branch_id: userBranchId } : {}), client_users(id, user_code, user_name), client_sites(id, site_name, provinces(name), branches(name)), branches(id, name, provinces(name)), job_orders(id, job_order_code, position_title)'
            )
            .order('created_at', { ascending: false }),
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
        const fbPl = await supabase
          .from('placements').select(
            '*, candidates(id, nip, full_name).match(userBranchId ? { branch_id: userBranchId } : {}), client_users(id, user_code, user_name), client_sites(id, site_name, provinces(name), branches(name))'
          )
          .order('created_at', { ascending: false });
        if (fbPl.data) setPlacements(fbPl.data as unknown as PlacementRecord[]);
      }

      if (!pkwtRes.error && pkwtRes.data) {
        setPkwtList(pkwtRes.data as unknown as PkwtRecord[]);
      } else if (pkwtRes.error) {
        const fbPkwt = await supabase
          .from('pkwt_contracts').select(
            '*, candidates(id, nip, full_name, nik, ktp_number, domicile_address_detail, domicile_city, email).match(userBranchId ? { branch_id: userBranchId } : {}), client_users(id, user_code, user_name), client_sites(id, site_name, provinces(name), branches(name))'
          )
          .order('created_at', { ascending: false });
        if (fbPkwt.data)
          setPkwtList(fbPkwt.data as unknown as PkwtRecord[]);
      }

      // Cek apakah ada ID reservasi yang dikirim dari modul Job Order, Reservasi & Lowongan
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
  }, [supabase, focusedReservationId, applyReservationToForm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

    setSavingPlacement(true);
    try {
      const insertPayload: Record<string, any> = {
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

      // Sinkronkan status kesiapan kandidat di Talent Pool & status reservasi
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
      }

      // Otomatis pilih penempatan yang baru dibuat ke Form 2 (Penerbitan Kontrak PKWT)
      if (data?.id) {
        setSelectedPlacementId(data.id);
        setPkwtStartDate(data.start_date || placeStartDate);
        setPkwtEndDate(data.end_date || placeEndDate || '');
      }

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

      setSelectedPlacementId('');
      setPkwtStartDate('');
      setPkwtEndDate('');
      setSuccessMsg(
        `PKWT berhasil diterbitkan dengan Nomor: ${data?.pkwt_number || '-'}.`
      );
      await loadData();
    } finally {
      setSavingPkwt(false);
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
      const siteLabel = row.client_sites?.site_name
        ? `${row.client_sites.site_name} (${row.client_sites.branches?.name || row.branches?.name || '-'})`
        : `${row.branches?.name || '-'}${row.position_title ? ` - ${row.position_title}` : ''}`;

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

  const eligibleReservationsForPkwt = reservations.filter((r) =>
    ['APPROVED', 'RESERVED', 'INTERVIEW_CLIENT'].includes(
      String(r.status || '').toUpperCase()
    )
  );

  const filteredPkwt = pkwtList.filter((item) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (item.pkwt_number || '').toLowerCase().includes(q) ||
      (item.surat_tugas_number || '').toLowerCase().includes(q) ||
      (item.candidates?.nip || '').toLowerCase().includes(q) ||
      (item.candidates?.full_name || '').toLowerCase().includes(q) ||
      (item.client_users?.user_name || '').toLowerCase().includes(q) ||
      (item.client_sites?.site_name || '').toLowerCase().includes(q) ||
      (item.branches?.name || '').toLowerCase().includes(q) ||
      (item.position_title || '').toLowerCase().includes(q)
    );
  });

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

          {/* Tarik Otomatis dari Reservasi Job Order */}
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
                onChange={(e) => setPlaceCandidateId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
              >
                <option value="">-- Pilih Tenaga Kerja --</option>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nip ? `${c.nip} - ${c.full_name}` : c.full_name}
                  </option>
                ))}
              </select>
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
                {placements.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.candidates?.nip || '-'} • {pl.candidates?.full_name || '-'} →{' '}
                    {pl.client_users?.user_name
                      ? `${pl.client_users.user_name} (${pl.client_sites?.site_name || '-'})`
                      : `Stok Internal ${pl.branches?.name || 'Cabang'}${
                          pl.position_title ? ` (${pl.position_title})` : ''
                        }`}
                  </option>
                ))}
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

      {/* Tabel PKWT & Surat Tugas Terintegrasi */}
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
          <h3 className="text-sm font-bold text-[#3B261D]">
            Daftar Kontrak PKWT &amp; Surat Tugas PT. Bani Ismail Indonesia
          </h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari No. PKWT / ST / NIP / User / Site..."
              className="w-72 rounded-lg border border-stone-300 py-1.5 pl-9 pr-3 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
            <thead className="bg-[#3B261D] text-xs uppercase text-stone-100">
              <tr>
                <th className="px-4 py-3">Nomor PKWT</th>
                <th className="px-4 py-3">Nomor Surat Tugas</th>
                <th className="px-4 py-3">NIP &amp; Tenaga Kerja</th>
                <th className="px-4 py-3">User &amp; Site / Skema Penempatan</th>
                <th className="px-4 py-3">Periode PKWT</th>
                <th className="px-4 py-3 text-right">Dokumen</th>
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
                    Belum ada kontrak PKWT diterbitkan.
                  </td>
                </tr>
              ) : (
                filteredPkwt.map((row) => (
                  <tr key={row.id} className="hover:bg-stone-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-[#3B261D]">
                      {row.pkwt_number}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-stone-700">
                      {row.surat_tugas_number || '-'}
                    <div className="mt-1"><BodyCheckStakesBadge candidateId={(row as any).candidate_id || (row as any).candidates?.id} nip={(row as any).candidates?.nip || (row as any).nip} nik={(row as any).candidates?.nik || (row as any).nik} fullName={(row as any).candidates?.full_name || (row as any).full_name} /></div><BodyCheckTableNote candidateId={(row as any).candidate_id || (row as any).candidates?.id} nip={(row as any).candidates?.nip || (row as any).nip} nik={(row as any).candidates?.nik || (row as any).nik} fullName={(row as any).candidates?.full_name || (row as any).full_name} /></td>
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
                            {row.client_sites?.site_name || '-'} (
                            {row.client_sites?.branches?.name ||
                              row.branches?.name ||
                              '-'}
                            )
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-bold text-amber-800">
                            <Building2 className="h-3 w-3" />
                            Kebutuhan Stok Internal Cabang
                          </span>
                          <div className="mt-1 font-medium text-stone-700">
                            {row.branches?.name || '-'}
                            {row.position_title || row.job_orders?.position_title
                              ? ` • ${
                                  row.position_title ||
                                  row.job_orders?.position_title
                                }`
                              : ''}
                          </div>
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-800">
                      {formatTanggalIndonesia(row.start_date)} s/d{' '}
                      {formatTanggalIndonesia(row.end_date)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSendSuratTugasEmail(row)}
                          disabled={sendingEmailId === row.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#B87A68] bg-amber-50/70 px-2.5 py-1.5 text-xs font-semibold text-[#3B261D] transition hover:bg-[#B87A68] hover:text-white disabled:opacity-50"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>{sendingEmailId === row.id ? 'Mengirim...' : 'Kirim Email'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(row)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#3B261D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#523629]"
                        >
                          <Printer className="h-3.5 w-3.5 text-[#E2A97E]" />
                          <span>Pratinjau Cetak</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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

            {/* Kop Surat PT. Bani Ismail Indonesia */}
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
                      {previewDoc.candidates?.nik || previewDoc.candidates?.ktp_number || '-'}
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
                      {previewDoc.client_sites?.site_name
                        ? `${previewDoc.client_sites.site_name} (${
                            previewDoc.client_sites.branches?.name ||
                            previewDoc.branches?.name ||
                            '-'
                          })`
                        : `${previewDoc.branches?.name || '-'}${
                            previewDoc.position_title ||
                            previewDoc.job_orders?.position_title
                              ? ` — ${
                                  previewDoc.position_title ||
                                  previewDoc.job_orders?.position_title
                                }`
                              : ''
                          }`}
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
                <p className="font-bold underline">Manajemen Operasional &amp; HR</p>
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
    </div>
  );
}
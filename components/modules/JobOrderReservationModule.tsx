'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  Globe,
  Layers,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';

interface ProvinceOption {
  id: string;
  name: string;
}

interface BranchOption {
  id: string;
  code?: string | null;
  name: string;
  province_id?: string | null;
}

interface ClientUserOption {
  id: string;
  user_code: string;
  user_name: string;
  province_id?: string | null;
  branch_id?: string | null;
  provinces?: { name?: string } | null;
}

interface ClientSiteOption {
  id: string;
  client_user_id: string;
  province_id?: string | null;
  branch_id?: string | null;
  site_name: string;
}

interface PositionOption {
  id: string;
  code?: string | null;
  title: string;
  category?: string | null;
}

interface CandidateOption {
  id: string;
  nip?: string | null;
  candidate_code?: string | null;
  full_name: string;
  branch_id?: string | null;
  samapta_score?: number | null;
  status?: string | null;
  readiness_status?: string | null;
  hasKta?: boolean;
}

interface JobOrderRecord {
  id: string;
  job_order_code: string;
  position_id?: string | null;
  position_title: string;
  quota_needed: number;
  fulfilled_count?: number | null;
  status: string;
  vacancy_id?: string | null;
  vacancy_code?: string | null;
  salary_range?: string | null;
  province_id?: string | null;
  branch_id?: string | null;
  client_user_id?: string | null;
  client_site_id?: string | null;
  provinces?: { name?: string } | null;
  branches?: { name?: string } | null;
  positions?: { title?: string } | null;
  client_users?: { user_code?: string; user_name?: string } | null;
  client_sites?: { site_name?: string } | null;
}

interface JobVacancyRecord {
  id: string;
  code: string;
  vacancy_code?: string | null;
  title: string;
  quota: number;
  status: string;
  salary_range?: string | null;
  site_name?: string | null;
  job_order_id?: string | null;
  client_user_id?: string | null;
  client_site_id?: string | null;
  province_id?: string | null;
  branch_id?: string | null;
  position_id?: string | null;
  created_at?: string;
}

interface ReservationRecord {
  id: string;
  job_order_id: string;
  candidate_id: string;
  status: string;
  notes?: string | null;
  created_at: string;
  job_orders?: {
    job_order_code?: string;
    position_title?: string;
    client_users?: { user_code?: string; user_name?: string } | null;
    client_sites?: { site_name?: string } | null;
  } | null;
  candidates?: {
    nip?: string | null;
    candidate_code?: string | null;
    full_name?: string;
  } | null;
}

interface JobOrderReservationModuleProps {
  focusedUserId?: string | null;
  onNavigateToModule?: (tabKey: string, recordId?: string) => void;
}

export default function JobOrderReservationModule({
  focusedUserId = null,
  onNavigateToModule,
}: JobOrderReservationModuleProps) {
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<'job_orders' | 'reservations'>('job_orders');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Master Options
  const [provinces, setProvinces] = useState<ProvinceOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [clientUsers, setClientUsers] = useState<ClientUserOption[]>([]);
  const [clientSites, setClientSites] = useState<ClientSiteOption[]>([]);
  const [positions, setPositions] = useState<PositionOption[]>([]);
  const [candidates, setCandidates] = useState<CandidateOption[]>([]);
  const [applicantCodesList, setApplicantCodesList] = useState<{ key: string; codes: string[] }[]>([]);

  // Records
  const [jobOrders, setJobOrders] = useState<JobOrderRecord[]>([]);
  const [vacancies, setVacancies] = useState<JobVacancyRecord[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);

  // Form Terpadu
  const [editingJobOrderId, setEditingJobOrderId] = useState<string | null>(null);
  const [editingVacancyId, setEditingVacancyId] = useState<string | null>(null);
  const [isInternalBuffer, setIsInternalBuffer] = useState<boolean>(false);
  const [clientUserId, setClientUserId] = useState<string>(focusedUserId || '');
  const [provinceId, setProvinceId] = useState<string>('');
  const [branchId, setBranchId] = useState<string>('');
  const [manualSiteName, setManualSiteName] = useState<string>('');
  const [positionId, setPositionId] = useState<string>('');
  const [positionTitle, setPositionTitle] = useState<string>('');
  const [quotaNeeded, setQuotaNeeded] = useState<number>(1);
  const [salaryRange, setSalaryRange] = useState<string>('Rp 4.800.000 - Rp 5.500.000');
  const [jobOrderCode, setJobOrderCode] = useState<string>('');
  const [vacancyCode, setVacancyCode] = useState<string>('');
  const [jobOrderStatus, setJobOrderStatus] = useState<string>('OPEN');
  const [publishVacancyNow, setPublishVacancyNow] = useState<boolean>(true);

  // Filter Pencarian & Skema
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [schemeFilter, setSchemeFilter] = useState<'ALL' | 'CLIENT' | 'INTERNAL'>('ALL');

  // Form Reservation
  const [editingReservationId, setEditingReservationId] = useState<string | null>(null);
  const [selectedJobOrderId, setSelectedJobOrderId] = useState<string>('');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const [reservationStatus, setReservationStatus] = useState<string>('RESERVED');
  const [reservationNotes, setReservationNotes] = useState<string>('');

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [
        provRes,
        branchRes,
        clientUserRes,
        clientSiteRes,
        posRes,
        candRes,
        candAppRes,
        ktaRes,
        joRes,
        vacRes,
        resvRes,
      ] = await Promise.all([
        supabase.from('provinces').select('id, name').order('name', { ascending: true }),
        supabase.from('branches').select('id, code, name, province_id').order('name', { ascending: true }),
        supabase
          .from('client_users')
          .select('id, user_code, user_name, province_id, branch_id, provinces(name)')
          .order('user_code', { ascending: true }),
        supabase
          .from('client_sites')
          .select('id, client_user_id, province_id, branch_id, site_name')
          .order('site_name', { ascending: true }),
        supabase.from('positions').select('id, code, title, category').order('title', { ascending: true }),
        supabase
          .from('candidates')
          .select('id, nip, candidate_code, full_name, email, nik, branch_id, samapta_score, status, readiness_status, vacancy_code')
          .order('full_name', { ascending: true }),
        supabase
          .from('candidate_applications')
          .select('id, candidate_id, applicant_email, applicant_nik, vacancy_code'),
        supabase.from('satpam_kta_records').select('candidate_id, status'),
        supabase
          .from('job_orders')
          .select(
            `
            id,
            job_order_code,
            position_id,
            position_title,
            quota_needed,
            fulfilled_count,
            status,
            vacancy_id,
            vacancy_code,
            salary_range,
            province_id,
            branch_id,
            client_user_id,
            client_site_id,
            provinces ( name ),
            branches ( name ),
            positions ( title ),
            client_users ( user_code, user_name ),
            client_sites!client_site_id( site_name )
          `
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('job_vacancies')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('job_order_reservations')
          .select(
            `
            id,
            job_order_id,
            candidate_id,
            status,
            notes,
            created_at,
            job_orders (
              job_order_code,
              position_title,
              client_users ( user_code, user_name ),
              client_sites!client_site_id( site_name )
            ),
            candidates (
              nip,
              candidate_code,
              full_name
            )
          `
          )
          .order('created_at', { ascending: false }),
      ]);

      const provList = (provRes.data || []) as ProvinceOption[];
      const brList = (branchRes.data || []) as BranchOption[];
      const cuList = (clientUserRes.data || []) as unknown as ClientUserOption[];

      setProvinces(provList);
      setBranches(brList);
      setClientUsers(cuList);
      if (clientSiteRes.data) setClientSites(clientSiteRes.data as ClientSiteOption[]);
      if (posRes.data) setPositions(posRes.data as PositionOption[]);

      const ktaCandidateIds = new Set<string>(
        ((ktaRes.data || []) as any[])
          .filter((k) => String(k.status || '').toUpperCase() !== 'EXPIRED')
          .map((k) => String(k.candidate_id))
      );

      // Kumpulkan pemetaan pelamar masuk per kode lowongan agar sinkron 100% dengan Screening Pelamar
      const appMap = new Map<string, Set<string>>();
      const addApplicantCode = (uniquePersonKey: string, rawCode: any) => {
        if (!uniquePersonKey || !rawCode) return;
        if (!appMap.has(uniquePersonKey)) appMap.set(uniquePersonKey, new Set<string>());
        String(rawCode)
          .split(/[,;|]+/)
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
          .forEach((c) => appMap.get(uniquePersonKey)!.add(c));
      };

      ((candRes.data || []) as any[]).forEach((c) => {
        const pKey = String(c.id || c.nik || c.email || c.full_name || '').trim().toLowerCase();
        addApplicantCode(pKey, c.vacancy_code);
      });
      ((candAppRes.data || []) as any[]).forEach((a) => {
        const pKey = String(a.candidate_id || a.applicant_nik || a.applicant_email || a.id || '').trim().toLowerCase();
        addApplicantCode(pKey, a.vacancy_code);
      });

      const normalizedApplicants: { key: string; codes: string[] }[] = [];
      appMap.forEach((setVal, key) => {
        normalizedApplicants.push({ key, codes: Array.from(setVal) });
      });
      setApplicantCodesList(normalizedApplicants);

      if (candRes.data) {
        const enrichedCands = (candRes.data as CandidateOption[]).map((c) => ({
          ...c,
          hasKta: ktaCandidateIds.has(String(c.id)),
        }));
        setCandidates(enrichedCands);
      }

      if (!joRes.error && joRes.data) {
        setJobOrders(joRes.data as unknown as JobOrderRecord[]);
      } else if (joRes.error) {
        const fbJo = await supabase.from('job_orders').select('*').order('created_at', { ascending: false });
        if (fbJo.data) setJobOrders(fbJo.data as unknown as JobOrderRecord[]);
      }

      if (!vacRes.error && vacRes.data) {
        setVacancies(vacRes.data as unknown as JobVacancyRecord[]);
      }

      if (!resvRes.error && resvRes.data) {
        setReservations(resvRes.data as unknown as ReservationRecord[]);
      }

      if (focusedUserId) {
        const targetUser = cuList.find((u) => u.id === focusedUserId);
        if (targetUser) {
          setIsInternalBuffer(false);
          setClientUserId(targetUser.id);
          if (targetUser.province_id) setProvinceId(targetUser.province_id);
          if (targetUser.branch_id) setBranchId(targetUser.branch_id);
        }
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : `Gagal memuat data terpadu: ${(err as any)?.message || JSON.stringify(err)}`;
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  }, [supabase, focusedUserId]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const selectedUserObj = clientUsers.find((u) => u.id === clientUserId) || null;
  const userExistingSites = clientSites.filter((s) => s.client_user_id === clientUserId);

  const handleToggleInternalBuffer = (checked: boolean) => {
    setIsInternalBuffer(checked);
    setClientUserId('');
    setManualSiteName('');
    if (checked && positionId) {
      const foundPos = positions.find((p) => p.id === positionId);
      if (foundPos) setPositionTitle(foundPos.title);
    }
  };

  const handleSelectClientUser = (uid: string) => {
    setClientUserId(uid);
    const foundUser = clientUsers.find((u) => u.id === uid);
    if (foundUser) {
      if (foundUser.province_id) {
        setProvinceId(foundUser.province_id);
      } else {
        const firstSiteWithProv = clientSites.find(
          (s) => s.client_user_id === uid && s.province_id
        );
        setProvinceId(firstSiteWithProv?.province_id || '');
      }

      if (foundUser.branch_id) {
        setBranchId(foundUser.branch_id);
      } else {
        const firstSiteWithBranch = clientSites.find(
          (s) => s.client_user_id === uid && s.branch_id
        );
        setBranchId(firstSiteWithBranch?.branch_id || '');
      }
    } else {
      setProvinceId('');
      setBranchId('');
    }
    setManualSiteName('');
  };

  const handleSelectPosition = (pid: string) => {
    setPositionId(pid);
    const foundPos = positions.find((p) => p.id === pid);
    if (foundPos) {
      setPositionTitle(foundPos.title);
    }
  };

  const filteredBranches = provinceId
    ? branches.filter((b) => !b.province_id || b.province_id === provinceId)
    : branches;

  const generateNextJoCode = () => {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `JO-${year}-${rand}`;
  };

  const generateNextVacCode = () => {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `VAC-${year}-${rand}`;
  };

  const resetJobOrderForm = () => {
    setEditingJobOrderId(null);
    setEditingVacancyId(null);
    setIsInternalBuffer(false);
    setClientUserId('');
    setProvinceId('');
    setBranchId('');
    setManualSiteName('');
    setPositionId('');
    setPositionTitle('');
    setQuotaNeeded(1);
    setSalaryRange('Rp 4.800.000 - Rp 5.500.000');
    setJobOrderCode('');
    setVacancyCode('');
    setJobOrderStatus('OPEN');
    setPublishVacancyNow(true);
  };

  const resetReservationForm = () => {
    setEditingReservationId(null);
    setSelectedJobOrderId('');
    setSelectedCandidateId('');
    setReservationStatus('RESERVED');
    setReservationNotes('');
  };

  const handleSaveUnifiedJobOrderAndVacancy = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (isInternalBuffer) {
      if (!positionId) {
        setErrorMsg('Pilih Master Posisi / Jabatan untuk Kebutuhan Stok Internal Cabang.');
        return;
      }
      if (!provinceId || !branchId) {
        setErrorMsg('Pilih Area (Provinsi) dan Cabang Operasional untuk Kebutuhan Stok Internal Cabang.');
        return;
      }
    } else {
      if (!clientUserId) {
        setErrorMsg('Pilih Nama User dari Master Database User, atau aktifkan "Kebutuhan Stok Internal Cabang".');
        return;
      }
      if (!provinceId || !branchId) {
        setErrorMsg('Area User (Provinsi) dan Cabang Operasional wajib ditentukan.');
        return;
      }
      if (!manualSiteName.trim()) {
        setErrorMsg('Nama Site / Lokasi Penempatan wajib diisi.');
        return;
      }
      if (!positionTitle.trim() && !positionId) {
        setErrorMsg('Master Posisi / Judul Lowongan wajib diisi.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const selectedBranchObj = branches.find((b) => b.id === branchId);
      const selectedPosObj = positions.find((p) => p.id === positionId);
      const resolvedPositionId = positionId || positions[0]?.id || null;
      const cleanTitle = isInternalBuffer
        ? selectedPosObj?.title || positionTitle.trim()
        : positionTitle.trim() || selectedPosObj?.title || 'Personel Operasional';
      const cleanSiteName = isInternalBuffer ? null : manualSiteName.trim();

      const finalJoCode = jobOrderCode.trim() || generateNextJoCode();
      const finalVacCode = vacancyCode.trim() || generateNextVacCode();

      let resolvedSiteId: string | null = null;

      if (!isInternalBuffer && clientUserId && cleanSiteName) {
        if (selectedUserObj && !selectedUserObj.province_id) {
          await supabase
            .from('client_users')
            .update({ province_id: provinceId, branch_id: branchId })
            .eq('id', clientUserId);
        }

        const existingSite = clientSites.find(
          (s) =>
            s.client_user_id === clientUserId &&
            s.site_name.trim().toLowerCase() === cleanSiteName.toLowerCase()
        );

        if (existingSite) {
          resolvedSiteId = existingSite.id;
        } else {
          const { data: createdSite, error: siteErr } = await supabase
            .from('client_sites')
            .insert({
              client_user_id: clientUserId,
              province_id: provinceId,
              branch_id: branchId,
              site_name: cleanSiteName,
            })
            .select('id')
            .single();

          if (siteErr) throw siteErr;
          resolvedSiteId = createdSite?.id || null;
        }
      }

      const joPayload = {
        job_order_code: finalJoCode,
        position_id: resolvedPositionId,
        position_title: cleanTitle,
        quota_needed: Number(quotaNeeded) || 1,
        status: jobOrderStatus,
        province_id: provinceId,
        branch_id: branchId,
        client_user_id: isInternalBuffer ? null : clientUserId,
        client_site_id: isInternalBuffer ? null : resolvedSiteId,
        vacancy_code: publishVacancyNow ? finalVacCode : null,
        salary_range: salaryRange.trim() || null,
      };

      let savedJoId = editingJobOrderId;

      if (editingJobOrderId) {
        const { error: joUpdErr } = await supabase
          .from('job_orders')
          .update(joPayload)
          .eq('id', editingJobOrderId);
        if (joUpdErr) throw joUpdErr;
      } else {
        const { data: createdJo, error: joInsErr } = await supabase
          .from('job_orders')
          .insert(joPayload)
          .select('id')
          .single();
        if (joInsErr) throw joInsErr;
        savedJoId = createdJo?.id || null;
      }

      if (publishVacancyNow && resolvedPositionId) {
        const vacStatus =
          jobOrderStatus === 'CLOSED' || jobOrderStatus === 'FULFILLED' ? 'CLOSED' : 'OPEN';

        const vacPayload = {
          code: finalVacCode,
          vacancy_code: finalVacCode,
          title: cleanTitle,
          branch_id: branchId,
          province_id: provinceId,
          position_id: resolvedPositionId,
          quota: Number(quotaNeeded) || 1,
          salary_range: salaryRange.trim() || 'Rp 4.800.000 - Rp 5.500.000',
          status: vacStatus,
          job_order_id: savedJoId,
          client_user_id: isInternalBuffer ? null : clientUserId,
          client_site_id: isInternalBuffer ? null : resolvedSiteId,
          site_name: cleanSiteName,
        };

        const linkedVac =
          (editingVacancyId && vacancies.find((v) => v.id === editingVacancyId)) ||
          (savedJoId && vacancies.find((v) => v.job_order_id === savedJoId));

        if (linkedVac) {
          const { error: vacUpdErr } = await supabase
            .from('job_vacancies')
            .update(vacPayload)
            .eq('id', linkedVac.id);
          if (vacUpdErr) throw vacUpdErr;
        } else {
          const { data: createdVac, error: vacInsErr } = await supabase
            .from('job_vacancies')
            .insert(vacPayload)
            .select('id')
            .single();
          if (vacInsErr) throw vacInsErr;

          if (savedJoId && createdVac?.id) {
            await supabase
              .from('job_orders')
              .update({ vacancy_id: createdVac.id, vacancy_code: finalVacCode })
              .eq('id', savedJoId);
          }
        }
      }

      const targetLabel = isInternalBuffer
        ? `Stok Internal ${selectedBranchObj?.name || 'Cabang'} (${cleanTitle})`
        : `${selectedUserObj?.user_name} — Site ${cleanSiteName}`;

      setSuccessMsg(
        publishVacancyNow
          ? `Job Order (${finalJoCode}) & Lowongan Kerja (${finalVacCode}) untuk ${targetLabel} berhasil diterbitkan dan tersinkron otomatis ke Screening Pelamar & Portal Pelamar!`
          : `Job Order (${finalJoCode}) untuk ${targetLabel} berhasil disimpan.`
      );

      resetJobOrderForm();
      await fetchAllData();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : `Gagal menyimpan Job Order & Lowongan: ${(err as any)?.message || JSON.stringify(err)}`;
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditJobOrder = (jo: JobOrderRecord) => {
    const internalMode = !jo.client_user_id;
    const linkedVac = vacancies.find(
      (v) => v.job_order_id === jo.id || (jo.vacancy_code && v.code === jo.vacancy_code)
    );

    setEditingJobOrderId(jo.id);
    setEditingVacancyId(linkedVac?.id || null);
    setIsInternalBuffer(internalMode);
    setClientUserId(jo.client_user_id || '');
    setProvinceId(jo.province_id || linkedVac?.province_id || '');
    setBranchId(jo.branch_id || linkedVac?.branch_id || '');
    setManualSiteName(internalMode ? '' : jo.client_sites?.site_name || linkedVac?.site_name || '');
    setPositionId(jo.position_id || linkedVac?.position_id || '');
    setPositionTitle(jo.position_title || linkedVac?.title || '');
    setQuotaNeeded(jo.quota_needed || linkedVac?.quota || 1);
    setSalaryRange(jo.salary_range || linkedVac?.salary_range || 'Rp 4.800.000 - Rp 5.500.000');
    setJobOrderCode(jo.job_order_code || '');
    setVacancyCode(jo.vacancy_code || linkedVac?.code || '');
    setJobOrderStatus(jo.status || 'OPEN');
    setPublishVacancyNow(Boolean(linkedVac || jo.vacancy_code));
    setActiveTab('job_orders');
  };

  const handleToggleVacancyStatusFromJo = async (jo: JobOrderRecord) => {
    const linkedVac = vacancies.find(
      (v) => v.job_order_id === jo.id || (jo.vacancy_code && v.code === jo.vacancy_code)
    );
    if (!linkedVac) return;

    const nextVacStatus = linkedVac.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    const nextJoStatus = nextVacStatus === 'CLOSED' ? 'CLOSED' : 'OPEN';

    await Promise.all([
      supabase.from('job_vacancies').update({ status: nextVacStatus }).eq('id', linkedVac.id),
      supabase.from('job_orders').update({ status: nextJoStatus }).eq('id', jo.id),
    ]);

    setSuccessMsg(
      `Status Lowongan ${linkedVac.code} & Job Order ${jo.job_order_code} diperbarui menjadi ${nextVacStatus}.`
    );
    await fetchAllData();
  };

  const handleDeleteJobOrder = async (id: string) => {
    if (!window.confirm('Hapus Job Order ini beserta lowongan yang tertaut?')) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await supabase.from('job_vacancies').delete().eq('job_order_id', id);
      const { error } = await supabase.from('job_orders').delete().eq('id', id);
      if (error) throw error;
      setSuccessMsg('Job Order & lowongan tertaut berhasil dihapus.');
      await fetchAllData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus Job Order.';
      setErrorMsg(message);
    }
  };

  const handleSaveReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJobOrderId || !selectedCandidateId) {
      setErrorMsg('Pilih Job Order dan Kandidat terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payload = {
        job_order_id: selectedJobOrderId,
        candidate_id: selectedCandidateId,
        status: reservationStatus,
        notes: reservationNotes.trim() || null,
      };

      if (editingReservationId) {
        const { error } = await supabase
          .from('job_order_reservations')
          .update(payload)
          .eq('id', editingReservationId);
        if (error) throw error;
        setSuccessMsg('Data Reservasi Kandidat berhasil diperbarui.');
      } else {
        const { error } = await supabase.from('job_order_reservations').insert(payload);
        if (error) throw error;

        if (['RESERVED', 'INTERVIEW_CLIENT', 'APPROVED'].includes(reservationStatus)) {
          await supabase
            .from('candidates')
            .update({ readiness_status: 'RESERVED' })
            .eq('id', selectedCandidateId);
        }

        setSuccessMsg(
          'Kandidat berhasil direservasi ke Job Order dan kuota terpenuhi otomatis ter-update!'
        );
      }

      resetReservationForm();
      await fetchAllData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan Reservasi Kandidat.';
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditReservation = (resv: ReservationRecord) => {
    setEditingReservationId(resv.id);
    setSelectedJobOrderId(resv.job_order_id);
    setSelectedCandidateId(resv.candidate_id);
    setReservationStatus(resv.status || 'RESERVED');
    setReservationNotes(resv.notes || '');
    setActiveTab('reservations');
  };

  const handleDeleteReservation = async (resv: ReservationRecord) => {
    if (!window.confirm('Batalkan dan hapus reservasi kandidat ini?')) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const { error } = await supabase
        .from('job_order_reservations')
        .delete()
        .eq('id', resv.id);
      if (error) throw error;

      await supabase
        .from('candidates')
        .update({ readiness_status: 'READY' })
        .eq('id', resv.candidate_id);

      setSuccessMsg('Reservasi kandidat dibatalkan dan kandidat kembali berstatus READY di Talent Pool.');
      await fetchAllData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus reservasi.';
      setErrorMsg(message);
    }
  };

  const getApplicantCountForVacancyCode = (vCodeRaw?: string | null): number => {
    const target = String(vCodeRaw || '').trim().toUpperCase();
    if (!target) return 0;
    return applicantCodesList.filter((item) => item.codes.includes(target)).length;
  };

  const activeSelectedJo = jobOrders.find((j) => j.id === selectedJobOrderId) || null;
  const prioritizedCandidates = [...candidates].sort((a, b) => {
    const aBranchMatch = activeSelectedJo?.branch_id && a.branch_id === activeSelectedJo.branch_id ? 1 : 0;
    const bBranchMatch = activeSelectedJo?.branch_id && b.branch_id === activeSelectedJo.branch_id ? 1 : 0;
    if (aBranchMatch !== bBranchMatch) return bBranchMatch - aBranchMatch;
    if ((a.hasKta ? 1 : 0) !== (b.hasKta ? 1 : 0)) return (b.hasKta ? 1 : 0) - (a.hasKta ? 1 : 0);
    return Number(b.samapta_score || 0) - Number(a.samapta_score || 0);
  });

  const filteredJobOrders = jobOrders.filter((jo) => {
    const isInternal = !jo.client_user_id;
    if (schemeFilter === 'CLIENT' && isInternal) return false;
    if (schemeFilter === 'INTERNAL' && !isInternal) return false;

    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (jo.job_order_code || '').toLowerCase().includes(q) ||
      (jo.vacancy_code || '').toLowerCase().includes(q) ||
      (jo.position_title || '').toLowerCase().includes(q) ||
      (jo.positions?.title || '').toLowerCase().includes(q) ||
      (jo.client_users?.user_code || '').toLowerCase().includes(q) ||
      (jo.client_users?.user_name || '').toLowerCase().includes(q) ||
      (jo.client_sites?.site_name || '').toLowerCase().includes(q) ||
      (jo.provinces?.name || '').toLowerCase().includes(q) ||
      (jo.branches?.name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & Navigasi Sub-Modul Terpadu (Tanpa Tabel Duplikat) */}
      <div className="flex flex-col gap-4 rounded-2xl border border-amber-200/70 bg-amber-50/60 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-[#3B261D]">
            Job Order, Reservasi &amp; Lowongan Kerja (Terpadu)
          </h2>
          <p className="text-xs text-stone-600">
            Satu sumber data terpadu untuk <strong>Kebutuhan Klien (Database User)</strong> dan <strong>Kebutuhan Stok Internal Cabang</strong> yang tersinkron langsung ke <strong>Screening Pelamar</strong> &amp; <strong>Portal Pelamar</strong>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('job_orders')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'job_orders'
                ? 'bg-[#3B261D] text-[#E2A97E] shadow-sm'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-amber-50'
            }`}
          >
            <Briefcase className="h-4 w-4" />
            Job Order &amp; Lowongan ({jobOrders.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reservations')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'reservations'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-amber-50'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Reservasi Talent Pool ({reservations.length})
          </button>

          {onNavigateToModule && (
            <button
              type="button"
              onClick={() => onNavigateToModule('screening')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              Monitoring Screening Pelamar
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Alert Messages */}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {activeTab === 'job_orders' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveUnifiedJobOrderAndVacancy}
            className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#3B261D]">
                  {editingJobOrderId
                    ? 'Edit Job Order & Lowongan Kerja'
                    : 'Buat Job Order & Terbitkan Lowongan Kerja'}
                </h3>
                <p className="text-xs text-stone-500">
                  {isInternalBuffer
                    ? 'Mode Stok Internal Cabang: hanya mengikat pada Master Posisi / Jabatan, Area (Provinsi), dan Cabang Operasional.'
                    : 'Mode Kebutuhan Klien: pilih Nama User (Database User), lalu tentukan Site Penempatan & Posisi.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">
                  <input
                    type="checkbox"
                    checked={isInternalBuffer}
                    onChange={(e) => handleToggleInternalBuffer(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <Layers className="h-3.5 w-3.5 text-amber-700" />
                  <span>Kebutuhan Stok Internal Cabang</span>
                </label>

                {onNavigateToModule && !isInternalBuffer && (
                  <button
                    type="button"
                    onClick={() => onNavigateToModule('client-users')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#B87A68]/40 bg-[#FDF8F3] px-3 py-1.5 text-xs font-bold text-[#3B261D] hover:bg-[#FAF0E6]"
                  >
                    <Building2 className="h-3.5 w-3.5 text-[#B87A68]" />
                    Master User
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}

                {editingJobOrderId && (
                  <button
                    type="button"
                    onClick={resetJobOrderForm}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-bold text-stone-600 hover:bg-stone-100"
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </div>

            {isInternalBuffer ? (
              /* MODE 1: KEBUTUHAN STOK INTERNAL CABANG (Hanya 3 Pengikat Utama: Master Posisi, Area Provinsi, Cabang Operasional) */
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-amber-300/70 bg-amber-50/40 p-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
                    1. Master Posisi / Jabatan *
                  </label>
                  <select
                    required
                    value={positionId}
                    onChange={(e) => handleSelectPosition(e.target.value)}
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900 focus:border-[#3B261D] focus:outline-none"
                  >
                    <option value="">-- Pilih Master Posisi / Jabatan --</option>
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
                    2. Area (Provinsi) *
                  </label>
                  <select
                    required
                    value={provinceId}
                    onChange={(e) => {
                      setProvinceId(e.target.value);
                      setBranchId('');
                    }}
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900 focus:border-[#3B261D] focus:outline-none"
                  >
                    <option value="">-- Pilih Area (Provinsi) --</option>
                    {provinces.map((prov) => (
                      <option key={prov.id} value={prov.id}>
                        {prov.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
                    3. Cabang Operasional *
                  </label>
                  <select
                    required
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900 focus:border-[#3B261D] focus:outline-none"
                  >
                    <option value="">-- Pilih Cabang Operasional --</option>
                    {filteredBranches.map((br) => (
                      <option key={br.id} value={br.id}>
                        {br.code ? `[${br.code}] ${br.name}` : br.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              /* MODE 2: KEBUTUHAN KLIEN / USER (Master Database User + Site + Posisi) */
              <>
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#B87A68]/25 bg-[#FDF8F3] p-4 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <label className="mb-1 block text-xs font-extrabold text-[#3B261D]">
                      1. Pilih Nama User (Master Database User) *
                    </label>
                    <select
                      required
                      value={clientUserId}
                      onChange={(e) => handleSelectClientUser(e.target.value)}
                      className="w-full rounded-xl border border-[#B87A68]/50 bg-white px-3 py-2 text-sm font-semibold text-stone-900 focus:border-[#3B261D] focus:outline-none"
                    >
                      <option value="">-- Wajib Pilih Nama User --</option>
                      {clientUsers.map((cu) => (
                        <option key={cu.id} value={cu.id}>
                          {cu.user_name} ({cu.user_code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Kode User
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedUserObj?.user_code || '-'}
                      className="w-full rounded-xl border border-stone-200 bg-stone-100 px-3 py-2 font-mono text-sm font-extrabold text-[#3B261D]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Area User (Provinsi) *
                    </label>
                    <select
                      required
                      value={provinceId}
                      onChange={(e) => {
                        setProvinceId(e.target.value);
                        setBranchId('');
                      }}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-amber-500 focus:outline-none"
                    >
                      <option value="">-- Area User --</option>
                      {provinces.map((prov) => (
                        <option key={prov.id} value={prov.id}>
                          {prov.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Cabang Operasional *
                    </label>
                    <select
                      required
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-amber-500 focus:outline-none"
                    >
                      <option value="">-- Pilih Cabang --</option>
                      {filteredBranches.map((br) => (
                        <option key={br.id} value={br.id}>
                          {br.code ? `[${br.code}] ${br.name}` : br.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-xs font-extrabold text-stone-700">
                      2. Site / Lokasi Penempatan (Input Manual / Pilih Terdaftar) *
                    </label>
                    <input
                      type="text"
                      list="user-sites-datalist"
                      required
                      disabled={!clientUserId}
                      value={manualSiteName}
                      onChange={(e) => setManualSiteName(e.target.value)}
                      placeholder={
                        clientUserId
                          ? 'Ketik nama Site penempatan (otomatis tersimpan ke Database User)...'
                          : 'Pilih Nama User terlebih dahulu'
                      }
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 disabled:bg-stone-100"
                    />
                    <datalist id="user-sites-datalist">
                      {userExistingSites.map((s) => (
                        <option key={s.id} value={s.site_name} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Master Posisi / Jabatan *
                    </label>
                    <select
                      required
                      value={positionId}
                      onChange={(e) => handleSelectPosition(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                    >
                      <option value="">-- Pilih Posisi --</option>
                      {positions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Judul Lowongan / Kebutuhan *
                    </label>
                    <input
                      type="text"
                      required
                      value={positionTitle}
                      onChange={(e) => setPositionTitle(e.target.value)}
                      placeholder="Contoh: Satpam Gada Pratama"
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Parameter Kuota, Gaji, Kode & Status (Berlaku untuk Kedua Skema) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Kebutuhan Kuota (Personel) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quotaNeeded}
                  onChange={(e) => setQuotaNeeded(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Rentang Gaji / Paket
                </label>
                <input
                  type="text"
                  value={salaryRange}
                  onChange={(e) => setSalaryRange(e.target.value)}
                  placeholder="Rp 4.800.000 - Rp 5.500.000"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Kode Job Order (Auto jika kosong)
                </label>
                <input
                  type="text"
                  value={jobOrderCode}
                  onChange={(e) => setJobOrderCode(e.target.value.toUpperCase())}
                  placeholder="Auto: JO-2026-XXXX"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm uppercase text-stone-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Status
                </label>
                <select
                  value={jobOrderStatus}
                  onChange={(e) => setJobOrderStatus(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="FULFILLED">FULFILLED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-bold text-emerald-900">
                <input
                  type="checkbox"
                  checked={publishVacancyNow}
                  onChange={(e) => setPublishVacancyNow(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
                <Globe className="h-4 w-4 text-emerald-600" />
                <span>
                  Terbitkan langsung ke Screening Pelamar &amp; Halaman Portal Pelamar
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || (!isInternalBuffer && !clientUserId)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#3B261D] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#523629] disabled:opacity-50"
              >
                <Plus className="h-4 w-4 text-[#E2A97E]" />
                {submitting
                  ? 'Memproses Integrasi...'
                  : editingJobOrderId
                  ? 'Simpan Perubahan Terpadu'
                  : publishVacancyNow
                  ? 'Simpan JO & Terbitkan Lowongan'
                  : 'Simpan Job Order'}
              </button>
            </div>
          </form>

          {/* Satu Tabel Terpadu: Daftar Job Order & Lowongan Kerja (Sinkron 100% dengan Screening Pelamar) */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4">
              <div>
                <h3 className="text-sm font-extrabold text-[#3B261D]">
                  Daftar Job Order &amp; Lowongan Kerja Terpadu ({filteredJobOrders.length})
                </h3>
                <p className="text-xs text-stone-500">
                  Data di bawah ini tersinkron 1-banding-1 dengan <strong>Panel Monitoring Lowongan</strong> di modul <strong>Screening Pelamar</strong>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={schemeFilter}
                  onChange={(e) => setSchemeFilter(e.target.value as 'ALL' | 'CLIENT' | 'INTERNAL')}
                  className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800"
                >
                  <option value="ALL">Semua Skema ({jobOrders.length})</option>
                  <option value="CLIENT">Kebutuhan Klien / User</option>
                  <option value="INTERNAL">Kebutuhan Stok Internal Cabang</option>
                </select>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari Kode JO / VAC / Posisi / Cabang..."
                    className="w-64 rounded-xl border border-stone-300 py-1.5 pl-9 pr-3 text-xs text-stone-900"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-200 text-sm">
                <thead className="bg-[#3B261D] text-left text-xs font-semibold uppercase text-stone-100">
                  <tr>
                    <th className="px-4 py-3">Kode JO &amp; Lowongan</th>
                    <th className="px-4 py-3">Skema Kebutuhan / User</th>
                    <th className="px-4 py-3">Master Posisi / Jabatan</th>
                    <th className="px-4 py-3">Area (Provinsi) &amp; Cabang</th>
                    <th className="px-4 py-3">Kuota &amp; Pelamar Masuk</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                        Memuat data terpadu...
                      </td>
                    </tr>
                  ) : filteredJobOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                        Belum ada data Job Order / Lowongan Kerja.
                      </td>
                    </tr>
                  ) : (
                    filteredJobOrders.map((jo) => {
                      const linkedVac = vacancies.find(
                        (v) => v.job_order_id === jo.id || (jo.vacancy_code && v.code === jo.vacancy_code)
                      );
                      const vCode = String(linkedVac?.code || jo.vacancy_code || '').trim().toUpperCase();
                      const quotaNum = Math.max(1, Number(jo.quota_needed || linkedVac?.quota || 1));
                      const applicantsMatched = getApplicantCountForVacancyCode(vCode);
                      const reservedForJo = reservations.filter(
                        (r) =>
                          r.job_order_id === jo.id &&
                          ['RESERVED', 'INTERVIEW_CLIENT', 'APPROVED'].includes(r.status)
                      ).length;
                      const fulfilled = Math.max(Number(jo.fulfilled_count || 0), reservedForJo);
                      const pct = Math.round((applicantsMatched / quotaNum) * 100);
                      const barPct = Math.min(100, Math.max(0, pct));
                      const portalStatus = linkedVac?.status || (jo.status === 'CLOSED' ? 'CLOSED' : 'OPEN');

                      return (
                        <tr key={jo.id} className="hover:bg-amber-50/40">
                          <td className="px-4 py-3">
                            <div className="font-mono text-xs font-extrabold text-[#3B261D]">
                              {jo.job_order_code || '-'}
                            </div>
                            {vCode ? (
                              <span className="mt-1 inline-block rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                                {vCode}
                              </span>
                            ) : (
                              <span className="text-[11px] text-stone-400">Draft Internal</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-stone-600">
                            {jo.client_users?.user_name ? (
                              <>
                                <div className="font-bold text-stone-900">
                                  {jo.client_users.user_code ? `[${jo.client_users.user_code}] ` : ''}
                                  {jo.client_users.user_name}
                                </div>
                                <div className="text-xs font-medium text-[#B87A68]">
                                  Site: {jo.client_sites?.site_name || '-'}
                                </div>
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                                Kebutuhan Stok Internal Cabang
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-stone-900">
                              {jo.position_title || jo.positions?.title || '-'}
                            </div>
                            {jo.positions?.title && jo.positions.title !== jo.position_title && (
                              <div className="text-xs text-stone-500">{jo.positions.title}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-stone-600">
                            <div className="font-semibold text-stone-800">{jo.branches?.name || '-'}</div>
                            <div className="text-xs text-stone-500">
                              {jo.provinces?.name || '-'}
                            </div>
                          </td>
                          <td className="min-w-[165px] px-4 py-3">
                            <div className="space-y-1">
                              <div className="flex items-baseline justify-between text-xs">
                                <span className="font-bold text-stone-900">
                                  Kuota: {quotaNum}
                                </span>
                                <span className="font-bold text-emerald-700">{pct}%</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                                <div
                                  className="h-full rounded-full bg-emerald-600 transition-all"
                                  style={{ width: `${barPct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-slate-600">
                                <span>{applicantsMatched} / {quotaNum} Pelamar</span>
                                <span>•</span>
                                <span>{fulfilled} Reservasi</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  portalStatus === 'OPEN'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-stone-200 text-stone-700'
                                }`}
                              >
                                {portalStatus}
                              </span>
                              {linkedVac && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleVacancyStatusFromJo(jo)}
                                  className="text-[11px] font-semibold text-blue-600 hover:underline"
                                >
                                  {portalStatus === 'OPEN' ? 'Tutup Lowongan' : 'Buka Kembali'}
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedJobOrderId(jo.id);
                                  setActiveTab('reservations');
                                }}
                                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                                title="Reservasi Kandidat untuk JO ini"
                              >
                                + Reservasi
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditJobOrder(jo)}
                                title="Edit"
                                className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 hover:text-amber-700"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteJobOrder(jo.id)}
                                title="Hapus"
                                className="rounded-lg p-1.5 text-stone-600 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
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
        </div>
      )}

      {activeTab === 'reservations' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveReservation}
            className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#3B261D]">
                  {editingReservationId
                    ? 'Edit Reservasi Kandidat'
                    : 'Reservasi Kandidat Siap Pakai ke Job Order'}
                </h3>
                <p className="text-xs text-stone-500">
                  Kandidat diurutkan otomatis berdasarkan kesesuaian Cabang, status KTA Satpam &amp; Skor Samapta.
                </p>
              </div>
              {editingReservationId && (
                <button
                  type="button"
                  onClick={resetReservationForm}
                  className="text-xs font-medium text-stone-500 hover:text-stone-800"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Pilih Job Order *
                </label>
                <select
                  value={selectedJobOrderId}
                  onChange={(e) => setSelectedJobOrderId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Pilih Job Order --</option>
                  {jobOrders.map((jo) => (
                    <option key={jo.id} value={jo.id}>
                      {jo.job_order_code} - {jo.position_title} ({jo.client_users?.user_name ? `${jo.client_users.user_name} • ${jo.client_sites?.site_name || 'Site'}` : `Stok Internal ${jo.branches?.name || 'Cabang'}`})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Pilih Kandidat (Talent Pool) *
                </label>
                <select
                  value={selectedCandidateId}
                  onChange={(e) => setSelectedCandidateId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Pilih Kandidat --</option>
                  {prioritizedCandidates.map((cand) => (
                    <option key={cand.id} value={cand.id}>
                      {cand.nip ? `[${cand.nip}] ` : cand.candidate_code ? `[${cand.candidate_code}] ` : ''}
                      {cand.full_name}
                      {cand.hasKta ? ' • KTA AKTIF' : ''}
                      {cand.samapta_score ? ` • Samapta: ${cand.samapta_score}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Status Reservasi
                </label>
                <select
                  value={reservationStatus}
                  onChange={(e) => setReservationStatus(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="RESERVED">RESERVED</option>
                  <option value="INTERVIEW_CLIENT">INTERVIEW_CLIENT</option>
                  <option value="APPROVED">APPROVED (Siap PKWT)</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Catatan
                </label>
                <input
                  type="text"
                  value={reservationNotes}
                  onChange={(e) => setReservationNotes(e.target.value)}
                  placeholder="Catatan plotting / interview"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting
                  ? 'Menyimpan...'
                  : editingReservationId
                  ? 'Update Reservasi'
                  : 'Simpan Reservasi Kandidat'}
              </button>
            </div>
          </form>

          {/* Tabel Reservasi */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-200 text-sm">
                <thead className="bg-[#3B261D] text-left text-xs font-semibold uppercase text-stone-100">
                  <tr>
                    <th className="px-4 py-3">Kandidat</th>
                    <th className="px-4 py-3">Job Order</th>
                    <th className="px-4 py-3">Skema / User &amp; Site</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Catatan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                        Memuat data reservasi...
                      </td>
                    </tr>
                  ) : reservations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                        Belum ada reservasi kandidat.
                      </td>
                    </tr>
                  ) : (
                    reservations.map((resv) => (
                      <tr key={resv.id} className="hover:bg-amber-50/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-stone-800">
                            {resv.candidates?.full_name || '-'}
                          </div>
                          <div className="font-mono text-xs text-stone-500">
                            {resv.candidates?.nip || resv.candidates?.candidate_code || 'Tanpa NIP'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-semibold text-stone-700">
                            {resv.job_orders?.job_order_code || '-'}
                          </div>
                          <div className="text-stone-600">
                            {resv.job_orders?.position_title || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          {resv.job_orders?.client_users?.user_name ? (
                            <>
                              <div className="font-medium text-stone-800">
                                {resv.job_orders.client_users.user_name}
                              </div>
                              <div className="text-xs text-[#B87A68]">
                                {resv.job_orders.client_sites?.site_name || '-'}
                              </div>
                            </>
                          ) : (
                            <span className="inline-flex rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                              Kebutuhan Stok Internal Cabang
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            {resv.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          {resv.notes || '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {onNavigateToModule && (
                              <button
                                type="button"
                                onClick={() => onNavigateToModule('placement-pkwt')}
                                className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                                title="Lanjut ke PKWT & Surat Tugas"
                              >
                                PKWT
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleEditReservation(resv)}
                              title="Edit"
                              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 hover:text-amber-700"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteReservation(resv)}
                              title="Hapus"
                              className="rounded-lg p-1.5 text-stone-600 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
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
        </div>
      )}
    </div>
  );
}
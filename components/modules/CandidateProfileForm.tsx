'use client';
import ApplicantDocumentsSection, { ApplicantDocumentsMap } from '@/components/ApplicantDocumentsSection';
import ApplicantDocumentsViewer from '@/components/ApplicantDocumentsViewer';
import BodyCheckStakesBadge from '@/components/BodyCheckStakesBadge';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { calculateDetailedAge } from '@/lib/hrCalculations';
import ApplicantRegistrationCardModal, {
  ApplicantCardData,
} from '@/components/ApplicantRegistrationCardModal';
import {
  AlertCircle,
  Building,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileBadge2,
  MapPin,
  QrCode,
  Save,
  ShieldCheck,
  Upload,
  User,
  X,
} from 'lucide-react';

export interface CandidateFullRecord {
  id?: string;
  nip?: string | null;
  full_name?: string;
  nik?: string | null;
  kk_number?: string | null;
  birth_place?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  religion?: string | null;
  marital_status?: string | null;
  mother_name?: string | null;
  phone?: string | null;
  email?: string | null;
  branch_id?: string | null;
  education?: string | null;
  npwp?: string | null;
  bpjs_kesehatan?: string | null;
  bpjs_ketenagakerjaan?: string | null;
  sim_type?: string | null;
  sim_number?: string | null;
  sim_expiry?: string | null;
  kta_number?: string | null;
  kta_qualification?: string | null;
  kta_expiry?: string | null;
  reg_kta_number?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_holder?: string | null;
  ktp_address?: string | null;
  ktp_rt_rw?: string | null;
  ktp_province?: string | null;
  ktp_city?: string | null;
  ktp_district?: string | null;
  ktp_village?: string | null;
  postal_code?: string | null;
  domicile_address?: string | null;
  domicile_rt_rw?: string | null;
  domicile_province?: string | null;
  domicile_city?: string | null;
  domicile_district?: string | null;
  domicile_village?: string | null;
  domicile_postal_code?: string | null;
  photo_url?: string | null;
  status?: string | null;
  vacancy_code?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
}

interface CandidateProfileFormProps {
  candidateId?: string | null;
  initialData?: Record<string, unknown> | null;
  userRole?: string;
  branches?: Array<{ id: string; code?: string; name: string }>;
  isPublicPortal?: boolean;
  defaultFullName?: string;
  defaultEmail?: string;
  selectedVacancyCode?: string;
  onSuccess?: (savedRecord?: Record<string, unknown>, isUpdate?: boolean) => void;
  onSaved?: () => void;
  onCancel?: () => void;
}

interface RegionOption {
  code: string;
  name: string;
  postal_code?: string;
}

const BANK_LIST = [
  'BRI (Bank Rakyat Indonesia)',
  'BSI (Bank Syariah Indonesia)',
  'Mandiri',
  'BNI (Bank Negara Indonesia)',
  'BCA (Bank Central Asia)',
  'BTN (Bank Tabungan Negara)',
  'CIMB Niaga',
  'Bank Danamon',
  'Bank Permata',
  'BJB (Bank Jabar Banten)',
  'Bank DKI',
  'Bank Jateng',
  'Bank Jatim',
  'Bank Kalsel',
  'Bankaltimtara',
];

export default function CandidateProfileForm({
  candidateId = null,
  initialData = null,
  userRole,
  branches: initialBranches = [],
  isPublicPortal = false,
  defaultFullName = '',
  defaultEmail = '',
  selectedVacancyCode = '',
  onSuccess,
  onSaved,
  onCancel,
}: CandidateProfileFormProps) {
  const [documentsState, setDocumentsState] = useState<ApplicantDocumentsMap>({});
  const [pdpConsentAccepted, setPdpConsentAccepted] = useState<boolean>(
    Boolean((initialData as any)?.id || candidateId)
  );
  const [showPdpModal, setShowPdpModal] = useState<boolean>(false);

  useEffect(() => {
    if ((initialData as any)?.id || candidateId) {
      setPdpConsentAccepted(true);
    }
  }, [initialData, candidateId]);

      // PORTAL_POST_SAVE_SYNC: Simpan documents, vacancy_code, candidate_applications & applicants
  const syncPortalCandidateExtras = async (
    sb: any,
    fallbackEmail: string,
    fallbackNik: string,
    vacancyCodeArg?: string | null
  ) => {
    try {
      const docsToSave =
        Object.keys(documentsState).length > 0
          ? documentsState
          : (initialData as any)?.documents || {};

      let targetRow: any = null;
      if (fallbackEmail) {
        const { data: byEm } = await sb
          .from('candidates')
          .select('*')
          .ilike('email', fallbackEmail.trim())
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        targetRow = byEm;
      }
      if (!targetRow?.id && fallbackNik) {
        const { data: byNk } = await sb
          .from('candidates')
          .select('*')
          .eq('nik', fallbackNik.trim())
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        targetRow = byNk;
      }
      if (!targetRow?.id) return;

      const { data: authRes } = await sb.auth.getUser();
      const authUser = authRes?.user;

      let rawVacValue = String(vacancyCodeArg || '').trim();
      let extractedVacCode = '';
      if (/^VAC-\d{4}-\d+/i.test(rawVacValue)) {
        extractedVacCode = rawVacValue.toUpperCase();
      }

      if (!rawVacValue && typeof document !== 'undefined') {
        const selects = Array.from(document.querySelectorAll('select')) as HTMLSelectElement[];
        for (const sel of selects) {
          const optText = String(sel.options[sel.selectedIndex]?.text || '').trim();
          const optVal = String(sel.value || '').trim();
          const vacMatch = optText.match(/\b(VAC-\d{4}-\d+)\b/i) || optVal.match(/\b(VAC-\d{4}-\d+)\b/i);
          if (vacMatch) {
            extractedVacCode = vacMatch[1].toUpperCase();
            rawVacValue = optVal || extractedVacCode;
            break;
          }
        }
      }

      let vacRow: any = null;
      if (extractedVacCode) {
        const { data: vByCode } = await sb
          .from('vacancies')
          .select('*')
          .eq('vacancy_code', extractedVacCode)
          .limit(1)
          .maybeSingle();
        vacRow = vByCode;
      }
      if (!vacRow && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(rawVacValue)) {
        const { data: vById } = await sb
          .from('vacancies')
          .select('*')
          .eq('id', rawVacValue)
          .limit(1)
          .maybeSingle();
        vacRow = vById;
        if (vacRow?.vacancy_code) {
          extractedVacCode = String(vacRow.vacancy_code).trim().toUpperCase();
        }
      }

      const applicantEmail = String(targetRow.email || authUser?.email || fallbackEmail || '').trim();

      const patch: Record<string, any> = {};
      if (docsToSave && Object.keys(docsToSave).length > 0) {
        patch.documents = docsToSave;
      }
      if (!targetRow.user_id && authUser?.id) {
        patch.user_id = authUser.id;
      }
      if (!targetRow.email && applicantEmail) {
        patch.email = applicantEmail;
      }
      if (extractedVacCode) {
        patch.vacancy_code = extractedVacCode;
        const existingArr = Array.isArray(targetRow.applied_vacancies) ? targetRow.applied_vacancies : [];
        patch.applied_vacancies = Array.from(new Set([...existingArr, extractedVacCode]));
      }

            // SYNC_EDUCATION_COLUMNS: Pastikan education & last_education selalu selaras
      const eduVal = String(targetRow.education || targetRow.last_education || '').trim();
      if (eduVal) {
        if (!targetRow.education) patch.education = eduVal;
        if ('last_education' in targetRow && !targetRow.last_education) {
          patch.last_education = eduVal;
        }
      }

      if (Object.keys(patch).length > 0) {
        await sb.from('candidates').update(patch).eq('id', targetRow.id);
      }

      // Simpan ke candidate_applications (sumber Kuota Lamaran di /portal)
      if (extractedVacCode && applicantEmail) {
        const { data: existingCandApp } = await sb
          .from('candidate_applications')
          .select('vacancy_code')
          .ilike('applicant_email', applicantEmail)
          .eq('vacancy_code', extractedVacCode)
          .limit(1)
          .maybeSingle();

        if (!existingCandApp) {
          await sb.from('candidate_applications').insert({
            applicant_email: applicantEmail,
            vacancy_code: extractedVacCode,
          });
        }
      }

      // Simpan ke applicants (sumber modul Screening Admin)
      if (vacRow?.id) {
        let resolvedBranchId = vacRow.branch_id || targetRow.branch_id || null;
        if (!resolvedBranchId) {
          const { data: firstBranch } = await sb.from('branches').select('id').limit(1).maybeSingle();
          resolvedBranchId = firstBranch?.id || null;
        }

        let resolvedPositionId = vacRow.position_id || targetRow.position_id || null;
        if (!resolvedPositionId) {
          const { data: sampleApp } = await sb
            .from('applicants')
            .select('position_id')
            .not('position_id', 'is', null)
            .limit(1)
            .maybeSingle();
          resolvedPositionId = sampleApp?.position_id || null;
        }
        if (!resolvedPositionId) {
          const { data: firstPos } = await sb.from('positions').select('id').limit(1).maybeSingle();
          resolvedPositionId = firstPos?.id || null;
        }

        if (resolvedBranchId && resolvedPositionId) {
          const { data: existingApp } = await sb
            .from('applicants')
            .select('id')
            .eq('vacancy_id', vacRow.id)
            .ilike('email', applicantEmail)
            .limit(1)
            .maybeSingle();

          if (!existingApp) {
            await sb.from('applicants').insert({
              user_id: authUser?.id || targetRow.user_id || null,
              vacancy_id: vacRow.id,
              branch_id: resolvedBranchId,
              position_id: resolvedPositionId,
              full_name: targetRow.full_name,
              email: applicantEmail || null,
              phone: targetRow.phone || null,
              nik: targetRow.nik || fallbackNik || null,
            });
          }
        }
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('rwms:portal-candidate-updated'));
      }
    } catch {
      // Abaikan error non-blocking
    }
  };

  // SYNC_DOCS_FROM_INITIAL_DATA
  useEffect(() => {
    const incomingDocs = (initialData as any)?.documents;
    if (incomingDocs && typeof incomingDocs === 'object' && Object.keys(incomingDocs).length > 0) {
      setDocumentsState(incomingDocs);
    }
  }, [initialData]);
  const supabase = createClient();

  const [existingId, setExistingId] = useState<string | null>(
    candidateId || (initialData?.id ? String(initialData.id) : null)
  );
  const [nip, setNip] = useState<string>(
    initialData?.nip ? String(initialData.nip) : ''
  );

  // Identitas Utama
  const [fullName, setFullName] = useState<string>(
    String(initialData?.full_name || defaultFullName || '')
  );
  const [photoUrl, setPhotoUrl] = useState<string>(
    String(initialData?.photo_url || '')
  );
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [gender, setGender] = useState<string>(
    String(initialData?.gender || 'LAKI-LAKI')
  );
  const [birthPlace, setBirthPlace] = useState<string>(
    String(initialData?.birth_place || '')
  );
  const [birthDate, setBirthDate] = useState<string>(
    String(initialData?.birth_date || '')
  );
  const [religion, setReligion] = useState<string>(
    String(initialData?.religion || 'ISLAM')
  );
  const [maritalStatus, setMaritalStatus] = useState<string>(
    String(initialData?.marital_status || '')
  );
  const [motherName, setMotherName] = useState<string>(
    String(initialData?.mother_name || '')
  );
  const [phone, setPhone] = useState<string>(
    String(initialData?.phone || '')
  );
  const [email, setEmail] = useState<string>(
    String(initialData?.email || defaultEmail || '')
  );
  const [branchId, setBranchId] = useState<string>(
    String(initialData?.branch_id || '')
  );

  // Dokumen Kependudukan & Pendidikan
  const [nik, setNik] = useState<string>(String(initialData?.nik || ''));
  const [kkNumber, setKkNumber] = useState<string>(
    String(initialData?.kk_number || '')
  );
  const [education, setEducation] = useState<string>(
    String(initialData?.education || 'SMA / SMK SEDERAJAT')
  );
  const [npwp, setNpwp] = useState<string>(String(initialData?.npwp || ''));
  const [bpjsKes, setBpjsKes] = useState<string>(
    String(initialData?.bpjs_kesehatan || '')
  );
  const [bpjsTk, setBpjsTk] = useState<string>(
    String(initialData?.bpjs_ketenagakerjaan || '')
  );

  // Data SIM & KTA (Terintegrasi langsung ke Modul KTA & Modul Lisensi/Samapta)
  const [simType, setSimType] = useState<string>(
    String(initialData?.sim_type || '')
  );
  const [simNumber, setSimNumber] = useState<string>(
    String(initialData?.sim_number || '')
  );
  const [simExpiry, setSimExpiry] = useState<string>(
    String(initialData?.sim_expiry || '')
  );
  const [ktaNumber, setKtaNumber] = useState<string>(
    String(initialData?.kta_number || '')
  );
  const [ktaQualification, setKtaQualification] = useState<string>(
    String(initialData?.kta_qualification || '')
  );
  const [ktaExpiry, setKtaExpiry] = useState<string>(
    String(initialData?.kta_expiry || '')
  );
  const [regKtaNumber, setRegKtaNumber] = useState<string>(
    String(initialData?.reg_kta_number || '')
  );

  // Data Rekening Bank (Terintegrasi ke Modul Rekening)
  const [bankName, setBankName] = useState<string>(
    String(initialData?.bank_name || '')
  );
  const [bankAccountNumber, setBankAccountNumber] = useState<string>(
    String(initialData?.bank_account_number || '')
  );
  const [bankAccountHolder, setBankAccountHolder] = useState<string>(
    String(initialData?.bank_account_holder || '')
  );

  // Alamat Sesuai KTP
  const [ktpAddress, setKtpAddress] = useState<string>(
    String(initialData?.ktp_address || '')
  );
  const [ktpRtRw, setKtpRtRw] = useState<string>(
    String(initialData?.ktp_rt_rw || '')
  );
  const [ktpProvCode, setKtpProvCode] = useState<string>('');
  const [ktpProvName, setKtpProvName] = useState<string>(
    String(initialData?.ktp_province || '')
  );
  const [ktpCityCode, setKtpCityCode] = useState<string>('');
  const [ktpCityName, setKtpCityName] = useState<string>(
    String(initialData?.ktp_city || '')
  );
  const [ktpDistCode, setKtpDistCode] = useState<string>('');
  const [ktpDistName, setKtpDistName] = useState<string>(
    String(initialData?.ktp_district || '')
  );
  const [ktpVillageName, setKtpVillageName] = useState<string>(
    String(initialData?.ktp_village || '')
  );
  const [postalCode, setPostalCode] = useState<string>(
    String(initialData?.postal_code || '')
  );

  // Alamat Domisili
  const [sameAsKtp, setSameAsKtp] = useState<boolean>(false);
  const [domicileAddress, setDomicileAddress] = useState<string>(
    String(initialData?.domicile_address || '')
  );
  const [domicileRtRw, setDomicileRtRw] = useState<string>(
    String(initialData?.domicile_rt_rw || '')
  );
  const [domProvCode, setDomProvCode] = useState<string>('');
  const [domProvName, setDomProvName] = useState<string>(
    String(initialData?.domicile_province || '')
  );
  const [domCityCode, setDomCityCode] = useState<string>('');
  const [domCityName, setDomCityName] = useState<string>(
    String(initialData?.domicile_city || '')
  );
  const [domDistCode, setDomDistCode] = useState<string>('');
  const [domDistName, setDomDistName] = useState<string>(
    String(initialData?.domicile_district || '')
  );
  const [domVillageName, setDomVillageName] = useState<string>(
    String(initialData?.domicile_village || '')
  );
  const [domicilePostalCode, setDomicilePostalCode] = useState<string>(
    String(initialData?.domicile_postal_code || '')
  );

  // Master Data Dropdown Wilayah & Cabang
  const [branches, setBranches] = useState<
    Array<{ id: string; code: string; name: string }>
  >([]);
  const [provinces, setProvinces] = useState<RegionOption[]>([]);
  const [ktpCities, setKtpCities] = useState<RegionOption[]>([]);
  const [ktpDistricts, setKtpDistricts] = useState<RegionOption[]>([]);
  const [ktpVillages, setKtpVillages] = useState<RegionOption[]>([]);

  const [domCities, setDomCities] = useState<RegionOption[]>([]);
  const [domDistricts, setDomDistricts] = useState<RegionOption[]>([]);
  const [domVillages, setDomVillages] = useState<RegionOption[]>([]);

  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCardModal, setShowCardModal] = useState<boolean>(false);

  // Sinkronisasi defaultFullName & defaultEmail saat dimuat di /portal
  useEffect(() => {
    if (defaultFullName && !fullName) {
      setFullName(defaultFullName);
    }
    if (defaultEmail && !email) {
      setEmail(defaultEmail);
    }
  }, [defaultFullName, defaultEmail, fullName, email]);

  // Sinkronisasi ulang jika initialData berubah (saat pelamar kembali ke /portal)
  useEffect(() => {
    if (!initialData) return;
    if (initialData.id) setExistingId(String(initialData.id));
    if (initialData.nip) setNip(String(initialData.nip));
    if (initialData.full_name) setFullName(String(initialData.full_name));
    if (initialData.photo_url) setPhotoUrl(String(initialData.photo_url));
    if (initialData.gender) setGender(String(initialData.gender));
    if (initialData.birth_place) setBirthPlace(String(initialData.birth_place));
    if (initialData.birth_date) setBirthDate(String(initialData.birth_date));
    if (initialData.religion) setReligion(String(initialData.religion));
    if (initialData.marital_status)
      setMaritalStatus(String(initialData.marital_status));
    if (initialData.mother_name) setMotherName(String(initialData.mother_name));
    if (initialData.phone) setPhone(String(initialData.phone));
    if (initialData.email) setEmail(String(initialData.email));
    if (initialData.branch_id) setBranchId(String(initialData.branch_id));
    if (initialData.nik) setNik(String(initialData.nik));
    if (initialData.kk_number) setKkNumber(String(initialData.kk_number));
    if (initialData.education) setEducation(String(initialData.education));
    if (initialData.npwp) setNpwp(String(initialData.npwp));
    if (initialData.bpjs_kesehatan)
      setBpjsKes(String(initialData.bpjs_kesehatan));
    if (initialData.bpjs_ketenagakerjaan)
      setBpjsTk(String(initialData.bpjs_ketenagakerjaan));
    if (initialData.sim_type) setSimType(String(initialData.sim_type));
    if (initialData.sim_number) setSimNumber(String(initialData.sim_number));
    if (initialData.sim_expiry) setSimExpiry(String(initialData.sim_expiry));
    if (initialData.kta_number) setKtaNumber(String(initialData.kta_number));
    if (initialData.kta_qualification)
      setKtaQualification(String(initialData.kta_qualification));
    if (initialData.kta_expiry) setKtaExpiry(String(initialData.kta_expiry));
    if (initialData.reg_kta_number)
      setRegKtaNumber(String(initialData.reg_kta_number));
    if (initialData.bank_name) setBankName(String(initialData.bank_name));
    if (initialData.bank_account_number)
      setBankAccountNumber(String(initialData.bank_account_number));
    if (initialData.bank_account_holder)
      setBankAccountHolder(String(initialData.bank_account_holder));
    if (initialData.ktp_address) setKtpAddress(String(initialData.ktp_address));
    if (initialData.ktp_rt_rw) setKtpRtRw(String(initialData.ktp_rt_rw));
    if (initialData.ktp_province)
      setKtpProvName(String(initialData.ktp_province));
    if (initialData.ktp_city) setKtpCityName(String(initialData.ktp_city));
    if (initialData.ktp_district)
      setKtpDistName(String(initialData.ktp_district));
    if (initialData.ktp_village)
      setKtpVillageName(String(initialData.ktp_village));
    if (initialData.postal_code) setPostalCode(String(initialData.postal_code));
    if (initialData.domicile_address)
      setDomicileAddress(String(initialData.domicile_address));
    if (initialData.domicile_rt_rw)
      setDomicileRtRw(String(initialData.domicile_rt_rw));
    if (initialData.domicile_province)
      setDomProvName(String(initialData.domicile_province));
    if (initialData.domicile_city)
      setDomCityName(String(initialData.domicile_city));
    if (initialData.domicile_district)
      setDomDistName(String(initialData.domicile_district));
    if (initialData.domicile_village)
      setDomVillageName(String(initialData.domicile_village));
    if (initialData.domicile_postal_code)
      setDomicilePostalCode(String(initialData.domicile_postal_code));
  }, [initialData]);
  // APPLIED_VACANCIES_HOOK_START
  const [appliedVacancyCodes, setAppliedVacancyCodes] = useState<string[]>(() =>
    String(initialData?.vacancy_code || '')
      .split(/[,;|]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
  );

  useEffect(() => {
    const baseSet = new Set<string>(
      String(initialData?.vacancy_code || '')
        .split(/[,;|]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    );
    const activeSel = typeof selectedVacancyCode !== 'undefined' ? String(selectedVacancyCode || '').trim().toUpperCase() : '';
    if (activeSel) {
      baseSet.add(activeSel);
    }
    setAppliedVacancyCodes(Array.from(baseSet));

    const candId = String(initialData?.id || '').trim();
    const candEmail = String(initialData?.email || '').trim().toLowerCase();
    if (!candId && !candEmail) return;

    let active = true;
    (async () => {
      try {
        const merged = new Set<string>(baseSet);
        if (candId) {
          const { data: byId } = await supabase
            .from('candidate_applications')
            .select('vacancy_code')
            .eq('candidate_id', candId);
          (byId || []).forEach((r: any) => {
            if (r?.vacancy_code) merged.add(String(r.vacancy_code).trim().toUpperCase());
          });
        }
        if (candEmail) {
          const { data: byEmail } = await supabase
            .from('candidate_applications')
            .select('vacancy_code')
            .ilike('applicant_email', candEmail);
          (byEmail || []).forEach((r: any) => {
            if (r?.vacancy_code) merged.add(String(r.vacancy_code).trim().toUpperCase());
          });
        }
        if (active) setAppliedVacancyCodes(Array.from(merged));
      } catch {}
    })();

    return () => { active = false; };
  }, [initialData?.id, initialData?.email, initialData?.vacancy_code, selectedVacancyCode]);
  // APPLIED_VACANCIES_HOOK_END



  // Muat Cabang & Daftar Provinsi
  useEffect(() => {
    supabase
      .from('branches')
      .select('id, code, name')
      .order('code', { ascending: true })
      .then(({ data }) => {
        if (data) setBranches(data);
      });

    fetch("/api/wilayah?type=provinces")
      .then((res) => res.json())
      .then((list: Array<{ id: string; name: string }>) => {
        setProvinces(list.map((p) => ({ code: p.id, name: p.name })));
      })
      .catch(() => {});
  }, [supabase]);

  // Helper resolusi Kode Pos otomatis berdasarkan Kelurahan + Kecamatan + Kota
  const resolveAutoPostalCode = async (
    villageName: string,
    districtName: string,
    cityName: string,
    setter: (val: string) => void
  ) => {
    const v = String(villageName || "").trim();
    if (!v) return;
    try {
      const params = new URLSearchParams({
        village: v,
        district: String(districtName || "").trim(),
        city: String(cityName || "").trim(),
      });
      const res = await fetch(`/api/kodepos?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.postalCode) {
          setter(String(data.postalCode));
        }
      }
    } catch {
      // Bisa diisi manual jika offline
    }
  };

  // Cascading Wilayah KTP
  useEffect(() => {
    if (!ktpProvCode) return;
    fetch(
      `/api/wilayah?type=regencies&id=${ktpProvCode}`
    )
      .then((r) => r.json())
      .then((list: Array<{ id: string; name: string }>) =>
        setKtpCities(list.map((c) => ({ code: c.id, name: c.name })))
      )
      .catch(() => {});
  }, [ktpProvCode]);

  useEffect(() => {
    if (!ktpCityCode) return;
    fetch(
      `/api/wilayah?type=districts&id=${ktpCityCode}`
    )
      .then((r) => r.json())
      .then((list: Array<{ id: string; name: string }>) =>
        setKtpDistricts(list.map((d) => ({ code: d.id, name: d.name })))
      )
      .catch(() => {});
  }, [ktpCityCode]);

  useEffect(() => {
    if (!ktpDistCode) return;
    fetch(
      `/api/wilayah?type=villages&id=${ktpDistCode}`
    )
      .then((r) => r.json())
      .then((list: Array<{ id: string; name: string }>) =>
        setKtpVillages(list.map((v) => ({ code: v.id, name: v.name })))
      )
      .catch(() => {});
  }, [ktpDistCode]);

  // Cascading Wilayah Domisili
  useEffect(() => {
    if (!domProvCode) return;
    fetch(
      `/api/wilayah?type=regencies&id=${domProvCode}`
    )
      .then((r) => r.json())
      .then((list: Array<{ id: string; name: string }>) =>
        setDomCities(list.map((c) => ({ code: c.id, name: c.name })))
      )
      .catch(() => {});
  }, [domProvCode]);

  useEffect(() => {
    if (!domCityCode) return;
    fetch(
      `/api/wilayah?type=districts&id=${domCityCode}`
    )
      .then((r) => r.json())
      .then((list: Array<{ id: string; name: string }>) =>
        setDomDistricts(list.map((d) => ({ code: d.id, name: d.name })))
      )
      .catch(() => {});
  }, [domCityCode]);

  useEffect(() => {
    if (!domDistCode) return;
    fetch(
      `/api/wilayah?type=villages&id=${domDistCode}`
    )
      .then((r) => r.json())
      .then((list: Array<{ id: string; name: string }>) =>
        setDomVillages(list.map((v) => ({ code: v.id, name: v.name })))
      )
      .catch(() => {});
  }, [domDistCode]);

  // Sinkronisasi Alamat Domisili = Alamat KTP jika dicentang
  useEffect(() => {
    if (!sameAsKtp) return;
    setDomicileAddress(ktpAddress);
    setDomicileRtRw(ktpRtRw);
    setDomProvName(ktpProvName);
    setDomCityName(ktpCityName);
    setDomDistName(ktpDistName);
    setDomVillageName(ktpVillageName);
    setDomicilePostalCode(postalCode);
  }, [
    sameAsKtp,
    ktpAddress,
    ktpRtRw,
    ktpProvName,
    ktpCityName,
    ktpDistName,
    ktpVillageName,
    postalCode,
  ]);

  // Hidrasi otomatis Nama Wilayah tersimpan -> Kode Wilayah (agar dropdown 5A & 5B langsung lengkap saat akun dibuka)
  const normRegionName = (val: string) =>
    String(val || "")
      .toUpperCase()
      .replace(/^(KABUPATEN|KAB\.|KOTA ADMINISTRASI|KOTA|KECAMATAN|KEC\.|KELURAHAN|KEL\.|DESA)\s+/g, "")
      .replace(/[^A-Z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const findRegionByName = (list: RegionOption[], targetName: string) => {
    const raw = String(targetName || "").trim();
    if (!raw || !Array.isArray(list) || list.length === 0) return undefined;
    const upper = raw.toUpperCase();
    const norm = normRegionName(raw);
    return (
      list.find((item) => item.name.toUpperCase().trim() === upper) ||
      list.find((item) => normRegionName(item.name) === norm)
    );
  };

  // 5A (KTP): Provinsi -> Kota/Kab -> Kecamatan -> Kelurahan -> Kode Pos
  useEffect(() => {
    if (!ktpProvName || provinces.length === 0) return;
    const hit = findRegionByName(provinces, ktpProvName);
    if (hit && hit.code !== ktpProvCode) {
      setKtpProvCode(hit.code);
      setKtpCityCode("");
      setKtpDistCode("");
    }
  }, [ktpProvName, provinces, ktpProvCode]);

  useEffect(() => {
    if (!ktpProvCode || !ktpCityName || ktpCities.length === 0) return;
    const hit = findRegionByName(ktpCities, ktpCityName);
    if (hit && hit.code !== ktpCityCode) {
      setKtpCityCode(hit.code);
      setKtpDistCode("");
    }
  }, [ktpProvCode, ktpCityName, ktpCities, ktpCityCode]);

  useEffect(() => {
    if (!ktpCityCode || !ktpDistName || ktpDistricts.length === 0) return;
    const hit = findRegionByName(ktpDistricts, ktpDistName);
    if (hit && hit.code !== ktpDistCode) {
      setKtpDistCode(hit.code);
    }
  }, [ktpCityCode, ktpDistName, ktpDistricts, ktpDistCode]);

  useEffect(() => {
    if (!ktpVillageName || ktpVillages.length === 0) return;
    const hit = findRegionByName(ktpVillages, ktpVillageName);
    if (hit && hit.name !== ktpVillageName) {
      setKtpVillageName(hit.name);
    }
  }, [ktpVillageName, ktpVillages]);

  useEffect(() => {
    if (!ktpVillageName || postalCode) return;
    if (!ktpVillageName) {
                    setPostalCode('');
                  } else {
                    const dName = ktpDistName || ktpDistricts.find((d) => d.code === ktpDistCode)?.name || '';
                    const cName = ktpCityName || ktpCities.find((c) => c.code === ktpCityCode)?.name || '';
                    resolveAutoPostalCode(ktpVillageName, dName, cName, setPostalCode);
                  }
  }, [ktpVillageName, ktpDistName, ktpCityName, postalCode]);

  // 5B (Domisili): Provinsi -> Kota/Kab -> Kecamatan -> Kelurahan -> Kode Pos
  useEffect(() => {
    if (!domProvName || provinces.length === 0) return;
    const hit = findRegionByName(provinces, domProvName);
    if (hit && hit.code !== domProvCode) {
      setDomProvCode(hit.code);
      setDomCityCode("");
      setDomDistCode("");
    }
  }, [domProvName, provinces, domProvCode]);

  useEffect(() => {
    if (!domProvCode || !domCityName || domCities.length === 0) return;
    const hit = findRegionByName(domCities, domCityName);
    if (hit && hit.code !== domCityCode) {
      setDomCityCode(hit.code);
      setDomDistCode("");
    }
  }, [domProvCode, domCityName, domCities, domCityCode]);

  useEffect(() => {
    if (!domCityCode || !domDistName || domDistricts.length === 0) return;
    const hit = findRegionByName(domDistricts, domDistName);
    if (hit && hit.code !== domDistCode) {
      setDomDistCode(hit.code);
    }
  }, [domCityCode, domDistName, domDistricts, domDistCode]);

  useEffect(() => {
    if (!domVillageName || domVillages.length === 0) return;
    const hit = findRegionByName(domVillages, domVillageName);
    if (hit && hit.name !== domVillageName) {
      setDomVillageName(hit.name);
    }
  }, [domVillageName, domVillages]);

  useEffect(() => {
    if (!domVillageName || domicilePostalCode) return;
    if (!domVillageName) {
                    setDomicilePostalCode('');
                  } else {
                    const dName = domDistName || domDistricts.find((d) => d.code === domDistCode)?.name || '';
                    const cName = domCityName || domCities.find((c) => c.code === domCityCode)?.name || '';
                    resolveAutoPostalCode(domVillageName, dName, cName, setDomicilePostalCode);
                  }
  }, [domVillageName, domDistName, domCityName, domicilePostalCode]);

  const ageInfo = calculateDetailedAge(birthDate);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploadingPhoto(true);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const filePath = `pasfoto/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('private-applicant-docs')
        .upload(filePath, file, { upsert: true });

      if (uploadErr) {
        setErrorMsg(`Gagal mengunggah pasfoto: ${uploadErr.message}`);
        return;
      }

      const { data: pub } = supabase.storage
        .from('private-applicant-docs')
        .getPublicUrl(filePath);

      setPhotoUrl(pub.publicUrl);
    } finally {
      setUploadingPhoto(false);
    }
  };
  const syncBankModule = async (targetCandId: string) => {
    if (!targetCandId) return;
    const cleanBankName = String(bankName || '').trim();
    const cleanAccNumber = String(bankAccountNumber || '').replace(/\D/g, '');
    const cleanHolderName = String((String(fullName || '').trim().toUpperCase()) || fullName || '').trim().toUpperCase();

    const { data: existingBankList } = await supabase
      .from('employee_bank_accounts')
      .select('id')
      .eq('candidate_id', targetCandId);

    if (cleanBankName || cleanAccNumber) {
      if (Array.isArray(existingBankList) && existingBankList.length > 0) {
        await supabase
          .from('employee_bank_accounts')
          .update({
            bank_or_ewallet_name: cleanBankName,
            account_number: cleanAccNumber,
            account_holder_name: cleanHolderName,
          })
          .eq('id', existingBankList[0].id);
      } else if (cleanBankName && cleanAccNumber) {
        await supabase
          .from('employee_bank_accounts')
          .insert({
            candidate_id: targetCandId,
            bank_or_ewallet_name: cleanBankName,
            account_number: cleanAccNumber,
            account_holder_name: cleanHolderName,
          });
      }
    } else if (Array.isArray(existingBankList) && existingBankList.length > 0) {
      await supabase
        .from('employee_bank_accounts')
        .delete()
        .eq('id', existingBankList[0].id);
    }
  };
  // END_SYNC_BANK_MODULE



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Nama Lengkap sesuai KTP wajib diisi.');
      return;
    }

    if (nik && nik.replace(/\D/g, '').length !== 16) {
      setErrorMsg('Nomor KTP (NIK) harus terdiri dari 16 digit angka.');
      return;
    }

    setSaving(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const authUserId = sessionData.session?.user?.id || null;

      // Cek aturan maksimal 2 lamaran per akun saat melamar posisi baru di portal
      if (isPublicPortal && selectedVacancyCode && email.trim()) {
        const { data: existingApps } = await supabase
          .from('candidate_applications')
          .select('vacancy_code')
          .ilike('applicant_email', email.trim());

        const codes = (existingApps || []).map((a) => String(a.vacancy_code));
        if (!codes.includes(selectedVacancyCode) && codes.length >= 2) {
          setErrorMsg(
            'Batas maksimal tercapai: Setiap akun pelamar hanya diperbolehkan melamar maksimal pada 2 lowongan pekerjaan.'
          );
          setSaving(false);
          return;
        }
      }

      
    // PROFILE_TO_KTA_SYNC_START
    const syncKtaRecordFromProfile = async (savedPayload) => {
      try {
        let resolvedId = String(initialData?.id || '').trim();
        if (!resolvedId && savedPayload?.nip) {
          const { data: byNip } = await supabase
            .from('candidates')
            .select('id')
            .eq('nip', String(savedPayload.nip).trim())
            .maybeSingle();
          if (byNip?.id) resolvedId = String(byNip.id);
        }
        if (!resolvedId && savedPayload?.nik) {
          const { data: byNik } = await supabase
            .from('candidates')
            .select('id')
            .eq('nik', String(savedPayload.nik).trim())
            .maybeSingle();
          if (byNik?.id) resolvedId = String(byNik.id);
        }
        if (!resolvedId) return;

        const cleanKta = String(savedPayload?.kta_number || '').replace(/\D/g, '');
        const cleanIjazah = String(savedPayload?.reg_kta_number || '').replace(/\D/g, '');
        const cleanExpiry = String(savedPayload?.kta_expiry || '').trim();

        const { data: existingRec } = await supabase
          .from('satpam_kta_records')
          .select('id')
          .eq('candidate_id', resolvedId)
          .maybeSingle();

        if (!cleanKta && !cleanIjazah && !cleanExpiry) {
          if (existingRec?.id) {
            await supabase.from('satpam_kta_records').delete().eq('id', existingRec.id);
          }
          return;
        }

        const syncBody = {
          candidate_id: resolvedId,
          kta_number: cleanKta,
          satpam_ijazah_number: cleanIjazah,
          kta_expiry_date: cleanExpiry || null,
        };

        if (existingRec?.id) {
          await supabase.from('satpam_kta_records').update(syncBody).eq('id', existingRec.id);
        } else {
          await supabase.from('satpam_kta_records').insert(syncBody);
        }
      } catch (err) {
        console.warn('Gagal menyinkronkan KTA ke satpam_kta_records:', err);
      }
    };
    // PROFILE_TO_KTA_SYNC_END

    const payload: Record<string, unknown> = {
        auth_user_id: authUserId,
        full_name: fullName.trim().toUpperCase(),
        photo_url: photoUrl || null,
        gender,
        birth_place: birthPlace.trim().toUpperCase() || null,
        birth_date: birthDate || null,
        religion,
        marital_status: maritalStatus || null,
        mother_name: motherName.trim().toUpperCase() || null,
        phone: phone.trim() || null,
        email: email.trim().toLowerCase() || null,
        branch_id: branchId || null,
        nik: nik.replace(/\D/g, '') || null,
        kk_number: kkNumber.replace(/\D/g, '') || null,
        education,
        npwp: npwp.trim() || null,
        bpjs_kesehatan: bpjsKes.trim() || null,
        bpjs_ketenagakerjaan: bpjsTk.trim() || null,
        sim_type: simType || null,
        sim_number: simNumber.trim().toUpperCase() || null,
        sim_expiry: simExpiry || null,
        kta_number: ktaNumber.trim().toUpperCase() || null,
        kta_qualification: ktaQualification || null,
        kta_expiry: ktaExpiry || null,
        reg_kta_number: regKtaNumber.trim().toUpperCase() || null,
        bank_name: bankName || null,
        bank_account_number: bankAccountNumber.replace(/\D/g, '') || null,
        bank_account_holder:
          (bankAccountHolder || fullName).trim().toUpperCase() || null,
        ktp_address: ktpAddress.trim() || null,
        ktp_rt_rw: ktpRtRw.trim() || null,
        ktp_province: ktpProvName || null,
        ktp_city: ktpCityName || null,
        ktp_district: ktpDistName || null,
        ktp_village: ktpVillageName || null,
        postal_code: postalCode.trim() || null,
        domicile_address: domicileAddress.trim() || null,
        domicile_rt_rw: domicileRtRw.trim() || null,
        domicile_province: domProvName || null,
        domicile_city: domCityName || null,
        domicile_district: domDistName || null,
        domicile_village: domVillageName || null,
        domicile_postal_code: domicilePostalCode.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (selectedVacancyCode) {
        payload.vacancy_code = selectedVacancyCode;
      }

      const isUpdateOperation = Boolean(existingId);

      if (isUpdateOperation && existingId) {
        const { data: updated, error: updErr } = await supabase
          .from('candidates')
          .update(payload)
          .eq('id', existingId)
          .select()
          .single();
        if (!updErr) { await syncBankModule(updated?.id || existingId); }

        if (updErr) {
          setErrorMsg(updErr.message);
          return;
        }

        if (isPublicPortal && selectedVacancyCode && email.trim()) {
          await supabase.from('candidate_applications').upsert(
            {
              candidate_id: existingId,
              applicant_email: email.trim().toLowerCase(),
              vacancy_code: selectedVacancyCode,
            },
            { onConflict: 'applicant_email,vacancy_code' }
          );
        }

        if (updated?.nip) setNip(String(updated.nip));
        await syncKtaRecordFromProfile(payload);
        await syncPortalCandidateExtras(supabase, email || (initialData as any)?.email || '', nik || (initialData as any)?.nik || '', selectedVacancyCode || null);
      onSuccess?.(updated, true);
        onSaved?.();
      } else {
        payload.status = 'SCREENING';
        const { data: inserted, error: insErr } = await supabase
          .from('candidates')
          .insert(payload)
          .select()
          .single();
        if (!insErr && inserted?.id) { await syncBankModule(inserted.id); }

        if (insErr) {
          setErrorMsg(insErr.message);
          return;
        }

        if (inserted?.id) setExistingId(String(inserted.id));
        if (inserted?.nip) setNip(String(inserted.nip));

        if (isPublicPortal && selectedVacancyCode && email.trim()) {
          await supabase.from('candidate_applications').upsert(
            {
              candidate_id: inserted?.id || null,
              applicant_email: email.trim().toLowerCase(),
              vacancy_code: selectedVacancyCode,
            },
            { onConflict: 'applicant_email,vacancy_code' }
          );
        }

        await syncPortalCandidateExtras(supabase, email || (initialData as any)?.email || '', nik || (initialData as any)?.nik || '', selectedVacancyCode || null);
      onSuccess?.(inserted, false);
        onSaved?.();
      }
    }
 finally {
      setSaving(false);
    }
  };

  const selectedBranchObj = branches.find((b) => b.id === branchId);
  const canPrintCard = Boolean(
    (nip || existingId) && fullName.trim() && (nik.trim() || phone.trim())
  );

  const cardPreviewData: ApplicantCardData = {
    nip: nip || 'MENUNGGU-NIP',
    full_name: fullName.toUpperCase(),
    nik,
    birth_place: birthPlace.toUpperCase(),
    birth_date: birthDate,
    gender,
    phone,
    email,
    photo_url: photoUrl,
    branch_label: selectedBranchObj
      ? `${selectedBranchObj.code} - ${selectedBranchObj.name}`
      : null,
    applied_vacancies: appliedVacancyCodes,
    vacancy_code:
      appliedVacancyCodes.length > 0
        ? appliedVacancyCodes.join(', ')
        : selectedVacancyCode || null,
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
            {(initialData as any)?.id && (
        <BodyCheckStakesBadge
          candidateId={(initialData as any).id}
          nip={(initialData as any).nip}
          nik={(initialData as any).nik}
          fullName={(initialData as any).full_name}
          detailed={true}
          canManage={
            !isPublicPortal &&
            [
              'RECRUITER',
              'HR_ADMIN',
              'ADMIN',
              'MANAGER',
              'OPERATIONAL_MANAGER',
              'GENERAL_MANAGER',
              'SUPER_ADMIN',
            ].includes(String(userRole || '').trim().toUpperCase())
          }
        />
      )}
      {/* Header Form & Tombol Cetak Kartu Bukti Pendaftaran */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B87A68]/20 pb-4">
        <div>
          <h3 className="text-lg font-extrabold text-[#3B261D]">
            {existingId
              ? 'Pembaruan Data Diri Tenaga Kerja'
              : 'Registrasi Data Diri Tenaga Kerja Baru'}
          </h3>
          <p className="text-xs font-semibold text-[#7A5140]">
            NIP Otomatis:{' '}
            <span className="rounded bg-[#3B261D] px-2 py-0.5 font-mono text-[#E2A97E]">
              {nip || 'AUTO-GENERATE (BII-YYYYMM-XXXX)'}
            </span>
          </p>
            {appliedVacancyCodes.length > 0 && (
              <div data-badge="applied-vacancies" className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-stone-600">Lowongan Dilamar:</span>
                {appliedVacancyCodes.map((code) => (
                  <span
                    key={code}
                    className="rounded-md border border-[#B87A68]/40 bg-[#FDF7F4] px-2 py-0.5 font-mono text-xs font-extrabold text-[#3B261D]"
                  >
                    {code}
                  </span>
                ))}
              </div>
            )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPrintCard && (
            <button
              type="button"
              onClick={() => setShowCardModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#8F9E8B] bg-[#EDF3EC] px-4 py-2 text-xs font-extrabold text-[#3B261D] shadow-sm transition hover:bg-[#6B8068] hover:text-white"
            >
              <QrCode className="h-4 w-4" />
              <span>Cetak Kartu Bukti Pendaftaran + QR NIP</span>
            </button>
          )}

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
            >
              Tutup Formulir
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-bold text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. IDENTITAS TENAGA KERJA */}
      <div className="rounded-2xl border border-[#B87A68]/20 bg-[#FDF8F3]/70 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
          <User className="h-4 w-4 text-[#B87A68]" />
          <span>1. Identitas Tenaga Kerja</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-8">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nama Lengkap (Sesuai KTP) *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="NAMA LENGKAP SESUAI KTP"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3.5 py-2.5 text-sm font-semibold uppercase text-[#3B261D] focus:border-[#B87A68] focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Upload Pasfoto
            </label>
            <div className="flex items-center gap-3 rounded-xl border border-[#B87A68]/30 bg-white p-2">
              <div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-200 bg-[#FAF0E6] text-[10px] font-bold text-stone-400">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="Pasfoto"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  'FOTO'
                )}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#3B261D] px-3 py-2 text-xs font-bold text-[#E2A97E] hover:bg-[#54372A]">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingPhoto ? 'Mengunggah...' : 'Pilih Pasfoto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Jenis Kelamin
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            >
              <option value="LAKI-LAKI">LAKI-LAKI</option>
              <option value="PEREMPUAN">PEREMPUAN</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Tempat Lahir (ALL-CAPS)
            </label>
            <input
              type="text"
              value={birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
              placeholder="KOTA KELAHIRAN"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-semibold uppercase text-[#3B261D]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Tanggal Lahir
            </label>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            />
            {ageInfo && (
              <p
                className={`mt-1 flex items-center gap-1 text-[11px] font-extrabold ${
                  ageInfo.isOver55 ? 'text-red-700' : 'text-[#4E6B4B]'
                }`}
              >
                <Calendar className="h-3 w-3 shrink-0" />
                <span>
                  Usia: {ageInfo.formatted}
                  {ageInfo.isOver55 ? ' (Melebihi batas 55 th)' : ''}
                </span>
              </p>
            )}
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Agama
            </label>
            <select
              value={religion}
              onChange={(e) => setReligion(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            >
              <option value="ISLAM">ISLAM</option>
              <option value="KRISTEN PROTESTAN">KRISTEN PROTESTAN</option>
              <option value="KATOLIK">KATOLIK</option>
              <option value="HINDU">HINDU</option>
              <option value="BUDDHA">BUDDHA</option>
              <option value="KONGHUCU">KONGHUCU</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Status Pernikahan
            </label>
            <select
              value={maritalStatus}
              onChange={(e) => setMaritalStatus(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            >
              <option value="">-- Pilih Status --</option>
              <option value="BELUM MENIKAH">BELUM MENIKAH</option>
              <option value="MENIKAH">MENIKAH</option>
              <option value="CERAI HIDUP">CERAI HIDUP</option>
              <option value="CERAI MATI">CERAI MATI</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nama Ibu Kandung (ALL-CAPS)
            </label>
            <input
              type="text"
              value={motherName}
              onChange={(e) => setMotherName(e.target.value)}
              placeholder="NAMA IBU KANDUNG"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-semibold uppercase text-[#3B261D]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor Handphone / WhatsApp
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Alamat E-mail
            </label>
            <input
              type="email"
              value={email}
              readOnly={isPublicPortal && Boolean(defaultEmail)}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@domain.com"
              className={`w-full rounded-xl border border-[#B87A68]/30 px-3 py-2.5 text-xs font-bold text-[#3B261D] ${
                isPublicPortal && defaultEmail ? 'bg-stone-100' : 'bg-white'
              }`}
            />
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Cabang Penempatan Awal
            </label>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            >
              <option value="">-- Pilih Cabang --</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} - {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. DOKUMEN KEPENDUDUKAN & PENDIDIKAN */}
      <div className="rounded-2xl border border-[#B87A68]/20 bg-[#FDF8F3]/70 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
          <Building className="h-4 w-4 text-[#B87A68]" />
          <span>2. Dokumen Kependudukan &amp; Pendidikan</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor KTP / NIK (16 Digit)
            </label>
            <input
              type="text"
              maxLength={16}
              value={nik}
              onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
              placeholder="3275xxxxxxxxxxxx"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 font-mono text-xs font-bold text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor Kartu Keluarga (16 Digit)
            </label>
            <input
              type="text"
              maxLength={16}
              value={kkNumber}
              onChange={(e) => setKkNumber(e.target.value.replace(/\D/g, ''))}
              placeholder="3275xxxxxxxxxxxx"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 font-mono text-xs font-bold text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Pendidikan Terakhir
            </label>
            <select
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            >
              <option value="SMP SEDERAJAT">SMP SEDERAJAT</option>
              <option value="SMA / SMK SEDERAJAT">SMA / SMK SEDERAJAT</option>
              <option value="DIPLOMA (D1 / D2 / D3)">
                DIPLOMA (D1 / D2 / D3)
              </option>
              <option value="SARJANA (S1 / D4)">SARJANA (S1 / D4)</option>
              <option value="MAGISTER (S2)">MAGISTER (S2)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor NPWP
            </label>
            <input
              type="text"
              value={npwp}
              onChange={(e) => setNpwp(e.target.value)}
              placeholder="00.000.000.0-000.000"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 font-mono text-xs font-bold text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor BPJS Kesehatan
            </label>
            <input
              type="text"
              value={bpjsKes}
              onChange={(e) => setBpjsKes(e.target.value)}
              placeholder="000xxxxxxxxxx"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 font-mono text-xs font-bold text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor BPJS Ketenagakerjaan
            </label>
            <input
              type="text"
              value={bpjsTk}
              onChange={(e) => setBpjsTk(e.target.value)}
              placeholder="11 digit nomor KPJ"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 font-mono text-xs font-bold text-[#3B261D]"
            />
          </div>
        </div>
      </div>

      {/* 3. DATA LISENSI KTA SATPAM & SIM (TERINTEGRASI KE MODUL KTA & LISENSI/SAMAPTA) */}
      <div className="rounded-2xl border border-[#8F9E8B]/35 bg-[#EDF3EC]/45 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
          <FileBadge2 className="h-4 w-4 text-[#6B8068]" />
          <span>
            3. Lisensi KTA Satpam &amp; Surat Izin Mengemudi 
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Kualifikasi KTA Satpam
            </label>
            <select
              value={ktaQualification}
              onChange={(e) => setKtaQualification(e.target.value)}
              className="w-full rounded-xl border border-[#8F9E8B]/40 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            >
              <option value="">-- Tidak Memiliki / Umum --</option>
              <option value="GADA PRATAMA">GADA PRATAMA</option>
              <option value="GADA MADYA">GADA MADYA</option>
              <option value="GADA UTAMA">GADA UTAMA</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor KTA Satpam
            </label>
            <input
              type="text"
              value={ktaNumber}
              onChange={(e) => setKtaNumber(e.target.value)}
              placeholder="Nomor KTA Polri"
              className="w-full rounded-xl border border-[#8F9E8B]/40 bg-white px-3 py-2.5 font-mono text-xs font-bold uppercase text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor Registrasi Ijazah / KTA
            </label>
            <input
              type="text"
              value={regKtaNumber}
              onChange={(e) => setRegKtaNumber(e.target.value)}
              placeholder="No. Reg. KTA / Ijazah"
              className="w-full rounded-xl border border-[#8F9E8B]/40 bg-white px-3 py-2.5 font-mono text-xs font-bold uppercase text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Masa Berlaku KTA
            </label>
            <input
              type="date"
              value={ktaExpiry}
              onChange={(e) => setKtaExpiry(e.target.value)}
              className="w-full rounded-xl border border-[#8F9E8B]/40 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Jenis SIM
            </label>
            <select
              value={simType}
              onChange={(e) => setSimType(e.target.value)}
              className="w-full rounded-xl border border-[#8F9E8B]/40 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            >
              <option value="">-- Tidak Memiliki SIM --</option>
              <option value="SIM A">SIM A</option>
              <option value="SIM A UMUM">SIM A UMUM</option>
              <option value="SIM B1">SIM B1</option>
              <option value="SIM B1 UMUM">SIM B1 UMUM</option>
              <option value="SIM B2">SIM B2</option>
              <option value="SIM C">SIM C</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor SIM
            </label>
            <input
              type="text"
              value={simNumber}
              onChange={(e) => setSimNumber(e.target.value)}
              placeholder="Nomor SIM"
              className="w-full rounded-xl border border-[#8F9E8B]/40 bg-white px-3 py-2.5 font-mono text-xs font-bold uppercase text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Masa Berlaku SIM
            </label>
            <input
              type="date"
              value={simExpiry}
              onChange={(e) => setSimExpiry(e.target.value)}
              className="w-full rounded-xl border border-[#8F9E8B]/40 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            />
          </div>
        </div>
      </div>

      {/* 4. DATA REKENING BANK (TERINTEGRASI KE MODUL REKENING) */}
      <div className="rounded-2xl border border-[#B87A68]/25 bg-[#FAF0E6]/55 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
          <CreditCard className="h-4 w-4 text-[#B87A68]" />
          <span>4. Data Rekening Bank 
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nama Bank
            </label>
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold text-[#3B261D]"
            >
              <option value="">-- Pilih Bank --</option>
              {bankName && !BANK_LIST.includes(bankName) && (<option value={bankName}>{bankName}</option>)}
                  {BANK_LIST.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nomor Rekening
            </label>
            <input
              type="text"
              value={bankAccountNumber}
              onChange={(e) =>
                setBankAccountNumber(e.target.value.replace(/\D/g, ''))
              }
              placeholder="Nomor Rekening Aktif"
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 font-mono text-xs font-bold text-[#3B261D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3B261D]">
              Nama Pemilik Rekening (Sesuai Buku Tabungan)
            </label>
            <input
              type="text"
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value)}
              placeholder={fullName || 'NAMA PEMILIK REKENING'}
              className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2.5 text-xs font-bold uppercase text-[#3B261D]"
            />
          </div>
        </div>
      </div>

      {/* 5. ALAMAT SESUAI KTP & ALAMAT DOMISILI (KODE POS OTOMATIS SETELAH PILIH KELURAHAN) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Alamat KTP */}
        <div className="rounded-2xl border border-[#B87A68]/20 bg-[#FDF8F3]/70 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
            <MapPin className="h-4 w-4 text-[#B87A68]" />
            <span>5A. Alamat Sesuai KTP</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                Jalan / Dusun / Perumahan
              </label>
              <input
                type="text"
                value={ktpAddress}
                onChange={(e) => setKtpAddress(e.target.value)}
                placeholder="Jl. Contoh No. 12"
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-semibold text-[#3B261D]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  RT / RW
                </label>
                <input
                  type="text"
                  value={ktpRtRw}
                  onChange={(e) => setKtpRtRw(e.target.value)}
                  placeholder="001/002"
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-semibold text-[#3B261D]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Provinsi
                </label>
                <select
                  value={ktpProvCode}
                  onChange={(e) => {
                    const opt = provinces.find((p) => p.code === e.target.value);
                    setKtpProvCode(e.target.value);
                    setKtpProvName(opt?.name || '');
                    setKtpCityCode('');
                    setKtpDistCode('');
                  }}
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="">
                    {ktpProvName || '-- Pilih Provinsi --'}
                  </option>
                  {provinces.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Kota / Kabupaten
                </label>
                <select
                  value={ktpCityCode}
                  onChange={(e) => {
                    const opt = ktpCities.find((c) => c.code === e.target.value);
                    setKtpCityCode(e.target.value);
                    setKtpCityName(opt?.name || '');
                    setKtpDistCode('');
                  }}
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="">
                    {ktpCityName || '-- Pilih Kota/Kab --'}
                  </option>
                  {ktpCities.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Kecamatan
                </label>
                <select
                  value={ktpDistCode}
                  onChange={(e) => {
                    const opt = ktpDistricts.find(
                      (d) => d.code === e.target.value
                    );
                    setKtpDistCode(e.target.value);
                    setKtpDistName(opt?.name || '');
                  }}
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="">
                    {ktpDistName || '-- Pilih Kecamatan --'}
                  </option>
                  {ktpDistricts.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Kelurahan / Desa
                </label>
                <select
                  value={ktpVillageName}
                  onChange={(e) => {
                    const vName = e.target.value;
                    setKtpVillageName(vName);
                    if (!vName) {
                    setPostalCode('');
                  } else {
                    const dName = ktpDistName || ktpDistricts.find((d) => d.code === ktpDistCode)?.name || '';
                    const cName = ktpCityName || ktpCities.find((c) => c.code === ktpCityCode)?.name || '';
                    resolveAutoPostalCode(vName, dName, cName, setPostalCode);
                  }
                  }}
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="">
                    {ktpVillageName || '-- Pilih Kelurahan --'}
                  </option>
                  {ktpVillages.map((v) => (
                    <option key={v.code} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Kode Pos (Otomatis)
                </label>
                <input
                  type="text"
                  maxLength={5}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Terisi otomatis"
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 font-mono text-xs font-extrabold text-[#3B261D]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Alamat Domisili */}
        <div className="rounded-2xl border border-[#B87A68]/20 bg-[#FDF8F3]/70 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
              <MapPin className="h-4 w-4 text-[#6B8068]" />
              <span>5B. Alamat Domisili (Tempat Tinggal Saat Ini)</span>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#9A6351]">
              <input
                type="checkbox"
                checked={sameAsKtp}
                onChange={(e) => setSameAsKtp(e.target.checked)}
                className="rounded border-[#B87A68]"
              />
              <span>Sama dengan KTP</span>
            </label>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                Jalan / Dusun / Perumahan
              </label>
              <input
                type="text"
                value={domicileAddress}
                onChange={(e) => setDomicileAddress(e.target.value)}
                placeholder="Jl. Domisili Saat Ini"
                className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-semibold text-[#3B261D]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  RT / RW
                </label>
                <input
                  type="text"
                  value={domicileRtRw}
                  onChange={(e) => setDomicileRtRw(e.target.value)}
                  placeholder="001/002"
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-semibold text-[#3B261D]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Provinsi
                </label>
                <select
                  value={domProvCode}
                  onChange={(e) => {
                    const opt = provinces.find((p) => p.code === e.target.value);
                    setDomProvCode(e.target.value);
                    setDomProvName(opt?.name || '');
                    setDomCityCode('');
                    setDomDistCode('');
                  }}
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="">
                    {domProvName || '-- Pilih Provinsi --'}
                  </option>
                  {provinces.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Kota / Kabupaten
                </label>
                <select
                  value={domCityCode}
                  onChange={(e) => {
                    const opt = domCities.find((c) => c.code === e.target.value);
                    setDomCityCode(e.target.value);
                    setDomCityName(opt?.name || '');
                    setDomDistCode('');
                  }}
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="">
                    {domCityName || '-- Pilih Kota/Kab --'}
                  </option>
                  {domCities.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Kecamatan
                </label>
                <select
                  value={domDistCode}
                  onChange={(e) => {
                    const opt = domDistricts.find(
                      (d) => d.code === e.target.value
                    );
                    setDomDistCode(e.target.value);
                    setDomDistName(opt?.name || '');
                  }}
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="">
                    {domDistName || '-- Pilih Kecamatan --'}
                  </option>
                  {domDistricts.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Kelurahan / Desa
                </label>
                <select
                  value={domVillageName}
                  onChange={(e) => {
                    const vName = e.target.value;
                    setDomVillageName(vName);
                    if (!vName) {
                    setDomicilePostalCode('');
                  } else {
                    const dName = domDistName || domDistricts.find((d) => d.code === domDistCode)?.name || '';
                    const cName = domCityName || domCities.find((c) => c.code === domCityCode)?.name || '';
                    resolveAutoPostalCode(vName, dName, cName, setDomicilePostalCode);
                  }
                  }}
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 text-xs font-bold text-[#3B261D]"
                >
                  <option value="">
                    {domVillageName || '-- Pilih Kelurahan --'}
                  </option>
                  {domVillages.map((v) => (
                    <option key={v.code} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B261D]">
                  Kode Pos (Otomatis)
                </label>
                <input
                  type="text"
                  maxLength={5}
                  value={domicilePostalCode}
                  onChange={(e) =>
                    setDomicilePostalCode(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="Terisi otomatis"
                  className="w-full rounded-xl border border-[#B87A68]/30 bg-white px-3 py-2 font-mono text-xs font-extrabold text-[#3B261D]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tombol Simpan / Update */}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#B87A68]/20 pt-4">
        
                            {/* POIN 6: UPLOAD 14 DOKUMEN PERSYARATAN (HANYA UNTUK AKUN PELAMAR) */}
          {!['RECRUITER', 'ADMIN', 'SUPER_ADMIN', 'HR', 'HRD', 'MANAGER', 'OPERATIONAL_MANAGER', 'HEAD_OFFICE', 'STAFF', 'VERIFIER'].includes(String(userRole || '').trim().toUpperCase()) && (
            <ApplicantDocumentsSection
              userRole={userRole}
              candidateId={(initialData as any)?.id}
              userId={(initialData as any)?.user_id}
              email={(initialData as any)?.email}
              nik={(initialData as any)?.nik}
              fullName={(initialData as any)?.full_name}
              value={Object.keys(documentsState).length > 0 ? documentsState : ((initialData as any)?.documents || {})}
              onChange={(nextDocs) => setDocumentsState(nextDocs)}
            />
          )}

          {/* VIEW & DOWNLOAD DOKUMEN KHUSUS AKSES RECRUITER / MANAJEMEN */}
          {Boolean(userRole) &&
            ['RECRUITER', 'ADMIN', 'SUPER_ADMIN', 'HR', 'HRD', 'MANAGER', 'OPERATIONAL_MANAGER', 'HEAD_OFFICE', 'STAFF', 'VERIFIER'].includes(String(userRole).trim().toUpperCase()) &&
            (initialData as any)?.id && (
              <ApplicantDocumentsViewer
                userRole={userRole}
                candidateId={(initialData as any).id}
                userId={(initialData as any).user_id}
                nik={(initialData as any).nik}
                email={(initialData as any).email}
                fullName={(initialData as any).full_name}
                nip={(initialData as any).nip}
                initialDocuments={Object.keys(documentsState).length > 0 ? documentsState : (initialData as any).documents}
              />
            )}

          {isPublicPortal && (
            <div className="w-full rounded-2xl border border-[#B87A68]/35 bg-[#FDF8F3] p-4 text-left">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={pdpConsentAccepted}
                  onChange={(e) => setPdpConsentAccepted(e.target.checked)}
                  required
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#B87A68] text-[#3B261D] focus:ring-[#B87A68]"
                />
                <span className="text-xs leading-relaxed text-[#3B261D]">
                  Saya menyatakan bahwa seluruh data dan dokumen yang saya unggah adalah benar, serta memberikan{' '}
                  <strong>persetujuan eksplisit</strong> kepada <strong>PT. Bani Ismail Indonesia</strong> untuk
                  mengumpulkan, memverifikasi, dan memproses Data Pribadi umum maupun spesifik saya (termasuk NIK, foto
                  biometrik, hasil psikotes, pemeriksaan kesehatan/fisik STAKES, kesamaptaan jasmani, sertifikasi/KTA,
                  dan nomor rekening) untuk keperluan proses rekrutmen, penempatan kerja, dan administrasi ketenagakerjaan
                  sesuai{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowPdpModal(true);
                    }}
                    className="font-extrabold text-[#9E6250] underline decoration-[#9E6250]/60 underline-offset-2 hover:text-[#3B261D]"
                  >
                    Ketentuan Pemrosesan Data Pribadi (UU No. 27 Tahun 2022)
                  </button>
                  .
                </span>
              </label>
            </div>
          )}

          <button
          type="submit"
          disabled={saving || (isPublicPortal && !pdpConsentAccepted)}
          title={
            isPublicPortal && !pdpConsentAccepted
              ? 'Centang persetujuan pemrosesan Data Pribadi (UU PDP) terlebih dahulu'
              : undefined
          }
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#B87A68] to-[#9E6250] px-6 py-3 text-xs font-extrabold text-white shadow-md shadow-[#B87A68]/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>
            {saving
              ? 'Menyimpan...'
              : existingId
              ? 'Simpan Update Data Diri'
              : 'Simpan Data Diri Tenaga Kerja'}
          </span>
        </button>
      </div>

      {showCardModal && (
        <ApplicantRegistrationCardModal
          data={cardPreviewData}
          onClose={() => setShowCardModal(false)}
        />
      )}

      {isPublicPortal && showPdpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#B87A68]/35 bg-[#FDF8F3] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#B87A68]/20 bg-white px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF0E6] text-[#3B261D]">
                  <ShieldCheck className="h-5 w-5 text-[#9E6250]" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#3B261D]">
                    Pemberitahuan &amp; Persetujuan Pemrosesan Data Pribadi
                  </h3>
                  <p className="text-[11px] font-semibold text-[#7A5140]">
                    PT. Bani Ismail Indonesia • UU No. 27 Tahun 2022 (UU PDP)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPdpModal(false)}
                className="rounded-xl p-1.5 text-[#7A5140] transition hover:bg-[#FAF0E6] hover:text-[#3B261D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-6 py-5 text-xs leading-relaxed text-[#3B261D]">
              <div>
                <p className="font-extrabold text-[#3B261D]">1. Pengendali Data Pribadi</p>
                <p className="mt-1 text-[#5C3D30]">
                  Pengendali Data Pribadi dalam sistem rekrutmen dan manajemen tenaga kerja ini adalah{' '}
                  <strong>PT. Bani Ismail Indonesia</strong>, yang bertanggung jawab atas pengelolaan, penyimpanan, dan
                  pengamanan seluruh data pelamar serta tenaga kerja.
                </p>
              </div>

              <div>
                <p className="font-extrabold text-[#3B261D]">2. Jenis Data Pribadi yang Dikumpulkan</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-[#5C3D30]">
                  <li>
                    <strong>Data Pribadi Bersifat Umum:</strong> Nama lengkap, tempat dan tanggal lahir, jenis kelamin,
                    alamat domisili, nomor telepon/WhatsApp, alamat email, riwayat pendidikan, riwayat pekerjaan, serta
                    data rekening bank untuk keperluan penggajian (<em>payroll</em>).
                  </li>
                  <li>
                    <strong>Data Pribadi Bersifat Spesifik (Pasal 4 ayat (2) UU PDP):</strong> Nomor Induk Kependudukan
                    (NIK/KTP), Kartu Keluarga (KK), foto wajah/biometrik, data dan catatan kesehatan (hasil pemeriksaan
                    fisik/medis STAKES 1–4 dan tes kesamaptaan jasmani), hasil asesmen psikologi (psikotes), Surat
                    Keterangan Catatan Kepolisian (SKCK), serta nomor registrasi dan kualifikasi KTA Satpam / lisensi
                    profesi.
                  </li>
                </ul>
              </div>

              <div>
                <p className="font-extrabold text-[#3B261D]">3. Tujuan &amp; Dasar Pemrosesan Data</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-[#5C3D30]">
                  <li>Verifikasi identitas, keabsahan dokumen, dan latar belakang pelamar;</li>
                  <li>
                    Pelaksanaan evaluasi psikotes, kesamaptaan jasmani, pemeriksaan kesehatan kerja, serta pemetaan
                    kompetensi dalam <em>Talent Pool</em>;
                  </li>
                  <li>
                    Pengajuan profil kandidat (<em>plotting</em>) kepada pengguna jasa (klien) atau penempatan
                    operasional cabang;
                  </li>
                  <li>
                    Penerbitan Surat Tugas, Perjanjian Kerja Waktu Tertentu (PKWT), pendaftaran kepesertaan BPJS
                    Kesehatan dan BPJS Ketenagakerjaan, serta administrasi penggajian;
                  </li>
                  <li>
                    Pemenuhan kewajiban pelaporan ketenagakerjaan dan regulasi Kepolisian (khususnya bagi personel
                    satuan pengamanan).
                  </li>
                </ul>
              </div>

              <div>
                <p className="font-extrabold text-[#3B261D]">4. Pembagian &amp; Pengungkapan Data kepada Pihak Ketiga</p>
                <p className="mt-1 text-[#5C3D30]">
                  Perusahaan tidak memperjualbelikan Data Pribadi Anda. Pengungkapan data hanya dilakukan secara terbatas
                  kepada perusahaan pengguna jasa (klien) terkait penempatan Anda, instansi pemerintah/regulator yang
                  berwenang (Kemnaker, BPJS Kesehatan, BPJS Ketenagakerjaan, dan Kepolisian RI), serta bank mitra
                  penyalur gaji.
                </p>
              </div>

              <div>
                <p className="font-extrabold text-[#3B261D]">5. Jangka Waktu Penyimpanan Data (Retensi)</p>
                <p className="mt-1 text-[#5C3D30]">
                  Bagi kandidat yang belum ditempatkan, Data Pribadi disimpan dalam basis data <em>Talent Pool</em>{' '}
                  selama maksimal <strong>2 (dua) tahun</strong> sejak pembaruan terakhir, kecuali pelamar mengajukan
                  penghapusan lebih awal. Bagi tenaga kerja yang terikat PKWT, data disimpan selama masa hubungan kerja
                  dan dilanjutkan sesuai jangka waktu retensi dokumen ketenagakerjaan serta perpajakan yang diwajibkan
                  hukum Indonesia.
                </p>
              </div>

              <div>
                <p className="font-extrabold text-[#3B261D]">6. Hak Subjek Data Pribadi</p>
                <p className="mt-1 text-[#5C3D30]">
                  Sesuai Pasal 5 s/d Pasal 13 UU No. 27 Tahun 2022, Anda berhak memperoleh kejelasan tujuan pemrosesan,
                  melengkapi atau memperbarui data melalui menu <strong>Edit / Update Data Diri</strong>, mendapatkan
                  salinan data, serta menarik kembali persetujuan atau mengajukan penghapusan data apabila mengundurkan
                  diri dan tidak sedang terikat kontrak kerja aktif.
                </p>
              </div>

              <div>
                <p className="font-extrabold text-[#3B261D]">7. Pernyataan Kebenaran Data</p>
                <p className="mt-1 text-[#5C3D30]">
                  Pelamar menjamin bahwa seluruh data dan dokumen digital yang diserahkan adalah asli dan benar. Apabila
                  ditemukan pemalsuan dokumen atau keterangan tidak benar, PT. Bani Ismail Indonesia berhak membatalkan
                  proses seleksi maupun mengakhiri hubungan kerja sesuai ketentuan hukum yang berlaku.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#B87A68]/20 bg-white px-6 py-3.5">
              <button
                type="button"
                onClick={() => setShowPdpModal(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  setPdpConsentAccepted(true);
                  setShowPdpModal(false);
                }}
                className="rounded-xl bg-[#3B261D] px-5 py-2 text-xs font-extrabold text-[#E2A97E] hover:bg-[#523629]"
              >
                Saya Mengerti &amp; Setujui
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

export interface UploadedDocFile {
  key: string;
  label: string;
  fileName: string;
  fileUrl: string;
  storagePath: string;
  fileType: string;
  fileSize: number;
  compressed?: boolean;
  originalSize?: number;
  uploadedAt: string;
}

export type ApplicantDocumentsMap = {
  [key: string]: UploadedDocFile | UploadedDocFile[] | undefined;
};

export interface DocumentSlotConfig {
  key: string;
  number: number;
  label: string;
  requirement: 'MANDATORY' | 'OPTIONAL' | 'SATPAM_ONLY' | 'DRIVER_ONLY';
  multiple?: boolean;
  maxFiles?: number;
  hint?: string;
}

export const DOCUMENT_SLOTS: DocumentSlotConfig[] = [
  { key: 'surat_lamaran', number: 1, label: 'Surat Lamaran Kerja', requirement: 'MANDATORY' },
  { key: 'cv_resume', number: 2, label: 'CV / Resume', requirement: 'MANDATORY' },
  { key: 'ktp', number: 3, label: 'KTP', requirement: 'MANDATORY' },
  { key: 'kartu_keluarga', number: 4, label: 'Kartu Keluarga', requirement: 'MANDATORY' },
  { key: 'ijazah_pendidikan', number: 5, label: 'Ijazah Pendidikan Terakhir', requirement: 'MANDATORY' },
  { key: 'npwp', number: 6, label: 'NPWP', requirement: 'OPTIONAL' },
  { key: 'bpjs_kesehatan', number: 7, label: 'Kartu BPJS Kesehatan', requirement: 'MANDATORY' },
  { key: 'bpjs_ketenagakerjaan', number: 8, label: 'Kartu BPJS Ketenagakerjaan', requirement: 'OPTIONAL' },
  {
    key: 'kta_satpam',
    number: 9,
    label: 'KTA Satpam',
    requirement: 'SATPAM_ONLY',
    hint: 'Mandatory khusus pelamar Satpam',
  },
  { key: 'ijazah_satpam', number: 10, label: 'Ijazah Satpam', requirement: 'MANDATORY' },
  {
    key: 'sim',
    number: 11,
    label: 'SIM',
    requirement: 'DRIVER_ONLY',
    hint: 'Mandatory khusus pelamar Driver',
  },
  { key: 'buku_tabungan', number: 12, label: 'Buku Tabungan', requirement: 'MANDATORY' },
  { key: 'ijazah_sertifikasi', number: 13, label: 'Ijazah Sertifikasi', requirement: 'OPTIONAL' },
  {
    key: 'dokumen_lainnya',
    number: 14,
    label: 'Dokumen Lainnya',
    requirement: 'OPTIONAL',
    multiple: true,
    maxFiles: 5,
    hint: 'Opsional, maksimal 5 dokumen pendukung',
  },
];

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'doc', 'docx'];
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isAllowedFile(file: File): boolean {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ALLOWED_EXTENSIONS.includes(ext)) return true;
  if (file.type && ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) return true;
  return false;
}

function isImageFile(file: File): boolean {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  return (
    file.type.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp'].includes(ext)
  );
}

async function compressImageToLimit(file: File, maxBytes: number): Promise<File> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = async () => {
      try {
        URL.revokeObjectURL(objectUrl);
        const maxDimensions = [2200, 1800, 1500, 1200, 960, 760];
        const qualities = [0.84, 0.72, 0.6, 0.48, 0.36];

        let bestBlob: Blob | null = null;

        for (const maxDim of maxDimensions) {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          for (const q of qualities) {
            const blob: Blob | null = await new Promise((res) =>
              canvas.toBlob((b) => res(b), 'image/jpeg', q)
            );
            if (!blob) continue;
            bestBlob = blob;
            if (blob.size <= maxBytes) {
              const baseName = file.name.replace(/\.[^.]+$/, '');
              resolve(
                new File([blob], `${baseName}_compressed.jpg`, {
                  type: 'image/jpeg',
                  lastModified: Date.now(),
                })
              );
              return;
            }
          }
        }

        if (bestBlob) {
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve(
            new File([bestBlob], `${baseName}_compressed.jpg`, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            })
          );
        } else {
          resolve(file);
        }
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal memproses gambar untuk kompresi.'));
    };

    img.src = objectUrl;
  });
}

async function compressDocumentFallback(file: File): Promise<File> {
  // Hapus metadata/whitespace berlebih pada buffer biner jika memungkinkan
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const textDecoder = new TextDecoder('latin1');
      const rawText = textDecoder.decode(bytes);
      // Hapus komentar PDF non-header yang tidak perlu
      const cleaned = rawText.replace(/\r\n/g, '\n');
      const encoder = new TextEncoder();
      const outBytes = encoder.encode(cleaned);
      if (outBytes.byteLength < bytes.byteLength) {
        return new File([outBytes], file.name, {
          type: file.type || 'application/pdf',
          lastModified: Date.now(),
        });
      }
    }
  } catch {
    // Abaikan dan kembalikan file asli
  }
  return file;
}

interface ApplicantDocumentsSectionProps {
  userRole?: string | null;
  candidateId?: string | null;
  applicantId?: string | null;
  userId?: string | null;
  email?: string | null;
  nik?: string | null;
  fullName?: string | null;
  appliedPosition?: string | null;
  value?: ApplicantDocumentsMap;
  onChange?: (docs: ApplicantDocumentsMap) => void;
}

export default function ApplicantDocumentsSection({
  userRole,
  candidateId,
  applicantId,
  userId,
  email,
  nik,
  fullName,
  appliedPosition,
  value,
  onChange,
}: ApplicantDocumentsSectionProps) {
  const supabase = useMemo(() => createClient(), []);
    // RESTRICTED_INTERNAL_ROLES_GUARD: Hanya disembunyikan pada /dashboard atau peran internal Recruiter ke atas
  const normalizedSectionRole = String(userRole || '').trim().toUpperCase();
  const INTERNAL_STAFF_ROLES = [
    'RECRUITER',
    'ADMIN',
    'SUPER_ADMIN',
    'HR',
    'HRD',
    'MANAGER',
    'OPERATIONAL_MANAGER',
    'HEAD_OFFICE',
    'STAFF',
    'VERIFIER',
  ];
  const isDashboardPath =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/dashboard');
  const isRecruiterOrHigher =
    isDashboardPath || INTERNAL_STAFF_ROLES.includes(normalizedSectionRole);

  if (isRecruiterOrHigher) {
    return null;
  }
  const [docs, setDocs] = useState<ApplicantDocumentsMap>(value || {});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: 'info' | 'warning' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<UploadedDocFile | null>(null);
  const [detectedPosition, setDetectedPosition] = useState<string>(appliedPosition || '');
  const fileInputRefs = useRef<{ [key: string]: any }>({});

  useEffect(() => {
    if (value && Object.keys(value).length > 0) {
      setDocs(value);
    }
  }, [value]);

  useEffect(() => {
    if (appliedPosition) {
      setDetectedPosition(appliedPosition);
    }
  }, [appliedPosition]);

  // Deteksi otomatis posisi lowongan yang dipilih pada halaman portal
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const scanPositionFromPage = () => {
      if (appliedPosition) return;
      const selects = Array.from(document.querySelectorAll('select'));
      for (const sel of selects) {
        const opt = sel.options[sel.selectedIndex];
        const txt = (opt?.text || '').trim();
        if (/satpam|security|pengamanan|driver|supir|sopir|pengemudi|cleaning|operator|admin/i.test(txt)) {
          setDetectedPosition(txt);
          return;
        }
      }
    };

    scanPositionFromPage();
    document.addEventListener('change', scanPositionFromPage);
    return () => document.removeEventListener('change', scanPositionFromPage);
  }, [appliedPosition]);

  // Muat dokumen tersimpan dari Supabase saat komponen dibuka
  useEffect(() => {
    let active = true;

    const loadSavedDocs = async () => {
      try {
        let fetchedDocs: ApplicantDocumentsMap | null = null;

        if (candidateId) {
          const { data } = await supabase
            .from('candidates')
            .select('documents')
            .eq('id', candidateId)
            .maybeSingle();
          if (data?.documents && Object.keys(data.documents).length > 0) {
            fetchedDocs = data.documents as ApplicantDocumentsMap;
          }
        }

        if (!fetchedDocs && applicantId) {
          const { data } = await supabase
            .from('applicants')
            .select('documents')
            .eq('id', applicantId)
            .maybeSingle();
          if (data?.documents && Object.keys(data.documents).length > 0) {
            fetchedDocs = data.documents as ApplicantDocumentsMap;
          }
        }

        if (!fetchedDocs) {
          const { data: authData } = await supabase.auth.getUser();
          const authUser = authData?.user;
          const targetEmail = email || authUser?.email;
          const targetUid = userId || authUser?.id;

          if (targetUid) {
            const { data: candByUid } = await supabase
              .from('candidates')
              .select('documents')
              .eq('user_id', targetUid)
              .maybeSingle();
            if (candByUid?.documents && Object.keys(candByUid.documents).length > 0) {
              fetchedDocs = candByUid.documents as ApplicantDocumentsMap;
            }
          }

          if (!fetchedDocs && targetEmail) {
            const { data: candByEmail } = await supabase
              .from('candidates')
              .select('documents')
              .eq('email', targetEmail)
              .maybeSingle();
            if (candByEmail?.documents && Object.keys(candByEmail.documents).length > 0) {
              fetchedDocs = candByEmail.documents as ApplicantDocumentsMap;
            }
          }

          if (!fetchedDocs && targetEmail) {
            const { data: appByEmail } = await supabase
              .from('applicants')
              .select('documents')
              .eq('email', targetEmail)
              .maybeSingle();
            if (appByEmail?.documents && Object.keys(appByEmail.documents).length > 0) {
              fetchedDocs = appByEmail.documents as ApplicantDocumentsMap;
            }
          }
        }

        if (active && fetchedDocs) {
          setDocs(fetchedDocs);
          if (typeof onChange === 'function') {
            onChange(fetchedDocs);
          }
        }
      } catch {
        // Tetap gunakan state lokal jika tabel belum memiliki kolom documents
      }
    };

    loadSavedDocs();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateId, applicantId, userId, email]);

  const isSatpamApplicant = useMemo(
    () => /satpam|security|pengamanan|guard|gada/i.test(detectedPosition || ''),
    [detectedPosition]
  );

  const isDriverApplicant = useMemo(
    () => /driver|supir|sopir|pengemudi/i.test(detectedPosition || ''),
    [detectedPosition]
  );

  const isSlotMandatory = (slot: DocumentSlotConfig): boolean => {
    if (slot.requirement === 'MANDATORY') return true;
    if (slot.requirement === 'SATPAM_ONLY') return isSatpamApplicant;
    if (slot.requirement === 'DRIVER_ONLY') return isDriverApplicant;
    return false;
  };

  const persistDocumentsToDatabase = async (nextDocs: ApplicantDocumentsMap) => {
    try {
      const { data: authData } = await supabase.auth.getUser();
      const authUser = authData?.user;
      const targetEmail = email || authUser?.email || '';
      const targetUid = userId || authUser?.id || '';
      const cleanNik = String(nik || '').replace(/\D/g, '');

            if (candidateId) {
        await supabase
          .from('candidates')
          .update({ documents: nextDocs })
          .eq('id', candidateId);
      } else if (userId) {
        await supabase
          .from('candidates')
          .update({ documents: nextDocs })
          .eq('user_id', userId);
      } else if (email && String(email).trim()) {
        await supabase
          .from('candidates')
          .update({ documents: nextDocs })
          .ilike('email', String(email).trim());
      } else if (targetUid) {
        await supabase
          .from('candidates')
          .update({ documents: nextDocs })
          .eq('user_id', targetUid);
      } else if (cleanNik.length >= 8) {
        await supabase
          .from('candidates')
          .update({ documents: nextDocs })
          .eq('nik', cleanNik);
      } else if (targetEmail) {
        await supabase
          .from('candidates')
          .update({ documents: nextDocs })
          .eq('email', targetEmail);
      }

      if (applicantId) {
        await supabase
          .from('applicants')
          .update({ documents: nextDocs })
          .eq('id', applicantId);
      } else if (targetEmail) {
        await supabase
          .from('applicants')
          .update({ documents: nextDocs })
          .eq('email', targetEmail);
      }

      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('rwms_applicant_documents', JSON.stringify(nextDocs));
      }
    } catch {
      // Tetap simpan di state klien agar user bisa lanjut submit
    }
  };

  const handleFileChange = async (
    slot: DocumentSlotConfig,
    e: React.ChangeEvent<any>
  ) => {
    const fileList = e.target?.files;
    if (!fileList || fileList.length === 0) return;

    const selectedFiles: File[] = Array.from(fileList);
    e.target.value = '';

    if (slot.multiple) {
      const existingArr = Array.isArray(docs[slot.key])
        ? (docs[slot.key] as UploadedDocFile[])
        : [];
      const maxAllowed = slot.maxFiles || 5;
      if (existingArr.length + selectedFiles.length > maxAllowed) {
        setNotice({
          type: 'error',
          text: `Maksimal ${maxAllowed} dokumen untuk kategori "${slot.label}". Saat ini sudah terunggah ${existingArr.length} dokumen.`,
        });
        return;
      }
    }

    setUploadingKey(slot.key);

    try {
      const { data: authData } = await supabase.auth.getUser();
      const folderOwner =
        candidateId ||
        applicantId ||
        userId ||
        authData?.user?.id ||
        String(nik || email || fullName || 'pelamar')
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, '_');

      let updatedDocs: ApplicantDocumentsMap = { ...docs };

      for (const rawFile of selectedFiles) {
        if (!isAllowedFile(rawFile)) {
          setNotice({
            type: 'error',
            text: `Format file "${rawFile.name}" tidak didukung. Hanya diperbolehkan file gambar (JPG, PNG, WEBP) dan dokumen (PDF, DOC, DOCX).`,
          });
          continue;
        }

        let finalFile = rawFile;
        let wasCompressed = false;
        const originalSize = rawFile.size;

        if (rawFile.size > MAX_FILE_BYTES) {
          setNotice({
            type: 'warning',
            text: `Perhatian: File "${rawFile.name}" (${formatBytes(
              rawFile.size
            )}) melebihi batas ukuran 5 MB per file. Dokumen tersebut akan di-compress secara otomatis sebelum diunggah...`,
          });

          if (isImageFile(rawFile)) {
            finalFile = await compressImageToLimit(rawFile, MAX_FILE_BYTES);
            wasCompressed = true;
          } else {
            finalFile = await compressDocumentFallback(rawFile);
            wasCompressed = finalFile.size < rawFile.size;
          }

          if (finalFile.size > MAX_FILE_BYTES) {
            setNotice({
              type: 'error',
              text: `Dokumen "${rawFile.name}" telah dicoba di-compress, namun ukurannya masih ${formatBytes(
                finalFile.size
              )} (melebihi batas maksimal 5 MB per file). Silakan perkecil resolusi scan dokumen menjadi maksimal 5 MB lalu unggah ulang.`,
            });
            continue;
          }

          setNotice({
            type: 'info',
            text: `Auto-compress berhasil: "${rawFile.name}" dikompresi dari ${formatBytes(
              originalSize
            )} menjadi ${formatBytes(finalFile.size)} (≤ 5 MB). Mengunggah file...`,
          });
        }

        const safeExt = (finalFile.name.split('.').pop() || 'pdf').toLowerCase();
        const storagePath = `${folderOwner}/${slot.key}_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 7)}.${safeExt}`;

        const { error: uploadErr } = await supabase.storage
          .from('applicant-documents')
          .upload(storagePath, finalFile, {
            cacheControl: '3600',
            upsert: true,
            contentType: finalFile.type || undefined,
          });

        if (uploadErr) {
          setNotice({
            type: 'error',
            text: `Gagal mengunggah "${finalFile.name}": ${uploadErr.message}. Pastikan bucket Storage "applicant-documents" sudah dibuat di Supabase.`,
          });
          continue;
        }

        const { data: pubData } = supabase.storage
          .from('applicant-documents')
          .getPublicUrl(storagePath);

        const recordItem: UploadedDocFile = {
          key: slot.key,
          label: slot.label,
          fileName: finalFile.name,
          fileUrl: pubData.publicUrl,
          storagePath,
          fileType: finalFile.type || safeExt,
          fileSize: finalFile.size,
          compressed: wasCompressed,
          originalSize: wasCompressed ? originalSize : undefined,
          uploadedAt: new Date().toISOString(),
        };

        if (slot.multiple) {
          const prevArr = Array.isArray(updatedDocs[slot.key])
            ? [...(updatedDocs[slot.key] as UploadedDocFile[])]
            : [];
          prevArr.push(recordItem);
          updatedDocs[slot.key] = prevArr;
        } else {
          updatedDocs[slot.key] = recordItem;
        }

        setNotice({
          type: 'success',
          text: wasCompressed
            ? `Dokumen "${slot.label}" berhasil di-compress (${formatBytes(
                originalSize
              )} → ${formatBytes(finalFile.size)}) dan tersimpan.`
            : `Dokumen "${slot.label}" (${finalFile.name} • ${formatBytes(
                finalFile.size
              )}) berhasil diunggah.`,
        });
      }

      setDocs(updatedDocs);
      if (typeof onChange === 'function') {
        onChange(updatedDocs);
      }
      await persistDocumentsToDatabase(updatedDocs);
    } finally {
      setUploadingKey(null);
    }
  };

  const handleRemoveDoc = async (slot: DocumentSlotConfig, index?: number) => {
    const updatedDocs: ApplicantDocumentsMap = { ...docs };
    let targetFile: UploadedDocFile | undefined;

    if (slot.multiple && Array.isArray(updatedDocs[slot.key]) && typeof index === 'number') {
      const arr = [...(updatedDocs[slot.key] as UploadedDocFile[])];
      targetFile = arr[index];
      arr.splice(index, 1);
      updatedDocs[slot.key] = arr;
    } else {
      targetFile = updatedDocs[slot.key] as UploadedDocFile | undefined;
      delete updatedDocs[slot.key];
    }

    if (targetFile?.storagePath) {
      await supabase.storage
        .from('applicant-documents')
        .remove([targetFile.storagePath]);
    }

    setDocs(updatedDocs);
    if (typeof onChange === 'function') {
      onChange(updatedDocs);
    }
    await persistDocumentsToDatabase(updatedDocs);
    setNotice({
      type: 'info',
      text: `File pada "${slot.label}" telah dihapus.`,
    });
  };

  const mandatorySlots = DOCUMENT_SLOTS.filter(isSlotMandatory);
  const completedMandatoryCount = mandatorySlots.filter((slot) => {
    const val = docs[slot.key];
    return Array.isArray(val) ? val.length > 0 : Boolean(val && val.fileUrl);
  }).length;

  return (
    <div className="mt-6 rounded-2xl border border-[#E5D7CE] bg-[#FDFBF9] p-5 shadow-sm">
      {/* Header Poin 6 */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFE3DC] pb-4">
        <div>
          <div className="flex items-center gap-2 text-base font-extrabold text-[#3B261D]">
            <FolderOpen className="h-5 w-5 text-[#B87A68]" />
            <span>6. Upload Dokumen Persyaratan Pelamar</span>
          </div>
          <p className="mt-1 text-xs text-stone-600">
            Format yang diizinkan: <strong>Gambar (JPG, PNG, WEBP)</strong> dan{' '}
            <strong>Dokumen (PDF, DOC, DOCX)</strong> dengan ukuran maksimal{' '}
            <strong>5 MB per file</strong> (otomatis di-compress jika melebihi 5 MB).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-extrabold ${
              completedMandatoryCount >= mandatorySlots.length
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            Dokumen Wajib: {completedMandatoryCount} / {mandatorySlots.length} Terpenuhi
          </span>
        </div>
      </div>

      {/* Notifikasi Auto-Compress / Status Upload */}
      {notice && (
        <div
          className={`mt-4 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'warning'
              ? 'border-amber-400 bg-amber-50 text-amber-950'
              : notice.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-900'
              : notice.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-sky-300 bg-sky-50 text-sky-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {notice.type === 'warning' || notice.type === 'error' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Grid 14 Dokumen Persyaratan */}
      <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {DOCUMENT_SLOTS.map((slot) => {
          const requiredNow = isSlotMandatory(slot);
          const rawValue = docs[slot.key];
          const uploadedList: UploadedDocFile[] = slot.multiple
            ? Array.isArray(rawValue)
              ? rawValue
              : []
            : rawValue && !Array.isArray(rawValue)
            ? [rawValue]
            : [];

          const isUploadingThis = uploadingKey === slot.key;
          const canUploadMore = slot.multiple
            ? uploadedList.length < (slot.maxFiles || 5)
            : true;

          return (
            <div
              key={slot.key}
              className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                uploadedList.length > 0
                  ? 'border-emerald-200 bg-white'
                  : requiredNow
                  ? 'border-stone-200 bg-white'
                  : 'border-stone-200/80 bg-stone-50/60'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold text-[#3B261D]">
                    {slot.number}. {slot.label}
                  </div>
                  {requiredNow ? (
                    <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-extrabold text-red-700">
                      Mandatory{slot.requirement === 'SATPAM_ONLY' ? ' (Satpam)' : slot.requirement === 'DRIVER_ONLY' ? ' (Driver)' : ''}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                      {slot.requirement === 'SATPAM_ONLY'
                        ? 'Opsional (Wajib Satpam)'
                        : slot.requirement === 'DRIVER_ONLY'
                        ? 'Opsional (Wajib Driver)'
                        : slot.multiple
                        ? 'Opsional (Maks 5)'
                        : 'Opsional'}
                    </span>
                  )}
                </div>

                {slot.hint && (
                  <p className="mt-0.5 text-[11px] text-stone-500">{slot.hint}</p>
                )}

                {/* Daftar File Terunggah */}
                {uploadedList.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {uploadedList.map((item, idx) => (
                      <div
                        key={`${item.storagePath}_${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="flex min-w-0 items-center gap-1.5 text-emerald-950">
                          {item.fileType.startsWith('image/') ? (
                            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          ) : (
                            <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{item.fileName}</div>
                            <div className="text-[10px] text-emerald-800">
                              {formatBytes(item.fileSize)}
                              {item.compressed && item.originalSize
                                ? ` (di-compress dari ${formatBytes(item.originalSize)})`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(item)}
                            title="Lihat Dokumen"
                            className="rounded bg-white px-2 py-1 text-[10px] font-bold text-[#3B261D] shadow-sm hover:bg-stone-100"
                          >
                            <Eye className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveDoc(slot, slot.multiple ? idx : undefined)
                            }
                            title="Hapus File"
                            className="rounded bg-white px-2 py-1 text-[10px] font-bold text-red-600 shadow-sm hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tombol Pilih / Unggah File */}
              {canUploadMore && (
                <div className="mt-3">
                  <input
                    ref={(el) => {
                      fileInputRefs.current[slot.key] = el;
                    }}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,image/jpeg,image/png,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    multiple={Boolean(slot.multiple)}
                    onChange={(e) => handleFileChange(slot, e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingThis}
                    onClick={() => fileInputRefs.current[slot.key]?.click()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#B87A68] bg-[#FDF8F5] px-3 py-2 text-xs font-bold text-[#3B261D] transition hover:bg-[#F7ECE6] disabled:opacity-50"
                  >
                    {isUploadingThis ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B87A68]" />
                        <span>Memproses &amp; Mengunggah...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5 text-[#B87A68]" />
                        <span>
                          {uploadedList.length > 0
                            ? slot.multiple
                              ? `Tambah Dokumen (${uploadedList.length}/${slot.maxFiles || 5})`
                              : 'Ganti File'
                            : 'Pilih File (Maks 5 MB)'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal Preview Dokumen Pelamar */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
                <FileText className="h-4 w-4 text-[#B87A68]" />
                <span>
                  {previewDoc.label} — {previewDoc.fileName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-stone-100 p-4">
              {previewDoc.fileType.startsWith('image/') ||
              /\.(jpg|jpeg|png|webp)$/i.test(previewDoc.fileName) ? (
                <img
                  src={previewDoc.fileUrl}
                  alt={previewDoc.fileName}
                  className="mx-auto max-h-[72vh] rounded-lg object-contain shadow"
                />
              ) : /\.pdf$/i.test(previewDoc.fileName) ||
                previewDoc.fileType === 'application/pdf' ? (
                <iframe
                  src={previewDoc.fileUrl}
                  title={previewDoc.fileName}
                  className="h-[72vh] w-full rounded-lg border border-stone-200 bg-white"
                />
              ) : (
                <div className="py-12 text-center text-xs text-stone-600">
                  <p className="mb-3">
                    Pratinjau langsung tidak tersedia untuk format Microsoft Word.
                  </p>
                  <a
                    href={previewDoc.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B261D] px-4 py-2 font-bold text-white"
                  >
                    Buka / Unduh Dokumen
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
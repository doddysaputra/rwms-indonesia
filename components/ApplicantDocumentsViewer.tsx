'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  ApplicantDocumentsMap,
  DOCUMENT_SLOTS,
  UploadedDocFile,
} from '@/components/ApplicantDocumentsSection';
import {
  Download,
  Eye,
  FileCheck2,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Lock,
  X,
} from 'lucide-react';

interface ApplicantDocumentsViewerProps {
  candidateId?: string | null;
  applicantId?: string | null;
  userId?: string | null;
  nik?: string | null;
  email?: string | null;
  fullName?: string | null;
  nip?: string | null;
  userRole?: string | null;
  initialDocuments?: ApplicantDocumentsMap | null;
}

const RESTRICTED_APPLICANT_ROLES = ['APPLICANT', 'CANDIDATE', 'PELAMAR'];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ApplicantDocumentsViewer({
  candidateId,
  applicantId,
  userId,
  nik,
  email,
  fullName,
  nip,
  userRole,
  initialDocuments,
}: ApplicantDocumentsViewerProps) {
  const supabase = useMemo(() => createClient(), []);
  const [docs, setDocs] = useState<ApplicantDocumentsMap>(initialDocuments || {});
  const [loading, setLoading] = useState<boolean>(true);
  const [downloadingAll, setDownloadingAll] = useState<boolean>(false);
  const [previewDoc, setPreviewDoc] = useState<UploadedDocFile | null>(null);
  const [openingPreviewKey, setOpeningPreviewKey] = useState<string | null>(null);

  const normalizedRole = String(userRole || 'RECRUITER').trim().toUpperCase();
  const hasRecruiterOrHigherAccess =
    !RESTRICTED_APPLICANT_ROLES.includes(normalizedRole);

  useEffect(() => {
    if (!hasRecruiterOrHigherAccess) return;
    let active = true;

    const fetchDocs = async () => {
      setLoading(true);
      try {
        let mergedDocs: ApplicantDocumentsMap = { ...(initialDocuments || {}) };

        if (candidateId) {
          const { data } = await supabase
            .from('candidates')
            .select('documents, user_id, email, nik')
            .eq('id', candidateId)
            .maybeSingle();
          if (data?.documents) {
            mergedDocs = { ...mergedDocs, ...(data.documents as ApplicantDocumentsMap) };
          }
        }

        if (applicantId) {
          const { data } = await supabase
            .from('applicants')
            .select('documents, email, nik')
            .eq('id', applicantId)
            .maybeSingle();
          if (data?.documents) {
            mergedDocs = { ...(data.documents as ApplicantDocumentsMap), ...mergedDocs };
          }
        }

        if (Object.keys(mergedDocs).length === 0 && userId) {
          const { data } = await supabase
            .from('candidates')
            .select('documents')
            .eq('user_id', userId)
            .maybeSingle();
          if (data?.documents) {
            mergedDocs = { ...(data.documents as ApplicantDocumentsMap) };
          }
        }

        if (Object.keys(mergedDocs).length === 0 && nik) {
          const cleanNik = String(nik).replace(/\D/g, '');
          if (cleanNik.length >= 8) {
            const { data } = await supabase
              .from('candidates')
              .select('documents')
              .eq('nik', cleanNik)
              .maybeSingle();
            if (data?.documents) {
              mergedDocs = { ...(data.documents as ApplicantDocumentsMap) };
            }
          }
        }

        if (Object.keys(mergedDocs).length === 0 && email) {
          const { data } = await supabase
            .from('candidates')
            .select('documents')
            .eq('email', email)
            .maybeSingle();
          if (data?.documents) {
            mergedDocs = { ...(data.documents as ApplicantDocumentsMap) };
          } else {
            const { data: appData } = await supabase
              .from('applicants')
              .select('documents')
              .eq('email', email)
              .maybeSingle();
            if (appData?.documents) {
              mergedDocs = { ...(appData.documents as ApplicantDocumentsMap) };
            }
          }
        }

        if (active) {
          setDocs(mergedDocs);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchDocs();
    return () => {
      active = false;
    };
  }, [
    candidateId,
    applicantId,
    userId,
    nik,
    email,
    initialDocuments,
    hasRecruiterOrHigherAccess,
    supabase,
  ]);

  if (!hasRecruiterOrHigherAccess) {
    return null;
  }

  const allUploadedFiles: UploadedDocFile[] = [];
  for (const slot of DOCUMENT_SLOTS) {
    const val = docs[slot.key];
    if (Array.isArray(val)) {
      allUploadedFiles.push(...val);
    } else if (val && val.fileUrl) {
      allUploadedFiles.push(val);
    }
  }

  const resolveSignedDocUrl = async (item: UploadedDocFile): Promise<string> => {
    try {
      const res = await fetch('/api/documents/signed-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storagePath: item.storagePath,
          fileUrl: item.fileUrl,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.signedUrl) return String(json.signedUrl);
      }
    } catch {
      // Fallback ke fileUrl
    }
    return item.fileUrl;
  };

  const handleOpenSecurePreview = async (item: UploadedDocFile) => {
    const key = item.storagePath || item.fileName;
    setOpeningPreviewKey(key);
    try {
      const secureUrl = await resolveSignedDocUrl(item);
      setPreviewDoc({ ...item, fileUrl: secureUrl });
    } finally {
      setOpeningPreviewKey(null);
    }
  };

  const triggerDownload = async (item: UploadedDocFile, preResolvedUrl?: string) => {
    const targetUrl = preResolvedUrl || (await resolveSignedDocUrl(item));
    try {
      const response = await fetch(targetUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const ownerPrefix = String(nip || nik || fullName || 'Pelamar')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '_');
      const docTitle = item.label.replace(/[^a-zA-Z0-9_-]/g, '_');
      const ext = (item.fileName.split('.').pop() || 'pdf').toLowerCase();

      a.href = url;
      a.download = `${ownerPrefix}_${docTitle}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDownloadAll = async () => {
    if (allUploadedFiles.length === 0) return;
    setDownloadingAll(true);
    try {
      let batchMap: Record<string, string> = {};
      try {
        const res = await fetch('/api/documents/signed-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: allUploadedFiles.map((f) => ({
              storagePath: f.storagePath,
              fileUrl: f.fileUrl,
            })),
          }),
        });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.items)) {
            json.items.forEach((entry: { storagePath?: string; signedUrl?: string }) => {
              if (entry?.storagePath && entry?.signedUrl) {
                batchMap[entry.storagePath] = entry.signedUrl;
              }
            });
          }
        }
      } catch {
        // Fallback per-item
      }

      for (const item of allUploadedFiles) {
        const resolved = item.storagePath ? batchMap[item.storagePath] : undefined;
        await triggerDownload(item, resolved);
        await new Promise((r) => setTimeout(r, 350));
      }
    } finally {
      setDownloadingAll(false);
    }
  };

  return (
    <div className="my-4 rounded-2xl border border-[#E5D7CE] bg-[#FDFBF9] p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE3DC] pb-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-[#B87A68]" />
          <div>
            <h4 className="text-xs font-extrabold text-[#3B261D]">
              Dokumen Persyaratan Pelamar (Akses Terproteksi Signed URL 15 Menit)
            </h4>
            <p className="text-[11px] text-stone-500">
              {allUploadedFiles.length} file terunggah dari 14 kategori dokumen pelamar
            </p>
          </div>
        </div>

        {allUploadedFiles.length > 0 && (
          <button
            type="button"
            disabled={downloadingAll}
            onClick={handleDownloadAll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B261D] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#523629] disabled:opacity-50"
          >
            {downloadingAll ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E2A97E]" />
            ) : (
              <Download className="h-3.5 w-3.5 text-[#E2A97E]" />
            )}
            <span>Download Semua ({allUploadedFiles.length})</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-6 text-center text-xs text-stone-500">
          Memuat daftar dokumen pelamar...
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {DOCUMENT_SLOTS.map((slot) => {
            const rawVal = docs[slot.key];
            const items: UploadedDocFile[] = Array.isArray(rawVal)
              ? rawVal
              : rawVal && rawVal.fileUrl
              ? [rawVal]
              : [];

            return (
              <div
                key={slot.key}
                className={`rounded-xl border p-2.5 text-xs ${
                  items.length > 0
                    ? 'border-emerald-200 bg-white'
                    : 'border-stone-200/80 bg-stone-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#3B261D]">
                    {slot.number}. {slot.label}
                  </span>
                  {items.length > 0 ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                      {items.length} File
                    </span>
                  ) : (
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-400">
                      Kosong
                    </span>
                  )}
                </div>

                {items.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {items.map((item, idx) => (
                      <div
                        key={`${item.storagePath}_${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          {item.fileType.startsWith('image/') ? (
                            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          ) : (
                            <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-stone-800">
                              {item.fileName}
                            </div>
                            <div className="text-[10px] text-stone-500">
                              {formatBytes(item.fileSize)}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenSecurePreview(item)}
                            disabled={openingPreviewKey === (item.storagePath || item.fileName)}
                            title="View / Pratinjau Dokumen"
                            className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-1 text-[10px] font-bold text-[#3B261D] hover:bg-stone-100"
                          >
                            <Eye className="h-3 w-3" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerDownload(item)}
                            title="Download Dokumen"
                            className="inline-flex items-center gap-1 rounded bg-[#3B261D] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#523629]"
                          >
                            <Download className="h-3 w-3 text-[#E2A97E]" />
                            <span>Unduh</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal View / Pratinjau Dokumen untuk Recruiter */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#3B261D]">
                <FileText className="h-4 w-4 text-[#B87A68]" />
                <span>
                  {previewDoc.label} — {previewDoc.fileName}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => triggerDownload(previewDoc)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#3B261D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#523629]"
                >
                  <Download className="h-3.5 w-3.5 text-[#E2A97E]" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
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
                    Format dokumen Word siap diunduh untuk dibuka di Microsoft Word.
                  </p>
                  <button
                    type="button"
                    onClick={() => triggerDownload(previewDoc)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B261D] px-4 py-2 font-bold text-white"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download {previewDoc.fileName}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
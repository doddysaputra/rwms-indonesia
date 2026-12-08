import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

const BUCKET_NAME = 'applicant-documents';
const SIGNED_URL_TTL_SECONDS = 900; // 15 menit

function extractStoragePath(storagePath?: string | null, fileUrl?: string | null): string {
  const cleanDirect = String(storagePath || '').trim().replace(/^\/+/, '');
  if (cleanDirect) return cleanDirect;

  const rawUrl = String(fileUrl || '').trim();
  if (!rawUrl) return '';

  const marker = `/storage/v1/object/public/${BUCKET_NAME}/`;
  const idx = rawUrl.indexOf(marker);
  if (idx !== -1) {
    return decodeURIComponent(rawUrl.slice(idx + marker.length).split('?')[0]);
  }

  const signMarker = `/storage/v1/object/sign/${BUCKET_NAME}/`;
  const sIdx = rawUrl.indexOf(signMarker);
  if (sIdx !== -1) {
    return decodeURIComponent(rawUrl.slice(sIdx + signMarker.length).split('?')[0]);
  }

  return '';
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, message: 'Sesi login tidak valid untuk mengakses dokumen.' },
        { status: 401 }
      );
    }

    const { data: staffProfile } = await supabase
      .from('user_profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .maybeSingle();

    const isStaffActive = Boolean(staffProfile && staffProfile.is_active !== false);

    const body = await request.json();
    const items: Array<{ storagePath?: string | null; fileUrl?: string | null }> =
      Array.isArray(body?.items)
        ? body.items
        : [{ storagePath: body?.storagePath, fileUrl: body?.fileUrl }];

    if (!isStaffActive) {
      // Validasi pelamar hanya boleh mengakses folder miliknya sendiri
      const userEmail = String(user.email || '').trim().toLowerCase();
      const { data: ownCand } = await supabase
        .from('candidates')
        .select('id, nik, email')
        .or(`user_id.eq.${user.id},email.ilike.${userEmail}`)
        .limit(1)
        .maybeSingle();

      if (!ownCand) {
        return NextResponse.json(
          { ok: false, message: 'Akses ditolak: Anda tidak memiliki otorisasi dokumen ini.' },
          { status: 403 }
        );
      }
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const storageClient =
      supabaseUrl && serviceRoleKey
        ? createAdminClient(supabaseUrl, serviceRoleKey, {
            auth: { autoRefreshToken: false, persistSession: false },
          })
        : supabase;

    const results = await Promise.all(
      items.map(async (item) => {
        const cleanPath = extractStoragePath(item?.storagePath, item?.fileUrl);
        if (!cleanPath) {
          return {
            storagePath: item?.storagePath || '',
            signedUrl: item?.fileUrl || '',
            mode: 'fallback_url',
          };
        }

        const { data, error } = await storageClient.storage
          .from(BUCKET_NAME)
          .createSignedUrl(cleanPath, SIGNED_URL_TTL_SECONDS);

        if (error || !data?.signedUrl) {
          return {
            storagePath: cleanPath,
            signedUrl: item?.fileUrl || '',
            mode: 'fallback_url',
          };
        }

        return {
          storagePath: cleanPath,
          signedUrl: data.signedUrl,
          mode: 'signed_url',
        };
      })
    );

    return NextResponse.json({
      ok: true,
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
      signedUrl: results[0]?.signedUrl || '',
      items: results,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : 'Gagal membuat tautan aman dokumen.',
      },
      { status: 500 }
    );
  }
}
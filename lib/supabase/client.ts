'use client';

import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Konfigurasi NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY belum ditemukan pada environment variables.'
    );
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}

export interface SupabaseDiagnosticsResult {
  ok: boolean;
  httpStatus: number;
  endpointTested: string;
  message: string;
  responseBody: string;
  latencyMs: number;
}

/**
 * Pengujian koneksi kompatibel penuh dengan Supabase Publishable Key (sb_publishable_...)
 * Menggunakan /auth/v1/health dengan header apikey + query ringan ke tabel branches.
 */
export async function testSupabaseConnection(): Promise<SupabaseDiagnosticsResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  const apiKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !apiKey) {
    return {
      ok: false,
      httpStatus: 0,
      endpointTested: 'ENV_CHECK',
      message: 'NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY kosong.',
      responseBody: 'Missing environment variables',
      latencyMs: 0,
    };
  }

  const start = performance.now();
  const healthUrl = `${supabaseUrl}/auth/v1/health`;

  try {
    const healthRes = await fetch(healthUrl, {
      method: 'GET',
      headers: {
        apikey: apiKey,
        Accept: 'application/json',
      },
    });

    const healthBody = await healthRes.text();
    const latencyMs = Math.round(performance.now() - start);

    if (!healthRes.ok) {
      return {
        ok: false,
        httpStatus: healthRes.status,
        endpointTested: healthUrl,
        message: `Auth Health gagal dengan HTTP ${healthRes.status}. Pastikan Publishable Key valid.`,
        responseBody: healthBody || '(empty response body)',
        latencyMs,
      };
    }

    // Lanjutkan uji query PostgREST ke tabel master public.branches
    const supabase = createClient();
    const { data, error } = await supabase
      .from('branches')
      .select('id, code, name')
      .limit(3);

    const totalLatency = Math.round(performance.now() - start);

    if (error) {
      return {
        ok: false,
        httpStatus: 400,
        endpointTested: `${supabaseUrl}/rest/v1/branches`,
        message: `Auth OK, namun query tabel branches gagal: ${error.message}`,
        responseBody: JSON.stringify(error, null, 2),
        latencyMs: totalLatency,
      };
    }

    return {
      ok: true,
      httpStatus: 200,
      endpointTested: `${healthUrl} + /rest/v1/branches`,
      message: `Koneksi Supabase aktif (${data?.length ?? 0} sampel cabang terbaca).`,
      responseBody: JSON.stringify({ authHealth: JSON.parse(healthBody || '{}'), sampleBranches: data }, null, 2),
      latencyMs: totalLatency,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      httpStatus: 0,
      endpointTested: healthUrl,
      message: err instanceof Error ? err.message : 'Gagal menghubungi server Supabase.',
      responseBody: String(err),
      latencyMs: Math.round(performance.now() - start),
    };
  }
}

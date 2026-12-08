import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ ok: false, logs: [] }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const moduleFilter = String(searchParams.get('module') || '').trim();

    const db = getServiceClient() || supabase;
    let query = db
      .from('system_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (moduleFilter) {
      query = query.eq('module', moduleFilter);
    }

    const { data, error } = await query;

    if (error) {
      const missingTable =
        error.code === '42P01' ||
        String(error.message || '').toLowerCase().includes('does not exist');
      return NextResponse.json({
        ok: true,
        tableMissing: missingTable,
        logs: [],
        message: missingTable
          ? 'Tabel system_audit_logs belum dibuat di Supabase.'
          : error.message,
      });
    }

    return NextResponse.json({
      ok: true,
      tableMissing: false,
      logs: data || [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        logs: [],
        message: err instanceof Error ? err.message : 'Gagal memuat audit log.',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, message: 'Tidak terautentikasi.' },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('full_name, role')
      .eq('id', user.id)
      .maybeSingle();

    const body = await request.json();
    const db = getServiceClient() || supabase;

    const insertRow = {
      actor_id: user.id,
      actor_email: user.email || '-',
      actor_name: profile?.full_name || user.email || 'Staf Sistem',
      actor_role: profile?.role || 'STAFF',
      module: String(body?.module || 'SYSTEM').trim(),
      action: String(body?.action || 'ACTION').trim(),
      entity_type: body?.entityType ? String(body.entityType).trim() : null,
      entity_id: body?.entityId ? String(body.entityId).trim() : null,
      reference_number: body?.referenceNumber ? String(body.referenceNumber).trim() : null,
      target_name: body?.targetName ? String(body.targetName).trim() : null,
      details: body?.details ? String(body.details).trim() : null,
    };

    const { error } = await db.from('system_audit_logs').insert(insertRow);

    if (error) {
      return NextResponse.json({
        ok: false,
        tableMissing: error.code === '42P01',
        message: error.message,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : 'Gagal mencatat audit log.',
      },
      { status: 500 }
    );
  }
}
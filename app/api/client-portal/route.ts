import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import {
  createClientPortalToken,
  verifyClientPortalToken,
} from '@/lib/clientPortalToken';

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// POST dengan mode=generate-link digunakan staf internal di Database User
// POST dengan mode=review digunakan PIC Klien untuk menyetujui/menolak kandidat
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mode = String(body?.mode || 'review').trim();

    if (mode === 'generate-link') {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return NextResponse.json(
          { ok: false, message: 'Sesi login staf tidak valid.' },
          { status: 401 }
        );
      }

      const clientUserId = String(body?.clientUserId || '').trim();
      if (!clientUserId) {
        return NextResponse.json(
          { ok: false, message: 'ID User Klien tidak valid.' },
          { status: 400 }
        );
      }

      const token = createClientPortalToken(clientUserId);
      return NextResponse.json({
        ok: true,
        token,
        portalPath: `/client/${token}`,
      });
    }

    // Mode review kandidat oleh PIC Klien
    const token = String(body?.token || '').trim();
    const clientUserId = verifyClientPortalToken(token);
    if (!clientUserId) {
      return NextResponse.json(
        { ok: false, message: 'Tautan Portal Klien tidak valid atau telah kedaluwarsa.' },
        { status: 403 }
      );
    }

    const reservationId = String(body?.reservationId || '').trim();
    const decision = String(body?.decision || '').trim().toUpperCase();
    const reviewerName = String(body?.reviewerName || '').trim();
    const reviewNotes = String(body?.reviewNotes || '').trim();

    if (!reservationId || !['APPROVED', 'REJECTED'].includes(decision)) {
      return NextResponse.json(
        { ok: false, message: 'Data keputusan persetujuan kandidat tidak lengkap.' },
        { status: 400 }
      );
    }

    if (!reviewerName) {
      return NextResponse.json(
        { ok: false, message: 'Nama PIC / Pejabat Penyetuju Klien wajib diisi.' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const db = getServiceClient() || supabase;

    // Verifikasi reservasi benar-benar milik Job Order perusahaan klien ini
    const { data: resv, error: resvErr } = await db
      .from('job_order_reservations')
      .select(
        'id, job_order_id, candidate_id, status, notes, job_orders!inner(id, job_order_code, client_user_id), candidates(id, nip, full_name)'
      )
      .eq('id', reservationId)
      .eq('job_orders.client_user_id', clientUserId)
      .maybeSingle();

    if (resvErr || !resv) {
      return NextResponse.json(
        { ok: false, message: 'Data reservasi kandidat tidak ditemukan untuk klien ini.' },
        { status: 404 }
      );
    }

    const { data: clientInfo } = await db
      .from('client_users')
      .select('user_code, user_name')
      .eq('id', clientUserId)
      .maybeSingle();

    const stamp = new Date().toLocaleString('id-ID');
    const decisionLabel =
      decision === 'APPROVED' ? 'DISETUJUI KLIEN' : 'DITOLAK KLIEN';
    const auditNote = `[Portal Klien • ${decisionLabel} oleh ${reviewerName} (${stamp})${
      reviewNotes ? `: ${reviewNotes}` : ''
    }]`;
    const mergedNotes = resv.notes ? `${resv.notes} | ${auditNote}` : auditNote;

    const { error: updErr } = await db
      .from('job_order_reservations')
      .update({
        status: decision,
        notes: mergedNotes,
      })
      .eq('id', reservationId);

    if (updErr) {
      return NextResponse.json(
        { ok: false, message: updErr.message },
        { status: 500 }
      );
    }

    // Jika ditolak klien dan kandidat tidak punya reservasi aktif lain, kembalikan READY
    if (decision === 'REJECTED' && resv.candidate_id) {
      const { data: otherResv } = await db
        .from('job_order_reservations')
        .select('id')
        .eq('candidate_id', resv.candidate_id)
        .neq('id', reservationId)
        .in('status', ['RESERVED', 'INTERVIEW_CLIENT', 'APPROVED', 'DEPLOYED']);

      if (!otherResv || otherResv.length === 0) {
        await db
          .from('candidates')
          .update({ readiness_status: 'READY' })
          .eq('id', resv.candidate_id);
      }
    }

    // Catat ke Audit Trail Log sistem
    const candRecord = Array.isArray(resv.candidates)
      ? resv.candidates[0]
      : resv.candidates;
    const joRecord = Array.isArray(resv.job_orders)
      ? resv.job_orders[0]
      : resv.job_orders;

    await db.from('system_audit_logs').insert({
      actor_id: null,
      actor_email: `client-portal@${String(clientInfo?.user_code || 'klien').toLowerCase()}.local`,
      actor_name: `${reviewerName} (${clientInfo?.user_name || 'PIC Klien'})`,
      actor_role: 'CLIENT_PIC',
      module: 'PKWT_PLACEMENT',
      action:
        decision === 'APPROVED'
          ? 'CLIENT_PORTAL_APPROVED'
          : 'CLIENT_PORTAL_REJECTED',
      entity_type: 'job_order_reservations',
      entity_id: reservationId,
      reference_number: joRecord?.job_order_code || '-',
      target_name: `${candRecord?.nip || '-'} - ${candRecord?.full_name || '-'}`,
      details: auditNote,
    });

    return NextResponse.json({
      ok: true,
      message:
        decision === 'APPROVED'
          ? `Kandidat ${candRecord?.full_name || ''} berhasil disetujui untuk penempatan.`
          : `Keputusan penolakan untuk ${candRecord?.full_name || ''} telah diteruskan ke tim HR PT. Bani Ismail Indonesia.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : 'Terjadi kesalahan pada Portal Klien.',
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = String(searchParams.get('token') || '').trim();
    const clientUserId = verifyClientPortalToken(token);

    if (!clientUserId) {
      return NextResponse.json(
        { ok: false, message: 'Tautan Portal Klien tidak valid.' },
        { status: 403 }
      );
    }

    const supabase = await createClient();
    const db = getServiceClient() || supabase;

    const [clientRes, sitesRes, joRes, resvRes, plRes, pkwtRes] =
      await Promise.all([
        db
          .from('client_users')
          .select('id, user_code, user_name, provinces(name), branches(name)')
          .eq('id', clientUserId)
          .single(),
        db
          .from('client_sites')
          .select('id, site_name, provinces(name), branches(name)')
          .eq('client_user_id', clientUserId)
          .order('site_name', { ascending: true }),
        db
          .from('job_orders')
          .select(
            'id, job_order_code, position_title, quota_needed, fulfilled_count, status, client_site_id, client_sites!client_site_id(site_name)'
          )
          .eq('client_user_id', clientUserId)
          .order('created_at', { ascending: false }),
        db
          .from('job_order_reservations')
          .select(
            `
            id,
            job_order_id,
            candidate_id,
            status,
            notes,
            created_at,
            job_orders!inner (
              id,
              job_order_code,
              position_title,
              client_user_id,
              client_sites!client_site_id ( site_name )
            ),
            candidates (
              id,
              nip,
              full_name,
              gender,
              education,
              last_education,
              domicile_city,
              kta_qualification,
              kta_expiry,
              sim_type,
              sim_expiry
            )
          `
          )
          .eq('job_orders.client_user_id', clientUserId)
          .order('created_at', { ascending: false }),
        db
          .from('placements')
          .select(
            'id, candidate_id, surat_tugas_number, position_title, start_date, end_date, status, client_sites(site_name), candidates(nip, full_name, kta_qualification, sim_type)'
          )
          .eq('client_user_id', clientUserId)
          .order('start_date', { ascending: false }),
        db
          .from('pkwt_contracts')
          .select('id, placement_id, pkwt_number, status, start_date, end_date')
          .eq('client_user_id', clientUserId),
      ]);

    if (clientRes.error || !clientRes.data) {
      return NextResponse.json(
        { ok: false, message: 'Data perusahaan klien tidak ditemukan.' },
        { status: 404 }
      );
    }

    const reservations = resvRes.data || [];
    const candIds = Array.from(
      new Set(
        reservations
          .map((r: { candidate_id?: string | null }) => r.candidate_id)
          .filter(Boolean)
      )
    );

    let stakesMap: Record<string, { overall_stakes: number; recommendation: string }> = {};
    if (candIds.length > 0) {
      const { data: bcRows } = await db
        .from('body_check_records')
        .select('candidate_id, overall_stakes, recommendation')
        .in('candidate_id', candIds)
        .order('exam_date', { ascending: false });

      if (Array.isArray(bcRows)) {
        for (const row of bcRows) {
          if (row.candidate_id && !stakesMap[row.candidate_id]) {
            stakesMap[row.candidate_id] = {
              overall_stakes: row.overall_stakes,
              recommendation: row.recommendation,
            };
          }
        }
      }
    }

    const enrichedReservations = reservations.map((r: Record<string, unknown>) => ({
      ...r,
      body_check: r.candidate_id ? stakesMap[String(r.candidate_id)] || null : null,
    }));

    return NextResponse.json({
      ok: true,
      client: clientRes.data,
      sites: sitesRes.data || [],
      jobOrders: joRes.data || [],
      reservations: enrichedReservations,
      placements: plRes.data || [],
      pkwtContracts: pkwtRes.data || [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : 'Gagal memuat Portal Klien.',
      },
      { status: 500 }
    );
  }
}
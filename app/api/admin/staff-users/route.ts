import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, message: 'Sesi login tidak valid.' },
        { status: 401 }
      );
    }

    const { data: callerProfile } = await supabase
      .from('user_profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (
      !callerProfile ||
      callerProfile.is_active === false ||
      String(callerProfile.role || '').toUpperCase() !== 'SUPER_ADMIN'
    ) {
      return NextResponse.json(
        { ok: false, message: 'Akses ditolak: hanya SUPER_ADMIN yang dapat mengelola akun staf.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const phone = String(body.phone || '').trim() || null;
    const role = String(body.role || 'RECRUITER').trim().toUpperCase();
    const branchId = body.branchId ? String(body.branchId).trim() : null;
    const isActive = body.isActive !== false;
    const password = String(body.password || '').trim();

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { ok: false, message: 'Alamat email wajib diisi dengan format yang valid.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    // Jika SUPABASE_SERVICE_ROLE_KEY tersedia, kelola auth.users secara penuh (buat akun / reset password)
    if (supabaseUrl && serviceRoleKey) {
      const adminAuth = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const { data: listData, error: listErr } = await adminAuth.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      if (listErr) {
        return NextResponse.json(
          { ok: false, message: listErr.message },
          { status: 400 }
        );
      }
      const authUsers = (listData?.users ?? []) as Array<{
        id: string;
        email?: string;
        user_metadata?: Record<string, any>;
      }>;
      const existingAuthUser = authUsers.find(
        (u) => String(u.email || '').toLowerCase() === email
      );

      let targetUserId = existingAuthUser?.id || '';

      if (!existingAuthUser) {
        if (!password || password.length < 6) {
          return NextResponse.json(
            {
              ok: false,
              message: 'Password awal minimal 6 karakter wajib diisi untuk pembuatan akun login baru.',
            },
            { status: 400 }
          );
        }

        const { data: created, error: createErr } =
          await adminAuth.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: {
              full_name: fullName || email.split('@')[0],
              role,
            },
          });

        if (createErr || !created.user) {
          return NextResponse.json(
            {
              ok: false,
              message: createErr?.message || 'Gagal membuat akun login baru di Supabase Auth.',
            },
            { status: 400 }
          );
        }
        targetUserId = created.user.id;
      } else {
        const updatePayload: {
          user_metadata: Record<string, any>;
          password?: string;
        } = {
          user_metadata: {
            ...(existingAuthUser.user_metadata || {}),
            full_name: fullName || existingAuthUser.user_metadata?.full_name || email.split('@')[0],
            role,
          },
        };
        if (password) {
          if (password.length < 6) {
            return NextResponse.json(
              { ok: false, message: 'Password baru minimal 6 karakter.' },
              { status: 400 }
            );
          }
          updatePayload.password = password;
        }

        const { error: updAuthErr } = await adminAuth.auth.admin.updateUserById(
          targetUserId,
          updatePayload
        );
        if (updAuthErr) {
          return NextResponse.json(
            { ok: false, message: updAuthErr.message },
            { status: 400 }
          );
        }
      }

      const { error: upsertErr } = await adminAuth.from('user_profiles').upsert({
        id: targetUserId,
        full_name: fullName || email.split('@')[0],
        email,
        phone,
        role,
        branch_id: branchId,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      });

      if (upsertErr) {
        return NextResponse.json(
          { ok: false, message: upsertErr.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        message: existingAuthUser
          ? `Profil & hak akses akun ${email} berhasil diperbarui (${role}).`
          : `Akun login baru ${email} berhasil dibuat dengan role ${role} dan langsung aktif.`,
      });
    }

    // Fallback tanpa SERVICE_ROLE_KEY: gunakan RPC SECURITY DEFINER untuk akun yang sudah terdaftar
    const { error: rpcErr } = await supabase.rpc('admin_upsert_staff_profile', {
      p_email: email,
      p_full_name: fullName || email.split('@')[0],
      p_phone: phone,
      p_role: role,
      p_branch_id: branchId,
      p_is_active: isActive,
    });

    if (rpcErr) {
      return NextResponse.json(
        {
          ok: false,
          message:
            rpcErr.message.includes('belum terdaftar')
              ? `${rpcErr.message} (Atau tambahkan SUPABASE_SERVICE_ROLE_KEY di .env.local & Vercel agar Super Admin dapat membuat password langsung dari form ini).`
              : rpcErr.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Hak akses & cabang untuk ${email} berhasil diperbarui (${role}).`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : 'Terjadi kesalahan server.',
      },
      { status: 500 }
    );
  }
}
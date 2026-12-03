import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import DashboardClientShell from '@/components/DashboardClientShell';

export const dynamic = 'force-dynamic';

const ALLOWED_INTERNAL_ROLES = new Set([
  'SUPER_ADMIN',
  'DIREKSI',
  'GM_OPERATIONAL',
  'HR_MANAGER',
  'BRANCH_ADMIN',
  'ADMIN_CABANG',
  'RECRUITER',
  'KORLAP',
]);

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('*, branches(id, code, name)')
    .eq('id', user.id)
    .single();

  if (
    !profile ||
    profile.is_active === false ||
    !ALLOWED_INTERNAL_ROLES.has(String(profile.role || '').toUpperCase())
  ) {
    redirect('/portal');
  }

  return (
    <DashboardClientShell
      userEmail={user.email ?? ''}
      userRole={profile.role}
      profile={profile}
    />
  );
}
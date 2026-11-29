import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import DashboardClientShell from '@/components/DashboardClientShell';

export const dynamic = 'force-dynamic';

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
    .select('*')
    .eq('id', user.id)
    .single();

  if (profile && profile.role === 'APPLICANT') {
    redirect('/portal');
  }

  return (
    <DashboardClientShell
      userEmail={user.email ?? ''}
      profile={
        profile ?? {
          id: user.id,
          full_name: user.user_metadata?.full_name || user.email || 'Pengguna Internal',
          email: user.email || '',
          phone: null,
          role: 'RECRUITER',
          branch_id: null,
          is_active: true,
          created_at: new Date().toISOString(),
        }
      }
    />
  );
}

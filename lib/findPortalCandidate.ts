export async function findPortalCandidate(supabase: any, user: any): Promise<any | null> {
  if (!supabase || !user) return null;

  // 1. Cari langsung berdasarkan user_id akun login
  if (user.id) {
    const { data: byUid } = await supabase
      .from('candidates')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (byUid) return byUid;
  }

  // 2. Cari berdasarkan kecocokan email akun login
  const cleanEmail = String(user.email || '').trim();
  if (cleanEmail) {
    const { data: byEmail } = await supabase
      .from('candidates')
      .select('*')
      .ilike('email', cleanEmail)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (byEmail) {
      if (!byEmail.user_id && user.id) {
        await supabase
          .from('candidates')
          .update({ user_id: user.id })
          .eq('id', byEmail.id);
      }
      return { ...byEmail, user_id: byEmail.user_id || user.id };
    }
  }

  return null;
}
import ClientPortalView from '@/components/ClientPortalView';

export const dynamic = 'force-dynamic';

interface ClientPortalPageProps {
  params: Promise<{ token: string }>;
}

export default async function ClientPortalPage({
  params,
}: ClientPortalPageProps) {
  const { token } = await params;
  return <ClientPortalView token={token} />;
}
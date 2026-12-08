import crypto from 'crypto';

function getSigningSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'rwms-bii-client-portal-secret-2026'
  );
}

export function createClientPortalToken(clientUserId: string): string {
  const cleanId = String(clientUserId || '').trim();
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`client_portal:${cleanId}`)
    .digest('hex')
    .slice(0, 24);
  return `${cleanId}.${sig}`;
}

export function verifyClientPortalToken(token?: string | null): string | null {
  const raw = String(token || '').trim();
  const dotIdx = raw.lastIndexOf('.');
  if (dotIdx <= 0) return null;

  const clientUserId = raw.slice(0, dotIdx);
  const providedSig = raw.slice(dotIdx + 1);
  if (!clientUserId || !providedSig) return null;

  const expectedToken = createClientPortalToken(clientUserId);
  const expectedSig = expectedToken.slice(expectedToken.lastIndexOf('.') + 1);

  if (providedSig.length !== expectedSig.length) return null;
  const isMatch = crypto.timingSafeEqual(
    Buffer.from(providedSig, 'utf8'),
    Buffer.from(expectedSig, 'utf8')
  );

  return isMatch ? clientUserId : null;
}
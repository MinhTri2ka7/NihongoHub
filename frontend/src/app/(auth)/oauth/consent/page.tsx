import type { Metadata } from 'next';
import { OAuthConsent } from '@/features/auth/screens/oauth-consent';
import { getOAuthRequestId } from '@/features/auth/services/oauth-request';

export const metadata: Metadata = { title: 'Cấp quyền Codex', referrer: 'no-referrer' };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ requestId?: string | string[] }>;
}) {
  const params = await searchParams;
  const requestId = getOAuthRequestId(params.requestId);
  return <OAuthConsent key={requestId ?? 'invalid'} requestId={requestId} />;
}

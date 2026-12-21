import type { Metadata } from 'next';
import { Login } from '@/features/auth/screens/login';
import { getOAuthRequestId } from '@/features/auth/services/oauth-request';
export const metadata: Metadata = { title: 'Đăng nhập', referrer: 'no-referrer' };
export default async function Page({ searchParams }: {
  searchParams: Promise<{ oauthRequest?: string | string[] }>;
}) {
  const params = await searchParams;
  return <Login oauthRequestId={getOAuthRequestId(params.oauthRequest)} />;
}

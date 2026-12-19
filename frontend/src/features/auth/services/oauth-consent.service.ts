import { z } from 'zod';
import { getProtectedApiClient } from './auth-client';
import { getOAuthCallbackUrl } from './oauth-request';

const detailsSchema = z.object({
  clientId: z.string().min(1),
  resource: z.string().url(),
  redirectUri: z.string().url(),
  scopes: z.array(z.enum(['content:read', 'content:write', 'market:read'])).min(1),
});

const consentSchema = z.object({ redirectTo: z.string().url() });

export type OAuthConsentDetails = z.infer<typeof detailsSchema>;

export async function loadOAuthConsent(requestId: string, signal: AbortSignal) {
  const response = await getProtectedApiClient().post('/oauth/consent/details', { requestId }, { signal });
  return detailsSchema.parse(response.data);
}

export async function submitOAuthConsent(requestId: string, approved: boolean, signal: AbortSignal) {
  const response = await getProtectedApiClient().post('/oauth/consent', { requestId, approved }, { signal });
  const { redirectTo } = consentSchema.parse(response.data);
  return getOAuthCallbackUrl(redirectTo);
}

import { SetMetadata } from '@nestjs/common';
import type { OAuthScope as OAuthScopeName } from '../oauth/oauth.service.js';

export const OAUTH_SCOPE_METADATA = 'oauthRequiredScope';
export const OAuthScope = (scope: OAuthScopeName) =>
  SetMetadata(OAUTH_SCOPE_METADATA, scope);

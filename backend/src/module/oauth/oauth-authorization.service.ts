import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { envConfig } from '../../config/env.config.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';
import { OAuthRepository } from './oauth.repository.js';
import { oauthScopes, OAuthService } from './oauth.service.js';
import type { OAuthCodeGrant } from './oauth.service.js';

type AuthorizationRequest = Omit<OAuthCodeGrant, 'userId'> & { state: string };

const requestTtlSeconds = 300;
const opaquePattern = /^[A-Za-z0-9_-]{43}$/;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const requestKey = (id: string) =>
  `oauth:authorize:${createHash('sha256').update(id).digest('hex')}`;
const invalidRequest = () =>
  new BadRequestException({ error: 'invalid_request' });

@Injectable()
export class OAuthAuthorizationService {
  constructor(
    private readonly redis: RedisService,
    private readonly repository: OAuthRepository,
    private readonly codes: OAuthService,
  ) {}

  async authorize(query: Record<string, unknown>) {
    const config = envConfig.oauth;
    if (!config.issuer || !config.consentUrl) throw new NotFoundException();
    const {
      response_type: responseType,
      client_id: clientId,
      redirect_uri: redirectUri,
      resource,
      scope,
      state,
      code_challenge: challenge,
      code_challenge_method: method,
    } = query;
    if (
      responseType !== 'code' ||
      clientId !== config.clientId ||
      typeof redirectUri !== 'string' ||
      !config.redirectUris.includes(redirectUri) ||
      resource !== config.resource ||
      method !== 'S256' ||
      typeof challenge !== 'string' ||
      !opaquePattern.test(challenge) ||
      typeof state !== 'string' ||
      !state ||
      state.length > 1024 ||
      /[^\x20-\x7e]/.test(state) ||
      typeof scope !== 'string' ||
      !scope ||
      scope.length > 256
    )
      throw invalidRequest();
    const scopes = scope.split(' ');
    if (
      new Set(scopes).size !== scopes.length ||
      scopes.some((value) => !oauthScopes.some((allowed) => allowed === value))
    )
      throw invalidRequest();
    const grant: AuthorizationRequest = {
      clientId,
      redirectUri,
      resource,
      scopes,
      challenge,
      state,
    };
    const id = randomBytes(32).toString('base64url');
    await this.redis.set(
      requestKey(id),
      JSON.stringify(grant),
      requestTtlSeconds,
    );
    const destination = new URL(config.consentUrl);
    destination.searchParams.set('requestId', id);
    return destination.toString();
  }

  async details(userId: string, id: unknown) {
    await this.requireAdmin(userId);
    const grant = await this.readRequest(id, false);
    return {
      clientId: grant.clientId,
      resource: grant.resource,
      scopes: grant.scopes,
      redirectUri: grant.redirectUri,
    };
  }

  async consent(userId: string, id: unknown, approved: unknown) {
    if (typeof approved !== 'boolean') throw invalidRequest();
    await this.requireAdmin(userId);
    const grant = await this.readRequest(id, true);
    const destination = new URL(grant.redirectUri);
    for (const name of ['code', 'error', 'error_description', 'state'])
      destination.searchParams.delete(name);
    destination.searchParams.set('state', grant.state);
    if (approved) {
      const { state: _state, ...codeGrant } = grant;
      const code = await this.codes.issueCode({ ...codeGrant, userId });
      destination.searchParams.set('code', code);
    } else {
      destination.searchParams.set('error', 'access_denied');
    }
    return { redirectTo: destination.toString() };
  }

  private async requireAdmin(userId: string) {
    if (
      !uuidPattern.test(userId) ||
      !(await this.repository.isCurrentAdmin(userId))
    )
      throw new ForbiddenException('Admin role is required');
  }

  private async readRequest(
    id: unknown,
    consume: boolean,
  ): Promise<AuthorizationRequest> {
    if (typeof id !== 'string' || !opaquePattern.test(id))
      throw invalidRequest();
    const value = consume
      ? await this.redis.take(requestKey(id))
      : await this.redis.get(requestKey(id));
    if (!value) throw invalidRequest();
    try {
      return JSON.parse(value) as AuthorizationRequest;
    } catch {
      throw invalidRequest();
    }
  }
}

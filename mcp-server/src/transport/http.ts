import { createServer as createHttpServer, type ServerResponse } from 'node:http';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createMcpHandler, type AuthInfo } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { readConfig } from '../config/env.config.js';
import { DelegatedTokenProvider } from '../security/delegated-token.js';
import { NihongoApi } from '../services/nihongo-api.service.js';
import { createServer } from '../server.js';

const scopes = ['content:read', 'content:write', 'market:read'];

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Thiếu cấu hình ${name}.`);
  return value;
}

function safeUrl(value: string) {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash ||
    !(url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
    throw new Error('URL phải dùng HTTPS hoặc HTTP trên loopback.');
  }
  return url;
}

const resource = safeUrl(required('MCP_PUBLIC_URL'));
if (resource.pathname !== '/mcp') throw new Error('MCP_PUBLIC_URL phải kết thúc bằng /mcp.');
const issuer = required('MCP_OIDC_ISSUER');
safeUrl(issuer);
const clientId = required('NIHONGO_MCP_CLIENT_ID');
const clientSecret = required('NIHONGO_MCP_CLIENT_SECRET');
if (!/^[A-Za-z0-9_-]{1,100}$/.test(clientId) || !/^[A-Za-z0-9_-]{32,128}$/.test(clientSecret))
  throw new Error('Thông tin client MCP không hợp lệ.');
const config = readConfig();
const jwks = createRemoteJWKSet(safeUrl(required('MCP_OIDC_JWKS_URL')));
const subjects = new Set(required('MCP_ALLOWED_SUBJECTS').split(',').map(value => value.trim()).filter(Boolean));
if (!subjects.size) throw new Error('MCP_ALLOWED_SUBJECTS không được rỗng.');
const allowedOrigins = new Set([resource.origin, ...(process.env.MCP_ALLOWED_ORIGINS ?? '').split(',').map(value => value.trim()).filter(Boolean)]);
for (const origin of allowedOrigins) if (new URL(origin).origin !== origin) throw new Error('Origin không hợp lệ.');
const metadataUrl = new URL('/.well-known/oauth-protected-resource/mcp', resource).href;
const port = Number(process.env.MCP_PORT ?? 3333);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('MCP_PORT không hợp lệ.');

const handler = toNodeHandler(createMcpHandler(({ authInfo }) => {
  if (!authInfo) throw new Error('Missing verified authentication');
  const tokens = new DelegatedTokenProvider({
    issuer, clientId, clientSecret, subjectToken: authInfo.token, timeoutMs: config.NIHONGO_TIMEOUT_MS,
  });
  return createServer(new NihongoApi(config, tokens, {
      contentRead: authInfo.scopes.includes('content:read'),
      contentWrite: authInfo.scopes.includes('content:write'),
      marketRead: authInfo.scopes.includes('market:read')
  }));
}));

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

const server = createHttpServer(async (req, res) => {
  try {
    // Compare the actual Host, never trust forwarded headers for authorization.
    if (req.headers.host?.toLowerCase() !== resource.host.toLowerCase()) return json(res, 403, { error: 'invalid_host' });
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) return json(res, 403, { error: 'invalid_origin' });
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id');
    }
    const path = new URL(req.url ?? '/', resource).pathname;
    if (req.method === 'GET' && path === '/.well-known/oauth-protected-resource/mcp') {
      return json(res, 200, {
        resource: resource.href, authorization_servers: [issuer],
        scopes_supported: scopes, bearer_methods_supported: ['header']
      });
    }
    if (path !== '/mcp') return json(res, 404, { error: 'not_found' });
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID'
      });
      return res.end();
    }
    const challenge = () => {
      res.setHeader('WWW-Authenticate', `Bearer resource_metadata="${metadataUrl}"`);
      return json(res, 401, { error: 'invalid_token' });
    };
    const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '');
    if (!match) return challenge();
    let auth: AuthInfo;
    try {
      const { payload, protectedHeader } = await jwtVerify(match[1], jwks, {
        issuer, audience: resource.href, algorithms: ['RS256'], requiredClaims: ['sub', 'exp']
      });
      // Keycloak access tokens carry typ=Bearer. Other providers can issue at+jwt.
      if (payload.typ !== 'Bearer' && protectedHeader.typ !== 'at+jwt') return challenge();
      if (!payload.sub || !subjects.has(payload.sub)) return json(res, 403, { error: 'access_denied' });
      const granted = typeof payload.scope === 'string' ? payload.scope.split(/\s+/).filter(s => scopes.includes(s)) : [];
      if (!granted.length) return json(res, 403, { error: 'insufficient_scope' });
      auth = {
        token: match[1], clientId: String(payload.azp ?? payload.client_id ?? payload.sub),
        scopes: granted, expiresAt: payload.exp, resource
      };
    } catch { return challenge(); }
    await handler(Object.assign(req, { auth }), res);
  } catch {
    if (!res.headersSent) json(res, 500, { error: 'internal_error' });
    else res.end();
  }
});

server.listen(port, process.env.MCP_HOST ?? '127.0.0.1', () => {
  console.error(`Nihongo MCP HTTP đang nghe trên cổng ${port}.`);
});

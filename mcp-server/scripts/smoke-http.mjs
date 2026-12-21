import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';

const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = { ...await exportJWK(publicKey), kid: 'test', alg: 'RS256', use: 'sig' };
const calls = [];
let rejectFirst = true;
let exchanges = 0;
const upstream = createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.url === '/jwks') return res.end(JSON.stringify({ keys: [jwk] }));
  calls.push({ path: req.url, auth: req.headers.authorization, cookie: req.headers.cookie });
  if (req.url === '/oauth/token') {
    let body = '';
    for await (const chunk of req) body += chunk;
    const params = new URLSearchParams(body);
    assert.equal(req.headers.authorization, 'Basic ' + Buffer.from('mcp-client:' + 'a'.repeat(40)).toString('base64'));
    assert.equal(params.get('grant_type'), 'urn:ietf:params:oauth:grant-type:token-exchange');
    assert.equal(params.get('audience'), base + '/oauth/admin-api');
    assert.ok(params.get('subject_token'));
    exchanges++;
    return res.end(JSON.stringify({ access_token: exchanges === 1 ? 'first' : 'second', expires_in: 300, token_type: 'Bearer' }));
  }
  if (rejectFirst) { rejectFirst = false; res.statusCode = 401; return res.end('{}'); }
  res.end(JSON.stringify({ ok: true }));
});
await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${upstream.address().port}`;
const reservation = createNetServer();
await new Promise(resolve => reservation.listen(0, '127.0.0.1', resolve));
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
const resource = `http://127.0.0.1:${port}/mcp`;
const child = spawn(process.execPath, ['dist/transport/http.js'], {
  env: {
    ...process.env, MCP_HOST: '127.0.0.1', MCP_PORT: String(port), MCP_PUBLIC_URL: resource,
    MCP_OIDC_ISSUER: base, MCP_OIDC_JWKS_URL: `${base}/jwks`, MCP_ALLOWED_SUBJECTS: 'admin-sub',
    MCP_ALLOWED_ORIGINS: '', NIHONGO_API_URL: base, NIHONGO_MCP_CLIENT_ID: 'mcp-client',
    NIHONGO_MCP_CLIENT_SECRET: 'a'.repeat(40)
  }, stdio: ['ignore', 'ignore', 'pipe']
});
let stderr = '';
child.stderr.on('data', chunk => { stderr += chunk; });
async function token(scope, sub = 'admin-sub', aud = resource) {
  return new SignJWT({ typ: 'Bearer', scope, azp: 'codex' })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer(base).setAudience(aud)
    .setSubject(sub).setExpirationTime('5m').sign(privateKey);
}
async function rpc(access, method, params = {}) {
  const response = await fetch(resource, {
    method: 'POST', headers: {
      Authorization: `Bearer ${access}`, 'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream', 'Mcp-Protocol-Version': '2025-11-25'
    }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  });
  const body = await response.text();
  assert.equal(response.status, 200, body);
  const data = body.startsWith('event:') || body.startsWith('data:')
    ? JSON.parse(body.split('\n').find(line => line.startsWith('data:')).slice(5).trim())
    : JSON.parse(body);
  assert.ok(!data.error, JSON.stringify(data.error));
  return data.result;
}
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { await fetch(resource); ready = true; break; } catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  assert.ok(ready, stderr);
  const unauth = await fetch(resource);
  assert.equal(unauth.status, 401);
  assert.match(unauth.headers.get('www-authenticate'), /resource_metadata=/);
  const metadata = await (await fetch(new URL('/.well-known/oauth-protected-resource/mcp', resource))).json();
  assert.equal(metadata.resource, resource);
  assert.equal((await fetch(resource, { headers: { Authorization: `Bearer ${await token('content:read', 'other')}` } })).status, 403);
  assert.equal((await fetch(resource, { headers: { Authorization: `Bearer ${await token('content:read', 'admin-sub', 'wrong')}` } })).status, 401);
  assert.equal((await fetch(resource, { headers: { Origin: 'https://evil.example' } })).status, 403);
  const read = await token('content:read market:read');
  const { tools } = await rpc(read, 'tools/list');
  const names = new Set(tools.map(tool => tool.name));
  assert.ok(names.has('list_quiz') && names.has('market_overview'));
  assert.ok(!names.has('create_quiz'));
  const write = await token('content:read content:write');
  const writable = await rpc(write, 'tools/list');
  assert.ok(writable.tools.some(tool => tool.name === 'create_quiz'));
  const result = await rpc(read, 'tools/call', { name: 'market_overview', arguments: {} });
  assert.ok(!result.isError, JSON.stringify(result));
  assert.deepEqual(calls.map(call => call.path), ['/oauth/token', '/admin/market/overview', '/oauth/token', '/admin/market/overview']);
  assert.equal(calls[1].auth, 'Bearer first');
  assert.equal(calls[3].auth, 'Bearer second');
  console.log('HTTP smoke passed: OAuth validation, scopes and delegated token exchange.');
} finally {
  child.kill();
  await new Promise(resolve => upstream.close(resolve));
}

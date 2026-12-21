import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';

const calls = [];
const api = createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: body ? JSON.parse(body) : undefined });
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ id: '00000000-0000-4000-8000-000000000001' }));
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const address = api.address();
const child = spawn(process.execPath, ['dist/index.js'], {
  env: { ...process.env, NIHONGO_API_URL: `http://127.0.0.1:${address.port}`, NIHONGO_ACCESS_TOKEN: 'test-token' },
  stdio: ['pipe', 'pipe', 'pipe'],
});
const lines = createInterface({ input: child.stdout });
const pending = new Map();
let nextId = 0;
lines.on('line', line => {
  let message;
  try { message = JSON.parse(line); } catch { return; }
  const entry = pending.get(message.id);
  if (entry) {
    pending.delete(message.id);
    clearTimeout(entry.timer);
    message.error ? entry.reject(new Error(JSON.stringify(message.error))) : entry.resolve(message.result);
  }
});
function send(method, params, notification = false) {
  const id = ++nextId;
  const message = { jsonrpc: '2.0', ...(notification ? {} : { id }), method, params };
  if (notification) { child.stdin.write(`${JSON.stringify(message)}\n`); return; }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve, reject, timer });
    child.stdin.write(`${JSON.stringify(message)}\n`);
  });
}
try {
  await send('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } });
  send('notifications/initialized', {}, true);
  const { tools } = await send('tools/list', {});
  const names = new Set(tools.map(tool => tool.name));
  for (const name of ['create_quiz', 'update_quiz', 'list_vocabulary_word', 'create_grammar_question', 'market_overview']) assert.ok(names.has(name), name);
  assert.ok(!names.has('update_product'));
  const result = await send('tools/call', { name: 'market_overview', arguments: {} });
  assert.ok(!result.isError);
  assert.deepEqual(calls[0], { method: 'GET', url: '/admin/market/overview', auth: 'Bearer test-token', body: undefined });
  const quiz = { title: 'N5', description: '', category: '', quizType: 'custom', status: 'draft', questions: [], wordIds: [] };
  await send('tools/call', { name: 'create_quiz', arguments: { data: quiz } });
  assert.deepEqual(calls[1], { method: 'POST', url: '/admin/quizzes', auth: 'Bearer test-token', body: quiz });
  console.log(`Smoke passed: ${names.size} tools, stdio and API routing.`);
} finally {
  lines.close();
  child.stdin.end();
  child.kill();
  await new Promise(resolve => api.close(resolve));
}

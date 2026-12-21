import assert from 'node:assert/strict';
import test from 'node:test';
import { getOAuthRequestId, getOAuthCallbackUrl } from '../src/features/auth/services/oauth-request.ts';

test('accepts only a single opaque request identifier', () => {
  const id = 'a'.repeat(43);
  assert.equal(getOAuthRequestId(id), id);
  for (const value of [undefined, '', 'x', [id], '../' + id, id + 'a']) {
    assert.equal(getOAuthRequestId(value), undefined);
  }
});

test('allows secure and loopback callbacks and rejects unsafe destinations', () => {
  assert.equal(getOAuthCallbackUrl('http://127.0.0.1:8765/callback?code=test'),
    'http://127.0.0.1:8765/callback?code=test');
  assert.equal(getOAuthCallbackUrl('https://example.com/callback'), 'https://example.com/callback');
  for (const url of ['javascript:alert(1)', 'http://example.com/callback',
    'https://user:pass@example.com/callback', 'https://example.com/callback#fragment']) {
    assert.throws(() => getOAuthCallbackUrl(url));
  }
});

import { describe, expect, it, vi } from 'vitest';
import { OAuthRepository } from '../../../../src/module/oauth/oauth.repository.js';

function setup(rows: unknown[][]) {
  const locks: string[] = [];
  const updates: unknown[] = [];
  const inserts: unknown[] = [];
  const tx = {
    select: vi.fn(() => {
      const result = rows.shift() ?? [];
      const query = {
        from: () => query,
        innerJoin: () => query,
        where: () => query,
        limit: async () => result,
        for: async (mode: string) => {
          locks.push(mode);
          return result;
        },
      };
      return query;
    }),
    update: vi.fn(() => ({
      set: (value: unknown) => ({
        where: async () => {
          updates.push(value);
        },
      }),
    })),
    insert: vi.fn(() => ({
      values: async (value: unknown) => {
        inserts.push(value);
      },
    })),
  };
  const db = {
    transaction: async (run: (transaction: typeof tx) => unknown) => run(tx),
  };
  return {
    repository: new OAuthRepository(db as never),
    locks,
    updates,
    inserts,
  };
}

describe('OAuth refresh persistence', () => {
  const now = new Date();
  const session = {
    id: 'session',
    userId: 'admin',
    clientId: 'codex',
    resource: 'https://mcp.example.com/mcp',
    scope: 'content:read',
    absoluteExpiresAt: new Date(now.getTime() + 60000),
    revokedAt: null,
  };
  const input = {
    oldHash: 'old',
    newHash: 'new',
    clientId: session.clientId,
    resource: session.resource,
    now,
  };
  const rows = (
    token: { id: string; consumedAt: Date | null },
    current = session,
  ) => [
    [{ sessionId: session.id, userId: session.userId }],
    [{ role: 'admin', verified: now }],
    [current],
    [token],
  ];

  it('locks the user and session before rotating the token', async () => {
    const fixture = setup(rows({ id: 'token', consumedAt: null }));
    await expect(fixture.repository.rotateToken(input)).resolves.toEqual(
      session,
    );
    expect(fixture.locks).toEqual(['share', 'update']);
    expect(fixture.updates).toEqual([{ consumedAt: now }]);
    expect(fixture.inserts).toEqual([
      { sessionId: 'session', tokenHash: 'new' },
    ]);
  });

  it('revokes the session when a consumed token is replayed', async () => {
    const fixture = setup(rows({ id: 'token', consumedAt: now }));
    await expect(fixture.repository.rotateToken(input)).resolves.toBeNull();
    expect(fixture.updates).toEqual([{ revokedAt: now }]);
    expect(fixture.inserts).toEqual([]);
  });

  it('rejects expired sessions and scope escalation without rotating', async () => {
    const expired = setup(
      rows(
        { id: 'token', consumedAt: null },
        { ...session, absoluteExpiresAt: now },
      ),
    );
    await expect(expired.repository.rotateToken(input)).resolves.toBeNull();
    const scoped = setup(rows({ id: 'token', consumedAt: null }));
    await expect(
      scoped.repository.rotateToken({
        ...input,
        requestedScope: 'content:write',
      }),
    ).resolves.toEqual({ invalidScope: true });
    expect(scoped.inserts).toEqual([]);
  });
});

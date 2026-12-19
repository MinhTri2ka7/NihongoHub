import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { Database } from '../../infrastructure/database/database.types.js';
import {
  oauthRefreshTokens,
  oauthSessions,
  users,
} from '../../infrastructure/database/schema/index.js';

@Injectable()
export class OAuthRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async isCurrentAdmin(userId: string) {
    const [user] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, userId),
          eq(users.role, 'admin'),
          isNotNull(users.emailVerifiedAt),
        ),
      )
      .limit(1);
    return Boolean(user);
  }

  async findActiveGrant(input: {
    sessionId: string;
    userId: string;
    clientId: string;
    resource: string;
    now: Date;
  }) {
    const [session] = await this.db
      .select({
        scope: oauthSessions.scope,
        absoluteExpiresAt: oauthSessions.absoluteExpiresAt,
      })
      .from(oauthSessions)
      .innerJoin(users, eq(oauthSessions.userId, users.id))
      .where(
        and(
          eq(oauthSessions.id, input.sessionId),
          eq(oauthSessions.userId, input.userId),
          eq(oauthSessions.clientId, input.clientId),
          eq(oauthSessions.resource, input.resource),
          isNull(oauthSessions.revokedAt),
          gt(oauthSessions.absoluteExpiresAt, input.now),
          eq(users.role, 'admin'),
          isNotNull(users.emailVerifiedAt),
        ),
      )
      .limit(1);
    return session ?? null;
  }

  async createSession(input: {
    userId: string;
    clientId: string;
    resource: string;
    scope: string;
    tokenHash: string;
    absoluteExpiresAt: Date;
  }) {
    return this.db.transaction(async (tx) => {
      const [user] = await tx
        .select({ role: users.role, verified: users.emailVerifiedAt })
        .from(users)
        .where(eq(users.id, input.userId))
        .for('share');
      if (user?.role !== 'admin' || !user.verified) return null;
      const [session] = await tx
        .insert(oauthSessions)
        .values({
          userId: input.userId,
          clientId: input.clientId,
          resource: input.resource,
          scope: input.scope,
          absoluteExpiresAt: input.absoluteExpiresAt,
        })
        .returning({ id: oauthSessions.id });
      await tx
        .insert(oauthRefreshTokens)
        .values({ sessionId: session.id, tokenHash: input.tokenHash });
      return session.id;
    });
  }

  async rotateToken(input: {
    oldHash: string;
    newHash: string;
    clientId: string;
    resource: string;
    now: Date;
    requestedScope?: string;
  }) {
    return this.db.transaction(async (tx) => {
      const [initial] = await tx
        .select({ sessionId: oauthSessions.id, userId: oauthSessions.userId })
        .from(oauthRefreshTokens)
        .innerJoin(
          oauthSessions,
          eq(oauthRefreshTokens.sessionId, oauthSessions.id),
        )
        .where(eq(oauthRefreshTokens.tokenHash, input.oldHash))
        .limit(1);
      if (!initial) return null;
      // Lock the user before the session, matching password reset.
      const [user] = await tx
        .select({ role: users.role, verified: users.emailVerifiedAt })
        .from(users)
        .where(eq(users.id, initial.userId))
        .for('share');
      const [session] = await tx
        .select({
          id: oauthSessions.id,
          userId: oauthSessions.userId,
          clientId: oauthSessions.clientId,
          resource: oauthSessions.resource,
          scope: oauthSessions.scope,
          absoluteExpiresAt: oauthSessions.absoluteExpiresAt,
          revokedAt: oauthSessions.revokedAt,
        })
        .from(oauthSessions)
        .where(eq(oauthSessions.id, initial.sessionId))
        .for('update');
      if (
        !session ||
        session.clientId !== input.clientId ||
        session.resource !== input.resource
      )
        return null;
      if (session.revokedAt || session.absoluteExpiresAt <= input.now)
        return null;
      const [token] = await tx
        .select({
          id: oauthRefreshTokens.id,
          consumedAt: oauthRefreshTokens.consumedAt,
        })
        .from(oauthRefreshTokens)
        .where(eq(oauthRefreshTokens.tokenHash, input.oldHash))
        .limit(1);
      if (!token) return null;
      if (token.consumedAt || user?.role !== 'admin' || !user.verified) {
        await tx
          .update(oauthSessions)
          .set({ revokedAt: input.now })
          .where(eq(oauthSessions.id, session.id));
        return null;
      }
      if (input.requestedScope !== undefined) {
        const requested = input.requestedScope.split(' ');
        const allowed = session.scope.split(' ');
        if (
          !requested.length ||
          requested.some((scope) => !allowed.includes(scope))
        )
          return { invalidScope: true as const };
      }
      await tx
        .update(oauthRefreshTokens)
        .set({ consumedAt: input.now })
        .where(eq(oauthRefreshTokens.id, token.id));
      await tx
        .insert(oauthRefreshTokens)
        .values({ sessionId: session.id, tokenHash: input.newHash });
      return session;
    });
  }

  async revokeToken(tokenHash: string, clientId: string, now: Date) {
    await this.db
      .update(oauthSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(oauthSessions.clientId, clientId),
          isNull(oauthSessions.revokedAt),
          inArray(
            oauthSessions.id,
            this.db
              .select({ id: oauthRefreshTokens.sessionId })
              .from(oauthRefreshTokens)
              .where(eq(oauthRefreshTokens.tokenHash, tokenHash)),
          ),
        ),
      );
  }
}

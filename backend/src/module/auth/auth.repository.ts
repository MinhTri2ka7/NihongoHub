import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { ErrorCode } from '../../common/errors/error-code.js';
import type { Database } from '../../infrastructure/database/database.types.js';
import { users } from '../../infrastructure/database/schema/users.schema.js';
import { refreshTokens } from '../../infrastructure/database/schema/refresh-tokens.schema.js';

@Injectable()
export class AuthRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async emailExists(email: string): Promise<boolean> {
    const [user] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);
    return Boolean(user);
  }

  async createUser(email: string, passwordHash: string): Promise<string> {
    try {
      const [user] = await this.db
        .insert(users)
        .values({ email, passwordHash, emailVerifiedAt: new Date() })
        .returning({ id: users.id });
      if (!user) throw new Error('Verified user insert returned no row');
      return user.id;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException('Email already registered', {
          errorCode: ErrorCode.EMAIL_ALREADY_EXISTS,
        });
      }
      throw error;
    }
  }

  async findLoginUser(email: string) {
    const [user] = await this.db
      .select({
        id: users.id,
        passwordHash: users.passwordHash,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);
    return user ?? null;
  }

  async isSessionActive(sessionId: string, userId: string): Promise<boolean> {
    const now = new Date();
    const [session] = await this.db
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.sessionId, sessionId),
          eq(refreshTokens.userId, userId),
          isNull(refreshTokens.revokedAt),
          isNull(refreshTokens.consumedAt),
          gt(refreshTokens.expiresAt, now),
          gt(refreshTokens.absoluteExpiresAt, now),
        ),
      )
      .limit(1);
    return Boolean(session);
  }

  async createSession(input: {
    sessionId: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    absoluteExpiresAt: Date;
  }) {
    await this.db.transaction(async (tx) => {
      await tx.insert(refreshTokens).values({
        sessionId: input.sessionId,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        absoluteExpiresAt: input.absoluteExpiresAt,
      });
    });
  }

  async rotateRefreshToken(input: {
    oldTokenHash: string;
    newTokenHash: string;
    now: Date;
    expiresAt: Date;
  }) {
    return this.db.transaction(async (tx) => {
      const [family] = await tx
        .select({ sessionId: refreshTokens.sessionId })
        .from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, input.oldTokenHash))
        .limit(1);
      if (!family) return null;
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${family.sessionId}, 0))`,
      );
      const [oldToken] = await tx
        .update(refreshTokens)
        .set({ consumedAt: input.now })
        .where(
          and(
            eq(refreshTokens.tokenHash, input.oldTokenHash),
            isNull(refreshTokens.consumedAt),
            isNull(refreshTokens.revokedAt),
            gt(refreshTokens.expiresAt, input.now),
            gt(refreshTokens.absoluteExpiresAt, input.now),
          ),
        )
        .returning({
          id: refreshTokens.id,
          sessionId: refreshTokens.sessionId,
          userId: refreshTokens.userId,
          absoluteExpiresAt: refreshTokens.absoluteExpiresAt,
        });
      if (!oldToken) {
        const [usedToken] = await tx
          .select({
            sessionId: refreshTokens.sessionId,
            consumedAt: refreshTokens.consumedAt,
          })
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenHash, input.oldTokenHash))
          .limit(1);
        if (usedToken?.consumedAt) {
          await tx
            .update(refreshTokens)
            .set({ revokedAt: input.now })
            .where(
              and(
                eq(refreshTokens.sessionId, usedToken.sessionId),
                isNull(refreshTokens.revokedAt),
              ),
            );
        }
        return null;
      }
      const expiresAt =
        input.expiresAt < oldToken.absoluteExpiresAt
          ? input.expiresAt
          : oldToken.absoluteExpiresAt;
      const [next] = await tx
        .insert(refreshTokens)
        .values({
          sessionId: oldToken.sessionId,
          userId: oldToken.userId,
          tokenHash: input.newTokenHash,
          expiresAt,
          absoluteExpiresAt: oldToken.absoluteExpiresAt,
        })
        .returning({ id: refreshTokens.id });
      await tx
        .update(refreshTokens)
        .set({ replacedById: next.id })
        .where(eq(refreshTokens.id, oldToken.id));
      return {
        sessionId: oldToken.sessionId,
        userId: oldToken.userId,
        expiresAt,
        absoluteExpiresAt: oldToken.absoluteExpiresAt,
      };
    });
  }

  async revokeSessionByRefreshToken(tokenHash: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [family] = await tx
        .select({ sessionId: refreshTokens.sessionId })
        .from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, tokenHash))
        .limit(1);
      if (!family) return;
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${family.sessionId}, 0))`,
      );
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(refreshTokens.sessionId, family.sessionId),
            isNull(refreshTokens.revokedAt),
          ),
        );
    });
  }
}

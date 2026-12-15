import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { envConfig } from '../../config/env.config.js';
import { ErrorCode } from '../../common/errors/error-code.js';
import { JwtSignService } from '../../common/verifications/jwt-sign.service.js';
import { AuthPasswordService } from './auth-password.service.js';
import { AuthRepository } from './auth.repository.js';
import { LoginDto } from './dto/login.dto.js';

const invalidCredentials = () =>
  new UnauthorizedException('Invalid email or password', {
    errorCode: ErrorCode.INVALID_CREDENTIALS,
  });

@Injectable()
export class AuthSessionService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly repository: AuthRepository,
    private readonly passwords: AuthPasswordService,
    private readonly jwt: JwtSignService,
  ) {}

  async login(input: unknown) {
    const dto = LoginDto.fromInput(input);
    const user = await this.repository.findLoginUser(dto.email);
    if (!user) {
      this.dummyHash ??= this.passwords.hashPassword(
        randomBytes(32).toString('hex'),
      );
      await this.passwords.verifyPassword(await this.dummyHash, dto.password);
      throw invalidCredentials();
    }
    const passwordValid = await this.passwords.verifyPassword(
      user.passwordHash,
      dto.password,
    );
    if (!passwordValid || !user.emailVerifiedAt) throw invalidCredentials();
    return this.createSessionForUser(user.id, user.passwordHash);
  }

  async createSessionForUser(userId: string, expectedPasswordHash: string) {
    const now = new Date();
    const sessionId = randomUUID();
    const absoluteExpiresAt = new Date(
      now.getTime() + envConfig.auth.refreshAbsoluteTtlSeconds * 1000,
    );
    const expiresAt = new Date(
      Math.min(
        now.getTime() + envConfig.auth.refreshIdleTtlSeconds * 1000,
        absoluteExpiresAt.getTime(),
      ),
    );
    const refreshToken = randomBytes(48).toString('base64url');
    const created = await this.repository.createSession({
      sessionId,
      userId,
      tokenHash: this.hash(refreshToken),
      expiresAt,
      absoluteExpiresAt,
      expectedPasswordHash,
    });
    if (!created) throw invalidCredentials();
    const accessToken = await this.jwt.signToken({
      sub: userId,
      role: created.role,
    });
    return {
      accessToken,
      refreshToken,
      expiresAt,
      expiresIn: envConfig.jwt.expiresInSeconds,
    };
  }

  async refresh(refreshToken: string) {
    if (!/^[A-Za-z0-9_-]{64}$/.test(refreshToken)) throw invalidCredentials();
    const now = new Date();
    const nextToken = randomBytes(48).toString('base64url');
    const session = await this.repository.rotateRefreshToken({
      oldTokenHash: this.hash(refreshToken),
      newTokenHash: this.hash(nextToken),
      now,
      expiresAt: new Date(
        now.getTime() + envConfig.auth.refreshIdleTtlSeconds * 1000,
      ),
    });
    if (!session) throw invalidCredentials();
    const accessToken = await this.jwt.signToken({
      sub: session.userId,
      role: session.role,
    });
    return {
      accessToken,
      refreshToken: nextToken,
      expiresAt: session.expiresAt,
      expiresIn: envConfig.jwt.expiresInSeconds,
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken || !/^[A-Za-z0-9_-]{64}$/.test(refreshToken)) return;
    await this.repository.revokeSessionByRefreshToken(this.hash(refreshToken));
  }

  private hash(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }
}

import { InternalServerErrorException } from '@nestjs/common';
import { AuthPasswordService } from '../../../../src/module/auth/auth-password.service.js';

describe('AuthPasswordService', () => {
  const service = new AuthPasswordService();

  it('uses Argon2id with independent salts and verifies the stored hash', async () => {
    const password = '  日本語-test-password  ';
    const first = await service.hashPassword(password);
    const second = await service.hashPassword(password);
    expect(first).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    expect(first).not.toBe(second);
    expect(first).not.toContain(password);
    expect(await service.verifyPassword(first, password)).toBe(true);
    expect(await service.verifyPassword(first, password.trim())).toBe(false);
    expect(await service.verifyPassword(first, 'wrong-password')).toBe(false);
  });

  it('accepts the UTF-8 byte limit and rejects an oversized Unicode password', async () => {
    const password = 'あ'.repeat(341) + 'a';
    const value = await service.hashPassword(password);
    expect(await service.verifyPassword(value, password)).toBe(true);
    await expect(service.hashPassword('あ'.repeat(342))).rejects.toThrow(
      TypeError,
    );
  });

  it.each(['1234567', 'あ'.repeat(7)])(
    'rejects a new password shorter than eight Unicode characters (%#)',
    async (password) => {
      await expect(service.hashPassword(password)).rejects.toThrow(
        'Password must contain at least 8 characters',
      );
    },
  );

  it.each(['', 'x'.repeat(1025), null, 42])(
    'rejects invalid password input without including it in the error (%#)',
    async (password) => {
      await expect(service.hashPassword(password as string)).rejects.toThrow(
        'Password must contain 1 to 1024 UTF-8 bytes',
      );
      await expect(
        service.verifyPassword('not-a-hash', password as string),
      ).rejects.toThrow(TypeError);
    },
  );

  it.each(['private-invalid-hash', '$argon2id$v=19$invalid-private-hash'])(
    'treats corrupt stored hashes as internal errors without credential details (%#)',
    async (passwordHash) => {
      const error = await service
        .verifyPassword(passwordHash, 'private-password')
        .catch((value: unknown) => value);
      expect(error).toBeInstanceOf(InternalServerErrorException);
      expect((error as Error).message).toBe('Internal Server Error');
      expect((error as Error).cause).toBeUndefined();
      expect(JSON.stringify(error)).not.toMatch(
        /private-password|private-hash/,
      );
    },
  );
});

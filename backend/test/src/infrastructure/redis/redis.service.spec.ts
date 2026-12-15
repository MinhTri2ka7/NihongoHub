import { describe, expect, it, vi } from 'vitest';
import { RedisService } from '../../../../src/infrastructure/redis/redis.service.js';

describe('RedisService', () => {
  it('consumes a key once with the supplied remaining TTL', async () => {
    const set = vi.fn().mockResolvedValueOnce('OK').mockResolvedValueOnce(null);
    const service = new RedisService({ set } as never);

    await expect(
      service.consumeOnce('auth:otp:used:jti', 125_000),
    ).resolves.toBe(true);
    await expect(
      service.consumeOnce('auth:otp:used:jti', 125_000),
    ).resolves.toBe(false);
    expect(set).toHaveBeenNthCalledWith(1, 'auth:otp:used:jti', '1', {
      NX: true,
      PX: 125_000,
    });
  });

  it('does not write a key when its TTL is invalid', async () => {
    const set = vi.fn();
    const service = new RedisService({ set } as never);

    await expect(service.consumeOnce('key', 0)).resolves.toBe(false);
    expect(set).not.toHaveBeenCalled();
  });

  it('increments an OTP counter atomically and gives it the supplied expiry', async () => {
    const evalScript = vi.fn().mockResolvedValue(3);
    const service = new RedisService({ eval: evalScript } as never);

    await expect(
      service.incrementWithExpiry('auth:otp:attempts:jti', 42_000),
    ).resolves.toBe(3);
    expect(evalScript).toHaveBeenCalledWith(
      expect.stringContaining("redis.call('INCR'"),
      {
        keys: ['auth:otp:attempts:jti'],
        arguments: ['42000'],
      },
    );
  });

  it('rejects an invalid counter TTL before contacting Redis', async () => {
    const evalScript = vi.fn();
    const service = new RedisService({ eval: evalScript } as never);

    await expect(service.incrementWithExpiry('key', 0)).rejects.toThrow();
    expect(evalScript).not.toHaveBeenCalled();
  });
});

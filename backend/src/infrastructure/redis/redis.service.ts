import { Inject, Injectable } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import type { RedisClientType } from 'redis';
import { REDIS_CLIENT } from './redis.tokens.js';

@Injectable()
export class RedisService implements OnApplicationShutdown {
  constructor(
    @Inject(REDIS_CLIENT)
    private readonly client: RedisClientType<Record<string, never>> | undefined,
  ) {}

  // Basic key/value access for feature modules.
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (!this.client) throw new Error('Redis is unavailable');
    if (ttlSeconds !== undefined) {
      await this.client.set(key, value, { EX: ttlSeconds });
      return;
    }
    await this.client.set(key, value);
  }

  async get(key: string): Promise<string | null> {
    if (!this.client) throw new Error('Redis is unavailable');
    return this.client.get(key);
  }

  async take(key: string): Promise<string | null> {
    if (!this.client) throw new Error('Redis is unavailable');
    return this.client.getDel(key);
  }

  async delete(key: string): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    return (await this.client.del(key)) > 0;
  }

  async exists(key: string): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    return (await this.client.exists(key)) > 0;
  }

  // Atomic one-time consumption and expiring counters.
  async consumeOnce(key: string, ttlMilliseconds: number): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    if (!Number.isSafeInteger(ttlMilliseconds) || ttlMilliseconds <= 0)
      return false;
    return (
      (await this.client.set(key, '1', { NX: true, PX: ttlMilliseconds })) ===
      'OK'
    );
  }

  // Token-owned locks: only the owner can extend or release a lock.
  async acquireLock(
    key: string,
    lockToken: string,
    ttlMilliseconds: number,
  ): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    if (!Number.isSafeInteger(ttlMilliseconds) || ttlMilliseconds <= 0)
      throw new Error('Redis lock expiry must be a positive integer');
    return (
      (await this.client.set(key, lockToken, {
        NX: true,
        PX: ttlMilliseconds,
      })) === 'OK'
    );
  }

  async releaseLock(key: string, lockToken: string): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    const result = await this.client.eval(
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
      { keys: [key], arguments: [lockToken] },
    );
    if (typeof result !== 'number')
      throw new Error('Redis lock release returned an invalid value');
    return result === 1;
  }

  async extendLock(
    key: string,
    lockToken: string,
    ttlMilliseconds: number,
  ): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    if (!Number.isSafeInteger(ttlMilliseconds) || ttlMilliseconds <= 0)
      throw new Error('Redis lock expiry must be a positive integer');
    const result = await this.client.eval(
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('PEXPIRE', KEYS[1], ARGV[2]) else return 0 end",
      { keys: [key], arguments: [lockToken, String(ttlMilliseconds)] },
    );
    if (typeof result !== 'number')
      throw new Error('Redis lock extension returned an invalid value');
    return result === 1;
  }

  async incrementWithExpiry(
    key: string,
    ttlMilliseconds: number,
  ): Promise<number> {
    if (!this.client) throw new Error('Redis is unavailable');
    if (!Number.isSafeInteger(ttlMilliseconds) || ttlMilliseconds <= 0)
      throw new Error('Redis expiry must be a positive integer');
    const result = await this.client.eval(
      "local value = redis.call('INCR', KEYS[1]); if value == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return value",
      { keys: [key], arguments: [String(ttlMilliseconds)] },
    );
    if (typeof result !== 'number')
      throw new Error('Redis counter returned an invalid value');
    return result;
  }

  // Close the Redis connection during application shutdown.
  async onApplicationShutdown(): Promise<void> {
    if (this.client?.isOpen) await this.client.quit();
  }
}

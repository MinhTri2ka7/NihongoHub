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

  async delete(key: string): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    return (await this.client.del(key)) > 0;
  }

  async exists(key: string): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    return (await this.client.exists(key)) > 0;
  }

  async consumeOnce(key: string, ttlMilliseconds: number): Promise<boolean> {
    if (!this.client) throw new Error('Redis is unavailable');
    if (!Number.isSafeInteger(ttlMilliseconds) || ttlMilliseconds <= 0)
      return false;
    return (
      (await this.client.set(key, '1', { NX: true, PX: ttlMilliseconds })) ===
      'OK'
    );
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.client?.isOpen) await this.client.quit();
  }
}

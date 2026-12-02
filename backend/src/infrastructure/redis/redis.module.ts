import { Module } from '@nestjs/common';
import { createClient } from 'redis';
import { envConfig } from '../../config/env.config.js';
import { REDIS_CLIENT } from './redis.tokens.js';
import { RedisService } from './redis.service.js';

@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: async () => {
        const settings = envConfig.redis;
        if (!settings.enabled) return undefined;
        const client = createClient({
          socket: { host: settings.host, port: settings.port },
          ...(settings.password ? { password: settings.password } : {}),
        });
        client.on('error', () => undefined);
        await client.connect();
        return client;
      },
    },
    RedisService,
  ],
  exports: [RedisService],
})
export class RedisModule {}

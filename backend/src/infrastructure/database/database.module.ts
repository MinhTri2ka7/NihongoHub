import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { envConfig } from '../../config/env.config.js';
import { DatabaseService } from './database.service.js';
import { relations } from './relations.js';

function getDatabaseUser(connectionString: string): string | undefined {
  if (!connectionString) return undefined;
  const username = new URL(connectionString).username;
  return username ? decodeURIComponent(username) : undefined;
}

@Module({
  imports: [
    DrizzleModule.forRootAsync<typeof drizzle>({
      useFactory: () => {
        const database = envConfig.database;
        return {
          drizzle,
          connection: {
            connectionString: database.url,
            user: getDatabaseUser(database.url),
            max: database.poolMax,
            connectionTimeoutMillis: database.connectTimeoutMs,
            idleTimeoutMillis: database.idleTimeoutMs,
            statement_timeout: database.queryTimeoutMs,
            query_timeout: database.queryTimeoutMs,
          },
          relations,
          autoCloseConnection: true,
        };
      },
    }),
  ],
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}

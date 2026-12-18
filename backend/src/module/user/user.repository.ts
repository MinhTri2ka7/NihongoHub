import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../infrastructure/database/database.types.js';
import { users } from '../../infrastructure/database/schema/users.schema.js';

@Injectable()
export class UserRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async findCurrentProfile(userId: string) {
    const [user] = await this.db
      .select({ id: users.id, email: users.email, role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return user ?? null;
  }
}

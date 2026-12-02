import { Injectable, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-code.js';
import { UserRepository } from './user.repository.js';

@Injectable()
export class UserService {
  constructor(private readonly repository: UserRepository) {}

  async getCurrentProfile(userId: string) {
    const user = await this.repository.findCurrentProfile(userId);
    if (!user) {
      throw new NotFoundException('User not found', {
        errorCode: ErrorCode.USER_NOT_FOUND,
      });
    }
    return { ...user, displayName: null };
  }
}

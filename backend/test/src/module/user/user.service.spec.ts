import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { UserService } from '../../../../src/module/user/user.service.js';

describe('UserService current profile', () => {
  it('returns only the public profile fields for the authenticated user', async () => {
    const repository = {
      findCurrentProfile: vi.fn().mockResolvedValue({
        id: 'user-id',
        email: 'learner@example.com',
      }),
    };
    const service = new UserService(repository as never);

    await expect(service.getCurrentProfile('user-id')).resolves.toEqual({
      id: 'user-id',
      email: 'learner@example.com',
      displayName: null,
    });
    expect(repository.findCurrentProfile).toHaveBeenCalledWith('user-id');
  });

  it('returns USER_NOT_FOUND if the authenticated account was removed', async () => {
    const repository = { findCurrentProfile: vi.fn().mockResolvedValue(null) };
    const service = new UserService(repository as never);

    await expect(
      service.getCurrentProfile('missing-user'),
    ).rejects.toMatchObject({
      constructor: NotFoundException,
      response: expect.objectContaining({ errorCode: 'USER_NOT_FOUND' }),
    });
  });
});

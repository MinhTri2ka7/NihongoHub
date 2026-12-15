import { SetMetadata } from '@nestjs/common';

export const ROLES_METADATA = 'allowedRoles';
export const Roles = (...roles: ('user' | 'admin')[]) =>
  SetMetadata(ROLES_METADATA, roles);

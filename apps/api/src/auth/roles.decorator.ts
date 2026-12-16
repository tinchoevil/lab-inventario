import { SetMetadata } from '@nestjs/common';
import { Rol } from '../db/schema.js';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);

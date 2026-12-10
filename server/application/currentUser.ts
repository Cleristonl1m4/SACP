import { publicUser } from '../domain/roles.js';
import type { PublicUser, User } from '../domain/types.js';

export function currentUser(user: User): { user: PublicUser } {
  return { user: publicUser(user) };
}

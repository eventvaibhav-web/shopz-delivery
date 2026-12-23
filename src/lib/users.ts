import { z } from 'zod';
import type { Prisma } from '@prisma/client';

// Never select passwordHash when sending users to the browser
export const userPublicSelect = {
  id: true,
  name: true,
  username: true,
  phone: true,
  active: true,
  createdAt: true,
  role: { select: { id: true, name: true } },
} satisfies Prisma.UserSelect;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,32}$/, 'Username: 3-32 characters, letters, numbers, dot, dash or underscore');
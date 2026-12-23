import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { handle, HttpError, requireUser } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { userPublicSelect } from '@/lib/users';

const updateSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  roleId: z.string().min(1).optional(),
  active: z.boolean().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const me = await requireUser(PERMISSIONS.USERS_MANAGE);
    const { id } = await params;
    const body = updateSchema.parse(await req.json());

    const current = await db.user.findUnique({ where: { id } });
    if (!current) throw new HttpError(404, 'User not found');

    // Stop admins from locking themselves out
    if (id === me.id && body.active === false) throw new HttpError(400, 'You cannot disable your own account');
    if (id === me.id && body.roleId && body.roleId !== current.roleId) {
      throw new HttpError(400, 'You cannot change your own role');
    }

    const data: Prisma.UserUpdateInput = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.phone !== undefined) data.phone = body.phone || null;
    if (body.active !== undefined) data.active = body.active;
    if (body.roleId) data.role = { connect: { id: body.roleId } };
    if (body.password) data.passwordHash = await bcrypt.hash(body.password, 10);

    const user = await db.user.update({ where: { id }, data, select: userPublicSelect });
    return NextResponse.json({ user });
  });
}
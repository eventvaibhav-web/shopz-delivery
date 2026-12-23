import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, HttpError, requireUser } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { userPublicSelect, usernameSchema } from '@/lib/users';

const createSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short'),
  username: usernameSchema,
  phone: z.string().trim().max(30).nullable().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  roleId: z.string().min(1, 'Choose a role'),
});

export async function GET() {
  return handle(async () => {
    await requireUser(PERMISSIONS.USERS_MANAGE);
    const users = await db.user.findMany({ select: userPublicSelect, orderBy: { createdAt: 'asc' } });
    return NextResponse.json({ users });
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    await requireUser(PERMISSIONS.USERS_MANAGE);
    const body = createSchema.parse(await req.json());

    if (await db.user.findUnique({ where: { username: body.username } })) {
      throw new HttpError(409, 'This username is already taken');
    }
    if (!(await db.role.findUnique({ where: { id: body.roleId } }))) {
      throw new HttpError(400, 'Role not found');
    }

    const user = await db.user.create({
      data: {
        name: body.name,
        username: body.username,
        phone: body.phone || null,
        passwordHash: await bcrypt.hash(body.password, 10),
        roleId: body.roleId,
      },
      select: userPublicSelect,
    });
    return NextResponse.json({ user }, { status: 201 });
  });
}
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, HttpError, requireUser } from '@/lib/api';
import { ALL_PERMISSIONS, PERMISSIONS } from '@/lib/permissions';

const roleSchema = z.object({
  name: z.string().trim().min(2, 'Role name is too short').max(40),
  description: z.string().trim().max(200).nullable().optional(),
  permissions: z
    .array(z.string())
    .refine((list) => list.every((p) => (ALL_PERMISSIONS as string[]).includes(p)), 'Unknown permission'),
});

export async function GET() {
  return handle(async () => {
    await requireUser(PERMISSIONS.ROLES_MANAGE, PERMISSIONS.USERS_MANAGE);
    const roles = await db.role.findMany({
      include: { _count: { select: { users: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return NextResponse.json({
      roles: roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        permissions: r.permissions,
        isSystem: r.isSystem,
        userCount: r._count.users,
      })),
    });
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    await requireUser(PERMISSIONS.ROLES_MANAGE);
    const body = roleSchema.parse(await req.json());
    if (await db.role.findUnique({ where: { name: body.name } })) {
      throw new HttpError(409, 'A role with this name already exists');
    }
    const role = await db.role.create({
      data: { name: body.name, description: body.description || null, permissions: Array.from(new Set(body.permissions)) },
    });
    return NextResponse.json({ role }, { status: 201 });
  });
}
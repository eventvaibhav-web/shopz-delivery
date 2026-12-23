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

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireUser(PERMISSIONS.ROLES_MANAGE);
    const { id } = await params;
    const body = roleSchema.parse(await req.json());

    const role = await db.role.findUnique({ where: { id } });
    if (!role) throw new HttpError(404, 'Role not found');
    if (role.isSystem) throw new HttpError(400, 'The Admin role always has full access and cannot be edited');

    if (body.name !== role.name && (await db.role.findUnique({ where: { name: body.name } }))) {
      throw new HttpError(409, 'A role with this name already exists');
    }

    const updated = await db.role.update({
      where: { id },
      data: { name: body.name, description: body.description || null, permissions: Array.from(new Set(body.permissions)) },
    });
    return NextResponse.json({ role: updated });
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireUser(PERMISSIONS.ROLES_MANAGE);
    const { id } = await params;

    const role = await db.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
    if (!role) throw new HttpError(404, 'Role not found');
    if (role.isSystem) throw new HttpError(400, 'The Admin role cannot be deleted');
    if (role._count.users > 0) throw new HttpError(400, 'Move the users in this role to another role first');

    await db.role.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  });
}
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { handle, requireUser } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';

export async function GET() {
  return handle(async () => {
    await requireUser(PERMISSIONS.ORDERS_ASSIGN);
    const users = await db.user.findMany({
      where: { active: true },
      select: { id: true, name: true, role: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
    return NextResponse.json({ drivers: users.map((u) => ({ id: u.id, name: u.name, role: u.role.name })) });
  });
}
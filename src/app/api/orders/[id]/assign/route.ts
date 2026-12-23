import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { DeliveryStatus } from '@prisma/client';
import { db } from '@/lib/db';
import { handle, HttpError, requireUser } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { getAssignment, getShopifyOrder, logEvent } from '@/lib/orders';

const schema = z.object({ userId: z.string().min(1).nullable() });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser(PERMISSIONS.ORDERS_ASSIGN);
    const { id } = await params;
    if (!/^\d+$/.test(id)) throw new HttpError(400, 'Invalid order id');
    const body = schema.parse(await req.json());

    let driverName: string | null = null;
    if (body.userId) {
      const driver = await db.user.findUnique({ where: { id: body.userId } });
      if (!driver || !driver.active) throw new HttpError(400, 'This user does not exist or is disabled');
      driverName = driver.name;
    }

    const order = await getShopifyOrder(id);
    if (!order) throw new HttpError(404, 'Order not found in Shopify');

    const existing = await getAssignment(id);
    let status: DeliveryStatus = existing?.status ?? 'PENDING';
    if (body.userId && status === 'PENDING') status = 'ASSIGNED';
    if (!body.userId && status === 'ASSIGNED') status = 'PENDING';

    await db.orderAssignment.upsert({
      where: { shopifyOrderId: id },
      create: { shopifyOrderId: id, orderName: order.name, assignedToId: body.userId, status },
      update: { assignedToId: body.userId, status },
    });

    await logEvent(id, user.id, 'ASSIGN', driverName ? `Assigned to ${driverName}` : 'Unassigned');
    return NextResponse.json({ ok: true });
  });
}
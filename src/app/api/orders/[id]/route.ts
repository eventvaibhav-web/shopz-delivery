import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { handle, HttpError, requireUser } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { canAccessOrder, getAssignment, getShopifyOrder, toOrderDTO } from '@/lib/orders';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser(PERMISSIONS.ORDERS_VIEW_ALL, PERMISSIONS.ORDERS_VIEW_ASSIGNED);
    const { id } = await params;
    if (!/^\d+$/.test(id)) throw new HttpError(400, 'Invalid order id');

    const assignment = await getAssignment(id);
    if (!canAccessOrder(user, assignment)) throw new HttpError(403, 'This order is not assigned to you');

    const order = await getShopifyOrder(id);
    if (!order) throw new HttpError(404, 'Order not found in Shopify');

    const events = await db.orderEvent.findMany({
      where: { shopifyOrderId: id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return NextResponse.json({
      order: toOrderDTO(order, assignment, user),
      events: events.map((e) => ({
        id: e.id,
        type: e.type,
        message: e.message,
        by: e.user?.name ?? 'System',
        at: e.createdAt.toISOString(),
      })),
    });
  });
}
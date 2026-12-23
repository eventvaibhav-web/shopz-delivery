import { NextRequest, NextResponse } from 'next/server';
import type { DeliveryStatus, Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { handle, HttpError, requireUser } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { fromGid } from '@/lib/shopify';
import { assignmentInclude, getShopifyOrdersByIds, listShopifyOrders, toOrderDTO } from '@/lib/orders';
import type { OrderDTO } from '@/lib/types';

const DONE: DeliveryStatus[] = ['DELIVERED', 'FAILED', 'RETURNED'];

export async function GET(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser(PERMISSIONS.ORDERS_VIEW_ALL, PERMISSIONS.ORDERS_VIEW_ASSIGNED);
    const sp = req.nextUrl.searchParams;
    const tab = sp.get('tab') ?? 'mine';
    const q = (sp.get('q') ?? '').trim();
    const viewAll = user.permissions.includes(PERMISSIONS.ORDERS_VIEW_ALL);

    // Tabs that read straight from Shopify (only for users who can see all orders)
    if (tab === 'open' || tab === 'all') {
      if (!viewAll) throw new HttpError(403, 'You can only see orders assigned to you');
      const page = await listShopifyOrders({ search: q, after: sp.get('after'), openOnly: tab === 'open' });
      const ids = page.nodes.map((o) => fromGid(o.id));
      const assignments = await db.orderAssignment.findMany({
        where: { shopifyOrderId: { in: ids } },
        include: assignmentInclude,
      });
      const byId = new Map(assignments.map((a) => [a.shopifyOrderId, a]));
      return NextResponse.json({
        orders: page.nodes.map((o) => toOrderDTO(o, byId.get(fromGid(o.id)), user)),
        nextCursor: page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null,
      });
    }

    // Tabs driven by our own delivery records
    const where: Prisma.OrderAssignmentWhereInput = {};
    if (tab === 'mine') {
      where.assignedToId = user.id;
      where.status = { notIn: DONE };
    } else if (tab === 'completed') {
      where.status = { in: DONE };
      if (!viewAll) where.assignedToId = user.id;
    } else {
      throw new HttpError(400, 'Unknown tab');
    }
    if (q) where.orderName = { contains: q, mode: 'insensitive' };

    const assignments = await db.orderAssignment.findMany({
      where,
      include: assignmentInclude,
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    const shopifyOrders = await getShopifyOrdersByIds(assignments.map((a) => a.shopifyOrderId));
    const byId = new Map(shopifyOrders.map((o) => [fromGid(o.id), o]));

    const orders = assignments
      .map((a) => {
        const o = byId.get(a.shopifyOrderId);
        return o ? toOrderDTO(o, a, user) : null;
      })
      .filter((o): o is OrderDTO => o !== null);

    return NextResponse.json({ orders, nextCursor: null });
  });
}
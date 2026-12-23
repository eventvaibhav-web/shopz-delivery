import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, HttpError, requireUser } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { DELIVERY_STATUSES, STATUS_META } from '@/lib/delivery-status';
import { fulfillInShopify, getAssignment, getShopifyOrder, logEvent } from '@/lib/orders';

const schema = z.object({
  status: z.enum(DELIVERY_STATUSES),
  codCollected: z.number().nonnegative().nullable().optional(),
  note: z.string().trim().max(1000).nullable().optional(),
  fulfillInShopify: z.boolean().optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser(PERMISSIONS.ORDERS_UPDATE_STATUS);
    const { id } = await params;
    if (!/^\d+$/.test(id)) throw new HttpError(400, 'Invalid order id');
    const body = schema.parse(await req.json());

    const viewAll = user.permissions.includes(PERMISSIONS.ORDERS_VIEW_ALL);
    const assignment = await getAssignment(id);
    if (!viewAll && assignment?.assignedToId !== user.id) {
      throw new HttpError(403, 'You can only update orders assigned to you');
    }

    const order = await getShopifyOrder(id);
    if (!order) throw new HttpError(404, 'Order not found in Shopify');

    const deliveredAt = body.status === 'DELIVERED' ? new Date() : null;
    await db.orderAssignment.upsert({
      where: { shopifyOrderId: id },
      create: {
        shopifyOrderId: id,
        orderName: order.name,
        status: body.status,
        codCollected: body.codCollected ?? null,
        note: body.note ?? null,
        deliveredAt,
      },
      update: {
        status: body.status,
        deliveredAt,
        ...(body.codCollected !== undefined ? { codCollected: body.codCollected } : {}),
        ...(body.note !== undefined ? { note: body.note } : {}),
      },
    });

    let message = `Status changed to "${STATUS_META[body.status].label}"`;
    if (body.codCollected != null) {
      message += ` | Cash collected ${order.totalPriceSet.shopMoney.currencyCode} ${body.codCollected.toFixed(2)}`;
    }
    if (body.note) message += ` | ${body.note}`;
    await logEvent(id, user.id, 'STATUS', message);

    let shopifyMessage: string | null = null;
    if (body.status === 'DELIVERED' && body.fulfillInShopify) {
      if (!user.permissions.includes(PERMISSIONS.ORDERS_FULFILL_SHOPIFY)) {
        throw new HttpError(403, 'You cannot fulfill orders in Shopify');
      }
      try {
        shopifyMessage = await fulfillInShopify(id);
        await logEvent(id, user.id, 'SHOPIFY', shopifyMessage);
      } catch (e) {
        shopifyMessage = `Delivered, but Shopify fulfillment failed: ${(e as Error).message}`;
        await logEvent(id, user.id, 'SHOPIFY_ERROR', shopifyMessage);
      }
    }

    return NextResponse.json({ ok: true, shopifyMessage });
  });
}
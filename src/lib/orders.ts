import type { OrderAssignment } from '@prisma/client';
import { db } from './db';
import { fromGid, shopifyGraphQL, toOrderGid } from './shopify';
import { PERMISSIONS } from './permissions';
import type { SessionUser } from './auth';
import type { OrderDTO } from './types';

// $lineItems is declared by every query that uses this fragment
const ORDER_FIELDS = `
fragment OrderFields on Order {
  id
  name
  createdAt
  cancelledAt
  displayFinancialStatus
  displayFulfillmentStatus
  note
  phone
  paymentGatewayNames
  totalPriceSet { shopMoney { amount currencyCode } }
  totalOutstandingSet { shopMoney { amount currencyCode } }
  customer { displayName }
  shippingAddress { name phone company address1 address2 city province country zip latitude longitude }
  lineItems(first: $lineItems) {
    nodes {
      id title variantTitle quantity sku
      image { url }
      originalUnitPriceSet { shopMoney { amount } }
    }
  }
}`;

const LIST_QUERY = `
query OrdersList($first: Int!, $after: String, $query: String, $lineItems: Int!) {
  orders(first: $first, after: $after, query: $query, sortKey: CREATED_AT, reverse: true) {
    pageInfo { hasNextPage endCursor }
    nodes { ...OrderFields }
  }
}
${ORDER_FIELDS}`;

const NODES_QUERY = `
query OrdersByIds($ids: [ID!]!, $lineItems: Int!) {
  nodes(ids: $ids) { ... on Order { ...OrderFields } }
}
${ORDER_FIELDS}`;

const ONE_QUERY = `
query OneOrder($id: ID!, $lineItems: Int!) {
  order(id: $id) { ...OrderFields }
}
${ORDER_FIELDS}`;

type Money = { shopMoney: { amount: string; currencyCode: string } };

export type ShopifyOrder = {
  id: string;
  name: string;
  createdAt: string;
  cancelledAt: string | null;
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string;
  note: string | null;
  phone: string | null;
  paymentGatewayNames: string[];
  totalPriceSet: Money;
  totalOutstandingSet: Money | null;
  customer: { displayName: string } | null;
  shippingAddress: {
    name: string | null; phone: string | null; company: string | null;
    address1: string | null; address2: string | null; city: string | null;
    province: string | null; country: string | null; zip: string | null;
    latitude: number | null; longitude: number | null;
  } | null;
  lineItems: {
    nodes: {
      id: string; title: string; variantTitle: string | null; quantity: number; sku: string | null;
      image: { url: string } | null;
      originalUnitPriceSet: { shopMoney: { amount: string } };
    }[];
  };
};

export type AssignmentWithUser = OrderAssignment & { assignedTo: { id: string; name: string } | null };

export const assignmentInclude = { assignedTo: { select: { id: true, name: true } } } as const;

function money(amount: string, currency: string) {
  return `${currency} ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Builds what the browser sees, hiding anything the user's role is not allowed to see
export function toOrderDTO(o: ShopifyOrder, a: AssignmentWithUser | null | undefined, user: SessionUser): OrderDTO {
  const canPhone = user.permissions.includes(PERMISSIONS.ORDERS_VIEW_PHONE);
  const canAddress = user.permissions.includes(PERMISSIONS.ORDERS_VIEW_ADDRESS);
  const canPrice = user.permissions.includes(PERMISSIONS.ORDERS_VIEW_PRICES);

  const addr = o.shippingAddress;
  const gateways = o.paymentGatewayNames ?? [];
  const isCOD = gateways.some((g) => /cash|cod/i.test(g));
  const currency = o.totalPriceSet.shopMoney.currencyCode;
  const due = o.totalOutstandingSet?.shopMoney.amount ?? '0';

  const lines = addr
    ? [
        addr.company,
        addr.address1,
        addr.address2,
        [addr.city, addr.province, addr.zip].filter(Boolean).join(', '),
        addr.country,
      ].filter((x): x is string => !!x && x.trim() !== '')
    : [];

  let mapsUrl: string | null = null;
  if (addr) {
    const destination =
      addr.latitude != null && addr.longitude != null ? `${addr.latitude},${addr.longitude}` : lines.join(', ');
    if (destination) mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  }

  // The cash amount to collect is always visible on COD orders: the driver needs it even without price access
  const showDue = canPrice || isCOD;

  return {
    id: fromGid(o.id),
    name: o.name,
    createdAt: o.createdAt,
    cancelled: !!o.cancelledAt,
    financialStatus: o.displayFinancialStatus ?? 'UNKNOWN',
    fulfillmentStatus: o.displayFulfillmentStatus,
    paymentMethod: gateways.join(', ') || '—',
    isCOD,
    customerName: addr?.name || o.customer?.displayName || 'Guest',
    city: canAddress ? addr?.city ?? null : null,
    phone: canPhone ? o.phone || addr?.phone || null : null,
    address: canAddress && addr ? { lines, mapsUrl } : null,
    currency,
    total: canPrice ? money(o.totalPriceSet.shopMoney.amount, currency) : null,
    amountDue: showDue ? money(due, currency) : null,
    amountDueNumber: showDue ? Number(due) : 0,
    items: o.lineItems.nodes.map((li) => ({
      id: li.id,
      title: li.title,
      variant: li.variantTitle && li.variantTitle !== 'Default Title' ? li.variantTitle : null,
      quantity: li.quantity,
      sku: li.sku,
      image: li.image?.url ?? null,
      price: canPrice ? money(li.originalUnitPriceSet.shopMoney.amount, currency) : null,
    })),
    note: o.note,
    delivery: {
      status: a?.status ?? 'PENDING',
      assignedTo: a?.assignedTo ? { id: a.assignedTo.id, name: a.assignedTo.name } : null,
      codCollected: a?.codCollected != null ? Number(a.codCollected) : null,
      note: a?.note ?? null,
      deliveredAt: a?.deliveredAt ? a.deliveredAt.toISOString() : null,
    },
  };
}

export async function listShopifyOrders(opts: { search?: string; after?: string | null; openOnly: boolean }) {
  const parts: string[] = [];
  if (opts.openOnly) parts.push('status:open');
  if (opts.search) parts.push(opts.search);

  const data = await shopifyGraphQL<{
    orders: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: ShopifyOrder[] };
  }>(LIST_QUERY, { first: 25, after: opts.after || null, query: parts.join(' ') || null, lineItems: 5 });

  return data.orders;
}

export async function getShopifyOrdersByIds(ids: string[]): Promise<ShopifyOrder[]> {
  const result: ShopifyOrder[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50).map(toOrderGid);
    const data = await shopifyGraphQL<{ nodes: (ShopifyOrder | null)[] }>(NODES_QUERY, { ids: chunk, lineItems: 5 });
    result.push(...data.nodes.filter((n): n is ShopifyOrder => !!n && 'name' in n));
  }
  return result;
}

export async function getShopifyOrder(id: string) {
  const data = await shopifyGraphQL<{ order: ShopifyOrder | null }>(ONE_QUERY, { id: toOrderGid(id), lineItems: 100 });
  return data.order;
}

export async function getAssignment(orderId: string): Promise<AssignmentWithUser | null> {
  return db.orderAssignment.findUnique({ where: { shopifyOrderId: orderId }, include: assignmentInclude });
}

export function canAccessOrder(user: SessionUser, assignment: { assignedToId: string | null } | null) {
  if (user.permissions.includes(PERMISSIONS.ORDERS_VIEW_ALL)) return true;
  return (
    !!assignment &&
    assignment.assignedToId === user.id &&
    user.permissions.includes(PERMISSIONS.ORDERS_VIEW_ASSIGNED)
  );
}

export async function logEvent(orderId: string, userId: string | null, type: string, message: string) {
  await db.orderEvent.create({ data: { shopifyOrderId: orderId, userId, type, message } });
}

const FULFILLMENT_ORDERS_QUERY = `
query FulfillmentOrders($id: ID!) {
  order(id: $id) { fulfillmentOrders(first: 20) { nodes { id status } } }
}`;

const FULFILL_MUTATION = `
mutation Fulfill($fulfillment: FulfillmentInput!) {
  fulfillmentCreate(fulfillment: $fulfillment) {
    fulfillment { id status }
    userErrors { field message }
  }
}`;

// Marks every open part of the order as fulfilled in Shopify (customer is not emailed)
export async function fulfillInShopify(orderId: string): Promise<string> {
  const data = await shopifyGraphQL<{
    order: { fulfillmentOrders: { nodes: { id: string; status: string }[] } } | null;
  }>(FULFILLMENT_ORDERS_QUERY, { id: toOrderGid(orderId) });

  const open = (data.order?.fulfillmentOrders.nodes ?? []).filter((f) => ['OPEN', 'IN_PROGRESS'].includes(f.status));
  if (!open.length) return 'Order was already fulfilled in Shopify';

  const res = await shopifyGraphQL<{ fulfillmentCreate: { userErrors: { message: string }[] } }>(FULFILL_MUTATION, {
    fulfillment: {
      notifyCustomer: false,
      lineItemsByFulfillmentOrder: open.map((f) => ({ fulfillmentOrderId: f.id })),
    },
  });

  const errors = res.fulfillmentCreate.userErrors;
  if (errors.length) throw new Error(errors.map((e) => e.message).join(', '));
  return 'Order marked as fulfilled in Shopify';
}
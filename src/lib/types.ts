import type { DeliveryStatusKey } from './delivery-status';

export type OrderItemDTO = {
  id: string;
  title: string;
  variant: string | null;
  quantity: number;
  sku: string | null;
  image: string | null;
  price: string | null;
};

// What the browser receives. Fields the user has no permission for arrive as null.
export type OrderDTO = {
  id: string;
  name: string;
  createdAt: string;
  cancelled: boolean;
  financialStatus: string;
  fulfillmentStatus: string;
  paymentMethod: string;
  isCOD: boolean;
  customerName: string;
  city: string | null;
  phone: string | null;
  address: { lines: string[]; mapsUrl: string | null } | null;
  currency: string;
  total: string | null;
  amountDue: string | null;
  amountDueNumber: number;
  items: OrderItemDTO[];
  note: string | null;
  delivery: {
    status: DeliveryStatusKey;
    assignedTo: { id: string; name: string } | null;
    codCollected: number | null;
    note: string | null;
    deliveredAt: string | null;
  };
};

export type OrderEventDTO = { id: string; type: string; message: string; by: string; at: string };

export type UserRow = {
  id: string;
  name: string;
  username: string;
  phone: string | null;
  active: boolean;
  createdAt: string;
  role: { id: string; name: string };
};

export type RoleRow = {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
  userCount: number;
};
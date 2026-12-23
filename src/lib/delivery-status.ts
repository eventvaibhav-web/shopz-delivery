export const DELIVERY_STATUSES = [
  'PENDING', 'ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'RETURNED',
] as const;

export type DeliveryStatusKey = (typeof DELIVERY_STATUSES)[number];

type ChipColor = 'default' | 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info';

export const STATUS_META: Record<DeliveryStatusKey, { label: string; color: ChipColor }> = {
  PENDING: { label: 'Not assigned', color: 'default' },
  ASSIGNED: { label: 'Assigned', color: 'info' },
  PICKED_UP: { label: 'Picked up', color: 'secondary' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', color: 'warning' },
  DELIVERED: { label: 'Delivered', color: 'success' },
  FAILED: { label: 'Delivery failed', color: 'error' },
  RETURNED: { label: 'Returned', color: 'default' },
};

// The big blue button on the order page moves the order one step forward
export const NEXT_STEP: Partial<Record<DeliveryStatusKey, DeliveryStatusKey>> = {
  PENDING: 'PICKED_UP',
  ASSIGNED: 'PICKED_UP',
  PICKED_UP: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};

export const NEXT_STEP_LABEL: Partial<Record<DeliveryStatusKey, string>> = {
  PICKED_UP: 'Mark as picked up',
  OUT_FOR_DELIVERY: 'Start delivery',
  DELIVERED: 'Mark as delivered',
};
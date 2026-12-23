export const PERMISSIONS = {
  ORDERS_VIEW_ALL: 'orders.view_all',
  ORDERS_VIEW_ASSIGNED: 'orders.view_assigned',
  ORDERS_VIEW_PHONE: 'orders.view_phone',
  ORDERS_VIEW_ADDRESS: 'orders.view_address',
  ORDERS_VIEW_PRICES: 'orders.view_prices',
  ORDERS_ASSIGN: 'orders.assign',
  ORDERS_UPDATE_STATUS: 'orders.update_status',
  ORDERS_FULFILL_SHOPIFY: 'orders.fulfill_shopify',
  USERS_MANAGE: 'users.manage',
  ROLES_MANAGE: 'roles.manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// Shown on the Roles screen. Add new permissions here and they appear automatically.
export const PERMISSION_GROUPS: {
  label: string;
  items: { key: Permission; label: string; description: string }[];
}[] = [
  {
    label: 'Which orders they can see',
    items: [
      { key: PERMISSIONS.ORDERS_VIEW_ALL, label: 'All store orders', description: 'See every order in the store' },
      { key: PERMISSIONS.ORDERS_VIEW_ASSIGNED, label: 'Their assigned orders', description: 'See only orders assigned to them' },
    ],
  },
  {
    label: 'Customer details',
    items: [
      { key: PERMISSIONS.ORDERS_VIEW_PHONE, label: 'Phone number', description: 'See and call the customer phone number' },
      { key: PERMISSIONS.ORDERS_VIEW_ADDRESS, label: 'Delivery address', description: 'See the address and open it in Google Maps' },
      { key: PERMISSIONS.ORDERS_VIEW_PRICES, label: 'Prices and totals', description: 'See item prices and order totals (cash-on-delivery amount is always shown)' },
    ],
  },
  {
    label: 'Actions',
    items: [
      { key: PERMISSIONS.ORDERS_ASSIGN, label: 'Assign orders', description: 'Assign orders to delivery people' },
      { key: PERMISSIONS.ORDERS_UPDATE_STATUS, label: 'Update delivery status', description: 'Mark picked up, out for delivery, delivered or failed' },
      { key: PERMISSIONS.ORDERS_FULFILL_SHOPIFY, label: 'Fulfill in Shopify', description: 'Mark the order fulfilled in Shopify when delivered' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { key: PERMISSIONS.USERS_MANAGE, label: 'Manage users', description: 'Add users, reset passwords, disable accounts' },
      { key: PERMISSIONS.ROLES_MANAGE, label: 'Manage roles', description: 'Create roles and change their permissions' },
    ],
  },
];

export const ALL_PERMISSIONS = Object.values(PERMISSIONS) as Permission[];

export const PERMISSION_LABELS: Record<string, string> = Object.fromEntries(
  PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label])),
);
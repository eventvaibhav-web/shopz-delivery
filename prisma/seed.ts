import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { ALL_PERMISSIONS, PERMISSIONS as P } from '../src/lib/permissions';

const db = new PrismaClient();

async function main() {
  const admin = await db.role.upsert({
    where: { name: 'Admin' },
    update: { permissions: ALL_PERMISSIONS, isSystem: true },
    create: { name: 'Admin', description: 'Full access to everything', permissions: ALL_PERMISSIONS, isSystem: true },
  });

  await db.role.upsert({
    where: { name: 'Delivery Person' },
    update: {},
    create: {
      name: 'Delivery Person',
      description: 'Sees only the orders assigned to them',
      permissions: [P.ORDERS_VIEW_ASSIGNED, P.ORDERS_VIEW_PHONE, P.ORDERS_VIEW_ADDRESS, P.ORDERS_UPDATE_STATUS],
    },
  });

  await db.role.upsert({
    where: { name: 'Dispatcher' },
    update: {},
    create: {
      name: 'Dispatcher',
      description: 'Sees all orders and assigns them to delivery people',
      permissions: [
        P.ORDERS_VIEW_ALL, P.ORDERS_VIEW_PHONE, P.ORDERS_VIEW_ADDRESS, P.ORDERS_VIEW_PRICES,
        P.ORDERS_ASSIGN, P.ORDERS_UPDATE_STATUS,
      ],
    },
  });

  const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8) throw new Error('Set ADMIN_PASSWORD (at least 8 characters) in .env first');

  await db.user.upsert({
    where: { username },
    update: {},
    create: { name: 'Store Admin', username, passwordHash: await bcrypt.hash(password, 10), roleId: admin.id },
  });

  console.log(`Seed complete. Sign in with username "${username}".`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
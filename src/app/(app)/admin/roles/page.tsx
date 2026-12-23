import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import RolesAdmin from '@/features/admin/RolesAdmin';

export default async function RolesPage() {
  const user = await getCurrentUser();
  if (!user?.permissions.includes(PERMISSIONS.ROLES_MANAGE)) redirect('/orders');
  return <RolesAdmin />;
}
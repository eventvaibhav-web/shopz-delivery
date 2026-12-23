import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import UsersAdmin from '@/features/admin/UsersAdmin';

export default async function UsersPage() {
  const user = await getCurrentUser();
  if (!user?.permissions.includes(PERMISSIONS.USERS_MANAGE)) redirect('/orders');
  return <UsersAdmin />;
}
'use client';
import { createContext, useContext } from 'react';
import type { Permission } from '@/lib/permissions';

export type ClientUser = { id: string; name: string; username: string; roleName: string; permissions: string[] };

const UserContext = createContext<ClientUser | null>(null);

export function UserProvider({ user, children }: { user: ClientUser; children: React.ReactNode }) {
  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}

export function useUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error('useUser must be used inside UserProvider');
  return user;
}

// Only hides buttons in the UI. The real permission check always happens on the server.
export function useCan() {
  const user = useUser();
  return (permission: Permission) => user.permissions.includes(permission);
}
import { cookies } from 'next/headers';
import { db } from './db';
import { SESSION_COOKIE, SESSION_MAX_AGE, verifySessionToken } from './session-token';

export type SessionUser = {
  id: string;
  name: string;
  username: string;
  roleName: string;
  permissions: string[];
};

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

// Loads the user fresh from the database on every request,
// so permission changes and disabled accounts take effect immediately.
export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const userId = await verifySessionToken(token);
  if (!userId) return null;

  const user = await db.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!user || !user.active) return null;

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    roleName: user.role.name,
    permissions: user.role.permissions,
  };
}
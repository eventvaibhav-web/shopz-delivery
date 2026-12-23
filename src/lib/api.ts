import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getCurrentUser, type SessionUser } from './auth';
import type { Permission } from './permissions';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Throws 401 if not logged in, 403 if the user has none of the given permissions
export async function requireUser(...anyOf: Permission[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, 'Please sign in again');
  if (anyOf.length && !anyOf.some((p) => user.permissions.includes(p))) {
    throw new HttpError(403, 'You do not have permission for this');
  }
  return user;
}

export function can(user: SessionUser, permission: Permission) {
  return user.permissions.includes(permission);
}

// Wraps every API route so errors always come back as { error: "message" }
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ZodError) {
      return NextResponse.json({ error: e.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    console.error(e);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
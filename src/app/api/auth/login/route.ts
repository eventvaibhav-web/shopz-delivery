import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, HttpError } from '@/lib/api';
import { setSessionCookie } from '@/lib/auth';
import { createSessionToken } from '@/lib/session-token';

const schema = z.object({
  username: z.string().trim().min(1, 'Enter your username'),
  password: z.string().min(1, 'Enter your password'),
});

export async function POST(req: NextRequest) {
  return handle(async () => {
    const body = schema.parse(await req.json());
    const user = await db.user.findUnique({ where: { username: body.username.toLowerCase() } });

    if (!user || !user.active || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new HttpError(401, 'Wrong username or password');
    }

    await setSessionCookie(await createSessionToken(user.id));
    return NextResponse.json({ ok: true });
  });
}
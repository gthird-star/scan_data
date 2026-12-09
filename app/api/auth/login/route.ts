import { NextResponse } from 'next/server';
import { createSessionToken, AUTH_COOKIE } from '@/lib/auth';

export async function POST(req: Request) {
  const { passcode } = (await req.json()) as { passcode?: string };
  const expected = process.env.ADMIN_PASSCODE;
  if (expected && passcode !== expected) {
    return NextResponse.json({ error: 'Passcode salah' }, { status: 401 });
  }
  const token = await createSessionToken('admin');
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 12,
  });
  return res;
}

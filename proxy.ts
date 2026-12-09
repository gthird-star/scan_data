import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, isAuthEnabled, verifySessionToken } from '@/lib/auth';

export async function proxy(req: NextRequest) {
  // ponytail: pass through when ADMIN_PASSCODE is unset so local testing needs no login setup
  if (!isAuthEnabled()) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/api/health') || pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }

  const token = req.cookies.get(AUTH_COOKIE)?.value;
  const valid = await verifySessionToken(token);
  if (valid) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/login', req.url));
}

export const config = {
  matcher: ['/admin/:path*', '/api/:path*'],
};

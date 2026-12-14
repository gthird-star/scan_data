import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, isAuthEnabled, verifySessionToken } from '@/lib/auth';

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Allow health check and auth routes
  if (pathname.startsWith('/api/health') || pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }

  // 2. Allow bypass ONLY in non-production and when passcode is unset
  if (!isAuthEnabled() && process.env.NODE_ENV !== 'production') {
    return NextResponse.next();
  }

  // 3. Verify session
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  const valid = await verifySessionToken(token);
  if (valid) return NextResponse.next();

  // 4. Protection
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/login', req.url));
}

export const config = {
  matcher: ['/admin/:path*', '/api/:path*'],
};

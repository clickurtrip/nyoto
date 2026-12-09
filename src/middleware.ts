import { NextResponse, type NextRequest } from 'next/server';

// Cheap gate: send visitors without a session cookie to the login page.
// The real check (signature, user exists) happens in the page/route code.
export function middleware(req: NextRequest) {
  if (!req.cookies.get('nim_session')) {
    return NextResponse.redirect(loginUrl(req));
  }
  return NextResponse.next();
}

/**
 * Behind a hosting proxy, req.nextUrl points at the internal host and port (for example localhost:3000),
 * so build the address from the headers the browser really used instead.
 */
function loginUrl(req: NextRequest): URL {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!host) return new URL('/login', req.nextUrl);
  // The address set in APP_URL wins when it is the one the visitor used.
  try {
    const configured = process.env.APP_URL ? new URL(process.env.APP_URL) : null;
    if (configured && configured.host === host) return new URL('/login', configured.origin);
  } catch {
    /* fall through */
  }
  // Next reports the proxy hop as http even when the visitor used https, so only local hosts or hosts with an explicit port get http.
  const proto = /^(localhost|127\.)|:\d+$/.test(host) ? 'http' : 'https';
  return new URL('/login', `${proto}://${host}`);
}

export const config = { matcher: ['/app/:path*', '/admin/:path*'] };

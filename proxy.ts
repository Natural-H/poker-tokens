import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const ALLOWED_METHODS = 'GET, POST, OPTIONS';
const ALLOWED_HEADERS = 'Content-Type, X-Player-Id';
const MAX_AGE = '86400';

function getRequestOrigin(request: NextRequest): string {
  const host = request.headers.get('host');
  if (!host) return '';
  const proto =
    request.headers.get('x-forwarded-proto') ??
    (host.startsWith('localhost') || /^\d+\.\d+\.\d+\.\d+/.test(host.split(':')[0] || '')
      ? 'http'
      : 'https');
  return `${proto}://${host}`;
}

function isOriginAllowed(origin: string, requestOrigin: string): boolean {
  if (!origin) return false;
  if (origin === requestOrigin) return true;
  if (process.env.NODE_ENV !== 'production') {
    if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)) return true;
    if (/^https?:\/\/\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(origin)) return true;
  }
  return ALLOWED_ORIGINS.includes(origin);
}

function buildCorsHeaders(origin: string, isPreflight: boolean): Headers {
  const headers = new Headers();
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Credentials', 'true');
  headers.set('Vary', 'Origin');
  if (isPreflight) {
    headers.set('Access-Control-Allow-Methods', ALLOWED_METHODS);
    headers.set('Access-Control-Allow-Headers', ALLOWED_HEADERS);
    headers.set('Access-Control-Max-Age', MAX_AGE);
  }
  headers.set('Access-Control-Expose-Headers', 'Content-Type');
  return headers;
}

export function proxy(request: NextRequest) {
  const origin = request.headers.get('origin');
  const requestOrigin = getRequestOrigin(request);

  if (request.method === 'OPTIONS') {
    if (!origin || !isOriginAllowed(origin, requestOrigin)) {
      return new NextResponse(null, { status: 403 });
    }
    return new NextResponse(null, {
      status: 204,
      headers: buildCorsHeaders(origin, true),
    });
  }

  const response = NextResponse.next();
  if (origin && isOriginAllowed(origin, requestOrigin)) {
    const cors = buildCorsHeaders(origin, false);
    cors.forEach((value, key) => {
      response.headers.set(key, value);
    });
  }
  return response;
}

export const config = {
  matcher: '/api/:path*',
};

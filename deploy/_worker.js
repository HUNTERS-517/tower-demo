// Cloudflare Pages (advanced mode): gate the whole site behind one shared password.
// Pages runs this file instead of serving it, so it is never downloadable.
// Set the password as a secret named PASSWORD (dashboard: Settings > Variables and Secrets,
// or `npx wrangler pages secret put PASSWORD`). Any username works; only the password is checked.
// Without PASSWORD set, every request is refused, so the site never opens by accident.

const REALM = 'Tower demo'; // Label in the browser login prompt only; unrelated to the domain.

function unauthorized(message) {
  return new Response(message, {
    status: 401,
    headers: {
      'WWW-Authenticate': `Basic realm="${REALM}", charset="UTF-8"`,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function passwordFrom(request) {
  const header = request.headers.get('Authorization') || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme !== 'Basic' || !encoded) return null;
  try {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    const colon = decoded.indexOf(':');
    return colon === -1 ? null : decoded.slice(colon + 1);
  } catch {
    return null;
  }
}

async function sameSecret(a, b) {
  // Compare digests so the check takes the same time whatever the input.
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(da, db);
}

export default {
  async fetch(request, env) {
    if (!env.PASSWORD) return new Response('Site is not configured.', { status: 503 });

    const given = passwordFrom(request);
    if (given === null || !(await sameSecret(given, env.PASSWORD))) {
      return unauthorized('Cần mật khẩu để vào game.');
    }

    const response = await env.ASSETS.fetch(request);
    // Browser may cache, shared caches (proxies, CDN) may not.
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'private, max-age=3600');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};

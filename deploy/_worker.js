// Cloudflare Pages (advanced mode): optionally gate the whole site behind one shared password.
// Pages runs this file instead of serving it, so it is never downloadable.
//
// Two settings, each read from Workers KV (namespace bound as SITE_KV) first, then from the
// project's variables/secrets:
//   protect  (KV key `protect`,  or variable IS_PROTECT)  true/1/on/yes = ask for the password.
//            Anything else, or unset, = site is open to everyone (the default).
//   password (KV key `password`, or secret PASSWORD)      the shared password.
// KV changes apply within about a minute; variables and secrets need a redeploy.
// Any username works; only the password is checked. With protect on and no password set,
// every request is refused, so the site never opens by accident.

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

const ON = new Set(['true', '1', 'on', 'yes']);

async function setting(env, kvKey, envName) {
  if (env.SITE_KV) {
    // cacheTtl: read from the edge cache for up to 60 s instead of hitting KV every request.
    const value = await env.SITE_KV.get(kvKey, { cacheTtl: 60 });
    if (value !== null) return value.trim();
  }
  const value = env[envName];
  return value == null ? '' : String(value).trim();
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
    const protect = ON.has((await setting(env, 'protect', 'IS_PROTECT')).toLowerCase());
    if (!protect) return env.ASSETS.fetch(request);

    const password = await setting(env, 'password', 'PASSWORD');
    if (!password) return new Response('Site is not configured.', { status: 503 });

    const given = passwordFrom(request);
    if (given === null || !(await sameSecret(given, password))) {
      return unauthorized('Cần mật khẩu để vào game.');
    }

    const response = await env.ASSETS.fetch(request);
    // Browser may cache, shared caches (proxies, CDN) may not.
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'private, max-age=3600');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};

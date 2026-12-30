import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { bodyLimit } from 'hono/body-limit';
import { logger } from 'hono/logger';
import { HTTPException } from 'hono/http-exception';
import { serveStatic } from '@hono/node-server/serve-static';
import { sql } from 'drizzle-orm';
import { auth, type AuthSession, type AuthUser } from './auth.js';
import { db } from './db/client.js';
import { env, isProd } from './env.js';
import { ApiError } from './lib/errors.js';
import { imageStorageMode, loadImage } from './lib/storage.js';
import { applyExpoOrigin, csrfGuard } from './middleware/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { orderRoutes } from './routes/orders.js';
import { adminRoutes } from './routes/admin.js';
import { recoveryRoutes } from './routes/recovery.js';
import { emailDeliveryMode } from './lib/email.js';

export type AppEnv = {
  Variables: {
    user: AuthUser | null;
    session: AuthSession | null;
  };
};

// server/ whether running from src (tsx) or dist (node).
const SERVER_ROOT = fileURLToPath(new URL('../', import.meta.url));
const fromCwd = (p: string) => relative(process.cwd(), p) || '.';
const ADMIN_DIR = resolve(SERVER_ROOT, '../admin');
const LEGAL_DIR = resolve(SERVER_ROOT, '../legal-site');

export const app = new Hono<AppEnv>();

if (env.NODE_ENV !== 'test') app.use('*', logger());
// Gzip/deflate JSON, HTML, CSS, JavaScript and SVG responses. Images and fonts that are already
// compressed are left alone by the default content-type filter.
app.use('*', compress({ threshold: 1024 }));
app.use(
  '*',
  secureHeaders({
    strictTransportSecurity: isProd ? 'max-age=31536000; includeSubDomains' : false,
    referrerPolicy: 'strict-origin-when-cross-origin',
    crossOriginResourcePolicy: 'cross-origin', // product photos are loaded by the app
  }),
);

// Only needed if the dashboard is opened from a different origin during development.
app.use(
  '/api/*',
  cors({
    origin: (origin) => (env.ADMIN_ORIGINS.includes(origin) ? origin : null),
    credentials: true,
    allowHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    exposeHeaders: ['Retry-After'],
    maxAge: 600,
  }),
);

// Small JSON bodies everywhere, except photo uploads. Product create/update accepts a photo in
// the same multipart request as the details.
const PHOTO_UPLOAD = /^\/api\/(admin\/products\/[^/]+\/image|orders\/[^/]+\/proof)$/;
const PRODUCT_FORM = /^\/api\/admin\/products(?:\/[^/]+)?$/;
app.use('/api/*', (c, next) => {
  const isProductForm =
    PRODUCT_FORM.test(c.req.path) && (c.req.header('content-type') || '').toLowerCase().startsWith('multipart/form-data');
  return bodyLimit({
    maxSize: PHOTO_UPLOAD.test(c.req.path) || isProductForm ? 6 * 1024 * 1024 : 100 * 1024,
    onError: (ctx) => ctx.json({ error: { code: 'payload_too_large', message: 'Request body is too large.' } }, 413),
  })(c, next);
});

// Better Auth: sign-in, sign-up, codes, sessions, admin user actions.
app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(applyExpoOrigin(c.req.raw)));


// Everything else: attach the signed-in user and block cross-site writes.
app.use('/api/*', async (c, next) => {
  const result = await auth.api.getSession({ headers: c.req.raw.headers });
  c.set('user', result?.user ?? null);
  c.set('session', result?.session ?? null);
  await next();
});
app.use('/api/*', csrfGuard);

app.get('/api/me', (c) => {
  const user = c.get('user');
  if (!user) throw new ApiError(401, 'unauthorized', 'Please sign in.');
  return c.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role === 'admin' ? 'admin' : 'customer', mustChangePassword: Boolean(user.mustChangePassword) },
  });
});
app.route('/api', catalogRoutes);
app.route('/api/orders', orderRoutes);
app.route('/api/recovery', recoveryRoutes);
app.route('/api/admin', adminRoutes);

app.get('/health', async (c) => {
  try {
    await db.run(sql`select 1`);
    return c.json({
      ok: true,
      db: 'up',
      payments: 'ecocash',
      images: imageStorageMode,
      email: emailDeliveryMode(),
    });
  } catch {
    return c.json({ ok: false, db: 'down' }, 503);
  }
});

// ---------- static sites ----------

const ADMIN_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://res.cloudinary.com; " +
  "font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";
const LEGAL_CSP =
  "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; " +
  "img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

if (existsSync(ADMIN_DIR)) {
  app.get('/admin', (c) => c.redirect('/admin/', 301));
  app.use('/admin/*', async (c, next) => {
    await next();
    c.header('Content-Security-Policy', ADMIN_CSP);
    const path = c.req.path;
    const html = path.endsWith('/') || path.endsWith('.html');
    // Scripts, styles and vendored libraries are referenced with a version query string, so
    // browsers can keep them for a year; HTML always revalidates.
    const versioned = path.startsWith('/admin/vendor/') || /\.(css|js)$/.test(path);
    c.header('Cache-Control', html ? 'no-cache' : versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');
  });
  app.use('/admin/*', serveStatic({ root: fromCwd(ADMIN_DIR), rewriteRequestPath: (p) => p.replace(/^\/admin/, '') }));
}

if (existsSync(LEGAL_DIR)) {
  app.get('/legal', (c) => c.redirect('/legal/', 301));
  app.use('/legal/*', async (c, next) => {
    await next();
    c.header('Content-Security-Policy', LEGAL_CSP);
    const html = c.req.path.endsWith('/') || c.req.path.endsWith('.html');
    c.header('Cache-Control', html ? 'no-cache' : 'public, max-age=3600');
  });
  app.use('/legal/*', serveStatic({ root: fromCwd(LEGAL_DIR), rewriteRequestPath: (p) => p.replace(/^\/legal/, '') }));
}

// Product photos stored in the database. Ids are random and photos never change once saved,
// so phones and browsers may cache them for a year.
app.get('/images/:id', async (c) => {
  const id = c.req.param('id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return c.json({ error: { code: 'not_found', message: 'Not found.' } }, 404);
  const img = await loadImage(id);
  if (!img) return c.json({ error: { code: 'not_found', message: 'Not found.' } }, 404);
  if (c.req.header('if-none-match') === `"${img.id}"`) return c.body(null, 304);
  return c.body(new Uint8Array(img.data), 200, {
    'Content-Type': img.contentType,
    'Content-Length': String(img.size),
    'Cache-Control': 'public, max-age=31536000, immutable',
    ETag: `"${img.id}"`,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
});

app.get('/', (c) => c.json({ name: 'LoveNest API', ok: true }));

app.notFound((c) => c.json({ error: { code: 'not_found', message: 'Not found.' } }, 404));

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: { code: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) } }, err.status);
  }
  if (err instanceof HTTPException) {
    return c.json({ error: { code: 'http_error', message: err.message } }, err.status);
  }
  // Better Auth API errors thrown from auth.api.* calls inside our routes.
  const apiErr = err as { statusCode?: number; body?: { message?: string; code?: string } };
  if (typeof apiErr.statusCode === 'number' && apiErr.statusCode >= 400 && apiErr.statusCode < 500) {
    return c.json({ error: { code: apiErr.body?.code?.toLowerCase() ?? 'invalid_request', message: apiErr.body?.message ?? 'Request failed.' } }, apiErr.statusCode as 400);
  }
  // eslint-disable-next-line no-console
  console.error(err);
  return c.json({ error: { code: 'internal', message: isProd ? 'Something went wrong. Please try again.' : String(err) } }, 500);
});

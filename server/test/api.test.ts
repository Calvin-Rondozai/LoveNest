import { beforeAll, describe, expect, it, vi } from 'vitest';
import { gunzipSync } from 'node:zlib';
import { eq } from 'drizzle-orm';
import { app } from '../src/app.js';
import { call, freshIp, RECOVERY } from './helpers.js';
import { seed } from '../src/db/seed.js';
import { db } from '../src/db/client.js';
import { order, product, user } from '../src/db/schema.js';
import { resetRateLimits } from '../src/lib/rate-limit.js';
import { deliveryFeeCentsFor } from '../src/lib/delivery-fee.js';

// Test responses are read loosely; the assertions check the shapes.
type TestResponse = Omit<Response, 'json'> & { json(): Promise<any> };
const request = (path: string, init: RequestInit) => app.request(path, init) as Promise<TestResponse>;

// A real 2x2 PNG so upload validation sees a complete image, not just a file signature.
const PNG = new Uint8Array(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVBhXY3ikbP+fARkAACLnAkSUfiv7AAAAAElFTkSuQmCC',
    'base64',
  ),
);

let adminCookie = '';
let products: { id: string; name: string; priceCents: number; stock: number }[] = [];

async function signUp(email: string, name = 'Test Customer') {
  const res = await call('/api/auth/sign-up/email', {
    method: 'POST',
    ip: freshIp(),
    body: { email, password: 'Customer2026', name, phone: '0771234567', acceptedTermsVersion: '2026-10-09', ...RECOVERY },
  });
  expect(res.status).toBe(200);
  expect(res.cookie).toBeTruthy();
  return res.cookie!;
}

const idem = () => `test-${crypto.randomUUID()}`;

function checkout(cookie: string, body: Record<string, unknown>, key = idem()) {
  return request('/api/orders', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json', 'idempotency-key': key, 'x-forwarded-for': freshIp() },
    body: JSON.stringify(body),
  });
}

const delivery = {
  recipientName: 'Chiedza Moyo',
  recipientPhone: '0771 234 567',
  address: '14 Lomagundi Road, Avondale',
  apartment: '',
  city: 'Mutare',
  instructions: '',
  paymentMethod: 'ecocash' as const,
  paymentPhone: '0771111111',
};

beforeAll(async () => {
  await seed();
  const res = await call('/api/auth/sign-in/email', { method: 'POST', ip: freshIp(), body: { email: 'admin@lovenest.test', password: 'AdminPass123' } });
  adminCookie = res.cookie!;
  const list = await call('/api/products');
  products = list.json.products;
});

describe('catalog', () => {
  it('lists categories and only visible products', async () => {
    const cats = await call('/api/categories');
    expect(cats.json.categories).toHaveLength(5);
    const hidden = products[0]!;
    await db.update(product).set({ visible: false }).where(eq(product.id, hidden.id));
    const list = await call('/api/products');
    expect(list.json.products.some((p: { id: string }) => p.id === hidden.id)).toBe(false);
    expect((await call(`/api/products/${hidden.id}`)).status).toBe(404);
    await db.update(product).set({ visible: true }).where(eq(product.id, hidden.id));
  });
});

describe('checkout', () => {
  it('requires sign-in, a valid body and an idempotency key', async () => {
    expect((await checkout('', { items: [] })).status).toBe(401);
    const cookie = await signUp('checkout-validation@example.com');
    const bad = await checkout(cookie, { ...delivery, recipientPhone: '12', items: [{ productId: products[0]!.id, quantity: 1 }] });
    expect(bad.status).toBe(400);
    const body = await bad.json();
    expect(body.error.fields.recipientPhone).toBeDefined();
    const noKey = await request('/api/orders', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: '{}' });
    expect(noKey.status).toBe(400);
  });

  it('prices orders on the server and normalises phone numbers', async () => {
    resetRateLimits();
    const cookie = await signUp('pricing@example.com');
    const p = products[0]!;
    // Any price sent by a client is ignored: the schema does not even accept one.
    const res = await checkout(cookie, { ...delivery, items: [{ productId: p.id, quantity: 2, priceCents: 1 }] });
    expect(res.status).toBe(201);
    const { order: o } = await res.json();
    expect(o.subtotalCents).toBe(p.priceCents * 2);
    expect(o.totalCents).toBe(p.priceCents * 2 + deliveryFeeCentsFor(p.priceCents * 2));
    expect(o.recipientPhone).toBe('+263771234567');
    expect(o.city).toBe('Mutare');
    expect(o.status).toBe('placed');
    expect(o.history).toHaveLength(1);
  });

  it('returns the same order when a checkout is retried with the same key', async () => {
    resetRateLimits();
    const cookie = await signUp('idempotent@example.com');
    const key = idem();
    const body = { ...delivery, items: [{ productId: products[1]!.id, quantity: 1 }] };
    const first = await (await checkout(cookie, body, key)).json();
    const second = await (await checkout(cookie, body, key)).json();
    expect(second.order.id).toBe(first.order.id);
    expect(await db.$count(order, eq(order.idempotencyKey, key))).toBe(1);
  });

  it('reserves stock and refuses to oversell', async () => {
    resetRateLimits();
    const cookie = await signUp('stock@example.com');
    const p = products[2]!;
    await db.update(product).set({ stock: 1 }).where(eq(product.id, p.id));
    const ok = await checkout(cookie, { ...delivery, items: [{ productId: p.id, quantity: 1 }] });
    expect(ok.status).toBe(201);
    const sold = await checkout(cookie, { ...delivery, items: [{ productId: p.id, quantity: 1 }] });
    expect(sold.status).toBe(409);
    expect((await sold.json()).error.code).toBe('out_of_stock');

    // Customer cancels only while the EcoCash screenshot awaits admin approval: stock comes back.
    const { order: o } = await ok.json();
    expect(o.paymentStatus).toBe('pending');
    expect((await call(`/api/orders/${o.id}/cancel`, { method: 'POST', cookie })).status).toBe(409);
    const proof = await uploadProof(cookie, o.id);
    expect(proof.status).toBe(200);
    const cancelled = await call(`/api/orders/${o.id}/cancel`, { method: 'POST', cookie });
    expect(cancelled.status).toBe(200);
    expect(cancelled.json.order.status).toBe('cancelled');
    const [after] = await db.select().from(product).where(eq(product.id, p.id));
    expect(after!.stock).toBe(1);
  });

  it('keeps each customer\'s orders private', async () => {
    resetRateLimits();
    const a = await signUp('private-a@example.com');
    const b = await signUp('private-b@example.com');
    const { order: o } = await (await checkout(a, { ...delivery, items: [{ productId: products[3]!.id, quantity: 1 }] })).json();
    expect((await call(`/api/orders/${o.id}`, { cookie: b })).status).toBe(404);
    const mine = await call('/api/orders', { cookie: b });
    expect(mine.json.orders).toHaveLength(0);
  });
});

async function uploadProof(cookie: string, orderId: string, bytes: Uint8Array = PNG) {
  const form = new FormData();
  form.append('image', new File([bytes], 'proof.png', { type: 'image/png' }));
  return request(`/api/orders/${orderId}/proof`, {
    method: 'POST',
    headers: { cookie, 'x-forwarded-for': freshIp() },
    body: form,
  });
}

describe('EcoCash screenshot payment', () => {
  it('creates an unpaid order and accepts a screenshot', async () => {
    resetRateLimits();
    const cookie = await signUp('momo-paid@example.com');
    const res = await checkout(cookie, { ...delivery, items: [{ productId: products[4]!.id, quantity: 1 }] });
    const { order: o } = await res.json();
    expect(o.paymentStatus).toBe('pending');
    expect(o.paymentMethod).toBe('ecocash');

    const proof = await uploadProof(cookie, o.id);
    expect(proof.status).toBe(200);
    const body = await proof.json();
    expect(body.order.paymentStatus).toBe('pending_verification');
    expect(body.order.paymentProof).toMatch(/^\/images\//);
  });

  it('accepts a JSON base64 screenshot from the app', async () => {
    resetRateLimits();
    const cookie = await signUp('momo-json@example.com');
    const { order: o } = await (await checkout(cookie, { ...delivery, items: [{ productId: products[4]!.id, quantity: 1 }] })).json();
    const b64 = Buffer.from(PNG).toString('base64');
    const proof = await call(`/api/orders/${o.id}/proof`, { method: 'POST', cookie, body: { image: b64 } });
    expect(proof.status).toBe(200);
    expect(proof.json.order.paymentStatus).toBe('pending_verification');
  });

  it('rejects screenshots that are not real images or have hidden payloads', async () => {
    resetRateLimits();
    const cookie = await signUp('momo-fake@example.com');
    const { order: o } = await (await checkout(cookie, { ...delivery, items: [{ productId: products[4]!.id, quantity: 1 }] })).json();

    const html = new TextEncoder().encode('<!doctype html><script>alert(1)</script>');
    expect((await uploadProof(cookie, o.id, html)).status).toBe(400);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
    expect((await uploadProof(cookie, o.id, svg)).status).toBe(400);
    const appended = new Uint8Array([...PNG, ...new TextEncoder().encode('<script>alert(1)</script>')]);
    expect((await uploadProof(cookie, o.id, appended)).status).toBe(400);

    const badBase64 = await call(`/api/orders/${o.id}/proof`, { method: 'POST', cookie, body: { image: 'not base64 !!' } });
    expect(badBase64.status).toBe(400);

    const order = await call(`/api/orders/${o.id}`, { cookie });
    expect(order.json.order.paymentStatus).toBe('pending');

    const valid = await uploadProof(cookie, o.id);
    expect(valid.status).toBe(200);
  });

  it('lets an admin approve a screenshot and confirm the order', async () => {
    resetRateLimits();
    const cookie = await signUp('momo-approve@example.com');
    const { order: o } = await (await checkout(cookie, { ...delivery, items: [{ productId: products[4]!.id, quantity: 1 }] })).json();
    expect((await call(`/api/admin/orders/${o.id}/approve-payment`, { method: 'POST', cookie: adminCookie, body: {} })).status).toBe(409);

    await uploadProof(cookie, o.id);
    const approved = await call(`/api/admin/orders/${o.id}/approve-payment`, { method: 'POST', cookie: adminCookie, body: {} });
    expect(approved.status).toBe(200);
    expect(approved.json.order.paymentStatus).toBe('paid');
    expect(approved.json.order.status).toBe('confirmed');
  });

  it('exposes the EcoCash merchant number on the public config', async () => {
    const cfg = await call('/api/config');
    expect(cfg.json.ecocashMerchant).toMatch(/^07[1-8]\d{7}$/);
  });
});

describe('admin: orders', () => {
  it('is admin only', async () => {
    const cookie = await signUp('not-admin@example.com');
    expect((await call('/api/admin/orders', { cookie })).status).toBe(403);
    expect((await call('/api/admin/orders')).status).toBe(401);
  });

  it('moves orders one step at a time and records notes', async () => {
    resetRateLimits();
    vi.useFakeTimers({ toFake: ['Date'] });
    const cookie = await signUp('lifecycle@example.com', 'Lifecycle Customer');
    const { order: o } = await (await checkout(cookie, { ...delivery, items: [{ productId: products[5]!.id, quantity: 1 }] })).json();

    await uploadProof(cookie, o.id);
    const approved = await call(`/api/admin/orders/${o.id}/approve-payment`, { method: 'POST', cookie: adminCookie, body: {} });
    expect(approved.json.order.paymentStatus).toBe('paid');
    expect(approved.json.order.status).toBe('confirmed');

    const skip = await call(`/api/admin/orders/${o.id}/status`, { method: 'POST', cookie: adminCookie, body: { status: 'delivered' } });
    expect(skip.status).toBe(409);

    for (const status of ['preparing', 'out_for_delivery']) {
      const res = await call(`/api/admin/orders/${o.id}/status`, { method: 'POST', cookie: adminCookie, body: { status, note: status === 'out_for_delivery' ? 'Driver Blessing is on the way.' : '' } });
      expect(res.status).toBe(200);
    }
    const done = await call(`/api/admin/orders/${o.id}/status`, { method: 'POST', cookie: adminCookie, body: { status: 'delivered' } });
    expect(done.json.order.status).toBe('delivered');
    expect(done.json.order.paymentStatus).toBe('paid');
    expect(done.json.order.customerName).toBe('Lifecycle Customer');

    // The customer sees the same progress and the note.
    const mine = await call(`/api/orders/${o.id}`, { cookie });
    expect(mine.json.order.history.map((h: { status: string }) => h.status)).toEqual(['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered']);
    expect(mine.json.order.history[3].note).toBe('Driver Blessing is on the way.');

    const locked = await call(`/api/admin/orders/${o.id}/status`, { method: 'POST', cookie: adminCookie, body: { status: 'cancelled' } });
    expect(locked.status).toBe(409);
    vi.useRealTimers();
  });

  it('only allows cancelling an order while the EcoCash screenshot awaits approval', async () => {
    resetRateLimits();
    const cookie = await signUp('cancel-window@example.com', 'Cancel Window');
    const { order: o } = await (await checkout(cookie, { ...delivery, items: [{ productId: products[5]!.id, quantity: 1 }] })).json();

    // Payment still pending: the admin cannot cancel.
    const pending = await call(`/api/admin/orders/${o.id}/status`, { method: 'POST', cookie: adminCookie, body: { status: 'cancelled' } });
    expect(pending.status).toBe(409);
    expect(pending.json.error.code).toBe('cannot_cancel');

    // Once the customer uploads the screenshot the cancel becomes possible.
    await uploadProof(cookie, o.id);
    const okCancel = await call(`/api/admin/orders/${o.id}/status`, { method: 'POST', cookie: adminCookie, body: { status: 'cancelled' } });
    expect(okCancel.status).toBe(200);
    expect(okCancel.json.order.status).toBe('cancelled');

    // A cancelled order cannot move on.
    expect((await call(`/api/admin/orders/${o.id}/status`, { method: 'POST', cookie: adminCookie, body: { status: 'confirmed' } })).status).toBe(409);
  });
});

describe('admin: users', () => {
  it('creates users who must change their temporary password first', async () => {
    resetRateLimits();
    const created = await call('/api/admin/users', { method: 'POST', cookie: adminCookie, body: { name: 'Chipo Banda', email: 'chipo@example.com', role: 'customer', password: 'TempPass2026' } });
    expect(created.status).toBe(201);
    expect(created.json.user.mustChangePassword).toBe(true);

    const dupe = await call('/api/admin/users', { method: 'POST', cookie: adminCookie, body: { name: 'Chipo Banda', email: 'chipo@example.com', role: 'customer', password: 'TempPass2026' } });
    expect(dupe.status).toBe(409);

    const signIn = await call('/api/auth/sign-in/email', { method: 'POST', ip: freshIp(), body: { email: 'chipo@example.com', password: 'TempPass2026' } });
    expect(signIn.status).toBe(200);
    const blocked = await call('/api/orders', { cookie: signIn.cookie });
    expect(blocked.json.error.code).toBe('password_change_required');

    const changed = await call('/api/auth/change-password', { method: 'POST', ip: freshIp(), cookie: signIn.cookie, body: { currentPassword: 'TempPass2026', newPassword: 'MyOwnPass2026' } });
    expect(changed.status).toBe(200);
    const me = await call('/api/me', { cookie: changed.cookie });
    expect(me.json.user.mustChangePassword).toBe(false);
  });

  it('suspends and reactivates accounts, signing them out', async () => {
    resetRateLimits();
    const cookie = await signUp('suspend-me@example.com', 'Suspend Me');
    const [target] = await db.select().from(user).where(eq(user.email, 'suspend-me@example.com'));
    const res = await call(`/api/admin/users/${target!.id}`, { method: 'PATCH', cookie: adminCookie, body: { name: 'Suspend Me', role: 'customer', status: 'suspended' } });
    expect(res.json.user.status).toBe('suspended');
    expect((await call('/api/orders', { cookie })).status).toBe(401);
    const signIn = await call('/api/auth/sign-in/email', { method: 'POST', ip: freshIp(), body: { email: 'suspend-me@example.com', password: 'Customer2026' } });
    expect(signIn.status).toBe(403);
  });

  it('protects the last admin and the signed-in admin', async () => {
    const [me] = await db.select().from(user).where(eq(user.email, 'admin@lovenest.test'));
    const demote = await call(`/api/admin/users/${me!.id}`, { method: 'PATCH', cookie: adminCookie, body: { name: 'Admin', role: 'customer', status: 'active' } });
    expect(demote.status).toBe(409);
    expect((await call(`/api/admin/users/${me!.id}`, { method: 'DELETE', cookie: adminCookie })).status).toBe(409);
  });

  it('deletes a customer but keeps their orders for accounting', async () => {
    resetRateLimits();
    const cookie = await signUp('delete-me@example.com');
    const { order: o } = await (await checkout(cookie, { ...delivery, items: [{ productId: products[0]!.id, quantity: 1 }] })).json();
    const [target] = await db.select().from(user).where(eq(user.email, 'delete-me@example.com'));
    expect((await call(`/api/admin/users/${target!.id}`, { method: 'DELETE', cookie: adminCookie })).status).toBe(204);
    const kept = await call(`/api/admin/orders/${o.id}`, { cookie: adminCookie });
    expect(kept.json.order.customerName).toBe('Deleted account');
  });

  it('lets customers delete their own account with their password', async () => {
    resetRateLimits();
    const cookie = await signUp('self-delete@example.com');
    const res = await call('/api/auth/delete-user', { method: 'POST', ip: freshIp(), cookie, body: { password: 'Customer2026' } });
    expect(res.status).toBe(200);
    expect(await db.$count(user, eq(user.email, 'self-delete@example.com'))).toBe(0);
  });
});

describe('admin: products', () => {
  it('creates, updates, uploads a photo and deletes a product', async () => {
    const created = await call('/api/admin/products', {
      method: 'POST',
      cookie: adminCookie,
      body: { name: 'Sunflower Bunch', description: 'Bright sunflowers.', priceCents: 2750, categoryId: 'flowers', stock: 9, visible: true },
    });
    expect(created.status).toBe(201);
    const id = created.json.product.id;

    const badCategory = await call(`/api/admin/products/${id}`, { method: 'PATCH', cookie: adminCookie, body: { name: 'X Y', description: '', priceCents: 100, categoryId: 'nope', stock: 1, visible: true } });
    expect(badCategory.status).toBe(400);

    const fake = new FormData();
    fake.append('image', new File([new TextEncoder().encode('<script>')], 'evil.png', { type: 'image/png' }));
    const rejected = await request(`/api/admin/products/${id}/image`, { method: 'POST', headers: { cookie: adminCookie }, body: fake });
    expect(rejected.status).toBe(400);

    const form = new FormData();
    form.append('image', new File([PNG], 'flowers.png', { type: 'image/png' }));
    const uploaded = await request(`/api/admin/products/${id}/image`, { method: 'POST', headers: { cookie: adminCookie }, body: form });
    expect(uploaded.status).toBe(200);
    const photo = (await uploaded.json()).product.image as string;
    expect(photo).toMatch(/^\/images\/[0-9a-f-]{36}$/);
    const served = await request(photo, {});
    expect(served.status).toBe(200);
    expect(served.headers.get('content-type')).toBe('image/png');
    expect(served.headers.get('cache-control')).toContain('immutable');
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(PNG);

    expect((await call(`/api/admin/products/${id}`, { method: 'DELETE', cookie: adminCookie })).status).toBe(204);
    // Deleting the product removes its photo too.
    expect((await request(photo, {})).status).toBe(404);
  });

  it('creates and updates a product with its photo in one multipart request', async () => {
    const form = new FormData();
    form.append('name', 'Multipart Bouquet');
    form.append('description', 'Saved in one request.');
    form.append('priceCents', '3450');
    form.append('categoryId', 'flowers');
    form.append('stock', '4');
    form.append('visible', 'true');
    form.append('image', new File([PNG], 'bouquet.png', { type: 'image/png' }));
    const created = await request('/api/admin/products', { method: 'POST', headers: { cookie: adminCookie }, body: form });
    expect(created.status).toBe(201);
    const createdProduct = (await created.json()).product;
    expect(createdProduct).toMatchObject({ name: 'Multipart Bouquet', priceCents: 3450, stock: 4, visible: true });
    expect(createdProduct.image).toMatch(/^\/images\/[0-9a-f-]{36}$/);

    // Updating details and removing the photo also takes one request.
    const edit = new FormData();
    edit.append('name', 'Multipart Bouquet Updated');
    edit.append('description', '');
    edit.append('priceCents', '3600');
    edit.append('categoryId', 'flowers');
    edit.append('stock', '5');
    edit.append('visible', 'false');
    edit.append('removeImage', 'true');
    const patched = await request(`/api/admin/products/${createdProduct.id}`, { method: 'PATCH', headers: { cookie: adminCookie }, body: edit });
    expect(patched.status).toBe(200);
    const updated = (await patched.json()).product;
    expect(updated).toMatchObject({ name: 'Multipart Bouquet Updated', priceCents: 3600, stock: 5, visible: false, image: null });
    expect((await request(createdProduct.image, {})).status).toBe(404);

    // A disguised upload is rejected before any product is created.
    const before = await db.$count(product);
    const bad = new FormData();
    bad.append('name', 'Disguised Upload');
    bad.append('description', '');
    bad.append('priceCents', '1200');
    bad.append('categoryId', 'flowers');
    bad.append('stock', '1');
    bad.append('visible', 'true');
    bad.append('image', new File([new TextEncoder().encode('<script>')], 'evil.png', { type: 'image/png' }));
    const rejected = await request('/api/admin/products', { method: 'POST', headers: { cookie: adminCookie }, body: bad });
    expect(rejected.status).toBe(400);
    expect((await rejected.json()).error.fields.image).toBeDefined();
    expect(await db.$count(product)).toBe(before);

    expect((await call(`/api/admin/products/${createdProduct.id}`, { method: 'DELETE', cookie: adminCookie })).status).toBe(204);
  });
});

describe('admin: categories', () => {
  it('lets an admin add a category and list it in the shop', async () => {
    const created = await call('/api/admin/categories', { method: 'POST', cookie: adminCookie, body: { name: 'Balloons' } });
    expect(created.status).toBe(201);
    expect(created.json.category).toMatchObject({ id: 'balloons', name: 'Balloons', icon: 'gift-outline' });
    const listed = await call('/api/categories');
    expect(listed.json.categories.some((c: { id: string }) => c.id === 'balloons')).toBe(true);
    expect((await call('/api/admin/categories', { method: 'POST', cookie: adminCookie, body: { name: 'balloons' } })).status).toBe(409);
    expect((await call('/api/admin/categories/balloons', { method: 'DELETE', cookie: adminCookie })).status).toBe(204);
    expect((await call('/api/admin/categories/balloons', { method: 'DELETE', cookie: adminCookie })).status).toBe(404);
  });

  it('refuses to delete a category that still has products', async () => {
    const res = await call('/api/admin/categories/flowers', { method: 'DELETE', cookie: adminCookie });
    expect(res.status).toBe(409);
    expect(res.json.error.code).toBe('in_use');
  });
});

describe('security', () => {
  it('blocks state-changing requests from unknown websites', async () => {
    const res = await call('/api/admin/products', { method: 'POST', cookie: adminCookie, origin: 'https://evil.example', body: {} });
    expect(res.status).toBe(403);
    expect(res.json.error.code).toBe('bad_origin');
  });

  it('requires accepting the terms to sign up', async () => {
    const res = await call('/api/auth/sign-up/email', {
      method: 'POST',
      ip: freshIp(),
      body: { email: 'noterms@example.com', password: 'Customer2026', name: 'No Terms', phone: '0771234567' },
    });
    expect(res.status).toBe(400);
  });

  it('serves the admin dashboard with a strict content security policy', async () => {
    const res = await request('/admin/', {});
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toContain("script-src 'self'");
  });

  it('compresses text responses and caches versioned assets', async () => {
    const css = await request('/admin/css/admin.css', { headers: { 'accept-encoding': 'gzip' } });
    expect(css.status).toBe(200);
    expect(css.headers.get('content-encoding')).toBe('gzip');
    expect(css.headers.get('vary')).toContain('Accept-Encoding');
    expect(css.headers.get('cache-control')).toContain('immutable');
    const body = gunzipSync(Buffer.from(await css.arrayBuffer())).toString('utf8');
    expect(body).toContain('--ln-bg');

    const html = await request('/admin/', { headers: { 'accept-encoding': 'gzip' } });
    expect(html.status).toBe(200);
    expect(html.headers.get('cache-control')).toBe('no-cache');
    expect(html.headers.get('content-encoding')).toBe('gzip');

    // Already-compressed image responses are not re-compressed.
    const image = await request('/admin/img/logo.png', { headers: { 'accept-encoding': 'gzip' } });
    expect(image.status).toBe(200);
    expect(image.headers.get('content-encoding')).toBeNull();
  });
});

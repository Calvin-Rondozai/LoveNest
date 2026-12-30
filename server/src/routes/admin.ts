import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { auth } from '../auth.js';
import { db } from '../db/client.js';
import { account, category, orderItem, product, user } from '../db/schema.js';
import { requireAdmin } from '../middleware/auth.js';
import { ApiError, badRequest, conflict, notFound } from '../lib/errors.js';
import { ORDER_STATUSES } from '../db/app-schema.js';
import { LIMITS, emailAddress, parseBody, parseWith, password, personName, text } from '../lib/validation.js';
import {
  deleteProductImage,
  ImageTooLargeError,
  InvalidImageError,
  MAX_IMAGE_BYTES,
  storeProductImage,
  storeValidatedImage,
  validateImage,
  type StoredImage,
  type ValidatedImage,
} from '../lib/storage.js';
import { productDto } from '../services/serializers.js';
import { approvePayment, changeStatus, listOrders } from '../services/orders.js';
import type { AppEnv } from '../app.js';

// ---------- users ----------

type Role = 'admin' | 'customer';
const toRole = (r: string | null | undefined): Role => (r === 'admin' ? 'admin' : 'customer');
const toAuthRole = (r: Role) => (r === 'admin' ? 'admin' : 'user');

async function userDtos(ids?: string[]) {
  const users = await db
    .select()
    .from(user)
    .where(ids ? inArray(user.id, ids) : undefined)
    .orderBy(desc(user.createdAt));
  const accounts = users.length
    ? await db.select({ userId: account.userId, providerId: account.providerId }).from(account).where(inArray(account.userId, users.map((u) => u.id)))
    : [];
  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: toRole(u.role),
    provider: 'password',
    phone: u.phone ?? '',
    status: u.banned ? 'suspended' : 'active',
    mustChangePassword: Boolean(u.mustChangePassword),
    createdAt: u.createdAt.toISOString(),
  }));
}

async function activeAdminCount(excludingId?: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)` })
    .from(user)
    .where(and(eq(user.role, 'admin'), eq(user.banned, false), excludingId ? ne(user.id, excludingId) : undefined));
  return Number(row?.n ?? 0);
}

const createUserSchema = z.object({
  name: personName,
  email: emailAddress,
  role: z.enum(['admin', 'customer']),
  password,
});
const updateUserSchema = z.object({
  name: personName,
  role: z.enum(['admin', 'customer']),
  status: z.enum(['active', 'suspended']),
});

// ---------- products ----------

const productSchema = z.object({
  name: text.clean(2, LIMITS.productName, 'Name'),
  description: text.optionalClean(LIMITS.productDescription, 'Description'),
  priceCents: z.number().int().min(1, 'The price must be more than zero.').max(1_000_000, 'The price looks too high.'),
  categoryId: z.string().min(1, 'Choose a category.'),
  stock: z.number().int().min(0).max(99_999),
  visible: z.boolean(),
});

const categorySchema = z.object({
  name: text.clean(2, LIMITS.categoryName, 'Name'),
});

type ProductInput = z.output<typeof productSchema>;

// Multipart form values arrive as strings. The dashboard sends the whole product (and an
// optional photo) in one request, so creating or updating a product takes a single round trip.
const formProductSchema = z.object({
  name: productSchema.shape.name,
  description: productSchema.shape.description,
  priceCents: z.coerce
    .number()
    .int('Enter a whole number of cents.')
    .min(1, 'The price must be more than zero.')
    .max(1_000_000, 'The price looks too high.'),
  categoryId: productSchema.shape.categoryId,
  stock: z.coerce.number().int('Enter a whole number for stock.').min(0, 'Stock cannot be negative.').max(99_999),
  visible: z.preprocess(
    (value) => (typeof value === 'string' ? (value === 'true' ? true : value === 'false' ? false : value) : value),
    z.boolean(),
  ),
});

type ProductUpload = {
  input: ProductInput;
  image: ValidatedImage | null;
  removeImage: boolean;
};

async function readProductUpload(c: Context): Promise<ProductUpload> {
  const contentType = (c.req.header('content-type') || '').toLowerCase();
  if (!contentType.startsWith('multipart/form-data')) {
    return { input: await parseBody(c, productSchema), image: null, removeImage: false };
  }

  const form = (await c.req.parseBody()) as Record<string, unknown>;
  const input = parseWith(formProductSchema, {
    name: form.name,
    description: form.description,
    priceCents: form.priceCents,
    categoryId: form.categoryId,
    stock: form.stock,
    visible: form.visible,
  });

  let image: ValidatedImage | null = null;
  const file = form.image;
  if (file !== undefined) {
    if (!(file instanceof File)) {
      throw badRequest('Attach a photo in the "image" field.', { image: 'Attach a photo in the "image" field.' });
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw badRequest('This photo is larger than 5 MB.', { image: 'This photo is larger than 5 MB.' });
    }
    const validated = validateImage(new Uint8Array(await file.arrayBuffer()));
    if (!validated) {
      throw badRequest('Choose a real JPG, PNG or WebP image.', { image: 'Choose a real JPG, PNG or WebP image.' });
    }
    image = validated;
  }

  return { input, image, removeImage: form.removeImage === 'true' };
}

async function storeUpload(image: ValidatedImage): Promise<StoredImage> {
  try {
    return await storeValidatedImage(image);
  } catch (e) {
    if (e instanceof ImageTooLargeError) throw badRequest(e.message, { image: e.message });
    throw e;
  }
}

function slugFromName(name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || `cat-${crypto.randomUUID().slice(0, 8)}`;
}

async function assertCategory(id: string) {
  const [row] = await db.select().from(category).where(eq(category.id, id));
  if (!row) throw badRequest('Choose a valid category.', { categoryId: 'Choose a valid category.' });
}

// ---------- orders ----------

const statusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: text.optionalClean(LIMITS.orderNote, 'Message'),
});

export const adminRoutes = new Hono<AppEnv>()
  .use('*', requireAdmin)

  // Users
  .get('/users', async (c) => c.json({ users: await userDtos() }))

  .post('/users', async (c) => {
    const input = await parseBody(c, createUserSchema);
    const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.email, input.email));
    if (taken) throw new ApiError(409, 'email_taken', 'An account with this email already exists.', { email: 'An account with this email already exists.' });
    const created = await auth.api.createUser({
      headers: c.req.raw.headers,
      body: { email: input.email, password: input.password, name: input.name, role: toAuthRole(input.role) },
    });
    // Temporary password: the user must choose their own at first sign-in.
    // Admin-created accounts skip email verification so they can sign in immediately.
    await db.update(user).set({ mustChangePassword: true, emailVerified: true }).where(eq(user.id, created.user.id));
    const [dto] = await userDtos([created.user.id]);
    return c.json({ user: dto }, 201);
  })

  .patch('/users/:id', async (c) => {
    const id = c.req.param('id');
    const me = c.get('user')!;
    const input = await parseBody(c, updateUserSchema);
    const [target] = await db.select().from(user).where(eq(user.id, id));
    if (!target) throw notFound('User');

    const losingAdmin = target.role === 'admin' && !target.banned && (input.role === 'customer' || input.status === 'suspended');
    if (id === me.id && losingAdmin) throw conflict('self', 'You cannot remove your own admin access.');
    if (losingAdmin && (await activeAdminCount(id)) === 0) throw conflict('last_admin', 'You need at least one active admin.');

    await db.update(user).set({ name: input.name, role: toAuthRole(input.role) }).where(eq(user.id, id));
    if (input.status === 'suspended' && !target.banned) {
      await auth.api.banUser({ headers: c.req.raw.headers, body: { userId: id, banReason: 'Suspended by an admin' } }); // also signs them out
    } else if (input.status === 'active' && target.banned) {
      await auth.api.unbanUser({ headers: c.req.raw.headers, body: { userId: id } });
    }
    const [dto] = await userDtos([id]);
    return c.json({ user: dto });
  })

  .delete('/users/:id', async (c) => {
    const id = c.req.param('id');
    if (id === c.get('user')!.id) throw conflict('self', 'You cannot delete your own account here.');
    const [target] = await db.select().from(user).where(eq(user.id, id));
    if (!target) throw notFound('User');
    if (target.role === 'admin' && (await activeAdminCount(id)) === 0) throw conflict('last_admin', 'You need at least one admin.');
    // Removes the user, their sessions and sign-in methods. Orders stay for accounting, unlinked.
    await auth.api.removeUser({ headers: c.req.raw.headers, body: { userId: id } });
    return c.body(null, 204);
  })

  .get('/categories', async (c) => {
    const rows = await db.select().from(category).orderBy(sql`${category.sortOrder} asc`);
    return c.json({ categories: rows.map((row) => ({ id: row.id, name: row.name, icon: row.icon, iconSet: row.iconSet, sortOrder: row.sortOrder })) });
  })

  .post('/categories', async (c) => {
    const input = await parseBody(c, categorySchema);
    const existing = await db.select({ id: category.id, name: category.name }).from(category);
    if (existing.some((row) => row.name.toLowerCase() === input.name.toLowerCase())) {
      throw conflict('name_taken', 'A category with this name already exists.');
    }
    let id = slugFromName(input.name);
    const taken = new Set(existing.map((row) => row.id));
    if (taken.has(id)) {
      let n = 2;
      while (taken.has(`${id}-${n}`)) n += 1;
      id = `${id}-${n}`;
    }
    const [maxRow] = await db.select({ n: sql<number>`coalesce(max(${category.sortOrder}), 0)` }).from(category);
    const [row] = await db
      .insert(category)
      .values({ id, name: input.name, icon: 'gift-outline', iconSet: 'ion', sortOrder: Number(maxRow?.n ?? 0) + 1 })
      .returning();
    return c.json({ category: { id: row!.id, name: row!.name, icon: row!.icon, iconSet: row!.iconSet, sortOrder: row!.sortOrder } }, 201);
  })

  .delete('/categories/:id', async (c) => {
    const id = c.req.param('id');
    const [row] = await db.select().from(category).where(eq(category.id, id));
    if (!row) throw notFound('Category');
    const [total] = await db.select({ n: sql<number>`count(*)` }).from(category);
    if (Number(total?.n ?? 0) <= 1) throw conflict('last_category', 'Keep at least one category.');
    const [inUse] = await db.select({ n: sql<number>`count(*)` }).from(product).where(eq(product.categoryId, id));
    if (Number(inUse?.n ?? 0) > 0) {
      throw conflict('in_use', 'Move or delete the products in this category first.');
    }
    await db.delete(category).where(eq(category.id, id));
    return c.body(null, 204);
  })

  // Products
  .get('/products', async (c) => {
    const rows = await db.select().from(product).orderBy(desc(product.createdAt));
    return c.json({ products: rows.map(productDto) });
  })

  .post('/products', async (c) => {
    const { input, image } = await readProductUpload(c);
    await assertCategory(input.categoryId);
    const stored = image ? await storeUpload(image) : null;
    try {
      const [row] = await db
        .insert(product)
        .values({ ...input, imageUrl: stored?.url ?? null, imagePublicId: stored?.publicId ?? null })
        .returning();
      return c.json({ product: productDto(row!) }, 201);
    } catch (e) {
      if (stored) await deleteProductImage(stored.publicId);
      throw e;
    }
  })

  .patch('/products/:id', async (c) => {
    const id = c.req.param('id');
    const { input, image, removeImage } = await readProductUpload(c);
    await assertCategory(input.categoryId);
    const [existing] = await db.select().from(product).where(eq(product.id, id));
    if (!existing) throw notFound('Product');

    const stored = image ? await storeUpload(image) : null;
    const imagePatch = stored
      ? { imageUrl: stored.url, imagePublicId: stored.publicId }
      : removeImage
        ? { imageUrl: null, imagePublicId: null }
        : {};
    let row;
    try {
      [row] = await db.update(product).set({ ...input, ...imagePatch }).where(eq(product.id, id)).returning();
    } catch (e) {
      if (stored) await deleteProductImage(stored.publicId);
      throw e;
    }
    if (!row) {
      if (stored) await deleteProductImage(stored.publicId);
      throw notFound('Product');
    }
    if (stored || removeImage) await deleteProductImage(existing.imagePublicId);
    return c.json({ product: productDto(row) });
  })

  .delete('/products/:id', async (c) => {
    const id = c.req.param('id');
    const [row] = await db.select().from(product).where(eq(product.id, id));
    if (!row) throw notFound('Product');
    // Past orders keep their item names and prices; only the link to the product is cleared.
    await db.update(orderItem).set({ productId: null }).where(eq(orderItem.productId, id));
    await db.delete(product).where(eq(product.id, id));
    await deleteProductImage(row.imagePublicId);
    return c.body(null, 204);
  })

  .post('/products/:id/image', async (c) => {
    const id = c.req.param('id');
    const [row] = await db.select().from(product).where(eq(product.id, id));
    if (!row) throw notFound('Product');

    const form = await c.req.parseBody();
    const file = form.image;
    if (!(file instanceof File)) throw badRequest('Attach a photo in the "image" field.');
    if (file.size > MAX_IMAGE_BYTES) throw badRequest('This photo is larger than 5 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());

    let stored;
    try {
      stored = await storeProductImage(bytes);
    } catch (e) {
      if (e instanceof InvalidImageError) throw badRequest('Choose a real JPG, PNG or WebP image.');
      if (e instanceof ImageTooLargeError) throw badRequest(e.message);
      throw e;
    }
    const [updated] = await db.update(product).set({ imageUrl: stored.url, imagePublicId: stored.publicId }).where(eq(product.id, id)).returning();
    await deleteProductImage(row.imagePublicId);
    return c.json({ product: productDto(updated!) });
  })

  .delete('/products/:id/image', async (c) => {
    const id = c.req.param('id');
    const [row] = await db.select().from(product).where(eq(product.id, id));
    if (!row) throw notFound('Product');
    const [updated] = await db.update(product).set({ imageUrl: null, imagePublicId: null }).where(eq(product.id, id)).returning();
    await deleteProductImage(row.imagePublicId);
    return c.json({ product: productDto(updated!) });
  })

  // Orders
  .get('/orders', async (c) => c.json({ orders: await listOrders({ limit: 500 }) }))

  .get('/orders/:id', async (c) => {
    const [full] = await listOrders({ id: c.req.param('id'), limit: 1 });
    if (!full) throw notFound('Order');
    return c.json({ order: full });
  })

  .post('/orders/:id/status', async (c) => {
    const input = await parseBody(c, statusSchema);
    await changeStatus(c.req.param('id'), input.status, input.note, c.get('user')!.id);
    const [full] = await listOrders({ id: c.req.param('id'), limit: 1 });
    return c.json({ order: full });
  })

  .post('/orders/:id/approve-payment', async (c) => {
    await approvePayment(c.req.param('id'), c.get('user')!.id);
    const [full] = await listOrders({ id: c.req.param('id'), limit: 1 });
    return c.json({ order: full });
  });

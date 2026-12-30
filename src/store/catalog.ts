import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from '../lib/api';
import { API_URL } from '../config';
import { categories as bundledCategories, products as bundledProducts, deliveryFee as bundledFee, Category, Product } from '../data/catalog';
import { useCart } from './cart';
import { useNotifications } from './notifications';

type ApiProduct = { id: string; name: string; description: string; price: number; categoryId: string; image: string | null; inStock: boolean; stock: number };

type CatalogLoadOptions = { force?: boolean; silent?: boolean };

type CatalogState = {
  categories: Category[];
  products: Product[];
  deliveryFee: number;
  ecocashMerchant: string | null;
  /** True once the live catalog has loaded at least once. Bundled items cannot be bought. */
  synced: boolean;
  loading: boolean;
  error: string | null;
  loadedAt: number;
  /** Every product ID this device has seen, so only genuinely new uploads notify. */
  seenProductIds: string[];
  load: (options?: CatalogLoadOptions) => Promise<void>;
};

const STALE_MS = 2 * 60_000;
let loadInFlight = false;

const notifyNewProducts = (products: Product[], categories: Category[]) => {
  if (!products.length) return;
  const push = useNotifications.getState().push;
  if (products.length === 1) {
    const product = products[0];
    const category = categories.find((c) => c.id === product.categoryId)?.name;
    const where = category ? ` in ${category}` : '';
    push({
      title: `New arrival: ${product.name}`,
      body: `Now available for US$${product.price.toFixed(2)}${where}. Tap to view.`,
      icon: 'gift-outline',
      target: 'market',
      productId: product.id,
    });
    return;
  }
  const names = products.slice(0, 3).map((p) => p.name);
  const extra = products.length - names.length;
  const list = `${names.join(', ')}${extra > 0 ? ` and ${extra} more` : ''}`;
  push({
    title: `${products.length} new arrivals`,
    body: `New in the shop: ${list}. Tap to browse.`,
    icon: 'gift-outline',
    target: 'market',
  });
};

export const useCatalog = create<CatalogState>()(
  persist(
    (set, get) => ({
      categories: bundledCategories,
      products: bundledProducts,
      deliveryFee: bundledFee,
      ecocashMerchant: null,
      synced: false,
      loading: false,
      error: null,
      loadedAt: 0,
      seenProductIds: [],

      load: async ({ force = false, silent = false } = {}) => {
        if (loadInFlight) return;
        if (!force && get().synced && Date.now() - get().loadedAt < STALE_MS) return;
        loadInFlight = true;
        if (!silent) set({ loading: true, error: null });
        try {
          const [config, cats, prods] = await Promise.all([
            apiRequest<{ deliveryFeeCents: number; ecocashMerchant?: string | null }>('/api/config', { auth: false }),
            apiRequest<{ categories: Category[] }>('/api/categories', { auth: false }),
            apiRequest<{ products: ApiProduct[] }>('/api/products', { auth: false }),
          ]);
          const products: Product[] = prods.products.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            price: p.price,
            categoryId: p.categoryId,
            // Photos stored by the API come back as /images/<id>; make them absolute.
            image: p.image && p.image.startsWith('/') ? `${API_URL}${p.image}` : p.image,
            inStock: p.inStock,
            stock: p.stock,
          }));
          const before = get();
          const knownIds = new Set(before.seenProductIds);
          if (before.synced) before.products.forEach((p) => knownIds.add(p.id));
          const fresh = before.synced ? products.filter((p) => !knownIds.has(p.id)) : [];
          const seenProductIds = before.synced
            ? Array.from(new Set([...knownIds, ...products.map((p) => p.id)]))
            : products.map((p) => p.id);
          set({
            categories: cats.categories,
            products,
            deliveryFee: config.deliveryFeeCents / 100,
            ecocashMerchant: config.ecocashMerchant ?? null,
            synced: true,
            seenProductIds,
            loadedAt: Date.now(),
            loading: false,
            error: null,
          });
          if (fresh.length) notifyNewProducts(fresh, cats.categories);
          // Drop cart lines for products that no longer exist (or are bundled placeholders).
          useCart.getState().prune(new Set(products.map((p) => p.id)));
        } catch (e) {
          if (!silent) set({ loading: false, error: e instanceof Error ? e.message : 'Could not load products.' });
        } finally {
          loadInFlight = false;
        }
      },
    }),
    {
      name: 'lovenest.catalog',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        categories: s.categories,
        products: s.products,
        deliveryFee: s.deliveryFee,
        ecocashMerchant: s.ecocashMerchant,
        synced: s.synced,
        loadedAt: s.loadedAt,
        seenProductIds: s.seenProductIds,
      }),
    },
  ),
);

export const useProduct = (id: string) => useCatalog((s) => s.products.find((p) => p.id === id));

/** Icon for products without a photo: their own icon, else their category's, else a gift. */
export const productIcon = (product: Product, categories: Category[]) => {
  if (product.icon) return { name: product.icon, set: product.iconSet ?? 'ion' };
  const cat = categories.find((c) => c.id === product.categoryId);
  return cat ? { name: cat.icon, set: cat.iconSet } : { name: 'gift-outline', set: 'ion' as const };
};

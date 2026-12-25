import { getDb, getRestaurant, getCategories } from './firebase-admin.js';

export interface RestaurantRecord {
  id: string;
  name: string;
  slug: string;
  phone?: string;
  address?: string;
  streetArea?: string;
  town?: string;
  state?: string;
  currency?: string;
  description?: string;
  ownerId?: string;
  rewards?: {
    active?: boolean;
    discountPercent?: number;
    discountLabel?: string;
    dessertLabel?: string;
    dessertDescription?: string;
  };
  tax?: {
    cgstEnabled?: boolean;
    cgstPercent?: number;
    sgstEnabled?: boolean;
    sgstPercent?: number;
  };
  settings?: {
    ordering?: { qr?: boolean; delivery?: boolean };
    ai?: { autoOrder?: boolean };
    fees?: { platformFee?: number; deliveryFee?: number };
    delivery?: {
      radius?: number;
      minimumOrder?: number;
      zones?: string[];
      estimatedDeliveryTime?: string;
      places?: Array<{ place: string; fee: number }>;
    };
  };
  aiIndexMeta?: {
    lastIndexedAt?: unknown;
    categoryCount?: number;
    chunkCount?: number;
    itemCount?: number;
    model?: string;
  };
}

export interface CategoryRecord {
  id: string;
  name: string;
  order: number;
  isActive: boolean;
}

export interface MenuItemRecord {
  id: string;
  name: string;
  description?: string;
  price: number;
  categoryId: string;
  isVeg: boolean;
  isAvailable: boolean;
  order?: number;
  isCombo?: boolean;
  comboPrices?: Array<{ persons: number; price: number }>;
}

export interface CouponRecord {
  id: string;
  code?: string;
  discountType?: 'percentage' | 'flat';
  discountValue?: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number;
  isActive?: boolean;
  expiryDate?: { toMillis?: () => number };
  usageLimit?: number;
  usedCount?: number;
}

export interface LiveRestaurantContext {
  restaurant: RestaurantRecord;
  categories: CategoryRecord[];
  items: MenuItemRecord[];
  availableItems: MenuItemRecord[];
  unavailableItems: MenuItemRecord[];
  coupons: CouponRecord[];
}

export function isPreviewSlug(slug?: string | null): boolean {
  if (!slug) return false;
  const clean = slug.trim().toLowerCase();
  return clean === 'spice-restaurant' || clean === 'spice-resaturent';
}

export async function resolveRestaurantBySlug(slug: string): Promise<RestaurantRecord | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug || isPreviewSlug(cleanSlug)) {
    return null;
  }

  const snap = await getDb()
    .collection('restaurants')
    .where('slug', '==', cleanSlug)
    .limit(1)
    .get();

  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, ...doc.data() } as RestaurantRecord;
}

export async function verifyOwnerAccess(
  uid: string,
  email: string | undefined,
  restaurantId: string
): Promise<{ allowed: boolean; restaurant: RestaurantRecord | null }> {
  const restaurant = (await getRestaurant(restaurantId)) as RestaurantRecord | null;
  if (!restaurant) {
    return { allowed: false, restaurant: null };
  }

  if (email?.toLowerCase() === 'cjvkumarraja@gmail.com') {
    return { allowed: true, restaurant };
  }

  if (uid === restaurantId || restaurant.ownerId === uid) {
    return { allowed: true, restaurant };
  }

  const userSnap = await getDb().collection('users').doc(uid).get();
  if (userSnap.exists) {
    const userData = userSnap.data() ?? {};
    if (userData.role === 'superAdmin') {
      return { allowed: true, restaurant };
    }
    if (userData.role === 'owner' && userData.restaurantId === restaurantId) {
      return { allowed: true, restaurant };
    }
  }

  return { allowed: false, restaurant };
}

export async function getAllMenuItems(restaurantId: string): Promise<MenuItemRecord[]> {
  const snap = await getDb()
    .collection('restaurants')
    .doc(restaurantId)
    .collection('items')
    .get();

  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as MenuItemRecord))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function getActiveCoupons(restaurantId: string): Promise<CouponRecord[]> {
  const snap = await getDb()
    .collection('restaurants')
    .doc(restaurantId)
    .collection('coupons')
    .where('isActive', '==', true)
    .get();

  const now = Date.now();
  return snap.docs
    .map((d) => ({ id: d.id, code: d.id, ...d.data() } as CouponRecord))
    .filter((c) => {
      if (c.expiryDate && typeof c.expiryDate.toMillis === 'function' && c.expiryDate.toMillis() < now) {
        return false;
      }
      if (c.usageLimit !== undefined && c.usedCount !== undefined && c.usedCount >= c.usageLimit) {
        return false;
      }
      return true;
    });
}

export async function getLiveRestaurantContext(restaurant: RestaurantRecord): Promise<LiveRestaurantContext> {
  const [rawCategories, allItems, coupons] = await Promise.all([
    getCategories(restaurant.id) as unknown as Promise<CategoryRecord[]>,
    getAllMenuItems(restaurant.id),
    getActiveCoupons(restaurant.id),
  ]);

  const activeCategoryIds = new Set(rawCategories.map((c) => c.id));
  const itemsInActiveCategories = allItems.filter((item) => activeCategoryIds.has(item.categoryId));

  return {
    restaurant,
    categories: rawCategories,
    items: itemsInActiveCategories,
    availableItems: itemsInActiveCategories.filter((i) => i.isAvailable !== false),
    unavailableItems: itemsInActiveCategories.filter((i) => i.isAvailable === false),
    coupons,
  };
}

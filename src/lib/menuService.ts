import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
  writeBatch,
  orderBy,
} from 'firebase/firestore';
import { db, handleFirestoreError, isSafeMediaUrl, isValidFirestoreId, OperationType } from './firebase';
import {
  DEFAULT_MUSIC_TRACKS,
  DEFAULT_OFFERS,
  DEFAULT_SITE_SETTINGS,
  OFFICIAL_CATEGORIES,
  OFFICIAL_MENU_ITEMS,
} from '../data/officialMenu';
import type {
  AdminUserRecord,
  Category,
  MenuItem,
  MenuSnapshot,
  MusicTrack,
  Offer,
  SiteSettings,
} from '../types/menu';

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNumber(val: unknown, fallback = 0, max = 100000): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(max, num));
}

function optionalPrice(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 100000) return null;
  return Math.round(num * 100) / 100;
}

function safeUrl(val: unknown, maxLen = 600): string {
  const trimmed = clampString(val, maxLen);
  return isSafeMediaUrl(trimmed) ? trimmed : '';
}

function sanitizeSettingsPayload(s: SiteSettings) {
  return {
    cafeName: clampString(s.cafeName, 80) || 'CHAI SUTTA BAR',
    tagline: clampString(s.tagline, 200),
    welcomeHeading: clampString(s.welcomeHeading, 120),
    welcomeSubtext: clampString(s.welcomeSubtext, 300),
    heroImageUrl: safeUrl(s.heroImageUrl, 600),
    todaySpecialTitle: clampString(s.todaySpecialTitle, 120),
    todaySpecialDescription: clampString(s.todaySpecialDescription, 300),
    todaySpecialPrice: clampString(s.todaySpecialPrice, 40),
    todaySpecialItemId: clampString(s.todaySpecialItemId, 128),
    todaySpecialEnabled: Boolean(s.todaySpecialEnabled),
    hideUnavailable: Boolean(s.hideUnavailable),
    musicEnabled: Boolean(s.musicEnabled),
    activeTrackId: clampString(s.activeTrackId, 128),
    cafeHours: clampString(s.cafeHours, 120),
    cafeAddress: clampString(s.cafeAddress, 200),
    cafePhone: clampString(s.cafePhone, 40),
    officialMenuSynced: Boolean(s.officialMenuSynced),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeCategoryPayload(c: Category) {
  const safeAddOns = (c.addOns || [])
    .slice(0, 15)
    .map((a) => ({
      name: clampString(a.name, 80),
      price: clampNumber(a.price, 0, 10000),
    }))
    .filter((a) => a.name.length > 0);

  return {
    name: clampString(c.name, 100),
    group: c.group === 'drinks' ? 'drinks' : 'food',
    description: clampString(c.description, 240),
    imageUrl: safeUrl(c.imageUrl, 600),
    accentTone: ['sage', 'butter', 'cream', 'white'].includes(c.accentTone) ? c.accentTone : 'cream',
    iconKey: clampString(c.iconKey, 40) || 'cup',
    sortOrder: clampNumber(c.sortOrder, 0, 1000),
    addOns: safeAddOns,
    isActive: Boolean(c.isActive),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeItemPayload(it: MenuItem) {
  return {
    categoryId: clampString(it.categoryId, 128),
    name: clampString(it.name, 120),
    description: clampString(it.description, 400),
    price: optionalPrice(it.price),
    variantType: ['none', 'momos', 'size'].includes(it.variantType) ? it.variantType : 'none',
    variantLabelA: clampString(it.variantLabelA, 30),
    variantPriceA: optionalPrice(it.variantPriceA),
    variantLabelB: clampString(it.variantLabelB, 30),
    variantPriceB: optionalPrice(it.variantPriceB),
    imageUrl: safeUrl(it.imageUrl, 600),
    available: Boolean(it.available),
    featured: Boolean(it.featured),
    todaysSpecial: Boolean(it.todaysSpecial),
    isAddOn: Boolean(it.isAddOn),
    sortOrder: clampNumber(it.sortOrder, 0, 10000),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeOfferPayload(o: Offer) {
  return {
    title: clampString(o.title, 120),
    description: clampString(o.description, 300),
    discountLabel: clampString(o.discountLabel, 60),
    code: clampString(o.code, 40),
    active: Boolean(o.active),
    sortOrder: clampNumber(o.sortOrder, 0, 1000),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeTrackPayload(t: MusicTrack) {
  return {
    title: clampString(t.title, 120),
    artist: clampString(t.artist, 120),
    mood: clampString(t.mood, 60),
    audioUrl: safeUrl(t.audioUrl, 800),
    durationLabel: clampString(t.durationLabel, 20),
    isBuiltin: Boolean(t.isBuiltin),
    active: Boolean(t.active),
    sortOrder: clampNumber(t.sortOrder, 0, 1000),
    updatedAt: serverTimestamp(),
  };
}

export function getBundledSnapshot(): MenuSnapshot {
  return {
    settings: { ...DEFAULT_SITE_SETTINGS },
    categories: OFFICIAL_CATEGORIES.map((c) => ({ ...c, addOns: c.addOns.map((a) => ({ ...a })) })),
    items: OFFICIAL_MENU_ITEMS.map((it) => ({ ...it })),
    offers: DEFAULT_OFFERS.map((o) => ({ ...o })),
    tracks: DEFAULT_MUSIC_TRACKS.map((t) => ({ ...t })),
    usingCloudData: false,
  };
}

export async function fetchMenuSnapshot(): Promise<MenuSnapshot> {
  const fallback = getBundledSnapshot();

  try {
    const [settingsSnap, catsSnap, itemsSnap, offersSnap, tracksSnap] = await Promise.all([
      getDoc(doc(db, 'siteSettings', 'main')),
      getDocs(query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(100))),
      getDocs(query(collection(db, 'menuItems'), orderBy('sortOrder', 'asc'), limit(500))),
      getDocs(query(collection(db, 'offers'), orderBy('sortOrder', 'asc'), limit(50))),
      getDocs(query(collection(db, 'musicTracks'), orderBy('sortOrder', 'asc'), limit(50))),
    ]);

    const settings: SiteSettings = settingsSnap.exists()
      ? { ...DEFAULT_SITE_SETTINGS, ...(settingsSnap.data() as Partial<SiteSettings>) }
      : fallback.settings;

    const synced = Boolean(settings.officialMenuSynced);

    const cloudCategories: Category[] = catsSnap.docs.map((d) => ({
      ...(d.data() as Omit<Category, 'id'>),
      id: d.id,
    }));

    const categories: Category[] = synced
      ? cloudCategories.length > 0
        ? cloudCategories
        : []
      : cloudCategories.length > 0
        ? (() => {
            const merged = new Map<string, Category>();
            fallback.categories.forEach((c) => merged.set(c.id, c));
            cloudCategories.forEach((c) => merged.set(c.id, c));
            return Array.from(merged.values()).sort((a, b) => a.sortOrder - b.sortOrder);
          })()
        : fallback.categories;

    const cloudItems: MenuItem[] = itemsSnap.docs.map((d) => ({
      ...(d.data() as Omit<MenuItem, 'id'>),
      id: d.id,
    }));

    const items: MenuItem[] = synced
      ? cloudItems
      : cloudItems.length > 0
        ? (() => {
            const merged = new Map<string, MenuItem>();
            fallback.items.forEach((it) => merged.set(it.id, it));
            cloudItems.forEach((it) => merged.set(it.id, it));
            return Array.from(merged.values()).sort((a, b) => a.sortOrder - b.sortOrder);
          })()
        : fallback.items;

    const offers: Offer[] =
      !offersSnap.empty
        ? offersSnap.docs.map((d) => ({
            ...(d.data() as Omit<Offer, 'id'>),
            id: d.id,
          }))
        : synced
          ? []
          : fallback.offers;

    const tracks: MusicTrack[] =
      !tracksSnap.empty
        ? tracksSnap.docs.map((d) => ({
            ...(d.data() as Omit<MusicTrack, 'id'>),
            id: d.id,
          }))
        : synced
          ? []
          : fallback.tracks;

    return {
      settings,
      categories,
      items,
      offers,
      tracks,
      usingCloudData: settingsSnap.exists() || !catsSnap.empty || !itemsSnap.empty,
    };
  } catch {
    // Gracefully display the complete bundled official menu if Firestore is unreachable or uninitialized
    return fallback;
  }
}

export async function syncOfficialMenuToCloud(
  currentSettings?: SiteSettings
): Promise<void> {
  const settingsToSave: SiteSettings = {
    ...(currentSettings || DEFAULT_SITE_SETTINGS),
    officialMenuSynced: true,
  };

  try {
    // Chunked batch writes (max 40 ops per batch for safety & reliability)
    const ops: Array<{ col: string; id: string; data: Record<string, unknown> }> = [
      { col: 'siteSettings', id: 'main', data: sanitizeSettingsPayload(settingsToSave) },
      ...OFFICIAL_CATEGORIES.map((c) => ({
        col: 'categories',
        id: c.id,
        data: sanitizeCategoryPayload(c),
      })),
      ...OFFICIAL_MENU_ITEMS.map((it) => ({
        col: 'menuItems',
        id: it.id,
        data: sanitizeItemPayload(it),
      })),
      ...DEFAULT_OFFERS.map((o) => ({
        col: 'offers',
        id: o.id,
        data: sanitizeOfferPayload(o),
      })),
      ...DEFAULT_MUSIC_TRACKS.map((t) => ({
        col: 'musicTracks',
        id: t.id,
        data: sanitizeTrackPayload(t),
      })),
    ];

    const chunkSize = 40;
    for (let i = 0; i < ops.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = ops.slice(i, i + chunkSize);
      for (const op of chunk) {
        batch.set(doc(db, op.col, op.id), op.data);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-sync');
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const path = 'siteSettings/main';
  try {
    await setDoc(doc(db, 'siteSettings', 'main'), sanitizeSettingsPayload(settings));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCategory(category: Category): Promise<void> {
  if (!isValidFirestoreId(category.id)) {
    throw new Error('Invalid category identifier.');
  }
  const path = `categories/${category.id}`;
  try {
    await setDoc(doc(db, 'categories', category.id), sanitizeCategoryPayload(category));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderCategories(categories: Category[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    categories.forEach((cat, idx) => {
      batch.set(
        doc(db, 'categories', cat.id),
        sanitizeCategoryPayload({ ...cat, sortOrder: idx + 1 })
      );
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'categories');
  }
}

export async function saveMenuItem(item: MenuItem): Promise<void> {
  if (!isValidFirestoreId(item.id)) {
    throw new Error('Invalid item identifier.');
  }
  const path = `menuItems/${item.id}`;
  try {
    await setDoc(doc(db, 'menuItems', item.id), sanitizeItemPayload(item));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeMenuItem(itemId: string): Promise<void> {
  const path = `menuItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'menuItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveOffer(offer: Offer): Promise<void> {
  if (!isValidFirestoreId(offer.id)) {
    throw new Error('Invalid offer identifier.');
  }
  const path = `offers/${offer.id}`;
  try {
    await setDoc(doc(db, 'offers', offer.id), sanitizeOfferPayload(offer));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeOffer(offerId: string): Promise<void> {
  const path = `offers/${offerId}`;
  try {
    await deleteDoc(doc(db, 'offers', offerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMusicTrack(track: MusicTrack): Promise<void> {
  if (!isValidFirestoreId(track.id)) {
    throw new Error('Invalid track identifier.');
  }
  const path = `musicTracks/${track.id}`;
  try {
    await setDoc(doc(db, 'musicTracks', track.id), sanitizeTrackPayload(track));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeMusicTrack(trackId: string): Promise<void> {
  const path = `musicTracks/${trackId}`;
  try {
    await deleteDoc(doc(db, 'musicTracks', trackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminsList(): Promise<AdminUserRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => ({
      uid: d.id,
      email: String(d.data().email || ''),
      role: 'admin',
      displayName: String(d.data().displayName || ''),
    }));
  } catch {
    return [];
  }
}

export async function checkIsAdminUid(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

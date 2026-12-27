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
import {
  auth,
  db,
  handleFirestoreError,
  isSafeMediaUrl,
  isValidFirestoreId,
  OperationType,
  OWNER_ADMIN_EMAIL,
} from './firebase';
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

function isFirestoreSafeUrl(val: string): boolean {
  if (!val) return true;
  return (
    val.startsWith('https://') ||
    val.startsWith('http://') ||
    val.startsWith('/src/assets/images/') ||
    val.startsWith('/assets/') ||
    val.startsWith('synth://')
  );
}

function isVerifiedOwnerSignedIn(): boolean {
  const u = auth.currentUser;
  return Boolean(u && u.emailVerified && u.email === OWNER_ADMIN_EMAIL);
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

async function serverApiRequest(
  path: string,
  method: 'POST' | 'PUT' | 'DELETE',
  adminToken: string,
  body?: unknown
): Promise<void> {
  const res = await fetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (!res.ok) {
    let errorMsg = 'Could not save changes. Please try again.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) errorMsg = data.error;
    } catch {
      // Ignore non-JSON error payload
    }
    throw new Error(errorMsg);
  }
}

function extractMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isFinite(t) ? t : 0;
  }
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    try {
      return Number((val as { toMillis: () => number }).toMillis()) || 0;
    } catch {
      return 0;
    }
  }
  return 0;
}

export async function fetchMenuSnapshot(): Promise<MenuSnapshot> {
  const fallback = getBundledSnapshot();

  let serverSnapshot: (MenuSnapshot & { updatedAtMs: number }) | null = null;
  const serverPromise = (async () => {
    try {
      const res = await fetch('/api/menu', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as Partial<MenuSnapshot> & { updatedAt?: string };
      if (data && data.settings && Array.isArray(data.categories) && Array.isArray(data.items)) {
        return {
          settings: { ...DEFAULT_SITE_SETTINGS, ...data.settings },
          categories: data.categories,
          items: data.items,
          offers: Array.isArray(data.offers) ? data.offers : fallback.offers,
          tracks: Array.isArray(data.tracks) ? data.tracks : fallback.tracks,
          usingCloudData: true,
          updatedAtMs: extractMillis(data.updatedAt),
        };
      }
    } catch {
      // Server API unavailable
    }
    return null;
  })();

  const firestorePromise = (async () => {
    try {
      const [settingsSnap, catsSnap, itemsSnap, offersSnap, tracksSnap] = await Promise.all([
        getDoc(doc(db, 'siteSettings', 'main')),
        getDocs(query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(100))),
        getDocs(query(collection(db, 'menuItems'), orderBy('sortOrder', 'asc'), limit(500))),
        getDocs(query(collection(db, 'offers'), orderBy('sortOrder', 'asc'), limit(50))),
        getDocs(query(collection(db, 'musicTracks'), orderBy('sortOrder', 'asc'), limit(50))),
      ]);

      const hasCloudDocs =
        settingsSnap.exists() ||
        !catsSnap.empty ||
        !itemsSnap.empty ||
        !offersSnap.empty ||
        !tracksSnap.empty;

      if (!hasCloudDocs) return null;

      const settingsData = settingsSnap.exists() ? (settingsSnap.data() as Record<string, unknown>) : {};
      const settings: SiteSettings = settingsSnap.exists()
        ? { ...DEFAULT_SITE_SETTINGS, ...(settingsData as Partial<SiteSettings>) }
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

      const offers: Offer[] = !offersSnap.empty
        ? offersSnap.docs.map((d) => ({
            ...(d.data() as Omit<Offer, 'id'>),
            id: d.id,
          }))
        : synced
          ? []
          : fallback.offers;

      const cloudTracks: MusicTrack[] = tracksSnap.docs.map((d) => ({
        ...(d.data() as Omit<MusicTrack, 'id'>),
        id: d.id,
      }));

      const tracks: MusicTrack[] =
        cloudTracks.length > 0
          ? synced
            ? cloudTracks
            : (() => {
                const merged = new Map<string, MusicTrack>();
                fallback.tracks.forEach((t) => merged.set(t.id, t));
                cloudTracks.forEach((t) => merged.set(t.id, t));
                return Array.from(merged.values()).sort((a, b) => a.sortOrder - b.sortOrder);
              })()
          : synced
            ? []
            : fallback.tracks;

      let latestMs = extractMillis(settingsData.updatedAt);
      for (const snap of [catsSnap, itemsSnap, offersSnap, tracksSnap]) {
        for (const d of snap.docs) {
          latestMs = Math.max(latestMs, extractMillis(d.data().updatedAt));
        }
      }

      return {
        settings,
        categories,
        items,
        offers,
        tracks,
        usingCloudData: true,
        updatedAtMs: latestMs,
      };
    } catch {
      return null;
    }
  })();

  const [srv, fsSnap] = await Promise.all([serverPromise, firestorePromise]);
  serverSnapshot = srv;

  if (fsSnap && serverSnapshot) {
    // Prefer whichever persistent store has the newer write; on ties prefer Firestore (permanent cloud DB)
    if (fsSnap.updatedAtMs >= serverSnapshot.updatedAtMs) {
      const { updatedAtMs: _u, ...clean } = fsSnap;
      return clean;
    }
    const { updatedAtMs: _u, ...clean } = serverSnapshot;
    return clean;
  }

  if (fsSnap) {
    const { updatedAtMs: _u, ...clean } = fsSnap;
    return clean;
  }

  if (serverSnapshot) {
    const { updatedAtMs: _u, ...clean } = serverSnapshot;
    return clean;
  }

  return fallback;
}

export async function syncOfficialMenuToCloud(
  currentSettings?: SiteSettings,
  adminToken?: string | null
): Promise<void> {
  if (adminToken) {
    await serverApiRequest('/api/admin/sync-official', 'POST', adminToken);
    return;
  }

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

export async function saveSiteSettings(
  settings: SiteSettings,
  adminToken?: string | null
): Promise<void> {
  let wrote = false;
  if (isVerifiedOwnerSignedIn() && isFirestoreSafeUrl(settings.heroImageUrl)) {
    try {
      await setDoc(doc(db, 'siteSettings', 'main'), sanitizeSettingsPayload(settings));
      wrote = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.WRITE, 'siteSettings/main');
      }
    }
  }
  if (adminToken) {
    await serverApiRequest('/api/admin/settings', 'POST', adminToken, settings);
    return;
  }
  if (!wrote) {
    const path = 'siteSettings/main';
    try {
      await setDoc(doc(db, 'siteSettings', 'main'), sanitizeSettingsPayload(settings));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function saveCategory(
  category: Category,
  adminToken?: string | null
): Promise<void> {
  if (!isValidFirestoreId(category.id)) {
    throw new Error('Invalid category identifier.');
  }
  let wrote = false;
  if (isVerifiedOwnerSignedIn() && isFirestoreSafeUrl(category.imageUrl)) {
    try {
      await setDoc(doc(db, 'categories', category.id), sanitizeCategoryPayload(category));
      wrote = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.WRITE, `categories/${category.id}`);
      }
    }
  }
  if (adminToken) {
    await serverApiRequest('/api/admin/categories', 'POST', adminToken, category);
    return;
  }
  if (!wrote) {
    const path = `categories/${category.id}`;
    try {
      await setDoc(doc(db, 'categories', category.id), sanitizeCategoryPayload(category));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function removeCategory(
  categoryId: string,
  adminToken?: string | null
): Promise<void> {
  let deleted = false;
  if (isVerifiedOwnerSignedIn()) {
    try {
      await deleteDoc(doc(db, 'categories', categoryId));
      deleted = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
      }
    }
  }
  if (adminToken) {
    await serverApiRequest(
      `/api/admin/categories/${encodeURIComponent(categoryId)}`,
      'DELETE',
      adminToken
    );
    return;
  }
  if (!deleted) {
    const path = `categories/${categoryId}`;
    try {
      await deleteDoc(doc(db, 'categories', categoryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function reorderCategories(
  categories: Category[],
  adminToken?: string | null
): Promise<void> {
  let updated = false;
  if (isVerifiedOwnerSignedIn() && categories.every((c) => isFirestoreSafeUrl(c.imageUrl))) {
    try {
      const batch = writeBatch(db);
      categories.forEach((cat, idx) => {
        batch.set(
          doc(db, 'categories', cat.id),
          sanitizeCategoryPayload({ ...cat, sortOrder: idx + 1 })
        );
      });
      await batch.commit();
      updated = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.UPDATE, 'categories');
      }
    }
  }
  if (adminToken) {
    await serverApiRequest('/api/admin/categories/reorder', 'PUT', adminToken, {
      orderedIds: categories.map((c) => c.id),
    });
    return;
  }
  if (!updated) {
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
}

export async function saveMenuItem(
  item: MenuItem,
  adminToken?: string | null
): Promise<void> {
  if (!isValidFirestoreId(item.id)) {
    throw new Error('Invalid item identifier.');
  }
  let wrote = false;
  if (isVerifiedOwnerSignedIn() && isFirestoreSafeUrl(item.imageUrl)) {
    try {
      await setDoc(doc(db, 'menuItems', item.id), sanitizeItemPayload(item));
      wrote = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.WRITE, `menuItems/${item.id}`);
      }
    }
  }
  if (adminToken) {
    await serverApiRequest('/api/admin/items', 'POST', adminToken, item);
    return;
  }
  if (!wrote) {
    const path = `menuItems/${item.id}`;
    try {
      await setDoc(doc(db, 'menuItems', item.id), sanitizeItemPayload(item));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function removeMenuItem(
  itemId: string,
  adminToken?: string | null
): Promise<void> {
  let deleted = false;
  if (isVerifiedOwnerSignedIn()) {
    try {
      await deleteDoc(doc(db, 'menuItems', itemId));
      deleted = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.DELETE, `menuItems/${itemId}`);
      }
    }
  }
  if (adminToken) {
    await serverApiRequest(
      `/api/admin/items/${encodeURIComponent(itemId)}`,
      'DELETE',
      adminToken
    );
    return;
  }
  if (!deleted) {
    const path = `menuItems/${itemId}`;
    try {
      await deleteDoc(doc(db, 'menuItems', itemId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function saveOffer(
  offer: Offer,
  adminToken?: string | null
): Promise<void> {
  if (!isValidFirestoreId(offer.id)) {
    throw new Error('Invalid offer identifier.');
  }
  let wrote = false;
  if (isVerifiedOwnerSignedIn()) {
    try {
      await setDoc(doc(db, 'offers', offer.id), sanitizeOfferPayload(offer));
      wrote = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.WRITE, `offers/${offer.id}`);
      }
    }
  }
  if (adminToken) {
    await serverApiRequest('/api/admin/offers', 'POST', adminToken, offer);
    return;
  }
  if (!wrote) {
    const path = `offers/${offer.id}`;
    try {
      await setDoc(doc(db, 'offers', offer.id), sanitizeOfferPayload(offer));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function removeOffer(
  offerId: string,
  adminToken?: string | null
): Promise<void> {
  let deleted = false;
  if (isVerifiedOwnerSignedIn()) {
    try {
      await deleteDoc(doc(db, 'offers', offerId));
      deleted = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.DELETE, `offers/${offerId}`);
      }
    }
  }
  if (adminToken) {
    await serverApiRequest(
      `/api/admin/offers/${encodeURIComponent(offerId)}`,
      'DELETE',
      adminToken
    );
    return;
  }
  if (!deleted) {
    const path = `offers/${offerId}`;
    try {
      await deleteDoc(doc(db, 'offers', offerId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function saveMusicTrack(
  track: MusicTrack,
  adminToken?: string | null
): Promise<void> {
  if (!isValidFirestoreId(track.id)) {
    throw new Error('Invalid track identifier.');
  }
  let wrote = false;
  if (isVerifiedOwnerSignedIn() && isFirestoreSafeUrl(track.audioUrl)) {
    try {
      await setDoc(doc(db, 'musicTracks', track.id), sanitizeTrackPayload(track));
      wrote = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.WRITE, `musicTracks/${track.id}`);
      }
    }
  }
  if (adminToken) {
    await serverApiRequest('/api/admin/tracks', 'POST', adminToken, track);
    return;
  }
  if (!wrote) {
    const path = `musicTracks/${track.id}`;
    try {
      await setDoc(doc(db, 'musicTracks', track.id), sanitizeTrackPayload(track));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function removeMusicTrack(
  trackId: string,
  adminToken?: string | null
): Promise<void> {
  let deleted = false;
  if (isVerifiedOwnerSignedIn()) {
    try {
      await deleteDoc(doc(db, 'musicTracks', trackId));
      deleted = true;
    } catch (error) {
      if (!adminToken) {
        handleFirestoreError(error, OperationType.DELETE, `musicTracks/${trackId}`);
      }
    }
  }
  if (adminToken) {
    await serverApiRequest(
      `/api/admin/tracks/${encodeURIComponent(trackId)}`,
      'DELETE',
      adminToken
    );
    return;
  }
  if (!deleted) {
    const path = `musicTracks/${trackId}`;
    try {
      await deleteDoc(doc(db, 'musicTracks', trackId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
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

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_MUSIC_TRACKS,
  DEFAULT_OFFERS,
  DEFAULT_SITE_SETTINGS,
  OFFICIAL_CATEGORIES,
  OFFICIAL_MENU_ITEMS,
} from '../src/data/officialMenu.ts';
import type {
  AddOnOption,
  Category,
  MenuItem,
  MusicTrack,
  Offer,
  SiteSettings,
} from '../src/types/menu.ts';

export interface PersistedMenuState {
  settings: SiteSettings;
  categories: Category[];
  items: MenuItem[];
  offers: Offer[];
  tracks: MusicTrack[];
  updatedAt: string;
}

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : process.env.VERCEL
    ? path.join('/tmp', 'csb-data')
    : path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'menu-state.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function ensureDirs(): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    return true;
  } catch (err) {
    console.warn(
      'Menu storage directory is not writable:',
      err instanceof Error ? err.message : 'unknown error'
    );
    return false;
  }
}

export function isValidId(val: unknown): val is string {
  return typeof val === 'string' && val.length >= 1 && val.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(val);
}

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

function safeUrl(val: unknown, maxLen = 800): string {
  const trimmed = clampString(val, maxLen);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('synth://')
  ) {
    return trimmed;
  }
  return '';
}

function createDefaultState(): PersistedMenuState {
  return {
    settings: { ...DEFAULT_SITE_SETTINGS, officialMenuSynced: true },
    categories: OFFICIAL_CATEGORIES.map((c) => ({
      ...c,
      addOns: c.addOns.map((a) => ({ ...a })),
    })),
    items: OFFICIAL_MENU_ITEMS.map((it) => ({ ...it })),
    offers: DEFAULT_OFFERS.map((o) => ({ ...o })),
    tracks: DEFAULT_MUSIC_TRACKS.map((t) => ({ ...t })),
    updatedAt: new Date().toISOString(),
  };
}

let cachedState: PersistedMenuState | null = null;

function writeStateAtomic(state: PersistedMenuState): void {
  state.updatedAt = new Date().toISOString();
  cachedState = state;
  if (!ensureDirs()) return;
  try {
    const tmpFile = `${STATE_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpFile, STATE_FILE);
  } catch (err) {
    console.warn(
      'Could not persist menu state to disk:',
      err instanceof Error ? err.message : 'unknown error'
    );
  }
}

export function loadMenuState(): PersistedMenuState {
  if (cachedState) return cachedState;
  ensureDirs();

  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedMenuState>;
      const defaults = createDefaultState();
      cachedState = {
        settings: { ...defaults.settings, ...(parsed.settings || {}) },
        categories: Array.isArray(parsed.categories) ? parsed.categories : defaults.categories,
        items: Array.isArray(parsed.items) ? parsed.items : defaults.items,
        offers: Array.isArray(parsed.offers) ? parsed.offers : defaults.offers,
        tracks: Array.isArray(parsed.tracks) ? parsed.tracks : defaults.tracks,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
      return cachedState;
    } catch {
      // Recover cleanly with defaults if file is unreadable
    }
  }

  const initial = createDefaultState();
  writeStateAtomic(initial);
  return initial;
}

export function resetMenuStateToOfficial(): PersistedMenuState {
  const fresh = createDefaultState();
  writeStateAtomic(fresh);
  return fresh;
}

export function sanitizeSettings(input: Record<string, unknown>, current: SiteSettings): SiteSettings {
  return {
    cafeName: clampString(input.cafeName ?? current.cafeName, 80) || 'CHAI SUTTA BAR',
    tagline: clampString(input.tagline ?? current.tagline, 200),
    welcomeHeading: clampString(input.welcomeHeading ?? current.welcomeHeading, 120),
    welcomeSubtext: clampString(input.welcomeSubtext ?? current.welcomeSubtext, 300),
    heroImageUrl: safeUrl(input.heroImageUrl ?? current.heroImageUrl, 600),
    todaySpecialTitle: clampString(input.todaySpecialTitle ?? current.todaySpecialTitle, 120),
    todaySpecialDescription: clampString(
      input.todaySpecialDescription ?? current.todaySpecialDescription,
      300
    ),
    todaySpecialPrice: clampString(input.todaySpecialPrice ?? current.todaySpecialPrice, 40),
    todaySpecialItemId: clampString(input.todaySpecialItemId ?? current.todaySpecialItemId, 128),
    todaySpecialEnabled:
      typeof input.todaySpecialEnabled === 'boolean'
        ? input.todaySpecialEnabled
        : current.todaySpecialEnabled,
    hideUnavailable:
      typeof input.hideUnavailable === 'boolean' ? input.hideUnavailable : current.hideUnavailable,
    musicEnabled:
      typeof input.musicEnabled === 'boolean' ? input.musicEnabled : current.musicEnabled,
    activeTrackId: clampString(input.activeTrackId ?? current.activeTrackId, 128),
    cafeHours: clampString(input.cafeHours ?? current.cafeHours, 120),
    cafeAddress: clampString(input.cafeAddress ?? current.cafeAddress, 200),
    cafePhone: clampString(input.cafePhone ?? current.cafePhone, 40),
    officialMenuSynced: true,
  };
}

export function updateSettings(input: Record<string, unknown>): PersistedMenuState {
  const state = loadMenuState();
  state.settings = sanitizeSettings(input, state.settings);
  writeStateAtomic(state);
  return state;
}

export function upsertCategory(input: Record<string, unknown>): PersistedMenuState {
  if (!isValidId(input.id)) {
    throw new Error('Invalid category ID.');
  }
  const name = clampString(input.name, 100);
  if (!name) throw new Error('Category name is required.');

  const addOnsRaw = Array.isArray(input.addOns) ? input.addOns : [];
  const addOns: AddOnOption[] = addOnsRaw
    .slice(0, 15)
    .map((a) => {
      const obj = (a || {}) as Record<string, unknown>;
      return {
        name: clampString(obj.name, 80),
        price: clampNumber(obj.price, 0, 10000),
      };
    })
    .filter((a) => a.name.length > 0);

  const next: Category = {
    id: input.id,
    name,
    group: input.group === 'drinks' ? 'drinks' : 'food',
    description: clampString(input.description, 240),
    imageUrl: safeUrl(input.imageUrl, 600),
    accentTone: ['sage', 'butter', 'cream', 'white'].includes(String(input.accentTone))
      ? (input.accentTone as Category['accentTone'])
      : 'cream',
    iconKey: clampString(input.iconKey, 40) || 'cup',
    sortOrder: clampNumber(input.sortOrder, 0, 1000),
    addOns,
    isActive: input.isActive !== false,
  };

  const state = loadMenuState();
  const idx = state.categories.findIndex((c) => c.id === next.id);
  if (idx >= 0) {
    state.categories[idx] = next;
  } else {
    state.categories.push(next);
  }
  state.categories.sort((a, b) => a.sortOrder - b.sortOrder);
  writeStateAtomic(state);
  return state;
}

export function deleteCategory(id: string): PersistedMenuState {
  if (!isValidId(id)) throw new Error('Invalid category ID.');
  const state = loadMenuState();
  state.categories = state.categories.filter((c) => c.id !== id);
  writeStateAtomic(state);
  return state;
}

export function reorderAllCategories(orderedIds: unknown): PersistedMenuState {
  if (!Array.isArray(orderedIds)) throw new Error('Invalid order list.');
  const state = loadMenuState();
  const orderMap = new Map<string, number>();
  orderedIds.forEach((id, idx) => {
    if (isValidId(id)) orderMap.set(id, idx + 1);
  });
  state.categories = state.categories
    .map((c) => (orderMap.has(c.id) ? { ...c, sortOrder: orderMap.get(c.id)! } : c))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  writeStateAtomic(state);
  return state;
}

export function upsertMenuItem(input: Record<string, unknown>): PersistedMenuState {
  if (!isValidId(input.id)) throw new Error('Invalid item ID.');
  if (!isValidId(input.categoryId)) throw new Error('Invalid category ID.');
  const name = clampString(input.name, 120);
  if (!name) throw new Error('Item name is required.');

  const next: MenuItem = {
    id: input.id,
    categoryId: input.categoryId,
    name,
    description: clampString(input.description, 400),
    price: optionalPrice(input.price),
    variantType: ['none', 'momos', 'size'].includes(String(input.variantType))
      ? (input.variantType as MenuItem['variantType'])
      : 'none',
    variantLabelA: clampString(input.variantLabelA, 30),
    variantPriceA: optionalPrice(input.variantPriceA),
    variantLabelB: clampString(input.variantLabelB, 30),
    variantPriceB: optionalPrice(input.variantPriceB),
    imageUrl: safeUrl(input.imageUrl, 600),
    available: input.available !== false,
    featured: Boolean(input.featured),
    todaysSpecial: Boolean(input.todaysSpecial),
    isAddOn: Boolean(input.isAddOn),
    sortOrder: clampNumber(input.sortOrder, 0, 10000),
  };

  const state = loadMenuState();
  const idx = state.items.findIndex((it) => it.id === next.id);
  if (idx >= 0) {
    state.items[idx] = next;
  } else {
    state.items.push(next);
  }
  state.items.sort((a, b) => a.sortOrder - b.sortOrder);
  writeStateAtomic(state);
  return state;
}

export function deleteMenuItem(id: string): PersistedMenuState {
  if (!isValidId(id)) throw new Error('Invalid item ID.');
  const state = loadMenuState();
  state.items = state.items.filter((it) => it.id !== id);
  writeStateAtomic(state);
  return state;
}

export function upsertOffer(input: Record<string, unknown>): PersistedMenuState {
  if (!isValidId(input.id)) throw new Error('Invalid offer ID.');
  const title = clampString(input.title, 120);
  if (!title) throw new Error('Offer title is required.');

  const next: Offer = {
    id: input.id,
    title,
    description: clampString(input.description, 300),
    discountLabel: clampString(input.discountLabel, 60),
    code: clampString(input.code, 40),
    active: input.active !== false,
    sortOrder: clampNumber(input.sortOrder, 0, 1000),
  };

  const state = loadMenuState();
  const idx = state.offers.findIndex((o) => o.id === next.id);
  if (idx >= 0) {
    state.offers[idx] = next;
  } else {
    state.offers.push(next);
  }
  state.offers.sort((a, b) => a.sortOrder - b.sortOrder);
  writeStateAtomic(state);
  return state;
}

export function deleteOffer(id: string): PersistedMenuState {
  if (!isValidId(id)) throw new Error('Invalid offer ID.');
  const state = loadMenuState();
  state.offers = state.offers.filter((o) => o.id !== id);
  writeStateAtomic(state);
  return state;
}

export function upsertTrack(input: Record<string, unknown>): PersistedMenuState {
  if (!isValidId(input.id)) throw new Error('Invalid track ID.');
  const title = clampString(input.title, 120);
  const audioUrl = safeUrl(input.audioUrl, 800);
  if (!title || !audioUrl) throw new Error('Track title and valid audio URL are required.');

  const next: MusicTrack = {
    id: input.id,
    title,
    artist: clampString(input.artist, 120) || 'Café Selection',
    mood: clampString(input.mood, 60) || 'Lo-Fi Café',
    audioUrl,
    durationLabel: clampString(input.durationLabel, 20) || 'Loop',
    isBuiltin: Boolean(input.isBuiltin),
    active: input.active !== false,
    sortOrder: clampNumber(input.sortOrder, 0, 1000),
  };

  const state = loadMenuState();
  const idx = state.tracks.findIndex((t) => t.id === next.id);
  if (idx >= 0) {
    state.tracks[idx] = next;
  } else {
    state.tracks.push(next);
  }
  state.tracks.sort((a, b) => a.sortOrder - b.sortOrder);
  writeStateAtomic(state);
  return state;
}

export function deleteTrack(id: string): PersistedMenuState {
  if (!isValidId(id)) throw new Error('Invalid track ID.');
  const state = loadMenuState();
  const target = state.tracks.find((t) => t.id === id);
  if (target?.audioUrl.startsWith('/uploads/')) {
    const fileName = path.basename(target.audioUrl);
    const full = path.resolve(UPLOADS_DIR, fileName);
    if (full.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(full)) {
      try {
        fs.unlinkSync(full);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
  state.tracks = state.tracks.filter((t) => t.id !== id);
  writeStateAtomic(state);
  return state;
}

const ALLOWED_MEDIA_TYPES: Record<string, { ext: string; maxBytes: number }> = {
  'image/jpeg': { ext: '.jpg', maxBytes: 5 * 1024 * 1024 },
  'image/jpg': { ext: '.jpg', maxBytes: 5 * 1024 * 1024 },
  'image/png': { ext: '.png', maxBytes: 5 * 1024 * 1024 },
  'image/webp': { ext: '.webp', maxBytes: 5 * 1024 * 1024 },
  'audio/mpeg': { ext: '.mp3', maxBytes: 15 * 1024 * 1024 },
  'audio/mp3': { ext: '.mp3', maxBytes: 15 * 1024 * 1024 },
  'audio/wav': { ext: '.wav', maxBytes: 15 * 1024 * 1024 },
  'audio/x-wav': { ext: '.wav', maxBytes: 15 * 1024 * 1024 },
  'audio/wave': { ext: '.wav', maxBytes: 15 * 1024 * 1024 },
  'audio/ogg': { ext: '.ogg', maxBytes: 15 * 1024 * 1024 },
  'audio/x-ogg': { ext: '.ogg', maxBytes: 15 * 1024 * 1024 },
  'audio/mp4': { ext: '.m4a', maxBytes: 15 * 1024 * 1024 },
  'audio/x-m4a': { ext: '.m4a', maxBytes: 15 * 1024 * 1024 },
  'audio/m4a': { ext: '.m4a', maxBytes: 15 * 1024 * 1024 },
  'audio/aac': { ext: '.m4a', maxBytes: 15 * 1024 * 1024 },
};

export function saveUploadedMedia(contentTypeRaw: string, buffer: Buffer): string {
  const mime = contentTypeRaw.split(';')[0].trim().toLowerCase();
  const spec = ALLOWED_MEDIA_TYPES[mime];
  if (!spec) {
    throw new Error('Unsupported file type. Use JPG, PNG, WebP, MP3, WAV, M4A, or OGG.');
  }
  if (!buffer || buffer.length === 0 || buffer.length > spec.maxBytes) {
    throw new Error(`File must be between 1 byte and ${Math.floor(spec.maxBytes / (1024 * 1024))} MB.`);
  }

  ensureDirs();
  const filename = `${crypto.randomUUID()}${spec.ext}`;
  const fullPath = path.resolve(UPLOADS_DIR, filename);
  if (!fullPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  fs.writeFileSync(fullPath, buffer);
  return `/uploads/${filename}`;
}

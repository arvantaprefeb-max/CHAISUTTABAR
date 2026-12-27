export type CategoryGroup = 'food' | 'drinks';
export type AccentTone = 'sage' | 'butter' | 'cream' | 'white';
export type VariantType = 'none' | 'momos' | 'size';

export interface AddOnOption {
  name: string;
  price: number;
}

export interface SiteSettings {
  cafeName: string;
  tagline: string;
  welcomeHeading: string;
  welcomeSubtext: string;
  heroImageUrl: string;
  todaySpecialTitle: string;
  todaySpecialDescription: string;
  todaySpecialPrice: string;
  todaySpecialItemId: string;
  todaySpecialEnabled: boolean;
  hideUnavailable: boolean;
  musicEnabled: boolean;
  activeTrackId: string;
  cafeHours: string;
  cafeAddress: string;
  cafePhone: string;
  officialMenuSynced: boolean;
}

export interface Category {
  id: string;
  name: string;
  group: CategoryGroup;
  description: string;
  imageUrl: string;
  accentTone: AccentTone;
  iconKey: string;
  sortOrder: number;
  addOns: AddOnOption[];
  isActive: boolean;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number | null;
  variantType: VariantType;
  variantLabelA: string;
  variantPriceA: number | null;
  variantLabelB: string;
  variantPriceB: number | null;
  imageUrl: string;
  available: boolean;
  featured: boolean;
  todaysSpecial: boolean;
  isAddOn: boolean;
  sortOrder: number;
}

export interface Offer {
  id: string;
  title: string;
  description: string;
  discountLabel: string;
  code: string;
  active: boolean;
  sortOrder: number;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  mood: string;
  audioUrl: string;
  durationLabel: string;
  isBuiltin: boolean;
  active: boolean;
  sortOrder: number;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  role: 'admin';
  displayName: string;
}

export interface MenuSnapshot {
  settings: SiteSettings;
  categories: Category[];
  items: MenuItem[];
  offers: Offer[];
  tracks: MusicTrack[];
  usingCloudData: boolean;
}

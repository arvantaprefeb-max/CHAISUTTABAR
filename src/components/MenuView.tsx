import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  MoreVertical,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CategoryDoodle, HeartOutlineDoodle, LeafSprigDoodle } from './CafeDoodles';
import type { Category, MenuItem, Offer, SiteSettings } from '../types/menu';

interface MenuViewProps {
  settings: SiteSettings;
  categories: Category[];
  items: MenuItem[];
  offers: Offer[];
  audioMuted?: boolean;
  onToggleMute?: () => void;
  initialFocusItemId?: string | null;
  onClearFocusItem?: () => void;
  onBackToWelcome: () => void;
  onOpenAdmin: () => void;
}

const formatPrice = (val: number | null | undefined): string => {
  if (val === null || val === undefined) return '—';
  return `₹${val}`;
};

const getCardToneClasses = (tone: Category['accentTone']): string => {
  switch (tone) {
    case 'sage':
      return 'bg-[#A6B58A]/35 text-[#315C43]';
    case 'butter':
      return 'bg-[#D8B96C]/35 text-[#315C43]';
    case 'white':
      return 'bg-white text-[#315C43]';
    default:
      return 'bg-[#EDE2C9] text-[#315C43]';
  }
};

export const MenuView: React.FC<MenuViewProps> = ({
  settings,
  categories,
  items,
  offers,
  audioMuted = false,
  onToggleMute,
  initialFocusItemId,
  onClearFocusItem,
  onBackToWelcome,
  onOpenAdmin,
}) => {
  const [groupFilter, setGroupFilter] = useState<'all' | 'drinks' | 'food'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCatId, setActiveCatId] = useState<string>('');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [showBackTop, setShowBackTop] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const chipRailRef = useRef<HTMLDivElement | null>(null);

  const visibleCategories = useMemo(() => {
    return [...categories]
      .filter((c) => c.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [categories]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...items]
      .filter((it) => {
        if (settings.hideUnavailable && !it.available) return false;
        if (q) {
          const matchName = it.name.toLowerCase().includes(q);
          const matchDesc = (it.description || '').toLowerCase().includes(q);
          return matchName || matchDesc;
        }
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [items, settings.hideUnavailable, searchQuery]);

  const itemsByCategory = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const it of filteredItems) {
      const list = map.get(it.categoryId) || [];
      list.push(it);
      map.set(it.categoryId, list);
    }
    return map;
  }, [filteredItems]);

  const displayedCategories = useMemo(() => {
    return visibleCategories.filter((cat) => {
      if (groupFilter !== 'all' && cat.group !== groupFilter) return false;
      const catItems = itemsByCategory.get(cat.id) || [];
      if (searchQuery.trim() && catItems.length === 0) return false;
      return true;
    });
  }, [visibleCategories, groupFilter, itemsByCategory, searchQuery]);

  const featuredItems = useMemo(() => {
    if (searchQuery.trim()) return [];
    return items
      .filter((it) => it.featured && (!settings.hideUnavailable || it.available))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .slice(0, 6);
  }, [items, settings.hideUnavailable, searchQuery]);

  const activeOffers = useMemo(() => {
    return offers.filter((o) => o.active).sort((a, b) => a.sortOrder - b.sortOrder);
  }, [offers]);

  const drinkCategories = displayedCategories.filter((c) => c.group === 'drinks');
  const foodCategories = displayedCategories.filter((c) => c.group === 'food');

  useEffect(() => {
    if (initialFocusItemId) {
      const found = items.find((i) => i.id === initialFocusItemId);
      if (found) {
        setSelectedItem(found);
      }
      onClearFocusItem?.();
    }
  }, [initialFocusItemId, items, onClearFocusItem]);

  useEffect(() => {
    const onScroll = () => {
      setShowBackTop(window.scrollY > 520);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (displayedCategories.length > 0 && !displayedCategories.some((c) => c.id === activeCatId)) {
      setActiveCatId(displayedCategories[0].id);
    }
  }, [displayedCategories, activeCatId]);

  const scrollToCategory = (catId: string) => {
    setActiveCatId(catId);
    const el = document.getElementById(`section-${catId}`);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 118;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
  };

  const selectedCategory = selectedItem
    ? categories.find((c) => c.id === selectedItem.categoryId)
    : undefined;

  const markBroken = (key: string) => {
    setBrokenImages((prev) => ({ ...prev, [key]: true }));
  };

  const renderCategorySection = (category: Category) => {
    const catItems = itemsByCategory.get(category.id) || [];
    const hasMomos = catItems.some((i) => i.variantType === 'momos');
    const hasSizes = catItems.some((i) => i.variantType === 'size');
    const isMatrix = hasMomos || hasSizes;
    const matrixItems = isMatrix ? catItems.filter((i) => i.variantType !== 'none') : [];
    const singleItems = isMatrix ? catItems.filter((i) => i.variantType === 'none') : catItems;

    const labelA = hasMomos ? 'Steam' : 'Regular (R)';
    const labelB = hasMomos ? 'Fried' : 'Large (L)';

    return (
      <section
        key={category.id}
        id={`section-${category.id}`}
        className="scroll-mt-32 space-y-5"
      >
        {/* Editorial Category Header */}
        <div className="flex items-end justify-between gap-4 border-b border-[#315C43]/15 pb-3">
          <div className="space-y-1 min-w-0">
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#315C43] leading-tight">
              {category.name}
            </h3>
            {category.description && (
              <p className="text-xs sm:text-sm text-[#594638]/90 max-w-xl">
                {category.description}
              </p>
            )}
          </div>
          <CategoryDoodle
            iconKey={category.iconKey}
            className="w-9 h-9 text-[#315C43]/55 shrink-0 hidden sm:block"
          />
        </div>

        {/* Category Hero Image (selective, clean) */}
        {category.imageUrl && !brokenImages[category.id] && (
          <div className="aspect-[16/7] sm:aspect-[21/7] w-full rounded-3xl overflow-hidden bg-[#EDE2C9]">
            <img
              src={category.imageUrl}
              alt={`${category.name} at Chai Sutta Bar`}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => markBroken(category.id)}
              className="w-full h-full object-cover object-center"
            />
          </div>
        )}

        {/* Variation Matrix Card (MOMOS, CHAI, HOT COFFEE) */}
        {matrixItems.length > 0 && (
          <div className="bg-white rounded-3xl overflow-hidden shadow-sm">
            <div className="grid grid-cols-[1fr_76px_76px] sm:grid-cols-[1fr_110px_110px] items-center px-5 py-3 bg-[#A6B58A]/22 text-[11px] font-semibold tracking-[0.08em] uppercase text-[#315C43]">
              <span>Item</span>
              <span className="text-right">{labelA}</span>
              <span className="text-right">{labelB}</span>
            </div>
            <div className="divide-y divide-[#315C43]/10">
              {matrixItems.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setSelectedItem(it)}
                  className={`w-full grid grid-cols-[1fr_76px_76px] sm:grid-cols-[1fr_110px_110px] items-center px-5 py-4 text-left hover:bg-[#F6EEDC]/55 transition-colors cursor-pointer min-h-[54px] ${
                    !it.available ? 'opacity-55' : ''
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <p className="font-medium text-sm sm:text-base text-[#315C43] flex items-center gap-2 flex-wrap">
                      <span>{it.name}</span>
                      {!it.available && (
                        <span className="text-[11px] font-medium text-[#594638]">
                          · Unavailable
                        </span>
                      )}
                    </p>
                    {it.description && (
                      <p className="text-xs text-[#594638]/80 mt-0.5 line-clamp-1">
                        {it.description}
                      </p>
                    )}
                  </div>
                  <span className="text-right font-semibold text-sm sm:text-base text-[#315C43] tabular-nums whitespace-nowrap">
                    {formatPrice(it.variantPriceA)}
                  </span>
                  <span className="text-right font-semibold text-sm sm:text-base text-[#315C43] tabular-nums whitespace-nowrap">
                    {formatPrice(it.variantPriceB)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Standard Item Cards */}
        {singleItems.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {singleItems.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setSelectedItem(it)}
                className={`group text-left bg-white rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer min-h-[64px] ${
                  !it.available ? 'opacity-55' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {it.imageUrl && !brokenImages[it.id] && (
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-[#EDE2C9] shrink-0">
                      <img
                        src={it.imageUrl}
                        alt={it.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() => markBroken(it.id)}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h4 className="font-medium text-sm sm:text-[15px] text-[#315C43] leading-snug">
                        {it.name}
                      </h4>
                      {it.todaysSpecial && (
                        <span className="text-[11px] font-medium text-[#594638]">
                          · Special
                        </span>
                      )}
                      {it.isAddOn && (
                        <span className="text-[11px] font-medium text-[#594638]">
                          · Add-on
                        </span>
                      )}
                      {!it.available && (
                        <span className="text-[11px] font-medium text-[#594638]">
                          · Unavailable
                        </span>
                      )}
                    </div>
                    {it.description && (
                      <p className="text-xs text-[#594638]/85 line-clamp-2 leading-relaxed">
                        {it.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-right pl-2">
                  <span className="font-semibold text-base text-[#315C43] tabular-nums whitespace-nowrap">
                    {formatPrice(it.price)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Category Add-Ons Block */}
        {category.addOns && category.addOns.length > 0 && (
          <div className="bg-[#D8B96C]/22 rounded-2xl px-5 py-4">
            <p className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#594638] mb-2.5">
              Optional Add-ons
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {category.addOns.map((addon, idx) => (
                <div
                  key={`${category.id}-addon-${idx}`}
                  className="flex items-center gap-2 text-sm text-[#315C43]"
                >
                  <span>{addon.name}</span>
                  <span className="font-semibold tabular-nums">+{formatPrice(addon.price)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="min-h-screen bg-[#F6EEDC] text-[#315C43] pb-28">
      {/* Compact Sticky Top Bar + Scrollable Category Rail (strictly <= 15% mobile height) */}
      <div className="sticky top-0 z-30 bg-[#F6EEDC]/95 backdrop-blur-md border-b border-[#315C43]/12">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToWelcome}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#315C43] hover:bg-[#315C43]/10 transition-colors cursor-pointer shrink-0"
              aria-label="Back to welcome screen"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="font-display font-bold text-base sm:text-lg tracking-tight text-[#315C43] truncate whitespace-nowrap cursor-pointer"
            >
              {settings.cafeName}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Clean Segmented Filter */}
            <div className="hidden sm:flex items-center gap-1 bg-[#EDE2C9] p-1 rounded-full">
              {(['all', 'drinks', 'food'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGroupFilter(tab)}
                  className={`px-3.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer capitalize ${
                    groupFilter === tab
                      ? 'bg-[#315C43] text-[#F6EEDC]'
                      : 'text-[#594638] hover:text-[#315C43]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#315C43] hover:bg-[#315C43]/10 transition-colors cursor-pointer shrink-0"
              aria-label="Search menu"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            {settings.musicEnabled && onToggleMute && (
              <button
                type="button"
                onClick={onToggleMute}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#594638]/70 hover:text-[#315C43] hover:bg-[#315C43]/10 transition-colors cursor-pointer shrink-0"
                aria-label={audioMuted ? 'Unmute café sound' : 'Mute café sound'}
                title={audioMuted ? 'Unmute sound' : 'Mute sound'}
              >
                {audioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#594638]/70 hover:text-[#315C43] hover:bg-[#315C43]/10 transition-colors cursor-pointer shrink-0"
              aria-label="Admin dashboard"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#594638] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chai, maggi, momos, cold coffee..."
                autoFocus
                className="w-full h-11 pl-11 pr-10 rounded-full bg-white text-sm text-[#315C43] placeholder:text-[#594638]/60 outline-none focus:ring-2 focus:ring-[#315C43]/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#594638] absolute right-2 top-1/2 -translate-y-1/2 hover:bg-[#F6EEDC] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Horizontal Scrollable Category Navigation */}
        <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar" ref={chipRailRef}>
          {/* Mobile quick Food/Drinks toggle inside same compact row */}
          <div className="flex sm:hidden items-center gap-1 pr-2 border-r border-[#315C43]/15 shrink-0">
            {(['all', 'drinks', 'food'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setGroupFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap shrink-0 cursor-pointer capitalize ${
                  groupFilter === tab
                    ? 'bg-[#315C43] text-[#F6EEDC]'
                    : 'bg-[#EDE2C9] text-[#594638]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {displayedCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => scrollToCategory(cat.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeCatId === cat.id
                  ? 'bg-[#315C43] text-[#F6EEDC]'
                  : 'bg-white/80 text-[#594638] hover:bg-white hover:text-[#315C43]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-8 space-y-12">
        {/* Intro Heading */}
        {!searchQuery.trim() && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#594638]">
                {settings.tagline}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#315C43] [text-wrap:balance]">
                Choose your craving
              </h1>
            </div>
            <LeafSprigDoodle className="w-12 h-12 text-[#A6B58A] hidden sm:block" />
          </div>
        )}

        {/* Today's Special & Active Offers */}
        {!searchQuery.trim() && (settings.todaySpecialEnabled || activeOffers.length > 0) && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {settings.todaySpecialEnabled && settings.todaySpecialTitle && (
              <div className="bg-[#D8B96C]/30 rounded-3xl p-6 flex flex-col justify-between gap-4 relative overflow-hidden">
                <div className="space-y-2 relative z-10">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.1em] uppercase text-[#594638]">
                    <span>Today’s Special</span>
                    <HeartOutlineDoodle className="w-4 h-4 text-[#315C43]" />
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-[#315C43] leading-snug">
                    {settings.todaySpecialTitle}
                  </h2>
                  <p className="text-sm text-[#594638] leading-relaxed">
                    {settings.todaySpecialDescription}
                  </p>
                </div>
                <div className="flex items-center justify-between relative z-10">
                  <span className="font-semibold text-xl text-[#315C43] tabular-nums">
                    {settings.todaySpecialPrice}
                  </span>
                  {settings.todaySpecialItemId && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = items.find((i) => i.id === settings.todaySpecialItemId);
                        if (target) setSelectedItem(target);
                      }}
                      className="px-4 py-2 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] transition-colors cursor-pointer"
                    >
                      View Dish
                    </button>
                  )}
                </div>
                <LeafSprigDoodle className="absolute -bottom-3 -right-3 w-20 h-20 text-[#315C43]/15 pointer-events-none" />
              </div>
            )}

            {activeOffers.length > 0 && (
              <div className="bg-[#A6B58A]/30 rounded-3xl p-6 space-y-4">
                <p className="text-xs font-semibold tracking-[0.1em] uppercase text-[#315C43]">
                  Café Notes & Offers
                </p>
                <div className="space-y-3">
                  {activeOffers.map((offer) => (
                    <div key={offer.id} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-lg font-semibold text-[#315C43]">
                          {offer.title}
                        </h3>
                        {offer.discountLabel && (
                          <span className="text-xs font-medium text-[#594638] whitespace-nowrap">
                            {offer.discountLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#594638]/90 leading-relaxed">
                        {offer.description}
                      </p>
                      {offer.code && (
                        <p className="text-xs font-medium text-[#315C43] tabular-nums">
                          Code: {offer.code}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Quick Category Visual Grid (inspired by reference screenshot) */}
        {!searchQuery.trim() && groupFilter === 'all' && (
          <section className="space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#315C43]">
              Popular Categories
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {displayedCategories
                .filter((c) => Boolean(c.imageUrl))
                .slice(0, 6)
                .map((cat) => (
                  <button
                    key={`card-${cat.id}`}
                    type="button"
                    onClick={() => scrollToCategory(cat.id)}
                    className={`rounded-3xl p-2.5 flex flex-col gap-2.5 text-left hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer ${getCardToneClasses(
                      cat.accentTone
                    )}`}
                  >
                    <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-white/60">
                      {!brokenImages[`tile-${cat.id}`] ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() => markBroken(`tile-${cat.id}`)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <CategoryDoodle iconKey={cat.iconKey} className="w-8 h-8" />
                        </div>
                      )}
                    </div>
                    <span className="font-display text-sm font-semibold leading-tight px-1 pb-1 line-clamp-2">
                      {cat.name}
                    </span>
                  </button>
                ))}
            </div>
          </section>
        )}

        {/* Featured Items Strip */}
        {featuredItems.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#315C43]">
                Café Favorites
              </h2>
              <span className="text-xs text-[#594638]">Handpicked by our team</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featuredItems.map((it) => {
                const priceDisplay =
                  it.variantType === 'none'
                    ? formatPrice(it.price)
                    : [
                        it.variantPriceA !== null ? `${it.variantLabelA} ₹${it.variantPriceA}` : null,
                        it.variantPriceB !== null ? `${it.variantLabelB} ₹${it.variantPriceB}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ');

                return (
                  <button
                    key={`feat-${it.id}`}
                    type="button"
                    onClick={() => setSelectedItem(it)}
                    className="bg-white rounded-3xl p-4 flex items-center gap-4 text-left shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
                  >
                    <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#EDE2C9] shrink-0 flex items-center justify-center">
                      {it.imageUrl && !brokenImages[`feat-${it.id}`] ? (
                        <img
                          src={it.imageUrl}
                          alt={it.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() => markBroken(`feat-${it.id}`)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <CategoryDoodle
                          iconKey={
                            categories.find((c) => c.id === it.categoryId)?.iconKey || 'cup'
                          }
                          className="w-8 h-8 text-[#315C43]/60"
                        />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] font-medium tracking-[0.08em] uppercase text-[#594638] truncate">
                        {categories.find((c) => c.id === it.categoryId)?.name || ''}
                      </p>
                      <h3 className="font-medium text-sm sm:text-base text-[#315C43] leading-snug line-clamp-2">
                        {it.name}
                      </h3>
                      <p className="text-sm font-semibold text-[#315C43] tabular-nums">
                        {priceDisplay}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Empty Search State */}
        {displayedCategories.length === 0 && (
          <div className="bg-white rounded-3xl p-10 text-center space-y-3">
            <p className="font-display text-2xl text-[#315C43]">No matching dishes found</p>
            <p className="text-sm text-[#594638]">
              Try searching for chai, maggi, momos, sandwich, or coffee.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGroupFilter('all');
              }}
              className="px-5 py-2.5 rounded-full bg-[#315C43] text-[#F6EEDC] text-sm font-medium cursor-pointer"
            >
              Show Full Menu
            </button>
          </div>
        )}

        {/* DRINKS Group */}
        {drinkCategories.length > 0 && (
          <div className="space-y-12">
            <div className="flex items-center gap-4 pt-2">
              <span className="text-xs font-semibold tracking-[0.18em] uppercase text-[#594638] whitespace-nowrap">
                Drinks & Brews
              </span>
              <div className="h-px bg-[#315C43]/15 flex-1" />
            </div>
            {drinkCategories.map(renderCategorySection)}
          </div>
        )}

        {/* FOOD Group */}
        {foodCategories.length > 0 && (
          <div className="space-y-12">
            <div className="flex items-center gap-4 pt-4">
              <span className="text-xs font-semibold tracking-[0.18em] uppercase text-[#594638] whitespace-nowrap">
                Food & Bites
              </span>
              <div className="h-px bg-[#315C43]/15 flex-1" />
            </div>
            {foodCategories.map(renderCategorySection)}
          </div>
        )}

        {/* Warm Café Footer */}
        <footer className="pt-10 border-t border-[#315C43]/15 text-center space-y-2 text-sm text-[#594638]">
          <p className="font-display text-xl font-semibold text-[#315C43]">
            {settings.cafeName}
          </p>
          <p className="text-xs tracking-[0.08em] uppercase">{settings.tagline}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs pt-2 text-[#594638]/85">
            {settings.cafeHours && <span>{settings.cafeHours}</span>}
            {settings.cafeAddress && (
              <>
                <span aria-hidden="true">·</span>
                <span>{settings.cafeAddress}</span>
              </>
            )}
            {settings.cafePhone && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{settings.cafePhone}</span>
              </>
            )}
          </div>
          <p className="text-[11px] text-[#594638]/65 pt-2">
            All prices are in Indian Rupees (₹).
          </p>
        </footer>
      </main>

      {/* Back to Top Floating Button */}
      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-4 right-4 z-30 w-11 h-11 rounded-full bg-[#315C43] text-[#F6EEDC] shadow-lg shadow-[#315C43]/25 flex items-center justify-center hover:bg-[#244532] active:scale-95 transition-all cursor-pointer"
          aria-label="Back to top"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Item Detail Sheet / Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full sm:max-w-md bg-[#F6EEDC] rounded-t-[2rem] sm:rounded-[2rem] overflow-hidden shadow-2xl animate-scale-in max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Optional photo header */}
            {(selectedItem.imageUrl || selectedCategory?.imageUrl) && (
              <div className="relative aspect-[16/10] w-full bg-[#EDE2C9] shrink-0">
                <img
                  src={selectedItem.imageUrl || selectedCategory?.imageUrl}
                  alt={selectedItem.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 text-[#315C43] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
                  aria-label="Close item details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="p-6 space-y-5 overflow-y-auto">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#594638]">
                    {selectedCategory?.name}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[#315C43]">
                    {selectedItem.name}
                  </h3>
                </div>
                {!(selectedItem.imageUrl || selectedCategory?.imageUrl) && (
                  <button
                    type="button"
                    onClick={() => setSelectedItem(null)}
                    className="w-9 h-9 rounded-full bg-white text-[#315C43] flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Close item details"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {selectedItem.description && (
                <p className="text-sm text-[#594638] leading-relaxed">
                  {selectedItem.description}
                </p>
              )}

              {/* Price Display */}
              {selectedItem.variantType === 'none' ? (
                <div className="bg-white rounded-2xl px-5 py-4 flex items-center justify-between">
                  <span className="text-sm text-[#594638]">Price</span>
                  <span className="font-semibold text-xl text-[#315C43] tabular-nums">
                    {formatPrice(selectedItem.price)}
                  </span>
                </div>
              ) : (
                <div className="bg-white rounded-2xl divide-y divide-[#315C43]/10">
                  <div className="px-5 py-3.5 flex items-center justify-between">
                    <span className="text-sm text-[#594638]">{selectedItem.variantLabelA}</span>
                    <span className="font-semibold text-lg text-[#315C43] tabular-nums">
                      {formatPrice(selectedItem.variantPriceA)}
                    </span>
                  </div>
                  <div className="px-5 py-3.5 flex items-center justify-between">
                    <span className="text-sm text-[#594638]">{selectedItem.variantLabelB}</span>
                    <span className="font-semibold text-lg text-[#315C43] tabular-nums">
                      {formatPrice(selectedItem.variantPriceB)}
                    </span>
                  </div>
                </div>
              )}

              {/* Category Add-ons */}
              {selectedCategory && selectedCategory.addOns.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#594638]">
                    Available Add-ons
                  </p>
                  <div className="bg-[#D8B96C]/22 rounded-2xl divide-y divide-[#315C43]/10">
                    {selectedCategory.addOns.map((addon, idx) => (
                      <div key={idx} className="px-4 py-2.5 flex items-center justify-between text-sm text-[#315C43]">
                        <span>{addon.name}</span>
                        <span className="font-semibold tabular-nums">+{formatPrice(addon.price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!selectedItem.available && (
                <p className="text-xs font-medium text-[#594638] bg-[#EDE2C9] rounded-xl px-4 py-2.5">
                  Currently unavailable at the counter.
                </p>
              )}

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="w-full py-3 rounded-full bg-[#315C43] text-[#F6EEDC] text-sm font-medium hover:bg-[#244532] transition-colors cursor-pointer"
              >
                Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { slugifyId } from '../../lib/firebase';
import { uploadCafeImage } from '../../lib/storage';
import {
  removeCategory,
  removeMenuItem,
  reorderCategories,
  saveCategory,
  saveMenuItem,
} from '../../lib/menuService';
import type {
  AccentTone,
  AddOnOption,
  Category,
  CategoryGroup,
  MenuItem,
  VariantType,
} from '../../types/menu';

interface AdminMenuTabProps {
  sessionToken: string | null;
  categories: Category[];
  items: MenuItem[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const emptyCategoryForm = (nextSort: number): Category => ({
  id: '',
  name: '',
  group: 'food',
  description: '',
  imageUrl: '',
  accentTone: 'cream',
  iconKey: 'cup',
  sortOrder: nextSort,
  addOns: [],
  isActive: true,
});

const emptyItemForm = (defaultCatId: string, nextSort: number): MenuItem => ({
  id: '',
  categoryId: defaultCatId,
  name: '',
  description: '',
  price: 99,
  variantType: 'none',
  variantLabelA: 'Regular',
  variantPriceA: null,
  variantLabelB: 'Large',
  variantPriceB: null,
  imageUrl: '',
  available: true,
  featured: false,
  todaysSpecial: false,
  isAddOn: false,
  sortOrder: nextSort,
});

export const AdminMenuTab: React.FC<AdminMenuTabProps> = ({
  sessionToken,
  categories,
  items,
  onDataChanged,
  onNotify,
}) => {
  const [subView, setSubView] = useState<'items' | 'categories'>('items');
  const [selectedCatFilter, setSelectedCatFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  // Item Editor Modal
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isNewItem, setIsNewItem] = useState(false);
  const [uploadingItemImg, setUploadingItemImg] = useState(false);

  // Category Editor Modal
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [uploadingCatImg, setUploadingCatImg] = useState(false);
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('');

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .filter((it) => {
        if (selectedCatFilter !== 'all' && it.categoryId !== selectedCatFilter) return false;
        if (q && !it.name.toLowerCase().includes(q) && !(it.description || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [items, selectedCatFilter, search]);

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.name.trim()) return;
    setBusy(true);
    try {
      const id = isNewItem
        ? `${slugifyId(editingItem.categoryId)}-${slugifyId(editingItem.name)}-${Date.now().toString(36)}`
        : editingItem.id;
      await saveMenuItem({
        ...editingItem,
        id,
        variantLabelA:
          editingItem.variantType === 'momos'
            ? 'Steam'
            : editingItem.variantType === 'size'
              ? 'Regular'
              : '',
        variantLabelB:
          editingItem.variantType === 'momos'
            ? 'Fried'
            : editingItem.variantType === 'size'
              ? 'Large'
              : '',
      }, sessionToken);
      await onDataChanged();
      setEditingItem(null);
      onNotify(isNewItem ? 'Menu item added.' : 'Menu item updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save menu item.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (it: MenuItem) => {
    setBusy(true);
    try {
      await removeMenuItem(it.id, sessionToken);
      await onDataChanged();
      onNotify(`Deleted ${it.name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete item.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAvailability = async (it: MenuItem) => {
    setBusy(true);
    try {
      await saveMenuItem({ ...it, available: !it.available }, sessionToken);
      await onDataChanged();
      onNotify(`${it.name} marked ${!it.available ? 'available' : 'unavailable'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update availability.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleItemImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingItem) return;
    setUploadingItemImg(true);
    try {
      const url = await uploadCafeImage(file, 'menu', sessionToken);
      setEditingItem({ ...editingItem, imageUrl: url });
      onNotify('Photo uploaded.');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Upload failed. Paste an image URL instead or check Storage setup.',
        'error'
      );
    } finally {
      setUploadingItemImg(false);
      e.target.value = '';
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editingCategory.name.trim()) return;
    setBusy(true);
    try {
      const id = isNewCategory
        ? `cat-${slugifyId(editingCategory.name)}-${Date.now().toString(36)}`
        : editingCategory.id;
      await saveCategory({ ...editingCategory, id }, sessionToken);
      await onDataChanged();
      setEditingCategory(null);
      onNotify(isNewCategory ? 'Category created.' : 'Category updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save category.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    setBusy(true);
    try {
      await removeCategory(cat.id, sessionToken);
      await onDataChanged();
      onNotify(`Deleted category ${cat.name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete category.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sortedCategories.length) return;
    const copy = [...sortedCategories];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setBusy(true);
    try {
      await reorderCategories(copy, sessionToken);
      await onDataChanged();
      onNotify('Category order updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not reorder categories.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCategoryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingCategory) return;
    setUploadingCatImg(true);
    try {
      const url = await uploadCafeImage(file, 'menu', sessionToken);
      setEditingCategory({ ...editingCategory, imageUrl: url });
      onNotify('Category photo uploaded.');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Upload failed. Paste an image URL instead or check Storage setup.',
        'error'
      );
    } finally {
      setUploadingCatImg(false);
      e.target.value = '';
    }
  };

  const addAddonToCategory = () => {
    if (!editingCategory || !newAddonName.trim()) return;
    const price = Number(newAddonPrice);
    if (!Number.isFinite(price) || price < 0) return;
    const next: AddOnOption[] = [
      ...(editingCategory.addOns || []),
      { name: newAddonName.trim(), price },
    ];
    setEditingCategory({ ...editingCategory, addOns: next });
    setNewAddonName('');
    setNewAddonPrice('');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#EDE2C9] p-1 rounded-full">
          <button
            type="button"
            onClick={() => setSubView('items')}
            className={`px-4 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-colors ${
              subView === 'items'
                ? 'bg-[#315C43] text-[#F6EEDC]'
                : 'text-[#594638] hover:text-[#315C43]'
            }`}
          >
            Menu Items ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('categories')}
            className={`px-4 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-colors ${
              subView === 'categories'
                ? 'bg-[#315C43] text-[#F6EEDC]'
                : 'text-[#594638] hover:text-[#315C43]'
            }`}
          >
            Categories ({categories.length})
          </button>
        </div>

        {subView === 'items' ? (
          <button
            type="button"
            onClick={() => {
              setIsNewItem(true);
              setEditingItem(
                emptyItemForm(
                  selectedCatFilter !== 'all'
                    ? selectedCatFilter
                    : sortedCategories[0]?.id || 'cat-chai',
                  items.length + 1
                )
              );
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setIsNewCategory(true);
              setEditingCategory(emptyCategoryForm(categories.length + 1));
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Category
          </button>
        )}
      </div>

      {/* ---- ITEMS VIEW ---- */}
      {subView === 'items' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#594638] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items..."
                className="w-full h-11 pl-10 pr-4 rounded-2xl bg-white text-sm text-[#315C43] outline-none focus:ring-2 focus:ring-[#315C43]/25"
              />
            </div>
            <select
              value={selectedCatFilter}
              onChange={(e) => setSelectedCatFilter(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl bg-white text-sm text-[#315C43] outline-none focus:ring-2 focus:ring-[#315C43]/25"
            >
              <option value="all">All Categories</option>
              {sortedCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white rounded-3xl overflow-hidden shadow-sm divide-y divide-[#315C43]/10">
            {filteredItems.map((it) => {
              const cat = categories.find((c) => c.id === it.categoryId);
              const priceText =
                it.variantType === 'none'
                  ? `₹${it.price ?? '—'}`
                  : `${it.variantLabelA} ₹${it.variantPriceA ?? '—'} · ${it.variantLabelB} ₹${it.variantPriceB ?? '—'}`;
              return (
                <div
                  key={it.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !it.available ? 'bg-[#F6EEDC]/50 opacity-75' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-sm text-[#315C43] flex items-center gap-2 flex-wrap">
                      <span>{it.name}</span>
                      {it.featured && <span className="text-[11px] text-[#594638]">· Featured</span>}
                      {it.todaysSpecial && <span className="text-[11px] text-[#594638]">· Special</span>}
                      {!it.available && <span className="text-[11px] text-[#594638]">· Unavailable</span>}
                    </p>
                    <p className="text-xs text-[#594638] tabular-nums">
                      {cat?.name || 'Uncategorized'} · {priceText}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleAvailability(it)}
                      className="px-3 py-1.5 rounded-full bg-[#F6EEDC] text-[#315C43] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#EDE2C9] cursor-pointer"
                      title={it.available ? 'Mark unavailable' : 'Mark available'}
                    >
                      {it.available ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      {it.available ? 'Available' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewItem(false);
                        setEditingItem({ ...it });
                      }}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#315C43] hover:bg-[#F6EEDC] cursor-pointer"
                      aria-label={`Edit ${it.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteItem(it)}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#594638] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      aria-label={`Delete ${it.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredItems.length === 0 && (
              <p className="p-8 text-center text-sm text-[#594638]">No menu items match your filter.</p>
            )}
          </div>
        </div>
      )}

      {/* ---- CATEGORIES VIEW ---- */}
      {subView === 'categories' && (
        <div className="bg-white rounded-3xl overflow-hidden shadow-sm divide-y divide-[#315C43]/10">
          {sortedCategories.map((cat, idx) => {
            const count = items.filter((i) => i.categoryId === cat.id).length;
            return (
              <div key={cat.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-medium text-sm text-[#315C43]">
                    {cat.name}{' '}
                    <span className="text-xs font-normal text-[#594638]">
                      · {cat.group === 'drinks' ? 'Drinks' : 'Food'} · {count} items
                      {!cat.isActive ? ' · Hidden' : ''}
                    </span>
                  </p>
                  {cat.addOns.length > 0 && (
                    <p className="text-xs text-[#594638]">
                      Add-ons: {cat.addOns.map((a) => `${a.name} (₹${a.price})`).join(', ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={busy || idx === 0}
                    onClick={() => handleMoveCategory(idx, -1)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#594638] hover:bg-[#F6EEDC] disabled:opacity-30 cursor-pointer"
                    aria-label="Move category up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy || idx === sortedCategories.length - 1}
                    onClick={() => handleMoveCategory(idx, 1)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#594638] hover:bg-[#F6EEDC] disabled:opacity-30 cursor-pointer"
                    aria-label="Move category down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewCategory(false);
                      setEditingCategory({ ...cat, addOns: cat.addOns.map((a) => ({ ...a })) });
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#315C43] hover:bg-[#F6EEDC] cursor-pointer"
                    aria-label={`Edit ${cat.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteCategory(cat)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#594638] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ---- ITEM EDITOR MODAL ---- */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setEditingItem(null)}
        >
          <form
            onSubmit={handleSaveItem}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#F6EEDC] rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#315C43]">
                {isNewItem ? 'Add Menu Item' : 'Edit Menu Item'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#315C43] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Item Name</span>
                <input
                  required
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full h-11 px-4 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Category</span>
                  <select
                    value={editingItem.categoryId}
                    onChange={(e) => setEditingItem({ ...editingItem, categoryId: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                  >
                    {sortedCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Pricing Style</span>
                  <select
                    value={editingItem.variantType}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        variantType: e.target.value as VariantType,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                  >
                    <option value="none">Single Price</option>
                    <option value="momos">Steam / Fried</option>
                    <option value="size">Regular / Large</option>
                  </select>
                </label>
              </div>

              {editingItem.variantType === 'none' ? (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Price (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={editingItem.price ?? ''}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        price: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="w-full h-11 px-4 rounded-xl bg-white text-sm text-[#315C43] tabular-nums outline-none"
                  />
                </label>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#594638]">
                      {editingItem.variantType === 'momos' ? 'Steam Price (₹)' : 'Regular Price (₹)'}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={editingItem.variantPriceA ?? ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          variantPriceA: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      placeholder="Optional"
                      className="w-full h-11 px-4 rounded-xl bg-white text-sm text-[#315C43] tabular-nums outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#594638]">
                      {editingItem.variantType === 'momos' ? 'Fried Price (₹)' : 'Large Price (₹)'}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={editingItem.variantPriceB ?? ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          variantPriceB: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      placeholder="Optional"
                      className="w-full h-11 px-4 rounded-xl bg-white text-sm text-[#315C43] tabular-nums outline-none"
                    />
                  </label>
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Description (optional)</span>
                <textarea
                  rows={2}
                  value={editingItem.description}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-white text-sm text-[#315C43] outline-none resize-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#594638]">Food Photograph</span>
                <div className="flex gap-2">
                  <input
                    value={editingItem.imageUrl}
                    onChange={(e) => setEditingItem({ ...editingItem, imageUrl: e.target.value })}
                    placeholder="Paste image URL or upload..."
                    className="flex-1 h-11 px-4 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                  />
                  <label className="px-4 h-11 rounded-xl bg-[#A6B58A]/40 text-[#315C43] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#A6B58A]/60 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingItemImg ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={handleItemImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs text-[#315C43]">
                <label className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.available}
                    onChange={(e) => setEditingItem({ ...editingItem, available: e.target.checked })}
                  />
                  Available
                </label>
                <label className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.featured}
                    onChange={(e) => setEditingItem({ ...editingItem, featured: e.target.checked })}
                  />
                  Featured
                </label>
                <label className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.todaysSpecial}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, todaysSpecial: e.target.checked })
                    }
                  />
                  Special
                </label>
                <label className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.isAddOn}
                    onChange={(e) => setEditingItem({ ...editingItem, isAddOn: e.target.checked })}
                  />
                  Add-on
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-5 py-2.5 rounded-full bg-white text-[#594638] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ---- CATEGORY EDITOR MODAL ---- */}
      {editingCategory && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setEditingCategory(null)}
        >
          <form
            onSubmit={handleSaveCategory}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#F6EEDC] rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#315C43]">
                {isNewCategory ? 'New Category' : 'Edit Category'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#315C43] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Category Name</span>
                <input
                  required
                  value={editingCategory.name}
                  onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                  className="w-full h-11 px-4 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Section</span>
                  <select
                    value={editingCategory.group}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        group: e.target.value as CategoryGroup,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                  >
                    <option value="drinks">Drinks</option>
                    <option value="food">Food</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Card Tint</span>
                  <select
                    value={editingCategory.accentTone}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        accentTone: e.target.value as AccentTone,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                  >
                    <option value="butter">Butter Yellow</option>
                    <option value="sage">Soft Sage</option>
                    <option value="cream">Warm Cream</option>
                    <option value="white">White</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Description</span>
                <input
                  value={editingCategory.description}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, description: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#594638]">Category Image</span>
                <div className="flex gap-2">
                  <input
                    value={editingCategory.imageUrl}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, imageUrl: e.target.value })
                    }
                    placeholder="Paste image URL or upload..."
                    className="flex-1 h-11 px-4 rounded-xl bg-white text-sm text-[#315C43] outline-none"
                  />
                  <label className="px-4 h-11 rounded-xl bg-[#A6B58A]/40 text-[#315C43] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingCatImg ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={handleCategoryImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Add-ons Editor */}
              <div className="space-y-2 pt-1">
                <span className="text-xs font-medium text-[#594638]">Category Add-ons</span>
                <div className="space-y-1.5">
                  {editingCategory.addOns.map((a, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between bg-white rounded-xl px-3 py-2 text-xs text-[#315C43]"
                    >
                      <span>
                        {a.name} · <strong>₹{a.price}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingCategory({
                            ...editingCategory,
                            addOns: editingCategory.addOns.filter((_, idx) => idx !== i),
                          })
                        }
                        className="text-[#594638] hover:text-red-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={newAddonName}
                    onChange={(e) => setNewAddonName(e.target.value)}
                    placeholder="Add-on name"
                    className="flex-1 h-10 px-3 rounded-xl bg-white text-xs outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newAddonPrice}
                    onChange={(e) => setNewAddonPrice(e.target.value)}
                    placeholder="₹"
                    className="w-20 h-10 px-3 rounded-xl bg-white text-xs tabular-nums outline-none"
                  />
                  <button
                    type="button"
                    onClick={addAddonToCategory}
                    className="px-3 h-10 rounded-xl bg-[#D8B96C]/50 text-[#315C43] text-xs font-medium cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#315C43] bg-white rounded-xl px-3 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingCategory.isActive}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, isActive: e.target.checked })
                  }
                />
                Visible on customer menu
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="px-5 py-2.5 rounded-full bg-white text-[#594638] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Saving...' : 'Save Category'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

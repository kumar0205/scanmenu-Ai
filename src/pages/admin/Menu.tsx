import { useState, useRef } from 'react';
import { Plus, FolderPlus, Pencil, Trash2, Loader2, Zap, FileSpreadsheet, Download, Sparkles, Lock } from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { Toggle } from '../../components/ui/Toggle';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuthContext } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { useMenu } from '../../hooks/useMenu';
import { addCategory, addMenuItem, updateMenuItem, deleteMenuItem, deleteCategory, updateCategory } from '../../firebase/db';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { Timestamp } from 'firebase/firestore';
import toast from 'react-hot-toast';
import type { MenuItem, Category } from '../../types';
import { isPreviewRestaurantId } from '../../lib/previewData';
import { ensureDemoMenuSeeded } from '../../lib/bootstrapDemoFirestore';
import { indexRestaurantMenuForAi, AiApiError } from '../../utils/aiApi';
import { DEMO_LOCKED_MESSAGE } from '../../hooks/useDemoAccess';


interface ItemForm {
  name: string;
  description: string;
  price: string;
  categoryId: string;
  isVeg: boolean;
  imageUrl: string;
  isCombo?: boolean;
  comboPrices?: Array<{ persons: number; price: number }>;
}

const emptyForm: ItemForm = { 
  name: '', 
  description: '', 
  price: '', 
  categoryId: '', 
  isVeg: true, 
  imageUrl: '',
  isCombo: false,
  comboPrices: [{ persons: 1, price: 0 }]
};

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  cols.push(current.trim());
  return cols;
}

export default function Menu() {
  const { restaurantId, restaurant, setRestaurant, isDemo, isDemoLocked } = useAuthContext();
  const blockIfLocked = () => {
    if (!isDemoLocked) return false;
    toast.error(DEMO_LOCKED_MESSAGE);
    return true;
  };
  const { t } = useI18n();
  const { categories, items, loading } = useMenu(restaurantId);
  const [aiSyncing, setAiSyncing] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [catModal, setCatModal] = useState(false);
  const [catName, setCatName] = useState('');
  const [itemModal, setItemModal] = useState(false);
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  const [itemForm, setItemForm] = useState<ItemForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Bulk Import States
  const [bulkModal, setBulkModal] = useState(false);

  // Drag and Drop States
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const currency = restaurant?.currency ?? '₹';
  const filtered = activeCategory === 'all' ? items : items.filter(i => i.categoryId === activeCategory);

  async function saveCategory() {
    if (blockIfLocked()) return;
    const name = catName.trim();
    if (!name) {
      toast.error('Category name is required');
      return;
    }
    if (categories.some(category => category.name.toLowerCase() === name.toLowerCase())) {
      toast.error('Category already exists');
      return;
    }
    setSaving(true);
    try {
      if (restaurantId) {
        await ensureDemoMenuSeeded(restaurantId);
        await addCategory(restaurantId, { name, order: categories.length, isActive: true });
      }
      toast.success(t('generic.success'));
      setCatModal(false);
      setCatName('');
    } finally { setSaving(false); }
  }

  function handleDragStart(e: React.DragEvent, index: number) {
    if (blockIfLocked()) { e.preventDefault(); return; }
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  }

  async function handleDrop(e: React.DragEvent, targetIndex: number) {
    e.preventDefault();
    if (blockIfLocked()) return;
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    const reordered = [...categories];
    const [draggedItem] = reordered.splice(draggedIndex, 1);
    reordered.splice(targetIndex, 0, draggedItem);

    setDraggedIndex(null);
    setDragOverIndex(null);

    if (!restaurantId) return;

    try {
      await ensureDemoMenuSeeded(restaurantId);
      const promises = reordered.map((cat, idx) => {
        if (cat.order !== idx) {
          return updateCategory(restaurantId, cat.id, { order: idx });
        }
        return Promise.resolve();
      });
      await Promise.all(promises);
      toast.success('Category order updated successfully!');
    } catch {
      toast.error('Failed to update category order');
    }
  }

  function openAddItem() {
    if (blockIfLocked()) return;
    setEditItem(null);
    setItemForm({ ...emptyForm, categoryId: categories[0]?.id ?? '' });
    setItemModal(true);
  }

  function openEditItem(item: MenuItem) {
    if (blockIfLocked()) return;
    setEditItem(item);
    setItemForm({ 
      name: item.name, 
      description: item.description, 
      price: String(item.price), 
      categoryId: item.categoryId, 
      isVeg: item.isVeg, 
      imageUrl: item.imageUrl,
      isCombo: item.isCombo ?? false,
      comboPrices: item.comboPrices ?? [{ persons: 1, price: item.price }]
    });
    setItemModal(true);
  }

  async function handleImageUpload(file: File) {
    if (!restaurantId) return;
    setUploadPct(0);
    try {
      if (isDemo || isPreviewRestaurantId(restaurantId)) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('Failed to read image file'));
          reader.readAsDataURL(file);
        });
        setUploadPct(100);
        setItemForm(f => ({ ...f, imageUrl: dataUrl }));
        toast.success('Image attached locally (Preview mode)');
        return;
      }
      const url = await uploadToCloudinary(file, 'menu-items', setUploadPct);
      setItemForm(f => ({ ...f, imageUrl: url }));
    } catch (err) {
      console.error(err);
      toast.error('Failed to upload image');
    } finally { setUploadPct(null); }
  }

  async function saveItem() {
    const name = itemForm.name.trim();
    let price = Number(itemForm.price);
    if (!name) {
      toast.error('Item name is required');
      return;
    }
    if (!itemForm.categoryId) {
      toast.error('Please select a category');
      return;
    }

    if (itemForm.isCombo) {
      const cps = itemForm.comboPrices || [];
      if (cps.length === 0) {
        toast.error('At least one combo pricing option is required');
        return;
      }
      for (const cp of cps) {
        if (!cp.persons || cp.persons <= 0) {
          toast.error('Number of persons must be greater than 0');
          return;
        }
        if (!cp.price || cp.price <= 0) {
          toast.error('Combo price must be greater than 0');
          return;
        }
      }
      price = cps[0].price;
    } else {
      if (!Number.isFinite(price) || price <= 0) {
        toast.error('Price must be greater than 0');
        return;
      }
    }

    setSaving(true);
    try {
      const data = {
        name,
        description: itemForm.description.trim(),
        price,
        categoryId: itemForm.categoryId,
        isVeg: itemForm.isVeg,
        imageUrl: itemForm.imageUrl,
        isAvailable: true,
        order: editItem?.order ?? items.length,
        createdAt: editItem?.createdAt ?? Timestamp.now(),
        isCombo: itemForm.isCombo || false,
        comboPrices: itemForm.isCombo ? (itemForm.comboPrices || []) : [],
      };
      if (restaurantId) {
        await ensureDemoMenuSeeded(restaurantId);
        if (editItem) {
          await updateMenuItem(restaurantId, editItem.id, data);
        } else {
          await addMenuItem(restaurantId, data);
        }
      }
      toast.success(t('menu.itemSaved'));
      setItemModal(false);
    } finally { setSaving(false); }
  }

  async function importItemsList(
    itemsToImport: Array<{
      name: string;
      category: string;
      price: number;
      description: string;
      isVeg: boolean;
      isCombo?: boolean;
      comboPrices?: Array<{ persons: number; price: number }>;
    }>
  ) {
    if (!restaurantId || blockIfLocked()) return;
    await ensureDemoMenuSeeded(restaurantId);
    
    const categoryCache: Record<string, string> = {};
    categories.forEach(c => {
      categoryCache[c.name.toLowerCase()] = c.id;
    });
    
    let currentCategoryIndex = categories.length;
    let currentItemOrder = items.length;
    
    for (const item of itemsToImport) {
      const catKey = item.category.trim().toLowerCase();
      let catId = categoryCache[catKey];
      
      if (!catId) {
        const catPayload = {
          name: item.category.trim(),
          order: currentCategoryIndex++,
          isActive: true
        };
        catId = await addCategory(restaurantId, catPayload);
        categoryCache[catKey] = catId;
      }

      const itemPayload = {
        name: item.name.trim(),
        description: item.description.trim(),
        price: item.price,
        categoryId: catId,
        isVeg: item.isVeg,
        imageUrl: '',
        isAvailable: true,
        order: currentItemOrder++,
        createdAt: Timestamp.now(),
        isCombo: item.isCombo || false,
        comboPrices: item.comboPrices || []
      };

      await addMenuItem(restaurantId, itemPayload);
    }
  }


  async function handleCsvImport(file: File) {
    if (!restaurantId) return;
    
    setSaving(true);
    try {
      if (file.size > 1024 * 1024) {
        toast.error('CSV file must be 1MB or smaller');
        return;
      }

      const text = await file.text();
      const lines = text.split(/\r?\n/);
      
      const parsedItems: Array<{
        name: string;
        category: string;
        price: number;
        description: string;
        isVeg: boolean;
        isCombo?: boolean;
        comboPrices?: Array<{ persons: number; price: number }>;
      }> = [];
      let startIdx = 0;
      if (lines[0]?.toLowerCase().includes('name') || lines[0]?.toLowerCase().includes('category')) {
        startIdx = 1;
      }
      
      for (let i = startIdx; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        const cols = parseCsvLine(line).map(c => c.replace(/^["']|["']$/g, '').trim());
        if (cols.length < 3) continue;
        
        const name = cols[0];
        const category = cols[1];
        const priceVal = parseFloat(cols[2]) || 0;
        const description = cols[3] ?? '';
        const isVeg = cols[4]?.toLowerCase() === 'false' ? false : true;
        const isCombo = cols[5]?.toLowerCase() === 'true' || cols[5]?.toLowerCase() === 'yes';
        
        const comboPrices: Array<{ persons: number; price: number }> = [];
        let price = priceVal;

        if (isCombo && cols[6]) {
          const parts = cols[6].split(/[;|]/);
          for (const part of parts) {
            const cleanPart = part.trim();
            if (!cleanPart) continue;
            const match = cleanPart.match(/(\d+)\s*(?:p|person|persons)?\s*:\s*(\d+)/i);
            if (match) {
              const pCount = parseInt(match[1]);
              const pPrice = parseInt(match[2]);
              if (pCount > 0 && pPrice > 0) {
                comboPrices.push({ persons: pCount, price: pPrice });
              }
            }
          }
          if (comboPrices.length > 0) {
            comboPrices.sort((a, b) => a.persons - b.persons);
            if (price <= 0) {
              price = comboPrices[0].price;
            }
          }
        }
        
        if (name && category && (price > 0 || (isCombo && comboPrices.length > 0))) {
          parsedItems.push({
            name,
            category,
            price: price > 0 ? price : (comboPrices[0]?.price || 0),
            description,
            isVeg,
            isCombo,
            comboPrices
          });
        }
      }
      
      if (parsedItems.length === 0) {
        toast.error('No valid menu items found in CSV');
        return;
      }
      
      await importItemsList(parsedItems);
      toast.success(`Imported ${parsedItems.length} items from CSV!`);
      setBulkModal(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to parse CSV file');
    } finally {
      setSaving(false);
    }
  }

  function downloadSampleCsv() {
    const csvContent = "Name,Category,Price,Description,IsVeg,IsCombo,ComboPrices\n" +
      "Paneer Tikka,Starters,180,Spicy grilled paneer cubes,true,false,\n" +
      "Chicken Mandi,Mandi,399,Delicious mandi,false,true,\"1:399; 2:499; 3:699\"\n" +
      "Butter Naan,Breads,40,Soft buttery flatbread,true,false,\n" +
      "Virgin Mojito,Drinks,90,Refreshing lime and mint cooler,true,false,";
    const encodedUri = "data:text/csv;charset=utf-8," + encodeURIComponent(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "scanmenu_sample_import.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function toggleAvailable(item: MenuItem) {
    if (blockIfLocked()) return;
    if (restaurantId) {
      await ensureDemoMenuSeeded(restaurantId);
      await updateMenuItem(restaurantId, item.id, { isAvailable: !item.isAvailable });
    }
    toast.success(t('generic.success'));
  }

  async function handleDeleteItem(item: MenuItem) {
    if (blockIfLocked()) return;
    if (!confirm(`${t('generic.delete')} "${item.name}"?`)) return;
    if (restaurantId) {
      await ensureDemoMenuSeeded(restaurantId);
      await deleteMenuItem(restaurantId, item.id);
    }
    toast.success(t('menu.itemDeleted'));
  }

  async function handleDeleteCategory(cat: Category) {
    if (blockIfLocked()) return;
    if (!confirm(`${t('generic.delete')} "${cat.name}"?`)) return;
    if (restaurantId) {
      await ensureDemoMenuSeeded(restaurantId);
      await deleteCategory(restaurantId, cat.id);
    }
    toast.success(t('generic.success'));
    if (activeCategory === cat.id) setActiveCategory('all');
  }

  async function handleSyncAiMenu() {
    if (!restaurantId) return;
    setAiSyncing(true);
    try {
      const result = await indexRestaurantMenuForAi(restaurantId);
      if (restaurant) {
        setRestaurant({
          ...restaurant,
          aiIndexMeta: {
            lastIndexedAt: result.indexedAt,
            categoryCount: result.categoryCount,
            chunkCount: result.chunkCount,
            itemCount: result.itemCount,
            model: result.model,
          },
        });
      }
      toast.success(`AI synced: ${result.itemCount} items indexed`);
    } catch (err) {
      toast.error(err instanceof AiApiError ? err.message : 'Failed to sync menu for AI');
    } finally {
      setAiSyncing(false);
    }
  }

  return (
    <div className="bg-[#F8FAFC] dark:bg-premium-bg min-h-screen text-slate-900 dark:text-premium-text transition-colors duration-200">
      <AdminHeader title={t('header.title.menu')} />
      <div className="p-3 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
        {isDemoLocked && (
          <div className="bg-rose-500/10 border border-rose-500/25 rounded-2xl px-4 py-3 flex items-center gap-3 text-sm text-rose-800 dark:text-rose-200">
            <Lock className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span className="font-semibold">
              Menu &amp; categories are locked. Super Admin has turned OFF Modify Access for the demo restaurant.
            </span>
          </div>
        )}
        {/* Categories */}
        <div className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-xl p-5 shadow-sm dark:shadow-premium">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-slate-950 dark:text-premium-text font-semibold">Categories</h3>
            <Button variant="outline" size="sm" disabled={isDemoLocked} onClick={() => { if (blockIfLocked()) return; setCatModal(true); }}>
              <FolderPlus className="w-4 h-4" /> {t('menu.addCategory')}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* All button */}
            <button
              onClick={() => setActiveCategory('all')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-150 ${
                activeCategory === 'all'
                  ? 'bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/30 text-blue-600 dark:text-blue-400 font-bold'
                  : 'bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-600 dark:text-premium-muted hover:text-slate-950 dark:hover:text-premium-text'
              }`}
            >
              All
            </button>

            {/* Draggable categories */}
            {categories.map((cat, index) => {
              const isDragging = draggedIndex === index;
              const isOver = dragOverIndex === index;
              return (
                <button
                  key={cat.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggedIndex !== index && dragOverIndex !== index) {
                      setDragOverIndex(index);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === index) {
                      setDragOverIndex(null);
                    }
                  }}
                  onDrop={(e) => handleDrop(e, index)}
                  onDragEnd={() => {
                    setDraggedIndex(null);
                    setDragOverIndex(null);
                  }}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-150 cursor-grab active:cursor-grabbing ${
                    activeCategory === cat.id
                      ? 'bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/30 text-blue-600 dark:text-blue-400 font-bold'
                      : 'bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-600 dark:text-premium-muted hover:text-slate-950 dark:hover:text-premium-text'
                  } ${isDragging ? 'opacity-40 scale-95 border-dashed border-blue-500' : ''} ${
                    isOver ? 'border-blue-500 bg-blue-500/10 scale-105' : ''
                  }`}
                >
                  <span className="text-slate-400 dark:text-premium-muted mr-0.5 select-none font-bold">⋮⋮</span>
                  {cat.name}
                  <button
                    disabled={isDemoLocked}
                    onClick={e => { e.stopPropagation(); handleDeleteCategory(cat); }}
                    className="ml-0.5 text-slate-400 dark:text-premium-muted hover:text-[#ef4444] disabled:opacity-40 disabled:cursor-not-allowed"
                  >×</button>
                </button>
              );
            })}
          </div>
        </div>

        {/* Menu Items */}
        <div className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-xl p-5 shadow-sm dark:shadow-premium">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-slate-950 dark:text-premium-text font-semibold">{t('dashboard.menuItems')} ({filtered.length})</h3>
            <div className="flex items-center gap-2 flex-wrap">
              {!isDemo && !isPreviewRestaurantId(restaurantId) && (
                <Button variant="outline" size="sm" loading={aiSyncing} onClick={handleSyncAiMenu} className="text-xs">
                  <Sparkles className="w-4 h-4 text-[#3b82f6]" /> <span className="hidden sm:inline">Sync AI</span><span className="sm:hidden">AI</span>
                </Button>
              )}
              <Button variant="outline" size="sm" disabled={isDemoLocked} onClick={() => { if (blockIfLocked()) return; setBulkModal(true); }} className="text-xs">
                <Zap className="w-4 h-4 text-[#3b82f6]" /> <span className="hidden sm:inline">CSV Import</span><span className="sm:hidden">Import</span>
              </Button>
              <Button size="sm" disabled={isDemoLocked} onClick={openAddItem} className="text-xs">
                <Plus className="w-4 h-4" /> <span className="hidden sm:inline">{t('menu.addItem')}</span><span className="sm:hidden">Add</span>
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <UtensilsIcon />
              <p className="text-slate-500 dark:text-premium-muted font-medium mt-3">{t('menu.noItems')}</p>
              <Button className="mt-4" size="sm" disabled={isDemoLocked} onClick={openAddItem}><Plus className="w-4 h-4" /> {t('menu.addItem')}</Button>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map(item => {
                const cat = categories.find(c => c.id === item.categoryId);
                return (
                  <div key={item.id} className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-3 rounded-lg hover:bg-slate-50 dark:hover:bg-premium-hover border-b border-slate-100 dark:border-premium-border/20 last:border-b-0 transition-colors duration-150 group">
                    <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 dark:bg-premium-bg shrink-0">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400 dark:text-premium-muted text-[10px]">No img</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${item.isVeg ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} />
                        <span className="text-slate-900 dark:text-premium-text text-sm font-medium truncate">{item.name}</span>
                      </div>
                      {item.description && (
                        <p className="text-slate-500 dark:text-premium-muted text-xs truncate mt-0.5">{item.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto justify-end pl-14 sm:pl-0 shrink-0">
                      <span className="text-[#3b82f6] text-sm font-semibold tabular-nums mr-auto sm:mr-0">{currency}{item.price}</span>
                      {cat && <span className="text-slate-500 dark:text-premium-muted text-xs bg-slate-100 dark:bg-premium-bg px-2 py-0.5 rounded-full shrink-0 hidden md:inline">{cat.name}</span>}
                      <Toggle checked={item.isAvailable} onChange={() => toggleAvailable(item)} disabled={isDemoLocked} />
                      <button type="button" disabled={isDemoLocked} onClick={() => openEditItem(item)} aria-label={`Edit ${item.name}`} className="p-1.5 rounded-md text-slate-400 dark:text-premium-muted hover:text-premium-primary hover:bg-slate-100 dark:hover:bg-premium-bg disabled:opacity-40 disabled:cursor-not-allowed transition-colors opacity-100">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button type="button" disabled={isDemoLocked} onClick={() => handleDeleteItem(item)} aria-label={`Delete ${item.name}`} className="p-1.5 rounded-md text-slate-400 dark:text-premium-muted hover:text-[#ef4444] hover:bg-slate-100 dark:hover:bg-premium-bg disabled:opacity-40 disabled:cursor-not-allowed transition-colors opacity-100">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add category modal */}
      <Modal open={catModal} onClose={() => setCatModal(false)} title={t('menu.addCategory')}>
        <Input label={t('menu.categoryName')} placeholder="e.g. Main Course" value={catName} onChange={e => setCatName(e.target.value)} />
        <Button fullWidth className="mt-4" loading={saving} onClick={saveCategory}>{t('generic.save')}</Button>
      </Modal>

      {/* Add/Edit item modal */}
      <Modal open={itemModal} onClose={() => setItemModal(false)} title={editItem ? t('generic.edit') : t('menu.addItem')}>
        <div className="space-y-4">
          <Input label={`${t('menu.itemName')} *`} placeholder="Paneer Butter Masala" value={itemForm.name} onChange={e => setItemForm(f => ({ ...f, name: e.target.value }))} />
          <Textarea label={t('menu.description')} placeholder="Creamy tomato-based curry..." value={itemForm.description} onChange={e => setItemForm(f => ({ ...f, description: e.target.value }))} rows={2} />
          <div className="flex items-center justify-between">
            <span className="text-sm text-[#a1a1aa]">Is Combo?</span>
            <Toggle checked={itemForm.isCombo || false} onChange={v => setItemForm(f => ({ ...f, isCombo: v }))} />
          </div>

          {itemForm.isCombo ? (
            <div className="space-y-3 border border-slate-200 dark:border-[#2a2a2a] p-3 rounded-lg bg-slate-50 dark:bg-[#161616]">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-slate-600 dark:text-[#a1a1aa]">Combo Pricing (Persons & Prices)</label>
                <Button 
                  type="button" 
                  size="sm" 
                  variant="outline" 
                  onClick={() => {
                    const current = itemForm.comboPrices || [];
                    const nextPersons = current.length > 0 ? Math.max(...current.map(c => c.persons)) + 1 : 1;
                    setItemForm(f => ({
                      ...f,
                      comboPrices: [...current, { persons: nextPersons, price: 0 }]
                    }));
                  }}
                >
                  + Add Option
                </Button>
              </div>
              <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                {(itemForm.comboPrices || []).map((cp, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2">
                    <div className="flex-1 flex items-center gap-1.5">
                      <input
                        type="number"
                        placeholder="Persons"
                        className="w-16 bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] rounded-lg text-slate-900 dark:text-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#3b82f6]"
                        value={cp.persons || ''}
                        onChange={e => {
                          const val = parseInt(e.target.value) || 0;
                          const updated = [...(itemForm.comboPrices || [])];
                          updated[idx] = { ...updated[idx], persons: val };
                          setItemForm(f => ({ ...f, comboPrices: updated }));
                        }}
                      />
                      <span className="text-xs text-[#a1a1aa]">Person(s)</span>
                    </div>
                    <div className="flex-1 flex items-center gap-1.5">
                      <span className="text-xs text-[#a1a1aa]">{currency}</span>
                      <input
                        type="number"
                        placeholder="Price"
                        className="w-24 bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] rounded-lg text-slate-900 dark:text-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#3b82f6]"
                        value={cp.price || ''}
                        onChange={e => {
                          const val = parseFloat(e.target.value) || 0;
                          const updated = [...(itemForm.comboPrices || [])];
                          updated[idx] = { ...updated[idx], price: val };
                          setItemForm(f => ({ ...f, comboPrices: updated }));
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = (itemForm.comboPrices || []).filter((_, i) => i !== idx);
                        setItemForm(f => ({ ...f, comboPrices: updated }));
                      }}
                      className="text-[#ef4444] hover:text-red-400 text-xs p-1"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <Input label={`${t('menu.price')} *`} type="number" placeholder="180" value={itemForm.price} onChange={e => setItemForm(f => ({ ...f, price: e.target.value }))} prefix={currency} />
          )}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-600 dark:text-[#a1a1aa]">Category</label>
            <select
              className="w-full bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] rounded-lg text-slate-900 dark:text-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
              value={itemForm.categoryId}
              onChange={e => setItemForm(f => ({ ...f, categoryId: e.target.value }))}
            >
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-[#a1a1aa]">{t('menu.isVeg')}</span>
            <Toggle checked={itemForm.isVeg} onChange={v => setItemForm(f => ({ ...f, isVeg: v }))} />
          </div>
          <div>
            <label className="text-sm font-medium text-[#a1a1aa] block mb-1.5">{t('menu.imageUrl')}</label>
            {itemForm.imageUrl && (
              <img src={itemForm.imageUrl} className="w-20 h-20 rounded-lg object-cover mb-2" alt="preview" />
            )}
            {uploadPct !== null ? (
              <div className="flex items-center gap-2 text-sm text-[#a1a1aa]">
                <Loader2 className="w-4 h-4 animate-spin" /> Uploading {uploadPct}%
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="text-sm text-[#3b82f6] hover:underline"
              >
                {itemForm.imageUrl ? 'Change photo' : 'Upload photo'}
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); }} />
          </div>
          <Button fullWidth loading={saving} onClick={saveItem}>{editItem ? t('generic.edit') : t('generic.add')}</Button>
        </div>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal open={bulkModal} onClose={() => setBulkModal(false)} title="⚡ CSV Import">
        <div className="space-y-4">
          <div className="text-xs text-[#a1a1aa] leading-relaxed">
            Import menu items in bulk using a simple spreadsheet. Make sure your CSV contains columns in this exact sequence:
            <br />
            <code className="text-slate-900 dark:text-white block mt-1.5 bg-slate-100 dark:bg-[#1a1a1a] p-2 rounded border border-slate-200 dark:border-[#2a2a2a]">
              Name, Category, Price, Description, IsVeg (true/false), IsCombo (true/false), ComboPrices (e.g. "1:399; 2:499; 3:699")
            </code>
          </div>

          <div 
            onClick={() => document.getElementById('csv-file-input')?.click()}
            className="border border-dashed border-slate-300 dark:border-[#2a2a2a] rounded-xl bg-slate-50 dark:bg-[#161616] p-8 text-center cursor-pointer hover:border-[#3b82f6]/50 hover:bg-slate-100 dark:hover:bg-[#1a1a1a] transition-all flex flex-col items-center justify-center gap-2 group"
          >
            <FileSpreadsheet className="w-10 h-10 text-slate-400 dark:text-[#a1a1aa] group-hover:text-[#3b82f6] transition-colors" />
            <span className="text-xs font-semibold text-slate-900 dark:text-white mt-1">Select / Drop Menu CSV file</span>
            <span className="text-[10px] text-[#52525b]">Supports .csv files</span>
            <input
              id="csv-file-input"
              type="file"
              accept=".csv"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) handleCsvImport(file);
              }}
            />
          </div>

          <Button
            variant="outline"
            fullWidth
            onClick={downloadSampleCsv}
            className="flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" /> Download Sample CSV Template
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function UtensilsIcon() {
  return (
    <svg className="w-16 h-16 text-slate-200 dark:text-[#2a2a2a] mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
    </svg>
  );
}

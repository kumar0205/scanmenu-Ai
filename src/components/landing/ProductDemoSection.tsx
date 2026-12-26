import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Smartphone,
  LayoutGrid,
  ShoppingBag,
  MessageSquare,
  LayoutDashboard,
  Search,
  Leaf,
  Flame,
  Plus,
  ExternalLink,
  ClipboardList,
  Grid3X3,
  UtensilsCrossed,
  Star,
  TrendingUp,
  Lock,
} from 'lucide-react';
import { ScanMenuLogo } from '../ui/ScanMenuLogo';
import {
  LANDING_PHOTOS,
  LIVE_MENU_PATH,
  LIVE_DASHBOARD_PATH,
  SAMPLE_MENU_DISHES,
  AI_LOGO_PATH,
} from './landingData';
import { EASE_OUT_EXPO, Reveal } from './motionPrimitives';

type DemoTabId = 'menu' | 'categories' | 'cart' | 'ai' | 'dashboard';
type DietFilter = 'all' | 'veg' | 'nonveg';

const DEMO_TABS: ReadonlyArray<{
  id: DemoTabId;
  label: string;
  icon: typeof Smartphone;
  routeUrl: string;
  livePath: string;
}> = [
  {
    id: 'menu',
    label: 'Customer Menu',
    icon: Smartphone,
    routeUrl: 'scanmenu.store/spice-restaurant?table=1',
    livePath: LIVE_MENU_PATH,
  },
  {
    id: 'categories',
    label: 'Categories & Items',
    icon: LayoutGrid,
    routeUrl: 'scanmenu.store/spice-restaurant#menu',
    livePath: LIVE_MENU_PATH,
  },
  {
    id: 'cart',
    label: 'Cart & Ordering',
    icon: ShoppingBag,
    routeUrl: 'scanmenu.store/spice-restaurant/cart',
    livePath: LIVE_MENU_PATH,
  },
  {
    id: 'ai',
    label: 'AI Chatbot',
    icon: MessageSquare,
    routeUrl: 'scanmenu.store/spice-restaurant?assistant=open',
    livePath: LIVE_MENU_PATH,
  },
  {
    id: 'dashboard',
    label: 'Owner Dashboard',
    icon: LayoutDashboard,
    routeUrl: 'scanmenu.store/admin/dashboard',
    livePath: LIVE_DASHBOARD_PATH,
  },
];

const DEMO_CATEGORIES = [
  {
    name: 'Starters',
    items: [
      {
        name: 'Paneer Tikka',
        price: '₹240',
        isVeg: true,
        desc: 'Char-grilled cottage cheese cubes marinated in hung curd and aromatic spices.',
        image: LANDING_PHOTOS.paneerTikka,
      },
      {
        name: 'Chicken 65',
        price: '₹280',
        isVeg: false,
        desc: 'Crispy spiced chicken bites tossed with curry leaves, garlic, and red chilies.',
        image: LANDING_PHOTOS.chicken65,
      },
    ],
  },
  {
    name: 'Main Course',
    items: [
      {
        name: 'Butter Chicken',
        price: '₹340',
        isVeg: false,
        desc: 'Tandoor-roasted chicken simmered in velvety tomato and fenugreek butter gravy.',
        image: LANDING_PHOTOS.butterChicken,
      },
      {
        name: 'Paneer Butter Masala',
        price: '₹270',
        isVeg: true,
        desc: 'Soft paneer cubes simmered in rich cashew-tomato makhani sauce.',
        image: LANDING_PHOTOS.paneerButterMasala,
      },
    ],
  },
  {
    name: 'Biryani & Rice',
    items: [
      {
        name: 'Hyderabadi Chicken Dum Biryani',
        price: '₹320',
        isVeg: false,
        desc: 'Slow-cooked saffron basmati rice layered with marinated spiced chicken and caramelized onions.',
        image: LANDING_PHOTOS.chickenBiryani,
        combos: [
          { label: '1 Pax', price: '₹320' },
          { label: '2 Pax', price: '₹580' },
          { label: '4 Pax', price: '₹1,090' },
        ],
      },
      {
        name: 'Veg Dum Biryani',
        price: '₹250',
        isVeg: true,
        desc: 'Fragrant basmati rice cooked with garden vegetables, mint, and whole garam masala.',
        image: '/demo-menu/veg-dum-biryani.jpg',
      },
    ],
  },
  {
    name: 'Indian Breads',
    items: [
      {
        name: 'Garlic Butter Naan',
        price: '₹65',
        isVeg: true,
        desc: 'Clay-oven flatbread topped with fresh roasted garlic and coriander butter.',
        image: '/demo-menu/garlic-butter-naan.jpg',
      },
    ],
  },
  {
    name: 'Desserts',
    items: [
      {
        name: 'Gulab Jamun (2 Pcs)',
        price: '₹90',
        isVeg: true,
        desc: 'Warm khoya dumplings soaked in cardamom saffron syrup.',
        image: '/demo-menu/gulab-jamun.jpg',
      },
    ],
  },
];

export function ProductDemoSection() {
  const [activeTab, setActiveTab] = useState<DemoTabId>('menu');
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [activeCategory, setActiveCategory] = useState('Biryani & Rice');

  const currentTabMeta = DEMO_TABS.find((t) => t.id === activeTab) ?? DEMO_TABS[0];
  const filteredDishes = SAMPLE_MENU_DISHES.slice(0, 4).filter((dish) => {
    if (dietFilter === 'veg') return dish.isVeg;
    if (dietFilter === 'nonveg') return !dish.isVeg;
    return true;
  });
  const selectedCategoryData =
    DEMO_CATEGORIES.find((c) => c.name === activeCategory) ?? DEMO_CATEGORIES[2];

  return (
    <section id="demo" className="scroll-mt-20 border-t border-[#E5E0D8] bg-[#FAFAF8]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
              Visual Product Tour
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.08] text-[#161513]">
              See the real ScanMenu interface across both sides of the table.
            </h2>
            <p className="text-[15.5px] leading-relaxed text-[#57524B]">
              Rendered directly from the built-in Spice Restaurant preview dataset that powers ScanMenu’s live interactive demo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to={LIVE_MENU_PATH}
              className="sm-btn-primary inline-flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FAFAF8] text-sm font-bold px-6 py-3 rounded-xl shadow-[0_10px_24px_-10px_rgba(124,58,237,0.42)]"
            >
              <span>Experience ScanMenu</span>
              <ArrowRight className="w-4 h-4 sm-arrow" />
            </Link>
            <Link
              to={LIVE_DASHBOARD_PATH}
              className="sm-btn-secondary inline-flex items-center gap-2 bg-[#FFFFFF] hover:bg-[#F3EFE8] text-[#161513] border border-[#D8D2C6] hover:border-[#BDB6A8] text-sm font-bold px-5 py-3 rounded-xl"
            >
              <span>Open Owner Demo</span>
              <ExternalLink className="w-3.5 h-3.5 sm-arrow-ne" />
            </Link>
          </div>
        </Reveal>

        {/* Sliding layoutId Tab Strip */}
        <div
          role="tablist"
          aria-label="ScanMenu product views"
          className="flex gap-2 overflow-x-auto pb-2 mb-5"
        >
          {DEMO_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13.5px] font-bold border transition-colors active:scale-[0.98] ${
                  active
                    ? 'border-[#161513] text-[#FAFAF8]'
                    : 'bg-[#FFFFFF] border-[#E0D9CE] text-[#4C4740] hover:bg-[#F3EFE8] hover:border-[#CBC2B4]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sm-demo-active-tab"
                    transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
                    className="absolute inset-0 rounded-[11px] bg-[#161513]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 w-4 h-4" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Framed Product Window Chrome + Preview Stage */}
        <Reveal
          delay={0.05}
          className="rounded-3xl border border-[#D8D1C5] bg-[#EFECE5] overflow-hidden shadow-[0_24px_60px_-30px_rgba(22,21,19,0.24)]"
        >
          {/* Minimal Browser / App Chrome Bar */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#E7E3D9] border-b border-[#D8D1C5]">
            <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D1CBC0]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#D1CBC0]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#D1CBC0]" />
            </div>
            <div className="flex-1 max-w-md flex items-center justify-center gap-1.5 rounded-lg bg-[#FAF8F4] border border-[#DBD5C9] px-3 py-1 text-[11.5px] font-medium text-[#57524B] truncate">
              <Lock className="w-3 h-3 text-[#7C3AED] shrink-0" />
              <span className="truncate">{currentTabMeta.routeUrl}</span>
            </div>
            <Link
              to={currentTabMeta.livePath}
              className="group hidden sm:inline-flex items-center gap-1 text-[11.5px] font-bold text-[#403C36] hover:text-[#7C3AED] transition-colors shrink-0"
            >
              <span>Open live</span>
              <ExternalLink className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          <div className="p-4 sm:p-6 lg:p-8 min-h-[450px] flex flex-col justify-center">
            <AnimatePresence mode="wait">
              {activeTab === 'menu' && (
                <motion.div
                  key="demo-menu"
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.99 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                  className="rounded-2xl bg-[#F8F7F4] border border-[#E2DCD2] overflow-hidden shadow-sm"
                >
                  <div className="relative h-44 sm:h-52 overflow-hidden group">
                    <img
                      src={LANDING_PHOTOS.diningRoom}
                      alt="Spice Restaurant dining room cover banner"
                      loading="lazy"
                      className="w-full h-full object-cover sm-photo-zoom"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#161513]/85 via-[#161513]/30 to-transparent" />
                    <div className="absolute bottom-4 left-5 right-5 text-[#FAFAF8] flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="font-heading text-2xl sm:text-3xl font-bold">
                          Spice Restaurant
                        </p>
                        <p className="text-xs sm:text-sm text-[#DEDAD2]">
                          42 Spice Garden Road, Banjara Hills, Hyderabad
                        </p>
                      </div>
                      <span className="rounded-full bg-[#FAFAF8] text-[#161513] text-xs font-bold px-3 py-1">
                        Dine-In · Table 01
                      </span>
                    </div>
                  </div>
                  <div className="p-4 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="flex-1 flex items-center gap-2 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] px-3.5 py-2.5 text-sm text-[#7A746A]">
                        <Search className="w-4 h-4 shrink-0" />
                        <span>Search dishes...</span>
                      </div>
                      <div className="flex items-center gap-2 overflow-x-auto">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'veg', label: 'Veg', icon: Leaf, iconClass: 'text-green-600' },
                            { id: 'nonveg', label: 'Non-Veg', icon: Flame, iconClass: 'text-red-600' },
                          ] as const
                        ).map((filter) => {
                          const isSelected = dietFilter === filter.id;
                          return (
                            <button
                              key={filter.id}
                              type="button"
                              onClick={() => setDietFilter(filter.id)}
                              className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1 border transition-all duration-200 active:scale-95 ${
                                isSelected
                                  ? 'bg-[#161513] border-[#161513] text-[#FAFAF8]'
                                  : 'bg-[#FFFFFF] border-[#E5E0D8] text-[#403C36] hover:border-[#BDB6A8]'
                              }`}
                            >
                              {'icon' in filter && (
                                <filter.icon
                                  className={`w-3 h-3 ${isSelected ? 'text-[#C4B5FD]' : filter.iconClass}`}
                                />
                              )}
                              {filter.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredDishes.map((dish) => (
                        <motion.div
                          key={dish.id}
                          layout
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                          className="group rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] hover:border-[#C4B5FD] p-3.5 flex gap-3.5 items-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                        >
                          {dish.imageUrl && (
                            <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
                              <img
                                src={dish.imageUrl}
                                alt={dish.name}
                                loading="lazy"
                                className="w-full h-full object-cover sm-photo-zoom"
                              />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-3 h-3 rounded-[2px] border flex items-center justify-center shrink-0 ${
                                  dish.isVeg ? 'border-green-600' : 'border-red-600'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    dish.isVeg ? 'bg-green-600' : 'bg-red-600'
                                  }`}
                                />
                              </span>
                              <p className="font-bold text-sm text-[#161513] truncate">{dish.name}</p>
                            </div>
                            <p className="text-xs text-[#6B655D] mt-1 line-clamp-2">
                              {dish.description}
                            </p>
                            <div className="flex items-center justify-between mt-2">
                              <span className="text-sm font-extrabold text-[#161513] tabular-nums">
                                ₹{dish.price}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-lg bg-[#EDE9FE] border border-[#C4B5FD] px-2.5 py-1 text-xs font-bold text-[#5B21B6] group-hover:bg-[#7C3AED] group-hover:text-white group-hover:border-[#7C3AED] transition-colors">
                                <Plus className="w-3 h-3" /> Add
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'categories' && (
                <motion.div
                  key="demo-categories"
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.99 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                  className="rounded-2xl bg-[#FFFFFF] border border-[#E2DCD2] p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 shadow-sm"
                >
                  <aside className="md:col-span-4 lg:col-span-3 space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#6B655D] px-3 pb-1">
                      Categories
                    </p>
                    {DEMO_CATEGORIES.map((cat) => {
                      const isActive = cat.name === activeCategory;
                      return (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => setActiveCategory(cat.name)}
                          className={`relative w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors ${
                            isActive
                              ? 'text-[#FAFAF8]'
                              : 'bg-[#F7F5F0] text-[#4C4740] hover:bg-[#ECE7DD]'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="sm-demo-cat-active"
                              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                              className="absolute inset-0 rounded-xl bg-[#161513]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="relative z-10">{cat.name}</span>
                          <span className="relative z-10 text-xs opacity-75 tabular-nums">
                            {cat.items.length}
                          </span>
                        </button>
                      );
                    })}
                  </aside>
                  <div className="md:col-span-8 lg:col-span-9 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
                      <h3 className="font-heading text-xl font-bold text-[#161513]">
                        {selectedCategoryData.name}
                      </h3>
                      <span className="text-xs font-semibold text-[#6B655D]">
                        {selectedCategoryData.name === 'Biryani & Rice'
                          ? 'Combo pricing supported'
                          : `${selectedCategoryData.items.length} sample ${selectedCategoryData.items.length === 1 ? 'dish' : 'dishes'}`}
                      </span>
                    </div>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={selectedCategoryData.name}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                        className="space-y-3"
                      >
                        {selectedCategoryData.items.map((dish) => (
                          <div
                            key={dish.name}
                            className="group rounded-2xl border border-[#E5E0D8] hover:border-[#C4B5FD] p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center transition-colors"
                          >
                            {'image' in dish && dish.image && (
                              <div className="w-full sm:w-24 h-24 rounded-xl overflow-hidden shrink-0">
                                <img
                                  src={dish.image}
                                  alt={dish.name}
                                  loading="lazy"
                                  className="w-full h-full object-cover sm-photo-zoom"
                                />
                              </div>
                            )}
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-3 h-3 rounded-[2px] border flex items-center justify-center shrink-0 ${
                                      dish.isVeg ? 'border-green-600' : 'border-red-600'
                                    }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        dish.isVeg ? 'bg-green-600' : 'bg-red-600'
                                      }`}
                                    />
                                  </span>
                                  <p className="font-bold text-base text-[#161513] truncate">
                                    {dish.name}
                                  </p>
                                </div>
                                <span className="font-extrabold text-sm text-[#161513] tabular-nums shrink-0">
                                  {dish.price}
                                </span>
                              </div>
                              <p className="text-xs text-[#57524B] leading-relaxed">{dish.desc}</p>
                              {'combos' in dish && dish.combos && (
                                <div className="flex flex-wrap gap-2 pt-1.5">
                                  {dish.combos.map((tier) => (
                                    <span
                                      key={tier.label}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0D9CE] bg-[#FAFAF8] px-3 py-1.5 text-xs font-bold text-[#161513] tabular-nums"
                                    >
                                      {tier.label} <span className="text-[#7C3AED]">{tier.price}</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}

              {activeTab === 'cart' && (
                <motion.div
                  key="demo-cart"
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.99 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-5"
                >
                  <div className="lg:col-span-7 rounded-2xl bg-[#FFFFFF] border border-[#E2DCD2] p-5 sm:p-6 space-y-4 shadow-sm">
                    <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
                      <h3 className="font-heading text-lg font-bold text-[#161513]">
                        Your Order · Table 01
                      </h3>
                      <span className="text-xs font-bold text-[#5B21B6] bg-[#EDE9FE] px-2.5 py-1 rounded-full">
                        Dine-In
                      </span>
                    </div>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#161513]">Paneer Butter Masala × 1</span>
                        <span className="font-bold tabular-nums">₹270</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#161513]">Garlic Butter Naan × 2</span>
                        <span className="font-bold tabular-nums">₹130</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#161513]">Gulab Jamun (2 Pcs) × 1</span>
                        <span className="font-bold tabular-nums">₹90</span>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-3 text-xs text-[#57524B]">
                      Special note: “Less oil” · Pack as takeaway/parcel option available
                    </div>
                    <div className="space-y-1.5 pt-2 border-t border-[#EFECE6] text-xs text-[#57524B]">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span className="tabular-nums">₹490.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Taxes (CGST 2.5% + SGST 2.5%)</span>
                        <span className="tabular-nums">₹24.50</span>
                      </div>
                      <div className="flex justify-between text-base font-extrabold text-[#161513] pt-1">
                        <span>Total</span>
                        <span className="tabular-nums">₹514.50</span>
                      </div>
                    </div>
                  </div>
                  <div className="lg:col-span-5 rounded-2xl bg-[#FFFFFF] border border-[#E2DCD2] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-sm">
                    <div className="space-y-3">
                      <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#7C3AED]">
                        Active Table Session
                      </span>
                      <h3 className="font-heading text-xl font-bold text-[#161513]">
                        Order History & Extra Items
                      </h3>
                      <p className="text-sm text-[#57524B] leading-relaxed">
                        After sending the initial order, guests can check live status updates inside the History tab and tap <strong>+ Add Extra Items</strong> to append more dishes to the active order.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] p-4 space-y-2">
                      <p className="text-xs font-bold text-[#5B21B6]">Payment Flow</p>
                      <p className="text-xs text-[#4C4363] leading-relaxed">
                        Dine-in orders settle directly with the restaurant. Delivery checkout displays itemized fees and supports Cash on Delivery (cash or UPI at handover).
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'ai' && (
                <motion.div
                  key="demo-ai"
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.99 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                  className="max-w-2xl w-full mx-auto rounded-2xl bg-[#FFFFFF] border border-[#E2DCD2] overflow-hidden shadow-sm"
                >
                  <div className="bg-[#1C1917] text-[#FAFAF8] px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-xl bg-[#2E2A26] text-[#C4B5FD] flex items-center justify-center">
                        <svg viewBox="0 0 100 100" className="w-5 h-5" aria-hidden="true">
                          <path fill="currentColor" d={AI_LOGO_PATH} />
                        </svg>
                      </span>
                      <div>
                        <p className="text-sm font-bold">AI Menu Assistant</p>
                        <p className="text-[11px] text-[#A8A29E]">
                          Grounded in live Spice Restaurant catalog
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="sm-pulse-ring absolute inset-0 rounded-full bg-[#34D399] text-[#34D399]" />
                        <span className="relative h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                      </span>
                      Online
                    </span>
                  </div>
                  <div className="p-5 sm:p-7 space-y-4 bg-[#FAFAF8]">
                    <div className="flex justify-end">
                      <div className="rounded-2xl rounded-br-sm bg-[#1C1917] text-[#FAFAF8] px-4 py-2.5 text-sm font-medium">
                        What are your veg main courses?
                      </div>
                    </div>
                    <div className="flex justify-start">
                      <div className="rounded-2xl rounded-bl-sm bg-[#FFFFFF] border border-[#E5E0D8] px-4 py-3 text-sm text-[#3E3932] space-y-1.5 max-w-[90%] shadow-sm">
                        <p>Here are our available vegetarian Main Course dishes:</p>
                        <p>• <strong>Paneer Butter Masala</strong> (Veg) · ₹270</p>
                        <p>• <strong>Dal Tadka</strong> (Veg) · ₹210</p>
                      </div>
                    </div>
                    <p className="text-xs text-[#6B655D] text-center pt-2 border-t border-[#ECE7DD]">
                      Opens as a floating sheet directly on top of the customer menu page.
                    </p>
                  </div>
                </motion.div>
              )}

              {activeTab === 'dashboard' && (
                <motion.div
                  key="demo-dashboard"
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.99 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                  className="rounded-2xl bg-[#0B0F19] border border-[#273449] text-[#F8FAFC] overflow-hidden shadow-xl grid grid-cols-1 md:grid-cols-12"
                >
                  {/* Mirroring real AdminSidebar.tsx */}
                  <aside className="md:col-span-3 bg-[#111827] border-b md:border-b-0 md:border-r border-[#1E293B] p-4 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <ScanMenuLogo className="w-7 h-7 rounded-lg" />
                      <span className="font-bold text-sm text-[#F8FAFC]">ScanMenu</span>
                      <span className="ml-auto text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-[#A78BFA]/15 text-[#C4B5FD] border border-[#A78BFA]/30">
                        DEMO
                      </span>
                    </div>
                    <div className="flex md:flex-col gap-1 overflow-x-auto">
                      {[
                        { label: 'Dashboard', icon: LayoutDashboard, active: true },
                        { label: 'Orders', icon: ClipboardList, active: false },
                        { label: 'Menu', icon: UtensilsCrossed, active: false },
                        { label: 'Tables', icon: Grid3X3, active: false },
                        { label: 'Ratings', icon: Star, active: false },
                        { label: 'Analytics', icon: TrendingUp, active: false },
                      ].map((nav) => {
                        const Icon = nav.icon;
                        return (
                          <div
                            key={nav.label}
                            className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                              nav.active
                                ? 'bg-[#3B82F6]/15 text-[#60A5FA]'
                                : 'text-[#94A3B8]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{nav.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </aside>

                  {/* Mirroring real Dashboard.tsx */}
                  <div className="md:col-span-9 p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-4">
                      <div>
                        <p className="text-lg font-bold text-[#F8FAFC]">Spice Restaurant</p>
                        <p className="text-xs text-[#94A3B8]">
                          Centralized live table status and incoming orders
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] bg-[#1E293B] border border-[#334155] px-3 py-1.5 rounded-lg">
                        <span className="relative flex h-2 w-2">
                          <span className="sm-pulse-ring absolute inset-0 rounded-full bg-[#34D399] text-[#34D399]" />
                          <span className="relative h-2 w-2 rounded-full bg-[#34D399]" />
                        </span>
                        Preview Data
                      </span>
                    </div>

                    {/* Table Grid */}
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8] mb-2.5">
                        Tables Status
                      </p>
                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                        {[
                          { num: '1', occupied: false },
                          { num: '2', occupied: true },
                          { num: '3', occupied: false },
                          { num: '4', occupied: true },
                          { num: '5', occupied: false },
                          { num: '6', occupied: false },
                          { num: 'VIP', occupied: false },
                        ].map((t) => (
                          <div
                            key={t.num}
                            className={`rounded-xl border py-3 text-center text-xs font-bold transition-all duration-200 hover:-translate-y-0.5 ${
                              t.occupied
                                ? 'border-[#A78BFA] bg-[#A78BFA]/10 text-[#C4B5FD]'
                                : 'border-[#334155] bg-[#1E293B] text-[#CBD5E1] hover:border-[#475569]'
                            }`}
                          >
                            T{t.num}
                            <span className="block text-[9.5px] font-medium opacity-80 mt-0.5">
                              {t.occupied ? 'Occupied' : 'Available'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Recent Orders */}
                    <div className="rounded-xl bg-[#111827] border border-[#1E293B] p-4 space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                        Sample Orders
                      </p>
                      {[
                        { id: '#01', guest: 'Ananya', table: 'Table 1', total: '₹514.50', status: 'Completed' },
                        { id: '#02', guest: 'Guest', table: 'Table 2', total: '₹620.00', status: 'Preparing' },
                        { id: '#03', guest: 'Guest', table: 'Table 4', total: '₹340.00', status: 'Pending' },
                      ].map((order) => (
                        <div
                          key={order.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs py-2 border-t border-[#1E293B] first:border-t-0"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-[#F8FAFC]">{order.id}</span>
                            <span className="text-[#CBD5E1]">
                              {order.guest} · {order.table}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-[#F8FAFC] tabular-nums">
                              {order.total}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#1E293B] border border-[#334155] text-[10.5px] font-semibold text-[#93C5FD]">
                              {order.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Reveal>

        <p className="text-xs text-[#6B655D] mt-4 text-center">
          Sample preview data shown from the built-in Spice Restaurant demo. Click “Experience ScanMenu” above to interact with the live application.
        </p>
      </div>
    </section>
  );
}


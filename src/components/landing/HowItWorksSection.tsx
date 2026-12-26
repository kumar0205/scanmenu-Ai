import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  QrCode,
  Search,
  ShoppingBag,
  CheckCircle2,
  Leaf,
  Flame,
  Plus,
  Clock,
} from 'lucide-react';
import { generateQRDataURL } from '../../utils/qr';
import { LANDING_PHOTOS, LIVE_MENU_PATH } from './landingData';
import { EASE_OUT_EXPO, EASE_OUT_QUINT, Reveal } from './motionPrimitives';

const STEPS = [
  {
    number: '01',
    title: 'Scan',
    shortDesc: 'Customer scans the restaurant’s QR code.',
    detail:
      'Every table gets its own printed QR code generated directly from the owner dashboard. Guests point their smartphone camera and open the menu in their browser with zero app downloads.',
    icon: QrCode,
  },
  {
    number: '02',
    title: 'Explore',
    shortDesc: 'Customer browses the digital menu and food categories.',
    detail:
      'Dishes are organized into clean categories with search, Veg and Non-Veg filters, popular picks, price sorting, and combo sizing. Guests browse at their own pace without waiting for a printed booklet.',
    icon: Search,
  },
  {
    number: '03',
    title: 'Order',
    shortDesc: 'Customer selects items, adds them to the cart and places an order.',
    detail:
      'Guests adjust quantities, add cooking notes or mark items for takeaway, and submit directly from their phone. Want another dish later? They can use Add Extra Items right from the same dining session.',
    icon: ShoppingBag,
  },
  {
    number: '04',
    title: 'Enjoy',
    shortDesc: 'The restaurant receives the order through its management interface.',
    detail:
      'Incoming orders arrive inside the ScanMenu owner and waiter order screen with table numbers, quantities, and notes. Staff move each order cleanly through accepted, preparing, ready, and served states.',
    icon: CheckCircle2,
  },
] as const;

export function HowItWorksSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    const targetUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${LIVE_MENU_PATH}`
        : `https://scanmenu-xi.vercel.app${LIVE_MENU_PATH}`;
    generateQRDataURL(targetUrl)
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, []);

  const currentStep = STEPS[activeIndex];

  return (
    <section id="how-it-works" className="scroll-mt-20 border-t border-[#E5E0D8] bg-[#FAFAF8]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
              How ScanMenu Works
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.08] text-[#161513]">
              From table QR to kitchen dashboard in four simple steps.
            </h2>
          </div>
          <p className="text-[14.5px] text-[#57524B] max-w-sm">
            Select any step below to see what the customer or restaurant team sees at that exact moment.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Interactive Step Selector */}
          <div className="lg:col-span-6 space-y-2.5">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isActive = idx === activeIndex;
              return (
                <motion.button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.44, delay: idx * 0.055, ease: EASE_OUT_QUINT }}
                  whileTap={{ scale: 0.99 }}
                  className={`relative w-full text-left rounded-2xl p-5 sm:p-6 transition-all duration-250 border overflow-hidden ${
                    isActive
                      ? 'bg-[#FFFFFF] border-[#161513] shadow-[0_16px_36px_-20px_rgba(22,21,19,0.24)]'
                      : 'bg-transparent border-[#E5E0D8] hover:bg-[#F3EFE8]/85 hover:border-[#CFC7B8]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sm-how-step-highlight"
                      transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
                      className="absolute inset-0 rounded-2xl bg-[#FFFFFF] -z-0"
                      aria-hidden="true"
                    />
                  )}
                  <div className="relative z-10 flex items-start gap-4">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-all duration-250 ${
                        isActive
                          ? 'bg-[#7C3AED] text-[#FAFAF8] shadow-[0_8px_18px_-6px_rgba(124,58,237,0.45)]'
                          : 'bg-[#EFECE5] text-[#57524B]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2.5">
                        <span
                          className={`font-heading text-xs font-extrabold tracking-widest tabular-nums transition-colors ${
                            isActive ? 'text-[#7C3AED]' : 'text-[#8B857B]'
                          }`}
                        >
                          {step.number}
                        </span>
                        <h3 className="font-heading text-xl font-bold text-[#161513]">
                          {step.title}
                        </h3>
                      </div>
                      <p className="text-[14.5px] font-semibold text-[#403C36] mt-1">
                        {step.shortDesc}
                      </p>
                      {/* Smooth grid-template-rows reveal (no layout height animation) */}
                      <div className="sm-accordion" data-open={isActive ? 'true' : 'false'}>
                        <div className="sm-accordion-inner">
                          <p className="text-[14px] leading-relaxed text-[#57524B] pt-2.5">
                            {step.detail}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Step UI Preview Canvas */}
          <Reveal delay={0.08} className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="rounded-3xl border border-[#DDD7CB] bg-[#F2EFE8] p-6 sm:p-8 min-h-[420px] flex flex-col justify-between shadow-[0_18px_44px_-28px_rgba(22,21,19,0.2)]">
              <div className="flex items-center justify-between border-b border-[#DED8CC] pb-4 mb-6">
                <div className="flex items-center gap-2.5">
                  <span className="font-heading text-sm font-extrabold text-[#7C3AED] tabular-nums">
                    STEP {currentStep.number}
                  </span>
                  <span className="text-[#BDB6A8]">/</span>
                  <span className="font-heading text-sm font-bold text-[#161513]">
                    {currentStep.title}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-[#6B655D]">
                  {activeIndex === 3 ? 'Owner Dashboard View' : 'Customer Phone View'}
                </span>
              </div>

              <AnimatePresence mode="wait">
                {activeIndex === 0 && (
                  <motion.div
                    key="step-01"
                    initial={{ opacity: 0, y: 14, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.985 }}
                    transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                    className="flex flex-col sm:flex-row items-center gap-6 justify-center my-auto"
                  >
                    <div className="w-[210px] rounded-2xl bg-[#FFFFFF] border border-[#DDD7CB] p-5 text-center shadow-sm hover:-translate-y-0.5 transition-transform duration-300">
                      <p className="font-heading text-base font-bold text-[#161513]">
                        Spice Restaurant
                      </p>
                      <p className="text-[11px] font-bold uppercase tracking-widest text-[#7C3AED] mt-0.5">
                        Table 01
                      </p>
                      <div className="relative my-3.5 aspect-square rounded-xl bg-[#FAFAF8] border border-[#ECE7DE] p-2.5 flex items-center justify-center overflow-hidden">
                        {qrUrl ? (
                          <img
                            src={qrUrl}
                            alt="Table 01 printable QR code"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-full h-full bg-[#EFECE6] rounded animate-pulse" />
                        )}
                        <span className="sm-qr-scan-track" aria-hidden="true">
                          <span className="sm-qr-scanline" />
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-[#57524B]">
                        Scan with phone camera to view menu & order
                      </p>
                    </div>
                    <div className="space-y-3 max-w-[210px] text-left">
                      <div className="rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] p-3.5 hover:border-[#C4B5FD] transition-colors">
                        <p className="text-xs font-bold text-[#161513]">Unique table link</p>
                        <p className="text-[11.5px] text-[#6B655D] mt-1 break-all">
                          /spice-restaurant?table=1
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] p-3.5 hover:border-[#C4B5FD] transition-colors">
                        <p className="text-xs font-bold text-[#161513]">Printable QR cards</p>
                        <p className="text-[11.5px] text-[#6B655D] mt-1">
                          Download or print directly from the Tables screen. Regenerate a table token anytime.
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeIndex === 1 && (
                  <motion.div
                    key="step-02"
                    initial={{ opacity: 0, y: 14, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.985 }}
                    transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                    className="rounded-2xl bg-[#FFFFFF] border border-[#DDD7CB] p-4 sm:p-5 space-y-3.5 my-auto shadow-sm"
                  >
                    <div className="flex items-center gap-2 rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs text-[#6B655D]">
                      <Search className="w-3.5 h-3.5" />
                      <span>Search biryani, paneer, naan...</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="px-3 py-1 rounded-full bg-[#1A1814] text-[#FAFAF8] text-[11px] font-bold">
                        All Categories
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#FAFAF8] border border-[#E5E0D8] text-[#403C36] text-[11px] font-bold inline-flex items-center gap-1">
                        <Leaf className="w-3 h-3 text-green-600" /> Veg
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#FAFAF8] border border-[#E5E0D8] text-[#403C36] text-[11px] font-bold inline-flex items-center gap-1">
                        <Flame className="w-3 h-3 text-red-600" /> Non-Veg
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#FAFAF8] border border-[#E5E0D8] text-[#403C36] text-[11px] font-semibold">
                        Starters
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#FAFAF8] border border-[#E5E0D8] text-[#403C36] text-[11px] font-semibold">
                        Desserts
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="group rounded-xl border border-[#ECE7DE] overflow-hidden bg-[#FAFAF8] hover:border-[#C4B5FD] transition-colors">
                        <div className="overflow-hidden h-24">
                          <img
                            src={LANDING_PHOTOS.paneerTikka}
                            alt="Paneer Tikka"
                            loading="lazy"
                            className="w-full h-full object-cover sm-photo-zoom"
                          />
                        </div>
                        <div className="p-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-[#1A1814]">Paneer Tikka</p>
                            <p className="text-[11px] font-semibold text-[#57524B] tabular-nums">
                              ₹240
                            </p>
                          </div>
                          <span className="w-6 h-6 rounded-lg bg-[#EDE9FE] border border-[#C4B5FD] flex items-center justify-center text-[#5B21B6] group-hover:scale-105 transition-transform">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                      <div className="group rounded-xl border border-[#ECE7DE] overflow-hidden bg-[#FAFAF8] hover:border-[#C4B5FD] transition-colors">
                        <div className="overflow-hidden h-24">
                          <img
                            src={LANDING_PHOTOS.chicken65}
                            alt="Chicken 65"
                            loading="lazy"
                            className="w-full h-full object-cover sm-photo-zoom"
                          />
                        </div>
                        <div className="p-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-[#1A1814]">Chicken 65</p>
                            <p className="text-[11px] font-semibold text-[#57524B] tabular-nums">
                              ₹280
                            </p>
                          </div>
                          <span className="w-6 h-6 rounded-lg bg-[#EDE9FE] border border-[#C4B5FD] flex items-center justify-center text-[#5B21B6] group-hover:scale-105 transition-transform">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeIndex === 2 && (
                  <motion.div
                    key="step-03"
                    initial={{ opacity: 0, y: 14, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.985 }}
                    transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                    className="rounded-2xl bg-[#FFFFFF] border border-[#DDD7CB] p-5 space-y-4 my-auto shadow-sm"
                  >
                    <div className="flex items-center justify-between border-b border-[#ECE7DE] pb-3">
                      <p className="font-heading text-base font-bold text-[#161513]">
                        Your Cart · Table 01
                      </p>
                      <span className="text-[11px] font-bold text-[#7C3AED] bg-[#EDE9FE] px-2.5 py-0.5 rounded-full">
                        3 items
                      </span>
                    </div>
                    <div className="space-y-2.5 text-sm">
                      {[
                        { name: 'Paneer Butter Masala', qty: 1, price: 270, veg: true },
                        { name: 'Garlic Butter Naan', qty: 2, price: 130, veg: true },
                      ].map((row) => (
                        <div key={row.name} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-3 h-3 rounded-[2px] border flex items-center justify-center ${
                                row.veg ? 'border-green-600' : 'border-red-600'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  row.veg ? 'bg-green-600' : 'bg-red-600'
                                }`}
                              />
                            </span>
                            <span className="font-semibold text-[#161513]">
                              {row.name} <span className="text-[#7A746A]">×{row.qty}</span>
                            </span>
                          </div>
                          <span className="font-bold text-[#161513] tabular-nums">
                            ₹{row.price}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs text-[#57524B]">
                      Cooking note: “Less oil, medium spice”
                    </div>
                    <div className="flex items-center justify-between text-sm pt-1 border-t border-[#ECE7DE]">
                      <span className="font-semibold text-[#57524B]">Subtotal + Taxes</span>
                      <span className="font-heading text-lg font-extrabold text-[#161513] tabular-nums">
                        ₹420
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#7C3AED] text-[#FAFAF8] text-center py-3 text-sm font-bold shadow-[0_10px_24px_-12px_rgba(124,58,237,0.55)]">
                      Place Order to Table 01
                    </div>
                    <p className="text-[11px] text-center text-[#6B655D]">
                      Later during the meal? Tap “+ Add Extra Items” anytime.
                    </p>
                  </motion.div>
                )}

                {activeIndex === 3 && (
                  <motion.div
                    key="step-04"
                    initial={{ opacity: 0, y: 14, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.985 }}
                    transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                    className="rounded-2xl bg-[#0B0F19] border border-[#273449] text-[#F8FAFC] p-5 space-y-4 my-auto shadow-lg"
                  >
                    <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
                      <div>
                        <p className="text-sm font-bold text-[#F8FAFC]">Live Orders Queue</p>
                        <p className="text-[11px] text-[#94A3B8]">Spice Restaurant · Owner View</p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#A78BFA]/15 border border-[#A78BFA]/30 px-2.5 py-1 text-[10px] font-bold text-[#C4B5FD]">
                        <span className="relative flex h-2 w-2">
                          <span className="sm-pulse-ring absolute inset-0 rounded-full bg-[#C4B5FD] text-[#C4B5FD]" />
                          <span className="relative h-2 w-2 rounded-full bg-[#C4B5FD]" />
                        </span>
                        <Clock className="w-3 h-3" /> Just received
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#111827] border border-[#334155] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-[#F8FAFC]">
                          Order #04 · Table 01
                        </span>
                        <span className="text-xs font-bold text-[#60A5FA] bg-[#3B82F6]/15 px-2.5 py-0.5 rounded-full">
                          Accepted
                        </span>
                      </div>
                      <div className="text-xs text-[#CBD5E1] space-y-1">
                        <p>1× Paneer Butter Masala</p>
                        <p>2× Garlic Butter Naan</p>
                        <p className="text-[#94A3B8] pt-1">Note: Less oil, medium spice</p>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-2">
                        <div className="text-center rounded-lg bg-[#3B82F6] text-white text-[11px] font-bold py-2">
                          Preparing
                        </div>
                        <div className="text-center rounded-lg bg-[#1E293B] text-[#CBD5E1] text-[11px] font-semibold py-2">
                          Ready
                        </div>
                        <div className="text-center rounded-lg bg-[#1E293B] text-[#CBD5E1] text-[11px] font-semibold py-2">
                          Served
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Interactive progress segments */}
              <div className="flex items-center gap-2 pt-6 mt-4 border-t border-[#DED8CC]">
                {STEPS.map((s, idx) => (
                  <button
                    key={s.number}
                    type="button"
                    aria-label={`Show step ${s.number}: ${s.title}`}
                    onClick={() => setActiveIndex(idx)}
                    className="relative h-2 flex-1 rounded-full bg-[#D5CEC1] hover:bg-[#C2B9A8] overflow-hidden transition-colors"
                  >
                    <motion.span
                      className="absolute inset-0 bg-[#7C3AED] rounded-full origin-left"
                      initial={false}
                      animate={{ scaleX: idx <= activeIndex ? 1 : 0 }}
                      transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                    />
                  </button>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}


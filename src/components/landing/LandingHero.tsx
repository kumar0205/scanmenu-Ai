import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  Search,
  ShoppingBag,
  CheckCircle2,
  MapPin,
  Plus,
  Leaf,
  Flame,
} from 'lucide-react';
import { ScanMenuLogo } from '../ui/ScanMenuLogo';
import { generateQRDataURL } from '../../utils/qr';
import {
  LANDING_PHOTOS,
  LIVE_MENU_PATH,
  LIVE_DASHBOARD_PATH,
  AI_LOGO_PATH,
} from './landingData';
import { EASE_OUT_EXPO, EASE_OUT_QUINT, MagneticWrap } from './motionPrimitives';

export function LandingHero() {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [demoQty, setDemoQty] = useState(1);
  const heroRef = useRef<HTMLElement | null>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const phoneParallaxY = useTransform(scrollYProgress, [0, 1], [0, 44]);
  const qrParallaxY = useTransform(scrollYProgress, [0, 1], [0, -28]);
  const pillParallaxY = useTransform(scrollYProgress, [0, 1], [0, -52]);
  const gridParallaxY = useTransform(scrollYProgress, [0, 1], [0, 32]);

  useEffect(() => {
    const targetUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${LIVE_MENU_PATH}`
        : `https://scanmenu-xi.vercel.app${LIVE_MENU_PATH}`;
    generateQRDataURL(targetUrl)
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, []);

  const demoTotal = demoQty * 240 + 130;

  return (
    <section
      ref={heroRef}
      id="top"
      className="relative overflow-x-clip bg-[#FAFAF8] pt-10 pb-20 sm:pt-14 sm:pb-24 lg:pt-20 lg:pb-28"
    >
      {/* Subtle architectural grid lines with gentle scroll depth */}
      <motion.div
        aria-hidden="true"
        style={prefersReduced ? undefined : { y: gridParallaxY }}
        className="pointer-events-none absolute inset-0 opacity-[0.42] will-change-transform"
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, #E8E3DA 1px, transparent 1px), linear-gradient(to bottom, #E8E3DA 1px, transparent 1px)',
            backgroundSize: '72px 72px',
            maskImage: 'radial-gradient(ellipse 80% 75% at 70% 40%, #000 30%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 80% 75% at 70% 40%, #000 30%, transparent 100%)',
          }}
        />
      </motion.div>

      {/* Soft ambient violet glow behind the phone composition */}
      <div
        aria-hidden="true"
        className="sm-aura-drift pointer-events-none absolute right-[5%] top-[10%] w-[420px] h-[420px] rounded-full bg-[#7C3AED]/[0.09] blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 space-y-7 text-left">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#F1ECE3] border border-[#E0D8CA] px-3.5 py-1.5 shadow-[0_4px_14px_-8px_rgba(22,21,19,0.18)]"
            >
              <ScanMenuLogo className="w-4 h-4 rounded-[4px]" />
              <span className="text-[12px] font-bold text-[#3E3932] tracking-tight">
                Your Restaurant. Your Menu. Your Customers. Your Control.
              </span>
            </motion.div>

            <motion.h1
              initial={prefersReduced ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.62, delay: 0.08, ease: EASE_OUT_EXPO }}
              className="font-heading text-[42px] sm:text-[54px] lg:text-[62px] font-extrabold tracking-[-0.03em] leading-[1.03] text-[#161513]"
            >
              Great Food Deserves a Better Ordering Experience.
            </motion.h1>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.56, delay: 0.16, ease: EASE_OUT_QUINT }}
              className="text-[16.5px] sm:text-[17.5px] leading-[1.65] text-[#57524B] max-w-[56ch]"
            >
              Let your customers explore your menu, customize their choices and place orders directly from their smartphones. No unnecessary waiting. No complicated ordering.
            </motion.p>

            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.24, ease: EASE_OUT_EXPO }}
              className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-1"
            >
              <MagneticWrap strength={0.18} className="w-full sm:w-auto">
                <Link
                  to={LIVE_DASHBOARD_PATH}
                  className="sm-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FAFAF8] font-bold text-[15px] px-7 py-3.5 rounded-xl shadow-[0_10px_28px_-10px_rgba(124,58,237,0.46)]"
                >
                  <span>Explore ScanMenu</span>
                  <ArrowRight className="w-4 h-4 sm-arrow" />
                </Link>
              </MagneticWrap>
              <a
                href="#how-it-works"
                className="sm-btn-secondary inline-flex items-center justify-center gap-2 bg-[#FFFFFF] hover:bg-[#F3EFE8] text-[#161513] border border-[#D8D2C6] hover:border-[#BDB6A8] font-bold text-[15px] px-6 py-3.5 rounded-xl"
              >
                <span>See How It Works</span>
                <ChevronDown className="w-4 h-4 text-[#6B655D] sm-arrow-down" />
              </a>
            </motion.div>

            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.34, ease: EASE_OUT_QUINT }}
              className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[#E6E1D8] text-[13px] font-semibold text-[#5E584F]"
            >
              <span>No app download required</span>
              <span className="hidden sm:inline text-[#CBC4B7]" aria-hidden="true">
                •
              </span>
              <span>QR dine-in + AI menu assistant</span>
              <span className="hidden sm:inline text-[#CBC4B7]" aria-hidden="true">
                •
              </span>
              <Link
                to={LIVE_MENU_PATH}
                className="group sm-underline-link text-[#6D28D9] hover:text-[#5B21B6] gap-1 transition-colors"
              >
                <span>Preview Customer Menu</span>
                <ArrowRight className="w-3.5 h-3.5 sm-arrow" />
              </Link>
            </motion.div>
          </div>

          {/* Right Product Composition: Actual ScanMenu Mobile UI + Real Scannable QR Card */}
          <div className="lg:col-span-6 relative flex justify-center lg:justify-end pt-4 lg:pt-0">
            <div className="relative w-full max-w-[520px] flex items-center justify-center sm:justify-end">
              {/* Real QR Table Standee Card (left overlay on sm+) */}
              <motion.div
                style={prefersReduced ? undefined : { y: qrParallaxY }}
                className="hidden sm:block absolute left-0 bottom-12 z-20 will-change-transform"
              >
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, x: -24, y: 16 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.68, delay: 0.28, ease: EASE_OUT_EXPO }}
                  whileHover={prefersReduced ? undefined : { y: -4, transition: { duration: 0.24, ease: EASE_OUT_EXPO } }}
                  className="sm-float-slow flex flex-col items-center w-[168px] rounded-2xl bg-[#FFFEFC] border border-[#DDD6C8] p-3.5 shadow-[0_20px_50px_-22px_rgba(22,21,19,0.3)] hover:border-[#C4B5FD] transition-colors"
                >
                  <div className="flex items-center justify-between w-full mb-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#7C3AED]">
                      Table 01
                    </span>
                    <ScanMenuLogo className="w-4 h-4 rounded-[4px]" />
                  </div>
                  <div className="relative w-full aspect-square rounded-xl bg-[#FAFAF8] border border-[#EAE5DC] p-2 flex items-center justify-center overflow-hidden">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Scannable QR code opening the live ScanMenu Spice Restaurant demo menu"
                        className="w-full h-full object-contain rounded"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#EFECE6] rounded animate-pulse" />
                    )}
                    {/* Signature QR scanning line sweep across the entire code */}
                    <span className="sm-qr-scan-track" aria-hidden="true">
                      <span className="sm-qr-scanline" />
                    </span>
                  </div>
                  <p className="mt-2.5 text-[11px] font-bold text-[#161513] text-center">
                    Scan to open live menu
                  </p>
                  <p className="text-[10px] text-[#6B655D] text-center mt-0.5">
                    Works on any phone camera
                  </p>
                </motion.div>
              </motion.div>

              {/* Live Order Status Pill (top left beside phone on sm+) */}
              <motion.div
                style={prefersReduced ? undefined : { y: pillParallaxY }}
                className="hidden sm:block absolute left-0 top-12 z-20 will-change-transform"
              >
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: -16, x: -10 }}
                  animate={{ opacity: 1, y: 0, x: 0 }}
                  transition={{ duration: 0.62, delay: 0.38, ease: EASE_OUT_EXPO }}
                  whileHover={prefersReduced ? undefined : { scale: 1.03, transition: { duration: 0.2, ease: EASE_OUT_EXPO } }}
                  className="sm-float-alt flex items-center gap-2.5 rounded-xl bg-[#111827] border border-[#273449] text-[#F8FAFC] w-[184px] px-3 py-2.5 shadow-[0_18px_40px_-16px_rgba(11,15,25,0.48)]"
                >
                  <span className="relative w-7 h-7 rounded-lg bg-[#3B82F6]/20 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-[#60A5FA]" />
                    <span
                      className="sm-pulse-ring absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#34D399] text-[#34D399]"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="leading-tight min-w-0">
                    <p className="text-[10.5px] font-bold text-[#F8FAFC] truncate">Order received</p>
                    <p className="text-[10px] text-[#94A3B8] truncate tabular-nums">
                      Table 01 · ₹{demoTotal}
                    </p>
                  </div>
                </motion.div>
              </motion.div>

              {/* Smartphone Frame displaying actual ScanMenu Customer UI */}
              <motion.div
                style={prefersReduced ? undefined : { y: phoneParallaxY }}
                className="relative z-10 will-change-transform"
              >
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 28, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.72, delay: 0.14, ease: EASE_OUT_EXPO }}
                  className="w-[300px] sm:w-[322px] rounded-[42px] bg-[#161513] p-[11px] shadow-[0_32px_70px_-24px_rgba(22,21,19,0.44)] border border-[#2E2B26]"
                >
                  {/* Top speaker notch */}
                  <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-20 h-[5px] rounded-full bg-[#2E2B26] z-30" />

                  <div className="rounded-[32px] overflow-hidden bg-[#F7F6F2] text-[#1A1814] flex flex-col">
                    {/* Restaurant cover matching real MenuPage.tsx */}
                    <div className="relative h-[138px] overflow-hidden group">
                      <img
                        src={LANDING_PHOTOS.diningRoom}
                        alt="Spice Restaurant dining room cover photo in the ScanMenu mobile interface"
                        className="w-full h-full object-cover sm-photo-zoom"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#161513]/90 via-[#161513]/35 to-transparent" />
                      <div className="absolute top-5 left-3 right-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#161513]/75 text-[#FAFAF8] text-[9.5px] font-bold px-2.5 py-1">
                          Table 1
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFEFC]/95 text-[#161513] text-[9.5px] font-bold px-2 py-1">
                          <ScanMenuLogo className="w-3 h-3 rounded-[3px]" />
                          ScanMenu
                        </span>
                      </div>
                      <div className="absolute bottom-2.5 left-3.5 right-3.5 text-[#FAFAF8]">
                        <p className="font-heading text-[18px] font-bold leading-tight">
                          Spice Restaurant
                        </p>
                        <p className="text-[10px] text-[#DEDAD2] flex items-center gap-1 mt-0.5 truncate">
                          <MapPin className="w-2.5 h-2.5 shrink-0" />
                          Banjara Hills, Hyderabad
                        </p>
                      </div>
                    </div>

                    {/* Search + Filter pills */}
                    <div className="px-3 pt-2.5 pb-2 space-y-2 border-b border-[#E7E3DC] bg-[#FAFAF8]">
                      <div className="flex items-center gap-2 rounded-lg bg-[#FFFFFF] border border-[#E5E0D8] px-2.5 py-1.5 text-[11px] text-[#8B857B]">
                        <Search className="w-3 h-3 shrink-0" />
                        <span>Search dishes...</span>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-hidden">
                        <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#1A1814] text-[#FAFAF8] text-[10px] font-bold">
                          All
                        </span>
                        <span className="shrink-0 px-2 py-1 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] text-[#4C4740] text-[10px] font-bold inline-flex items-center gap-1">
                          <Leaf className="w-2.5 h-2.5 text-green-600" />
                          Veg
                        </span>
                        <span className="shrink-0 px-2 py-1 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] text-[#4C4740] text-[10px] font-bold inline-flex items-center gap-1">
                          <Flame className="w-2.5 h-2.5 text-red-600" />
                          Non-Veg
                        </span>
                        <span className="shrink-0 px-2 py-1 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] text-[#4C4740] text-[10px] font-semibold">
                          Biryani
                        </span>
                      </div>
                    </div>

                    {/* Real menu items from previewData.ts */}
                    <div className="p-3 space-y-2.5">
                      <div className="flex items-center gap-2.5 rounded-xl bg-[#FFFFFF] border border-[#E7E3DC] p-2 hover:border-[#C4B5FD] hover:shadow-sm transition-all duration-200">
                        <img
                          src={LANDING_PHOTOS.chickenBiryani}
                          alt="Hyderabadi Chicken Dum Biryani"
                          className="w-[58px] h-[58px] rounded-lg object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-[2px] border border-red-600 flex items-center justify-center shrink-0">
                              <span className="w-1 h-1 rounded-full bg-red-600" />
                            </span>
                            <p className="text-[11.5px] font-bold text-[#1A1814] truncate">
                              Hyderabadi Chicken Biryani
                            </p>
                          </div>
                          <p className="text-[9.5px] text-[#6B655D] mt-0.5">Combo: 1, 2 or 4 Pax</p>
                          <div className="flex items-center justify-between mt-1.5">
                            <span className="text-[11.5px] font-extrabold text-[#1A1814] tabular-nums">
                              ₹320
                            </span>
                            <Link
                              to={LIVE_MENU_PATH}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#EDE9FE] hover:bg-[#DDD6FE] border border-[#C4B5FD] px-2 py-0.5 text-[10px] font-bold text-[#5B21B6] active:scale-95 transition-all"
                            >
                              <Plus className="w-2.5 h-2.5" /> Add
                            </Link>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 rounded-xl bg-[#FFFFFF] border border-[#E7E3DC] p-2 hover:border-[#C4B5FD] hover:shadow-sm transition-all duration-200">
                        <img
                          src={LANDING_PHOTOS.paneerTikka}
                          alt="Paneer Tikka"
                          className="w-[58px] h-[58px] rounded-lg object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-[2px] border border-green-600 flex items-center justify-center shrink-0">
                              <span className="w-1 h-1 rounded-full bg-green-600" />
                            </span>
                            <p className="text-[11.5px] font-bold text-[#1A1814] truncate">
                              Paneer Tikka
                            </p>
                          </div>
                          <p className="text-[9.5px] text-[#6B655D] mt-0.5">Char-grilled starter</p>
                          <div className="flex items-center justify-between mt-1.5">
                            <span className="text-[11.5px] font-extrabold text-[#1A1814] tabular-nums">
                              ₹240
                            </span>
                            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A1814] px-2 py-0.5 text-[10px] font-bold text-[#FAFAF8]">
                              <button
                                type="button"
                                aria-label="Decrease Paneer Tikka quantity"
                                onClick={() => setDemoQty((q) => Math.max(1, q - 1))}
                                className="hover:text-[#C4B5FD] active:scale-90 transition-transform px-0.5"
                              >
                                −
                              </button>
                              <motion.span
                                key={demoQty}
                                initial={prefersReduced ? false : { scale: 1.25, opacity: 0.6 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                                className="tabular-nums min-w-[10px] text-center"
                              >
                                {demoQty}
                              </motion.span>
                              <button
                                type="button"
                                aria-label="Increase Paneer Tikka quantity"
                                onClick={() => setDemoQty((q) => Math.min(9, q + 1))}
                                className="hover:text-[#C4B5FD] active:scale-90 transition-transform px-0.5"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-xl bg-[#FFFFFF] border border-[#E7E3DC] px-2.5 py-2 hover:border-[#DDD6C8] transition-colors">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-[2px] border border-green-600 flex items-center justify-center shrink-0">
                              <span className="w-1 h-1 rounded-full bg-green-600" />
                            </span>
                            <p className="text-[11px] font-bold text-[#1A1814] truncate">
                              Garlic Butter Naan × 2
                            </p>
                          </div>
                          <p className="text-[10px] text-[#6B655D] tabular-nums">₹65 each</p>
                        </div>
                        <span className="text-[11.5px] font-extrabold text-[#1A1814] tabular-nums">
                          ₹130
                        </span>
                      </div>

                      {/* Floating AI button + View Cart bar matching real app */}
                      <div className="flex items-center gap-2 pt-1">
                        <Link
                          to={LIVE_MENU_PATH}
                          className="sm-btn-primary sm-btn-dark flex-1 flex items-center justify-between rounded-xl bg-[#1A1814] hover:bg-[#2A2621] text-[#FAFAF8] px-3 py-2.5"
                        >
                          <div className="flex items-center gap-1.5 text-[11px] font-bold">
                            <ShoppingBag className="w-3.5 h-3.5 text-[#C4B5FD]" />
                            <span className="tabular-nums">{demoQty + 2} items</span>
                          </div>
                          <motion.span
                            key={demoTotal}
                            initial={prefersReduced ? false : { y: -4, opacity: 0.6 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                            className="text-[11.5px] font-extrabold tabular-nums"
                          >
                            View Cart · ₹{demoTotal}
                          </motion.span>
                        </Link>
                        <a
                          href="#ai-assistant"
                          aria-label="Jump to AI menu assistant section"
                          className="w-10 h-10 rounded-xl bg-[#1C1917] hover:bg-[#7C3AED] text-[#C4B5FD] hover:text-[#FAFAF8] flex items-center justify-center shrink-0 transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
                        >
                          <svg viewBox="0 0 100 100" className="w-5 h-5" aria-hidden="true">
                            <path fill="currentColor" d={AI_LOGO_PATH} />
                          </svg>
                        </a>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}


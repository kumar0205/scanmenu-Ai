import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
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

export function LandingHero() {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    const targetUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${LIVE_MENU_PATH}`
        : `https://scanmenu-xi.vercel.app${LIVE_MENU_PATH}`;
    generateQRDataURL(targetUrl)
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, []);

  return (
    <section
      id="top"
      className="relative overflow-x-clip bg-[#FAFAF8] pt-10 pb-20 sm:pt-14 sm:pb-24 lg:pt-20 lg:pb-28"
    >
      {/* Subtle architectural grid lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.38]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #E8E3DA 1px, transparent 1px), linear-gradient(to bottom, #E8E3DA 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(ellipse 80% 75% at 70% 40%, #000 30%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 75% at 70% 40%, #000 30%, transparent 100%)',
        }}
      />

      <div className="relative max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 space-y-7 text-left">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#F1ECE3] border border-[#E0D8CA] px-3.5 py-1.5"
            >
              <ScanMenuLogo className="w-4 h-4 rounded-[4px]" />
              <span className="text-[12px] font-bold text-[#3E3932] tracking-tight">
                Your Restaurant. Your Menu. Your Customers. Your Control.
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              className="font-heading text-[42px] sm:text-[54px] lg:text-[62px] font-extrabold tracking-[-0.03em] leading-[1.03] text-[#161513]"
            >
              Great Food Deserves a Better Ordering Experience.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="text-[16.5px] sm:text-[17.5px] leading-[1.65] text-[#57524B] max-w-[56ch]"
            >
              Let your customers explore your menu, customize their choices and place orders directly from their smartphones. No unnecessary waiting. No complicated ordering.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-1"
            >
              <Link
                to={LIVE_DASHBOARD_PATH}
                className="inline-flex items-center justify-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FAFAF8] font-bold text-[15px] px-7 py-3.5 rounded-xl transition-colors shadow-[0_10px_28px_-10px_rgba(124,58,237,0.42)]"
              >
                Explore ScanMenu
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center gap-2 bg-[#FFFFFF] hover:bg-[#F3EFE8] text-[#161513] border border-[#D8D2C6] font-bold text-[15px] px-6 py-3.5 rounded-xl transition-colors"
              >
                See How It Works
                <ChevronDown className="w-4 h-4 text-[#6B655D]" />
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.28 }}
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
                className="text-[#6D28D9] hover:text-[#5B21B6] inline-flex items-center gap-1 transition-colors"
              >
                Preview Customer Menu
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </motion.div>
          </div>

          {/* Right Product Composition: Actual ScanMenu Mobile UI + Real Scannable QR Card */}
          <div className="lg:col-span-6 relative flex justify-center lg:justify-end pt-4 lg:pt-0">
            <div className="relative w-full max-w-[520px] flex items-center justify-center sm:justify-end">
              {/* Real QR Table Standee Card (left overlay on sm+) */}
              <motion.div
                initial={{ opacity: 0, x: -20, y: 12 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.6, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="hidden sm:flex flex-col items-center w-[168px] rounded-2xl bg-[#FFFEFC] border border-[#DDD6C8] p-3.5 shadow-[0_20px_50px_-22px_rgba(22,21,19,0.28)] absolute left-0 bottom-12 z-20"
              >
                <div className="flex items-center justify-between w-full mb-2.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#7C3AED]">
                    Table 01
                  </span>
                  <ScanMenuLogo className="w-4 h-4 rounded-[4px]" />
                </div>
                <div className="w-full aspect-square rounded-xl bg-[#FAFAF8] border border-[#EAE5DC] p-2 flex items-center justify-center">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Scannable QR code opening the live ScanMenu Spice Restaurant demo menu"
                      className="w-full h-full object-contain rounded"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#EFECE6] rounded animate-pulse" />
                  )}
                </div>
                <p className="mt-2.5 text-[11px] font-bold text-[#161513] text-center">
                  Scan to open live menu
                </p>
                <p className="text-[10px] text-[#6B655D] text-center mt-0.5">
                  Works on any phone camera
                </p>
              </motion.div>

              {/* Live Order Status Pill (top left beside phone on sm+) */}
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="hidden sm:flex items-center gap-2 rounded-xl bg-[#111827] border border-[#273449] text-[#F8FAFC] w-[176px] px-3 py-2.5 shadow-[0_18px_40px_-16px_rgba(11,15,25,0.45)] absolute left-0 top-12 z-20"
              >
                <span className="w-7 h-7 rounded-lg bg-[#3B82F6]/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-[#60A5FA]" />
                </span>
                <div className="leading-tight min-w-0">
                  <p className="text-[10.5px] font-bold text-[#F8FAFC] truncate">Order received</p>
                  <p className="text-[10px] text-[#94A3B8] truncate">Table 01 · ₹370</p>
                </div>
              </motion.div>

              {/* Smartphone Frame displaying actual ScanMenu Customer UI */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 w-[300px] sm:w-[322px] rounded-[42px] bg-[#161513] p-[11px] shadow-[0_32px_70px_-24px_rgba(22,21,19,0.42)] border border-[#2E2B26]"
              >
                {/* Top speaker notch */}
                <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-20 h-[5px] rounded-full bg-[#2E2B26] z-30" />

                <div className="rounded-[32px] overflow-hidden bg-[#F7F6F2] text-[#1A1814] flex flex-col">
                  {/* Restaurant cover matching real MenuPage.tsx */}
                  <div className="relative h-[138px] overflow-hidden">
                    <img
                      src={LANDING_PHOTOS.diningRoom}
                      alt="Spice Restaurant dining room cover photo in the ScanMenu mobile interface"
                      className="w-full h-full object-cover"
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
                    <div className="flex items-center gap-2.5 rounded-xl bg-[#FFFFFF] border border-[#E7E3DC] p-2">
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
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#EDE9FE] border border-[#C4B5FD] px-2 py-0.5 text-[10px] font-bold text-[#5B21B6]">
                            <Plus className="w-2.5 h-2.5" /> Add
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-xl bg-[#FFFFFF] border border-[#E7E3DC] p-2">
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
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#1A1814] px-2 py-0.5 text-[10px] font-bold text-[#FAFAF8]">
                            − 1 +
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-[#FFFFFF] border border-[#E7E3DC] px-2.5 py-2">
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
                      <div className="flex-1 flex items-center justify-between rounded-xl bg-[#1A1814] text-[#FAFAF8] px-3 py-2.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold">
                          <ShoppingBag className="w-3.5 h-3.5 text-[#C4B5FD]" />
                          <span>3 items</span>
                        </div>
                        <span className="text-[11.5px] font-extrabold tabular-nums">
                          View Cart · ₹370
                        </span>
                      </div>
                      <div
                        aria-label="AI menu assistant"
                        className="w-10 h-10 rounded-xl bg-[#1C1917] text-[#C4B5FD] flex items-center justify-center shrink-0"
                      >
                        <svg viewBox="0 0 100 100" className="w-5 h-5" aria-hidden="true">
                          <path fill="currentColor" d={AI_LOGO_PATH} />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}


import { motion } from 'framer-motion';
import {
  QrCode,
  SlidersHorizontal,
  ShoppingCart,
  Send,
  Wallet,
  LayoutDashboard,
  Sparkles,
  MessageCircle,
  Settings2,
} from 'lucide-react';
import { EASE_OUT_EXPO, Reveal, SpotlightCard } from './motionPrimitives';

interface FeatureItem {
  number: string;
  title: string;
  icon: typeof QrCode;
  whatItDoes: string;
  problemSolved: string;
  whyUseful: string;
  span: string;
  tone: 'light' | 'warm' | 'dark' | 'violet';
  tag?: string;
}

const FEATURES: FeatureItem[] = [
  {
    number: '01',
    title: 'QR Digital Menu',
    icon: QrCode,
    whatItDoes:
      'Opens your restaurant’s branded menu in any mobile browser using table-specific QR codes generated in your dashboard.',
    problemSolved: 'Removes waiting for physical menus and avoids app download friction.',
    whyUseful: 'Guests start browsing immediately upon sitting down, and menu edits reflect right away without reprinting.',
    span: 'lg:col-span-7',
    tone: 'warm',
  },
  {
    number: '02',
    title: 'Smart Food Browsing',
    icon: SlidersHorizontal,
    whatItDoes:
      'Organizes dishes by category with instant search, Veg and Non-Veg filters, popular tags, price sorting, and combo meal sizes.',
    problemSolved: 'Eliminates flipping through dense paper pages to find suitable dishes.',
    whyUseful: 'Customers narrow down choices quickly based on budget, meal size, or dietary preference.',
    span: 'lg:col-span-5',
    tone: 'light',
  },
  {
    number: '03',
    title: 'Easy Cart Management',
    icon: ShoppingCart,
    whatItDoes:
      'Lets guests add or remove dishes, adjust quantities, attach cooking notes, choose takeaway/parcel, and review their order history.',
    problemSolved: 'Prevents miscommunicated preferences and repeated verbal reminders.',
    whyUseful: 'Every item and note is clearly visible before the guest sends the order.',
    span: 'lg:col-span-5',
    tone: 'light',
  },
  {
    number: '04',
    title: 'Direct Restaurant Ordering',
    icon: Send,
    whatItDoes:
      'Sends dine-in table orders straight to the restaurant dashboard, with a built-in “+ Add Extra Items” flow for mid-meal additions and optional delivery ordering.',
    problemSolved: 'Cuts out repeated waiting just to order an extra roti, starter, or drink.',
    whyUseful: 'Additional items attach directly to the guest’s active table order instead of getting lost.',
    span: 'lg:col-span-7',
    tone: 'light',
  },
  {
    number: '05',
    title: 'Payment Experience',
    icon: Wallet,
    whatItDoes:
      'Dine-in orders go straight to the kitchen so guests settle directly with the restaurant. Delivery checkout supports Cash on Delivery (cash or UPI at handover) with transparent fee and tax breakdowns.',
    problemSolved: 'Avoids complicated checkout gates before guests can even place an order.',
    whyUseful: 'Matches how neighborhood restaurants already handle table bills and handover payments.',
    span: 'lg:col-span-5',
    tone: 'light',
  },
  {
    number: '06',
    title: 'Restaurant Owner Dashboard',
    icon: LayoutDashboard,
    whatItDoes:
      'Brings live incoming orders, table occupancy status, and daily order summaries together inside one dark-mode workspace.',
    problemSolved: 'Replaces scattered slips and manual cross-checking across tables.',
    whyUseful: 'Owners and waiters see pending, preparing, ready, and served orders at a glance.',
    span: 'lg:col-span-7',
    tone: 'dark',
  },
  {
    number: '07',
    title: 'AI Restaurant Assistant',
    icon: Sparkles,
    tag: 'RAG-Powered',
    whatItDoes:
      'Answers natural-language questions using retrieval grounded in the restaurant’s live menu, categories, prices, combos, and offers. Optionally prepares a two-step order draft when enabled.',
    problemSolved: 'Helps undecided diners filter options without flagging down a waiter.',
    whyUseful: 'Replies stay tied to actual available dishes and honestly avoid unlisted details.',
    span: 'lg:col-span-7',
    tone: 'violet',
  },
  {
    number: '08',
    title: 'Restaurant Management',
    icon: Settings2,
    whatItDoes:
      'Includes menu and category editing, bulk CSV import, staff waiter PIN login, ratings with reward options, daily/weekly/monthly analytics, custom notification sounds, and English, Telugu, and Hindi admin UI.',
    problemSolved: 'Avoids cobbling together separate tools for menus, QR cards, staff access, and feedback.',
    whyUseful: 'Owners update availability, pricing, and operations from one central place.',
    span: 'lg:col-span-5',
    tone: 'light',
  },
  {
    number: '09',
    title: 'WhatsApp Delivery Ordering',
    icon: MessageCircle,
    tag: 'Remote Delivery',
    whatItDoes:
      'Lets customers outside the restaurant order delivery by simply chatting with the restaurant’s dedicated WhatsApp Business number. Supports address entry, delivery zone fees, order summaries, Cash on Delivery or UPI at handover, live progress updates, and replying MENU to reorder.',
    problemSolved: 'Captures off-premise delivery orders without forcing customers to install another app.',
    whyUseful: 'Every WhatsApp order flows straight into the exact same owner and waiter dashboard as QR table orders.',
    span: 'lg:col-span-12',
    tone: 'warm',
  },
];

function getToneClasses(tone: FeatureItem['tone']) {
  switch (tone) {
    case 'warm':
      return {
        card: 'bg-[#F5F3FF] border-[#DDD6FE] text-[#161513] hover:border-[#C4B5FD]',
        icon: 'bg-[#7C3AED] text-[#FAFAF8]',
        label: 'text-[#5B21B6]',
        muted: 'text-[#4C4363]',
        divider: 'border-[#DDD6FE]',
        spotlight: 'rgba(124, 58, 237, 0.14)',
      };
    case 'dark':
      return {
        card: 'bg-[#0B0F19] border-[#273449] text-[#F8FAFC] hover:border-[#3B82F6]/60',
        icon: 'bg-[#3B82F6] text-white',
        label: 'text-[#60A5FA]',
        muted: 'text-[#A8B3C5]',
        divider: 'border-[#1E293B]',
        spotlight: 'rgba(96, 165, 250, 0.16)',
      };
    case 'violet':
      return {
        card: 'bg-[#2E1065] border-[#4C1D95] text-[#F8FAFC] hover:border-[#7C3AED]',
        icon: 'bg-[#7C3AED] text-white',
        label: 'text-[#C4B5FD]',
        muted: 'text-[#DDD6FE]',
        divider: 'border-[#4C1D95]',
        spotlight: 'rgba(196, 181, 253, 0.2)',
      };
    default:
      return {
        card: 'bg-[#FFFFFF] border-[#E5E0D8] text-[#161513] hover:border-[#C9C1B4]',
        icon: 'bg-[#F3EFE8] text-[#161513] group-hover:bg-[#EDE9FE] group-hover:text-[#5B21B6]',
        label: 'text-[#7C3AED]',
        muted: 'text-[#57524B]',
        divider: 'border-[#EFECE6]',
        spotlight: 'rgba(124, 58, 237, 0.09)',
      };
  }
}

export function FeaturesShowcase() {
  return (
    <section id="features" className="scroll-mt-20 border-t border-[#E5E0D8] bg-[#F4F1EA]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <Reveal className="max-w-2xl space-y-3 mb-14">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
            Platform Capabilities
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.08] text-[#161513]">
            Built around how restaurants actually serve tables.
          </h2>
          <p className="text-[15.5px] leading-relaxed text-[#57524B]">
            Every capability below ships in ScanMenu today. No bloated checklists, no placeholder features.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            const tone = getToneClasses(feature.tone);
            return (
              <motion.article
                key={feature.number}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.14 }}
                transition={{
                  duration: 0.5,
                  delay: (idx % 2) * 0.065,
                  ease: EASE_OUT_EXPO,
                }}
                className={feature.span}
              >
                <SpotlightCard
                  spotlightColor={tone.spotlight}
                  className={`group h-full rounded-3xl border p-6 sm:p-8 flex flex-col justify-between transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_22px_48px_-28px_rgba(22,21,19,0.28)] ${tone.card}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-6">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 ease-out group-hover:scale-105 group-hover:-rotate-3 ${tone.icon}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex items-center gap-2">
                        {feature.tag && (
                          <span className="text-[10.5px] font-bold uppercase tracking-[0.1em] px-2.5 py-1 rounded-full bg-[#4C1D95] text-[#EDE9FE]">
                            {feature.tag}
                          </span>
                        )}
                        <span
                          className={`font-heading text-xs font-extrabold tabular-nums ${tone.label}`}
                        >
                          {feature.number}
                        </span>
                      </div>
                    </div>

                    <h3 className="font-heading text-2xl font-bold tracking-tight mb-3">
                      {feature.title}
                    </h3>
                    <p className={`text-[15px] leading-relaxed ${tone.muted}`}>
                      {feature.whatItDoes}
                    </p>
                  </div>

                  <dl
                    className={`grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 mt-6 border-t ${tone.divider}`}
                  >
                    <div>
                      <dt
                        className={`text-[10.5px] font-bold uppercase tracking-[0.12em] mb-1 ${tone.label}`}
                      >
                        Problem solved
                      </dt>
                      <dd className={`text-[13.5px] leading-snug ${tone.muted}`}>
                        {feature.problemSolved}
                      </dd>
                    </div>
                    <div>
                      <dt
                        className={`text-[10.5px] font-bold uppercase tracking-[0.12em] mb-1 ${tone.label}`}
                      >
                        Why it helps
                      </dt>
                      <dd className={`text-[13.5px] leading-snug ${tone.muted}`}>
                        {feature.whyUseful}
                      </dd>
                    </div>
                  </dl>
                </SpotlightCard>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}


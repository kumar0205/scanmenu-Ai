import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Database, ShieldCheck, MessageSquareText, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { AI_LOGO_PATH } from './landingData';
import { EASE_OUT_EXPO, EASE_OUT_QUINT } from './motionPrimitives';

interface DemoQa {
  id: string;
  question: string;
  replyLines: string[];
  showDraft?: boolean;
  note?: string;
}

const DEMO_CONVERSATIONS: DemoQa[] = [
  {
    id: 'veg-under-300',
    question: 'Best veg options under ₹300?',
    replyLines: [
      'Here are veg options from Spice Restaurant under ₹300:',
      '• Paneer Tikka (Veg) · ₹240',
      '• Paneer Butter Masala (Veg) · ₹270',
      '• Veg Dum Biryani (Veg) · ₹250',
      '• Dal Tadka (Veg) · ₹210',
    ],
  },
  {
    id: 'combos',
    question: 'Any biryani combos or offers?',
    replyLines: [
      'Available combo on the live menu:',
      '• Hyderabadi Chicken Dum Biryani: 1 Pax ₹320 | 2 Pax ₹580 | 4 Pax ₹1,090',
      'Delivery coupons configured in preview: SPICE10 (10% off above ₹200) and WELCOME50 (₹50 off above ₹250).',
    ],
  },
  {
    id: 'order-draft',
    question: 'Order 1 Paneer Tikka and 2 Garlic Butter Naan',
    replyLines: [
      'I prepared 1× Paneer Tikka and 2× Garlic Butter Naan for Table 01.',
      'Review the summary below and tap Place Order to confirm.',
    ],
    showDraft: true,
    note: 'Two-step draft confirmation appears only when the owner enables AI Auto-Order.',
  },
  {
    id: 'allergens',
    question: 'Does the Butter Chicken contain nuts?',
    replyLines: [
      'I do not have verified ingredient details for this dish. Please confirm with the restaurant (Contact: 919876543210).',
    ],
    note: 'When ingredient or allergen data is not stored in the menu, the assistant declines to guess.',
  },
];

const AI_PILLARS = [
  {
    icon: MessageSquareText,
    title: 'Natural-language questions',
    desc: 'Guests ask about veg options, budgets, categories, combos, or offers in plain everyday phrasing.',
  },
  {
    icon: Database,
    title: 'RAG grounded in live restaurant data',
    desc: 'Semantic retrieval pairs with live menu records so prices, categories, and availability reflect the restaurant’s own data.',
  },
  {
    icon: ShieldCheck,
    title: 'Honest boundaries by design',
    desc: 'If ingredients, allergens, or opening hours are not stored in the restaurant’s data source, the assistant says so instead of inventing answers.',
  },
];

export function AiAssistantSection() {
  const [selectedId, setSelectedId] = useState(DEMO_CONVERSATIONS[0].id);
  const current = DEMO_CONVERSATIONS.find((q) => q.id === selectedId) ?? DEMO_CONVERSATIONS[0];

  return (
    <section
      id="ai-assistant"
      className="relative overflow-x-clip scroll-mt-20 bg-[#0B0F19] text-[#F8FAFC] border-t border-[#1E293B]"
    >
      {/* Subtle drifting violet atmospheric glow */}
      <div
        aria-hidden="true"
        className="sm-aura-drift pointer-events-none absolute -right-24 top-1/4 w-[460px] h-[460px] rounded-full bg-[#7C3AED]/15 blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          {/* Left Explanation Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.56, ease: EASE_OUT_EXPO }}
            className="lg:col-span-6 space-y-7"
          >
            <div className="inline-flex items-center gap-2.5 rounded-full bg-[#1E293B] border border-[#334155] px-3.5 py-1.5">
              <span className="w-5 h-5 rounded-md bg-[#1C1917] text-[#C4B5FD] flex items-center justify-center">
                <svg viewBox="0 0 100 100" className="w-3.5 h-3.5" aria-hidden="true">
                  <path fill="currentColor" d={AI_LOGO_PATH} />
                </svg>
              </span>
              <span className="text-[12px] font-bold text-[#E2E8F0]">
                RAG-Powered Menu Intelligence
              </span>
            </div>

            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight leading-[1.06] text-[#F8FAFC]">
              Your Menu, Now With an AI Assistant.
            </h2>

            <p className="text-[16px] leading-relaxed text-[#A8B3C5] max-w-xl">
              Built directly into the ScanMenu customer page, the AI Menu Assistant retrieves relevant details from each restaurant’s indexed menu and live catalog to answer guest questions clearly and briefly.
            </p>

            <div className="space-y-5 pt-2">
              {AI_PILLARS.map((pillar, idx) => {
                const Icon = pillar.icon;
                return (
                  <motion.div
                    key={pillar.title}
                    initial={{ opacity: 0, x: -12 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.46, delay: idx * 0.08, ease: EASE_OUT_QUINT }}
                    className="group flex items-start gap-3.5"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#161F33] border border-[#2A3750] group-hover:border-[#7C3AED]/70 flex items-center justify-center shrink-0 mt-0.5 transition-all duration-250 group-hover:scale-105">
                      <Icon className="w-4 h-4 text-[#C4B5FD]" />
                    </div>
                    <div>
                      <h3 className="font-heading text-base font-bold text-[#F8FAFC]">
                        {pillar.title}
                      </h3>
                      <p className="text-[14px] leading-relaxed text-[#94A3B8] mt-1">
                        {pillar.desc}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>

          {/* Right Interactive Chat Mockup matching real AiMenuAssistant.tsx */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
            className="lg:col-span-6"
          >
            <div className="rounded-3xl bg-[#111827] border border-[#273449] p-4 sm:p-6 shadow-[0_32px_70px_-24px_rgba(0,0,0,0.65)]">
              {/* Simulated Assistant Sheet (faithful to real light stone + violet UI) */}
              <div className="rounded-2xl bg-[#FAFAF8] text-[#1C1917] overflow-hidden border border-[#E7E3DC]">
                {/* Header */}
                <div className="bg-[#1C1917] text-[#FAFAF8] px-4 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[#2E2A26] text-[#C4B5FD] flex items-center justify-center">
                      <svg viewBox="0 0 100 100" className="w-5 h-5" aria-hidden="true">
                        <path fill="currentColor" d={AI_LOGO_PATH} />
                      </svg>
                    </span>
                    <div>
                      <p className="text-sm font-bold leading-tight">Menu Assistant</p>
                      <p className="text-[11px] text-[#A8A29E]">
                        Spice Restaurant · Table 01
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#C4B5FD] bg-[#2E2A26] px-2.5 py-1 rounded-full">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="sm-pulse-ring absolute inset-0 rounded-full bg-[#34D399] text-[#34D399]" />
                      <span className="relative h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                    </span>
                    Sample Preview
                  </span>
                </div>

                {/* Chat Body */}
                <div className="p-4 sm:p-5 space-y-4 min-h-[270px] flex flex-col justify-start">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={current.id}
                      initial={{ opacity: 0, y: 12, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.99 }}
                      transition={{ duration: 0.26, ease: EASE_OUT_EXPO }}
                      className="space-y-3.5"
                    >
                      {/* Customer bubble */}
                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#1C1917] text-[#FAFAF8] px-3.5 py-2.5 text-[13px] font-medium shadow-sm">
                          {current.question}
                        </div>
                      </div>

                      {/* Assistant reply */}
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, delay: 0.08, ease: EASE_OUT_EXPO }}
                        className="flex justify-start"
                      >
                        <div className="max-w-[92%] rounded-2xl rounded-bl-sm bg-[#FFFFFF] border border-[#E5E0D8] px-4 py-3 text-[13px] leading-relaxed text-[#44403C] space-y-1.5 shadow-sm">
                          {current.replyLines.map((line, i) => (
                            <p key={i} className={line.startsWith('•') ? 'pl-1 text-[#292524] font-medium' : ''}>
                              {line}
                            </p>
                          ))}

                          {current.showDraft && (
                            <div className="mt-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-3 space-y-2.5">
                              <div className="flex items-center justify-between text-xs font-bold text-[#1C1917]">
                                <span className="inline-flex items-center gap-1.5">
                                  <UtensilsCrossed className="w-3.5 h-3.5 text-[#7C3AED]" />
                                  Confirm Order
                                </span>
                                <span className="text-[10px] uppercase tracking-wider text-[#5B21B6]">
                                  3 items
                                </span>
                              </div>
                              <div className="space-y-1 border-y border-[#DDD6FE] py-2 text-[12px]">
                                <div className="flex justify-between">
                                  <span className="font-semibold text-[#292524]">Paneer Tikka ×1</span>
                                  <span className="font-bold tabular-nums">₹240</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="font-semibold text-[#292524]">Garlic Butter Naan ×2</span>
                                  <span className="font-bold tabular-nums">₹130</span>
                                </div>
                              </div>
                              <div className="flex justify-between text-xs font-bold text-[#1C1917]">
                                <span>Subtotal</span>
                                <span className="tabular-nums">₹370</span>
                              </div>
                              <div className="flex gap-2">
                                <div className="flex-1 rounded-lg bg-[#7C3AED] text-white text-center text-[11.5px] font-bold py-2 flex items-center justify-center gap-1">
                                  <ShoppingBag className="w-3 h-3" /> Place Order
                                </div>
                                <div className="rounded-lg border border-[#E5E0D8] bg-white text-[#57534E] text-[11.5px] font-semibold px-3 py-2">
                                  Cancel
                                </div>
                              </div>
                            </div>
                          )}

                          {current.note && (
                            <p className="text-[11.5px] text-[#78716C] pt-1.5 border-t border-[#F0ECE4]">
                              {current.note}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Try-a-question chips */}
                <div className="border-t border-[#E5E0D8] bg-[#F5F3EE] px-4 py-3.5 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B655D]">
                    Try a supported question
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {DEMO_CONVERSATIONS.map((item) => {
                      const active = item.id === selectedId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className={`sm-btn-secondary text-left text-[11.5px] font-semibold px-3 py-1.5 rounded-full border active:scale-95 ${
                            active
                              ? 'bg-[#1C1917] border-[#1C1917] text-[#FAFAF8] shadow-sm'
                              : 'bg-[#FFFFFF] border-[#DDD7CB] text-[#403C36] hover:border-[#7C3AED] hover:text-[#161513]'
                          }`}
                        >
                          {item.question}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}


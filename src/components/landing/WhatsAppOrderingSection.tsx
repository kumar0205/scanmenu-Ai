import { useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { MessageCircle, MapPin, Wallet, BellRing } from 'lucide-react';
import { EASE_OUT_EXPO, EASE_OUT_QUINT, SpotlightCard } from './motionPrimitives';

const WHATSAPP_HIGHLIGHTS = [
  {
    icon: MessageCircle,
    title: 'Dedicated WhatsApp Business number',
    desc: 'Customers outside the restaurant simply chat with the restaurant’s own WhatsApp number. No app download or account login required.',
  },
  {
    icon: MapPin,
    title: 'Address, zone fee, and summary in chat',
    desc: 'Guests pick dishes, enter their delivery address, see the subtotal, delivery fee, and ETA, and confirm with a single reply.',
  },
  {
    icon: Wallet,
    title: 'Cash on Delivery or UPI at handover',
    desc: 'Simple payment choices right inside the chat before the order is confirmed and sent straight to the restaurant dashboard.',
  },
  {
    icon: BellRing,
    title: 'Live progress updates and easy reordering',
    desc: 'Once confirmed, guests receive order status updates in WhatsApp and can reply MENU anytime to start a new order.',
  },
];

export function WhatsAppOrderingSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const phoneY = useTransform(scrollYProgress, [0, 1], [24, -24]);

  return (
    <section
      ref={sectionRef}
      id="whatsapp-ordering"
      className="scroll-mt-20 border-t border-[#E5E0D8] bg-[#F4F1EA]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          {/* Left Real Screenshot Frame with gentle scroll depth */}
          <motion.div
            style={prefersReduced ? undefined : { y: phoneY }}
            className="lg:col-span-5 flex justify-center order-2 lg:order-1 will-change-transform"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
              whileHover={
                prefersReduced
                  ? undefined
                  : { y: -6, transition: { duration: 0.3, ease: EASE_OUT_EXPO } }
              }
              className="relative w-full max-w-[304px] rounded-[40px] bg-[#161513] p-[11px] border border-[#2E2B26] shadow-[0_32px_70px_-24px_rgba(22,21,19,0.44)]"
            >
              <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-20 h-[5px] rounded-full bg-[#2E2B26] z-10" />
              <div className="rounded-[30px] overflow-hidden bg-[#0E1621]">
                <img
                  src="/whatsapp-ordering-demo.jpg"
                  alt="ScanMenu WhatsApp Business delivery ordering chat showing address entry, Cash on Delivery or UPI selection, order summary, and Order #11 confirmation"
                  loading="lazy"
                  className="w-full h-auto block"
                />
              </div>
            </motion.div>
          </motion.div>

          {/* Right Copy Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.56, ease: EASE_OUT_EXPO }}
            className="lg:col-span-7 space-y-7 text-left order-1 lg:order-2"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-[#EDE9FE] border border-[#C4B5FD] px-3.5 py-1.5">
              <MessageCircle className="w-4 h-4 text-[#5B21B6]" />
              <span className="text-[12px] font-bold text-[#5B21B6]">
                WhatsApp Delivery Ordering
              </span>
            </div>

            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.08] text-[#161513]">
              Not at the Table? Order Delivery Right on WhatsApp.
            </h2>

            <p className="text-[16px] leading-relaxed text-[#57524B] max-w-2xl">
              Alongside in-premise QR dine-in ordering, ScanMenu gives restaurants a dedicated WhatsApp Business ordering flow for customers who want food delivered simply by chatting. Every WhatsApp order lands directly in the same owner and waiter dashboard.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              {WHATSAPP_HIGHLIGHTS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.44, delay: idx * 0.06, ease: EASE_OUT_QUINT }}
                  >
                    <SpotlightCard
                      spotlightColor="rgba(124, 58, 237, 0.09)"
                      className="group h-full rounded-2xl bg-[#FFFFFF] border border-[#E2DCD2] hover:border-[#C4B5FD] p-5 space-y-2.5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-22px_rgba(22,21,19,0.2)]"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#EDE9FE] text-[#5B21B6] flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-105 group-hover:-rotate-3">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="font-heading text-[16px] font-bold text-[#161513]">
                        {item.title}
                      </h3>
                      <p className="text-[13.5px] leading-relaxed text-[#57524B]">
                        {item.desc}
                      </p>
                    </SpotlightCard>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}


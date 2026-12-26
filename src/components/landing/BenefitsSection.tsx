import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { LANDING_PHOTOS } from './landingData';
import { EASE_OUT_EXPO, EASE_OUT_QUINT, ScrollParallaxImage } from './motionPrimitives';

const CUSTOMER_BENEFITS = [
  'Browse menus independently right from your own phone.',
  'Place orders conveniently without repeatedly waving down staff.',
  'Add additional items later through the digital ordering flow.',
  'Explore food categories, Veg/Non-Veg filters, and combo sizes.',
  'Get menu guidance from the AI assistant where enabled.',
  'Enjoy a calmer, more convenient dine-in experience.',
];

const OWNER_BENEFITS = [
  'Simplified menu updates, categories, pricing, and availability.',
  'Centralized visibility into incoming dine-in and delivery orders.',
  'Less reliance on repeated manual order-taking during busy hours.',
  'Improved ordering convenience for seated guests.',
  'Your own digital menu presence under your restaurant’s brand.',
  'Clearer day-to-day organization across tables, staff PINs, and feedback.',
];

export function BenefitsSection() {
  return (
    <section className="border-t border-[#E5E0D8] bg-[#FAFAF8]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28 space-y-20 lg:space-y-28">
        {/* Customer Benefits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.56, ease: EASE_OUT_EXPO }}
            className="lg:col-span-6 order-2 lg:order-1 space-y-6"
          >
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
              For Diners
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.08] text-[#161513]">
              Less Waiting. More Enjoying.
            </h2>
            <p className="text-[15.5px] leading-relaxed text-[#57524B] max-w-lg">
              Dining out should feel relaxed. ScanMenu puts the menu in your guest’s hand the moment they take a seat, so everyone at the table orders at their own pace.
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-2">
              {CUSTOMER_BENEFITS.map((benefit, idx) => (
                <motion.li
                  key={benefit}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.05, ease: EASE_OUT_QUINT }}
                  className="group flex items-start gap-2.5 text-[14.5px] text-[#35312C] font-medium leading-snug"
                >
                  <span className="mt-0.5 w-5 h-5 rounded-full bg-[#EDE9FE] border border-[#C4B5FD] text-[#5B21B6] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110">
                    <Check className="w-3 h-3" strokeWidth={2.75} />
                  </span>
                  <span>{benefit}</span>
                </motion.li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 16 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
            className="lg:col-span-6 order-1 lg:order-2"
          >
            <div className="group overflow-hidden rounded-3xl border border-[#DDD7CB] bg-[#EFECE5] shadow-[0_20px_50px_-28px_rgba(22,21,19,0.28)]">
              <ScrollParallaxImage
                src={LANDING_PHOTOS.platedDining}
                alt="Freshly plated restaurant dishes laid out for relaxed dine-in service"
                containerClassName="w-full h-[300px] sm:h-[380px]"
                className="group-hover:scale-[1.13]"
                offset={24}
              />
            </div>
          </motion.div>
        </div>

        {/* Owner Benefits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center pt-10 border-t border-[#E5E0D8]">
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 16 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
            className="lg:col-span-6"
          >
            <div className="group overflow-hidden rounded-3xl border border-[#DDD7CB] bg-[#EFECE5] shadow-[0_20px_50px_-28px_rgba(22,21,19,0.28)]">
              <ScrollParallaxImage
                src={LANDING_PHOTOS.restaurantStaff}
                alt="Warmly lit modern restaurant interior ready for dinner service"
                containerClassName="w-full h-[300px] sm:h-[380px]"
                className="group-hover:scale-[1.13]"
                offset={24}
              />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.56, ease: EASE_OUT_EXPO }}
            className="lg:col-span-6 space-y-6"
          >
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#6D28D9]">
              For Restaurant Owners
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.08] text-[#161513]">
              Run Your Restaurant Smarter.
            </h2>
            <p className="text-[15.5px] leading-relaxed text-[#57524B] max-w-lg">
              Keep your menu accurate, give your floor staff clearer visibility over active tables, and manage daily operations from a workspace designed for hospitality teams.
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-2">
              {OWNER_BENEFITS.map((benefit, idx) => (
                <motion.li
                  key={benefit}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.05, ease: EASE_OUT_QUINT }}
                  className="group flex items-start gap-2.5 text-[14.5px] text-[#35312C] font-medium leading-snug"
                >
                  <span className="mt-0.5 w-5 h-5 rounded-full bg-[#EDE9FE] border border-[#D4C7FB] text-[#5B21B6] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110">
                    <Check className="w-3 h-3" strokeWidth={2.75} />
                  </span>
                  <span>{benefit}</span>
                </motion.li>
              ))}
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  );
}


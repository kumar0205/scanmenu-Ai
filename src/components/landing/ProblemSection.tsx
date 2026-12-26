import { motion } from 'framer-motion';
import { Clock, PlusCircle, MessageSquareWarning, ClipboardX, LayoutList } from 'lucide-react';
import { LANDING_PHOTOS } from './landingData';
import {
  EASE_OUT_EXPO,
  EASE_OUT_QUINT,
  ScrollParallaxImage,
  SpotlightCard,
} from './motionPrimitives';

const CUSTOMER_PROBLEMS = [
  {
    number: '01',
    icon: Clock,
    title: 'Waiting for a waiter',
    desc: 'Guests sit at the table waiting for someone to bring the menu or return to take the order, especially during peak lunch and dinner hours.',
  },
  {
    number: '02',
    icon: PlusCircle,
    title: 'Difficulty adding extra items',
    desc: 'Mid-meal cravings like an extra garlic naan or cold drink force guests to catch a waiter’s attention all over again.',
  },
  {
    number: '03',
    icon: MessageSquareWarning,
    title: 'Repeated communication',
    desc: 'Dietary preferences, veg or non-veg filters, spice notes, and parcel requests often have to be repeated aloud across multiple visits.',
  },
  {
    number: '04',
    icon: ClipboardX,
    title: 'Manual ordering delays',
    desc: 'Paper menus and manual order handoffs make room for missed items, misheard quantities, and slower communication between table and kitchen.',
  },
];

export function ProblemSection() {
  return (
    <section id="problems" className="scroll-mt-20 border-t border-[#E5E0D8] bg-[#F4F1EA]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left editorial lead + photo */}
          <div className="lg:col-span-5 space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.56, ease: EASE_OUT_EXPO }}
              className="space-y-4"
            >
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
                The Everyday Friction
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.08] text-[#161513]">
                The food is memorable. The ordering process shouldn’t test your guests’ patience.
              </h2>
              <p className="text-[15.5px] leading-relaxed text-[#57524B] max-w-md">
                Most friction at a dine-in table happens before the food even leaves the kitchen. Guests and restaurant teams both feel it during busy service.
              </p>
            </motion.div>

            <motion.figure
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE_OUT_EXPO }}
              className="group overflow-hidden rounded-2xl border border-[#DDD7CB] bg-[#E8E3D9] shadow-[0_14px_34px_-24px_rgba(22,21,19,0.22)]"
            >
              <ScrollParallaxImage
                src={LANDING_PHOTOS.waitingTable}
                alt="Busy restaurant dining room with guests seated across tables during evening service"
                containerClassName="w-full h-[270px] sm:h-[310px]"
                className="group-hover:scale-[1.13]"
                offset={20}
              />
              <figcaption className="px-4 py-3 text-xs font-medium text-[#57524B] bg-[#FAF8F4] border-t border-[#E5E0D8]">
                Peak hours stretch staff attention thin, making simple actions like ordering a drink or checking a price take longer than they should.
              </figcaption>
            </motion.figure>
          </div>

          {/* Right structured problem list (4 customer problems + 1 owner problem) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="border-t border-[#D8D2C6]">
              {CUSTOMER_PROBLEMS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.number}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.48,
                      delay: idx * 0.065,
                      ease: EASE_OUT_QUINT,
                    }}
                    className="group grid grid-cols-12 gap-4 py-7 px-3 -mx-3 rounded-2xl border-b border-[#D8D2C6] items-start transition-all duration-300 ease-out hover:bg-[#FAF8F4]/90"
                  >
                    <div className="col-span-2 sm:col-span-1 flex items-center pt-0.5">
                      <span className="font-heading text-sm font-bold text-[#7C3AED] tabular-nums transition-transform duration-300 ease-out group-hover:translate-x-0.5">
                        {item.number}
                      </span>
                    </div>
                    <div className="col-span-10 sm:col-span-11 space-y-2 transition-transform duration-300 ease-out group-hover:translate-x-1">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-lg bg-transparent group-hover:bg-[#EDE9FE] flex items-center justify-center transition-colors duration-250 shrink-0 -ml-1">
                          <Icon className="w-[18px] h-[18px] text-[#161513] group-hover:text-[#6D28D9] transition-colors duration-250" />
                        </span>
                        <h3 className="font-heading text-xl font-bold tracking-tight text-[#161513]">
                          {item.title}
                        </h3>
                      </div>
                      <p className="text-[15px] leading-relaxed text-[#57524B] max-w-xl">
                        {item.desc}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Problem 5 — Restaurant Management (distinct owner perspective surface) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.54, ease: EASE_OUT_EXPO }}
            >
              <SpotlightCard
                spotlightColor="rgba(167, 139, 250, 0.16)"
                className="group rounded-2xl bg-[#161513] text-[#FAFAF8] p-6 sm:p-8 flex flex-col sm:flex-row gap-5 items-start border border-[#2C2824] transition-transform duration-300 hover:-translate-y-0.5 shadow-[0_18px_40px_-24px_rgba(22,21,19,0.5)]"
              >
                <div className="w-11 h-11 rounded-xl bg-[#272420] border border-[#3B3731] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:border-[#7C3AED]/60">
                  <LayoutList className="w-5 h-5 text-[#A78BFA]" />
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-heading text-xs font-bold tracking-[0.12em] uppercase text-[#A78BFA] tabular-nums">
                      05 · For Restaurant Owners
                    </span>
                  </div>
                  <h3 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-[#FAFAF8]">
                    Keeping menus and incoming orders organized
                  </h3>
                  <p className="text-[14.5px] leading-relaxed text-[#CFCAC2] max-w-xl">
                    Printed menus go out of date the moment a price changes or a dish sells out. Owners need one straightforward workspace to update menu items, generate table QR codes, and follow incoming orders without juggling disconnected tools.
                  </p>
                </div>
              </SpotlightCard>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}


import { motion } from 'framer-motion';
import { EASE_OUT_EXPO, EASE_OUT_QUINT, SpotlightCard } from './motionPrimitives';

const COMPARISON_ROWS = [
  {
    aspect: 'Primary purpose',
    marketplace: 'Food discovery, restaurant marketplace, and delivery coordination.',
    scanmenu: 'Digitizing the restaurant’s own dine-in table ordering experience.',
  },
  {
    aspect: 'Where customers use it',
    marketplace: 'Browsing restaurants remotely from home or work for delivery.',
    scanmenu: 'Seated inside the restaurant, scanning a QR code directly at the table.',
  },
  {
    aspect: 'Menu presentation',
    marketplace: 'Listed alongside other restaurants inside a shared marketplace app.',
    scanmenu: 'Restaurant-branded digital menu opened directly in the guest’s browser.',
  },
  {
    aspect: 'Ordering flow',
    marketplace: 'Marketplace checkout connected to restaurant dispatch and delivery.',
    scanmenu: 'QR-based ordering directly into the restaurant’s own live order screen, including mid-meal extra items.',
  },
  {
    aspect: 'Customer relationship',
    marketplace: 'Marketplace-based customer relationship.',
    scanmenu: 'Direct interaction with the restaurant’s own ordering system and menu.',
  },
  {
    aspect: 'Menu management',
    marketplace: 'Managed within marketplace catalog workflows.',
    scanmenu: 'Restaurant-owned menu presentation, categories, QR cards, and availability management.',
  },
];

export function MarketplaceComparison() {
  return (
    <section id="compare" className="scroll-mt-20 border-t border-[#E5E0D8] bg-[#F4F1EA]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.56, ease: EASE_OUT_EXPO }}
          className="max-w-3xl space-y-4 mb-12"
        >
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
            Category Distinction
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.08] text-[#161513]">
            Not Another Food Delivery App. A Better Way to Order at Your Table.
          </h2>
          <p className="text-[15.5px] leading-relaxed text-[#57524B]">
            Platforms like Swiggy and ScanMenu serve genuinely different moments in a restaurant’s business. One brings delivery discovery; the other improves service inside your dining room.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.56, ease: EASE_OUT_EXPO }}
          className="rounded-3xl border border-[#DDD7CB] bg-[#FFFFFF] overflow-hidden shadow-[0_18px_46px_-26px_rgba(22,21,19,0.2)]"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#E5E0D8] bg-[#FAF8F4]">
                  <th className="py-5 px-6 text-xs font-bold uppercase tracking-[0.12em] text-[#6B655D] w-[24%]">
                    Dimension
                  </th>
                  <th className="py-5 px-6 text-sm font-heading font-bold text-[#403C36] w-[38%]">
                    Food Delivery Marketplaces
                    <span className="block text-[11.5px] font-sans font-medium text-[#7A746A] mt-0.5">
                      e.g., Swiggy
                    </span>
                  </th>
                  <th className="py-5 px-6 text-sm font-heading font-bold text-[#161513] bg-[#F5F3FF] w-[38%]">
                    ScanMenu
                    <span className="block text-[11.5px] font-sans font-semibold text-[#5B21B6] mt-0.5">
                      In-premise dine-in platform
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row, idx) => (
                  <motion.tr
                    key={row.aspect}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.38, delay: idx * 0.045, ease: EASE_OUT_QUINT }}
                    className="group border-b border-[#EFECE6] last:border-b-0 align-top transition-colors duration-200 hover:bg-[#FAF8F4]"
                  >
                    <td className="py-5 px-6 text-[13.5px] font-bold text-[#161513]">
                      {row.aspect}
                    </td>
                    <td className="py-5 px-6 text-[14px] leading-relaxed text-[#57524B]">
                      {row.marketplace}
                    </td>
                    <td className="py-5 px-6 text-[14px] leading-relaxed text-[#2C2824] font-medium bg-[#FAF8FF] group-hover:bg-[#F3EEFF] transition-colors duration-200">
                      {row.scanmenu}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.54, delay: 0.06, ease: EASE_OUT_EXPO }}
          className="mt-8"
        >
          <SpotlightCard
            spotlightColor="rgba(167, 139, 250, 0.16)"
            className="rounded-2xl bg-[#161513] border border-[#2C2824] text-[#FAFAF8] px-6 sm:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_18px_40px_-24px_rgba(22,21,19,0.5)]"
          >
            <p className="font-heading text-lg sm:text-xl font-semibold leading-snug max-w-3xl">
              “Food delivery marketplaces help customers discover restaurants. ScanMenu helps restaurants create a better ordering experience inside their own premises.”
            </p>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  );
}


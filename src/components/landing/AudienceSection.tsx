import { motion } from 'framer-motion';
import { LANDING_PHOTOS } from './landingData';

const AUDIENCES = [
  {
    title: 'Independent restaurants',
    desc: 'Give guests a branded, easy-to-browse digital menu at every table while keeping full control over your categories, pricing, and daily availability.',
    image: LANDING_PHOTOS.bistroInterior,
    alt: 'Cozy independent restaurant dining tables with warm ambient light',
  },
  {
    title: 'Cafes and food outlets',
    desc: 'Handle quick walk-in turnover smoothly with instant QR scanning, clear Veg/Non-Veg filters, and direct browser ordering without app installs.',
    image: LANDING_PHOTOS.cafeService,
    alt: 'Modern cafe counter and seating area with natural daylight',
  },
  {
    title: 'Owners digitizing dine-in ordering',
    desc: 'Move beyond static printed menus and manual slips with printable QR standees, waiter PIN access, live order tracking, and optional AI menu assistance.',
    image: LANDING_PHOTOS.diningRoom,
    alt: 'Full-service restaurant interior prepared for dine-in guests',
  },
];

export function AudienceSection() {
  return (
    <section className="border-t border-[#E5E0D8] bg-[#F4F1EA]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <div className="max-w-2xl space-y-3 mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
            Who Is It For
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight leading-[1.1] text-[#161513]">
            Designed for teams that care about the dining room.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {AUDIENCES.map((item, idx) => (
            <motion.article
              key={item.title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.45,
                delay: idx * 0.08,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="rounded-3xl bg-[#FFFFFF] border border-[#E2DCD2] overflow-hidden flex flex-col"
            >
              <img
                src={item.image}
                alt={item.alt}
                loading="lazy"
                className="w-full h-48 object-cover"
              />
              <div className="p-6 space-y-2.5 flex-1">
                <h3 className="font-heading text-xl font-bold tracking-tight text-[#161513]">
                  {item.title}
                </h3>
                <p className="text-[14.5px] leading-relaxed text-[#57524B]">
                  {item.desc}
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}


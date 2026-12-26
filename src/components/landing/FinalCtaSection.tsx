import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { ScanMenuLogo } from '../ui/ScanMenuLogo';
import { LIVE_DASHBOARD_PATH, LOGIN_PATH } from './landingData';
import { EASE_OUT_EXPO, MagneticWrap, SpotlightCard } from './motionPrimitives';

export function FinalCtaSection() {
  return (
    <section className="border-t border-[#E5E0D8] bg-[#FAFAF8]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.985 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
        >
          <SpotlightCard
            spotlightColor="rgba(167, 139, 250, 0.22)"
            className="rounded-[32px] bg-[#161513] border border-[#2D2924] text-[#FAFAF8] px-6 sm:px-12 lg:px-16 py-14 sm:py-20 shadow-[0_30px_70px_-30px_rgba(22,21,19,0.52)]"
          >
            {/* Atmospheric drifting violet glow */}
            <div
              aria-hidden="true"
              className="sm-aura-drift pointer-events-none absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full bg-[#7C3AED]/30 blur-3xl z-0"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 left-1/4 w-[320px] h-[320px] rounded-full bg-[#5B21B6]/20 blur-3xl z-0"
            />

            <div className="max-w-3xl space-y-6 relative z-10">
              <div className="inline-flex items-center gap-2.5">
                <ScanMenuLogo className="w-8 h-8 rounded-lg shadow-sm" />
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#C4B5FD]">
                  ScanMenu
                </span>
              </div>
              <h2 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.06] text-[#FAFAF8]">
                Give Your Customers a Better Way to Order.
              </h2>
              <p className="text-[16px] sm:text-[17.5px] leading-relaxed text-[#CEC8BE] max-w-2xl">
                Bring your restaurant’s menu and ordering experience into one simple digital platform.
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-2">
                <MagneticWrap strength={0.18} className="w-full sm:w-auto">
                  <Link
                    to={LIVE_DASHBOARD_PATH}
                    className="sm-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FAFAF8] font-bold text-[15px] px-7 py-3.5 rounded-xl shadow-[0_12px_30px_-10px_rgba(124,58,237,0.5)]"
                  >
                    <span>Explore ScanMenu</span>
                    <ArrowRight className="w-4 h-4 sm-arrow" />
                  </Link>
                </MagneticWrap>
                <Link
                  to={LOGIN_PATH}
                  className="sm-btn-secondary inline-flex items-center justify-center gap-2 bg-[#272420] hover:bg-[#35312B] text-[#FAFAF8] border border-[#3E3932] hover:border-[#5C554C] font-bold text-[15px] px-7 py-3.5 rounded-xl"
                >
                  Get Started
                </Link>
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  );
}


import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ScanMenuLogo } from '../ui/ScanMenuLogo';
import { LIVE_DASHBOARD_PATH, LOGIN_PATH } from './landingData';

export function FinalCtaSection() {
  return (
    <section className="border-t border-[#E5E0D8] bg-[#FAFAF8]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <div className="rounded-[32px] bg-[#161513] text-[#FAFAF8] px-6 sm:px-12 lg:px-16 py-14 sm:py-20 relative overflow-hidden">
          <div className="max-w-3xl space-y-6 relative z-10">
            <div className="inline-flex items-center gap-2.5">
              <ScanMenuLogo className="w-8 h-8 rounded-lg" />
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#A78BFA]">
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
              <Link
                to={LIVE_DASHBOARD_PATH}
                className="inline-flex items-center justify-center gap-2 bg-[#7C3AED] hover:bg-[#5B21B6] text-[#FAFAF8] font-bold text-[15px] px-7 py-3.5 rounded-xl transition-colors"
              >
                Explore ScanMenu
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={LOGIN_PATH}
                className="inline-flex items-center justify-center gap-2 bg-[#272420] hover:bg-[#35312B] text-[#FAFAF8] border border-[#3E3932] font-bold text-[15px] px-7 py-3.5 rounded-xl transition-colors"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}


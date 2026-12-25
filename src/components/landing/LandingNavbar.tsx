import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { ScanMenuLogo } from '../ui/ScanMenuLogo';
import { NAV_LINKS, LIVE_DASHBOARD_PATH, LOGIN_PATH } from './landingData';

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-colors duration-200 ${
        scrolled
          ? 'bg-[#FAFAF8]/95 backdrop-blur-md border-b border-[#E5E0D8]'
          : 'bg-[#FAFAF8]/85 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <a href="#top" className="flex items-center gap-2.5 shrink-0 group focus:outline-none">
          <ScanMenuLogo className="w-8 h-8 rounded-lg shadow-sm group-hover:scale-[1.04] transition-transform" />
          <span className="font-heading font-bold text-xl tracking-tight text-[#161513]">
            ScanMenu
          </span>
        </a>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-5 xl:gap-7">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[13.5px] font-semibold text-[#57524B] hover:text-[#161513] transition-colors whitespace-nowrap"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <Link
            to={LOGIN_PATH}
            className="text-[13.5px] font-semibold text-[#403C36] hover:text-[#161513] px-3 py-2 rounded-lg transition-colors"
          >
            Sign In
          </Link>
          <Link
            to={LIVE_DASHBOARD_PATH}
            className="inline-flex items-center gap-1.5 bg-[#161513] hover:bg-[#2C2925] text-[#FAFAF8] text-[13.5px] font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Explore ScanMenu
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E5E0D8] text-[#161513] hover:bg-[#F2EFE9] transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden overflow-hidden border-t border-[#E5E0D8] bg-[#FAFAF8]"
          >
            <div className="px-5 py-4 space-y-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block py-2.5 text-sm font-semibold text-[#403C36] hover:text-[#161513] border-b border-[#EFECE6] last:border-b-0"
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-4 flex flex-col gap-2.5">
                <Link
                  to={LIVE_DASHBOARD_PATH}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 bg-[#161513] text-[#FAFAF8] text-sm font-semibold px-4 py-3 rounded-lg"
                >
                  Explore ScanMenu
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={LOGIN_PATH}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center bg-[#F2EFE9] text-[#161513] text-sm font-semibold px-4 py-3 rounded-lg"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}


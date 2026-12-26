import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { ScanMenuLogo } from '../ui/ScanMenuLogo';
import { NAV_LINKS, LIVE_DASHBOARD_PATH, LOGIN_PATH } from './landingData';
import { EASE_OUT_EXPO, ScrollProgressBar } from './motionPrimitives';

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string>('');

  useEffect(() => {
    const sectionIds = NAV_LINKS.map((l) => l.href.replace('#', ''));
    let rafId: number | null = null;

    const updateActiveSection = () => {
      rafId = null;
      const scrollY = window.scrollY;
      setScrolled(scrollY > 12);

      // Still at hero above first section
      const firstSection = document.getElementById(sectionIds[0]);
      if (firstSection && scrollY < firstSection.offsetTop - 160) {
        setActiveHref('');
        return;
      }

      // Near bottom of page: always highlight last section (Contact)
      const nearBottom =
        window.innerHeight + scrollY >= document.documentElement.scrollHeight - 80;
      if (nearBottom) {
        setActiveHref(NAV_LINKS[NAV_LINKS.length - 1].href);
        return;
      }

      // Single reading line ~28% below top of viewport (just under sticky navbar)
      const marker = Math.max(120, Math.min(260, window.innerHeight * 0.28));
      let current = '';

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= marker) {
          current = `#${id}`;
        }
      }

      setActiveHref(current);
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? 'bg-[#FAFAF8]/92 backdrop-blur-md border-b border-[#E5E0D8] shadow-[0_6px_24px_-18px_rgba(22,21,19,0.22)]'
          : 'bg-[#FAFAF8]/80 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <a
          href="#top"
          className="flex items-center gap-2.5 shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-lg"
        >
          <ScanMenuLogo className="w-8 h-8 rounded-lg shadow-sm transition-transform duration-300 ease-out group-hover:scale-[1.07] group-hover:-rotate-3" />
          <span className="font-heading font-bold text-xl tracking-tight text-[#161513]">
            ScanMenu
          </span>
        </a>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 xl:gap-1.5">
          {NAV_LINKS.map((link) => {
            const isActive = activeHref === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setActiveHref(link.href)}
                className={`relative px-2.5 xl:px-3 py-1.5 rounded-lg text-[13.5px] font-semibold whitespace-nowrap transition-colors duration-200 ${
                  isActive
                    ? 'text-[#161513]'
                    : 'text-[#57524B] hover:text-[#161513]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sm-nav-active-pill"
                    transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
                    className="absolute inset-0 rounded-lg bg-[#EFECE5] border border-[#E2DCD2]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 sm-underline-link">{link.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="hidden sm:flex items-center gap-2.5 shrink-0">
          <Link
            to={LOGIN_PATH}
            className="sm-btn-secondary text-[13.5px] font-semibold text-[#403C36] hover:text-[#161513] hover:bg-[#F1EDE5] border border-transparent hover:border-[#E2DCD2] px-3.5 py-2 rounded-lg"
          >
            Sign In
          </Link>
          <Link
            to={LIVE_DASHBOARD_PATH}
            className="sm-btn-primary sm-btn-dark inline-flex items-center gap-1.5 bg-[#161513] hover:bg-[#26231F] text-[#FAFAF8] text-[13.5px] font-semibold px-4 py-2 rounded-lg"
          >
            <span>Explore ScanMenu</span>
            <ArrowRight className="w-3.5 h-3.5 sm-arrow" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="sm-btn-secondary lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E5E0D8] text-[#161513] hover:bg-[#F2EFE9]"
        >
          {mobileOpen ? (
            <X className="w-5 h-5 transition-transform duration-200 rotate-0" />
          ) : (
            <Menu className="w-5 h-5 transition-transform duration-200" />
          )}
        </button>
      </div>

      {/* Smooth scroll progress hairline */}
      <ScrollProgressBar />

      {/* Mobile drawer using grid-template-rows (no layout height animation) */}
      <div
        className="sm-accordion lg:hidden border-b border-transparent data-[open=true]:border-[#E5E0D8] bg-[#FAFAF8]"
        data-open={mobileOpen ? 'true' : 'false'}
        aria-hidden={!mobileOpen}
      >
        <div className="sm-accordion-inner">
          <div className="px-5 py-4 space-y-1">
            {NAV_LINKS.map((link) => {
              const isActive = activeHref === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  tabIndex={mobileOpen ? 0 : -1}
                  className={`flex items-center justify-between py-2.5 text-sm font-semibold border-b border-[#EFECE6] last:border-b-0 transition-colors ${
                    isActive
                      ? 'text-[#7C3AED]'
                      : 'text-[#403C36] hover:text-[#161513]'
                  }`}
                >
                  <span>{link.label}</span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" aria-hidden="true" />
                  )}
                </a>
              );
            })}
            <div className="pt-4 flex flex-col gap-2.5">
              <Link
                to={LIVE_DASHBOARD_PATH}
                onClick={() => setMobileOpen(false)}
                tabIndex={mobileOpen ? 0 : -1}
                className="sm-btn-primary sm-btn-dark inline-flex items-center justify-center gap-2 bg-[#161513] text-[#FAFAF8] text-sm font-semibold px-4 py-3 rounded-lg"
              >
                <span>Explore ScanMenu</span>
                <ArrowRight className="w-4 h-4 sm-arrow" />
              </Link>
              <Link
                to={LOGIN_PATH}
                onClick={() => setMobileOpen(false)}
                tabIndex={mobileOpen ? 0 : -1}
                className="sm-btn-secondary inline-flex items-center justify-center bg-[#F2EFE9] text-[#161513] text-sm font-semibold px-4 py-3 rounded-lg"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}


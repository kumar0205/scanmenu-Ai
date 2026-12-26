import { Link } from 'react-router-dom';
import { ScanMenuLogo } from '../ui/ScanMenuLogo';
import {
  LIVE_MENU_PATH,
  LIVE_DASHBOARD_PATH,
  LOGIN_PATH,
  NAV_LINKS,
  CONTACT_EMAIL,
} from './landingData';
import { Reveal } from './motionPrimitives';

export function LandingFooter() {
  return (
    <footer className="border-t border-[#E5E0D8] bg-[#F4F1EA] text-[#4C4740]">
      <Reveal y={14} duration={0.48} className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <a href="#top" className="group inline-flex items-center gap-2.5">
              <ScanMenuLogo className="w-8 h-8 rounded-lg transition-transform duration-300 ease-out group-hover:scale-[1.06] group-hover:-rotate-3" />
              <span className="font-heading font-bold text-xl tracking-tight text-[#161513]">
                ScanMenu
              </span>
            </a>
            <p className="text-[14px] leading-relaxed text-[#57524B] max-w-sm">
              Your Restaurant. Your Menu. Your Customers. Your Control. QR-powered dine-in menus, direct ordering, owner management tools, and RAG-powered menu assistance.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#161513]">
              Product
            </p>
            <ul className="space-y-2 text-[14px] font-medium">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="sm-underline-link hover:text-[#161513] transition-colors">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#161513]">
              Explore & Access
            </p>
            <ul className="space-y-2 text-[14px] font-medium">
              <li>
                <Link to={LIVE_MENU_PATH} className="sm-underline-link hover:text-[#161513] transition-colors">
                  Live Customer Menu (Spice Restaurant)
                </Link>
              </li>
              <li>
                <Link to={LIVE_DASHBOARD_PATH} className="sm-underline-link hover:text-[#161513] transition-colors">
                  Live Owner Dashboard Demo
                </Link>
              </li>
              <li>
                <Link to={LOGIN_PATH} className="sm-underline-link hover:text-[#161513] transition-colors">
                  Owner & Waiter Sign In
                </Link>
              </li>
              <li>
                <a href={`mailto:${CONTACT_EMAIL}`} className="sm-underline-link hover:text-[#161513] transition-colors">
                  {CONTACT_EMAIL}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#DED8CC] flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] font-medium text-[#6B655D]">
          <p>© {new Date().getFullYear()} ScanMenu. All rights reserved.</p>
          <p>Built for restaurants, cafes, and dine-in hospitality teams.</p>
        </div>
      </Reveal>
    </footer>
  );
}


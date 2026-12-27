import { useState, useEffect } from 'react';
import { Navigate, Outlet, Link } from 'react-router-dom';
import { ExternalLink, LogIn, Sparkles, Lock } from 'lucide-react';
import { AdminSidebar } from './AdminSidebar';
import { useAuthContext } from '../../context/AuthContext';
import { PREVIEW_RESTAURANT_SLUG } from '../../lib/previewData';
import { clsx } from 'clsx';
import ScanMenuLoader from '../ui/ScanMenuLoader';

export function AdminLayout() {
  const { user, userRole, loading, isDemo, isDemoLocked, restaurant } = useAuthContext();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('sidebar-collapsed') === 'true';
  });

  const toggleCollapse = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('sidebar-collapsed', String(next));
      return next;
    });
  };

  // Listen for sidebar open events dispatched by AdminHeader's hamburger button
  useEffect(() => {
    const handler = () => setIsSidebarOpen(true);
    window.addEventListener('admin-open-sidebar', handler);
    return () => window.removeEventListener('admin-open-sidebar', handler);
  }, []);

  // Lock background scroll while mobile drawer is open
  useEffect(() => {
    if (!isSidebarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [isSidebarOpen]);

  if (loading) {
    return <ScanMenuLoader />;
  }

  // In demo mode, always allow access
  const ALLOWED_ROLES = ['owner', 'superAdmin', 'waiter'];
  if (!isDemo && (!user || user.isAnonymous || !ALLOWED_ROLES.includes(userRole ?? ''))) return <Navigate to="/login" replace />;

  return (
    <div className="scanmenu-admin min-h-screen bg-[#F8FAFC] dark:bg-premium-bg flex flex-col lg:flex-row text-slate-900 dark:text-premium-text transition-colors duration-200">
      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[1px] z-[60] lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <AdminSidebar 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)} 
        isCollapsed={isCollapsed}
        onToggleCollapse={toggleCollapse}
      />
      
      {/* Main Content Area */}
      <main className={clsx(
        "flex-1 min-w-0 min-h-screen transition-all duration-300",
        isCollapsed ? "lg:ml-20" : "lg:ml-64"
      )}>
        {isDemo && (
          <div className={clsx(
            'border-b px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs',
            isDemoLocked
              ? 'bg-rose-500/10 border-rose-500/25'
              : 'bg-amber-500/10 border-amber-500/25'
          )}>
            <div className={clsx(
              'flex items-center gap-2 font-medium',
              isDemoLocked
                ? 'text-rose-800 dark:text-rose-300'
                : 'text-amber-800 dark:text-amber-300'
            )}>
              <span className={clsx(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] uppercase tracking-wider shrink-0',
                isDemoLocked
                  ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                  : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
              )}>
                {isDemoLocked ? <Lock className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                {isDemoLocked ? 'Read-Only Locked' : 'Preview Mode'}
              </span>
              <span>
                {isDemoLocked ? (
                  <>
                    <strong>{restaurant?.name || 'Dummy Restaurant'}</strong> — Settings, Menu &amp; Tables are locked (read-only). Orders, Ratings &amp; Analytics work normally.
                  </>
                ) : (
                  <>
                    <strong>Dummy Restaurant</strong> — Place an order by scanning a table QR in Tables to check it working live.
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`/${restaurant?.slug || PREVIEW_RESTAURANT_SLUG}?table=1&p=sp01`}
                target="_blank"
                rel="noreferrer"
                className={clsx(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-white font-bold text-[11px] transition-colors',
                  isDemoLocked
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-amber-500 hover:bg-amber-600'
                )}
              >
                Open Table 1 Menu <ExternalLink className="w-3 h-3" />
              </a>
              <Link
                to="/login"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-[11px] hover:opacity-90 transition-opacity"
              >
                <LogIn className="w-3 h-3" /> Owner Sign In
              </Link>
            </div>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}

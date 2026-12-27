import { useState, useEffect } from 'react';
import { Navigate, Outlet, Link } from 'react-router-dom';
import { ExternalLink, RotateCcw, LogIn, Sparkles } from 'lucide-react';
import { AdminSidebar } from './AdminSidebar';
import { useAuthContext } from '../../context/AuthContext';
import { previewStore } from '../../lib/previewStore';
import { PREVIEW_RESTAURANT_SLUG } from '../../lib/previewData';
import toast from 'react-hot-toast';
import { clsx } from 'clsx';
import ScanMenuLoader from '../ui/ScanMenuLoader';

export function AdminLayout() {
  const { user, userRole, loading, isDemo } = useAuthContext();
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
          <div className="bg-amber-500/10 border-b border-amber-500/25 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-medium">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-[10px] uppercase tracking-wider shrink-0">
                <Sparkles className="w-3 h-3" /> Preview Mode
              </span>
              <span>
                <strong>Dummy Restaurant</strong> — Place an order by scanning a table QR in Tables to verify it working live.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`/${PREVIEW_RESTAURANT_SLUG}?table=1&p=sp01`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] transition-colors"
              >
                Open Table 1 Menu <ExternalLink className="w-3 h-3" />
              </a>
              <button
                onClick={() => {
                  previewStore.resetPreviewStore();
                  toast.success('Preview demo reset to defaults');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/70 dark:bg-premium-card border border-amber-500/30 text-amber-900 dark:text-amber-200 hover:bg-white dark:hover:bg-premium-hover font-semibold text-[11px] transition-colors"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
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

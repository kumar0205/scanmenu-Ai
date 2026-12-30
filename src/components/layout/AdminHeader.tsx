import { ReactNode, useState, useEffect, useMemo, useRef } from 'react';
import { Bell, RefreshCw, Sun, Moon, Calendar, LogOut, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthContext } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { signOut } from 'firebase/auth';
import { auth } from '../../firebase/config';
import { DEMO_LOCKED_MESSAGE } from '../../hooks/useDemoAccess';

interface AdminHeaderProps {
  title: string;
  children?: ReactNode;
  showDatePicker?: boolean;
  showStoreToggle?: boolean;
  showProfile?: boolean;
}

export function AdminHeader({ title, children, showDatePicker = true, showStoreToggle = true, showProfile = true }: AdminHeaderProps) {
  const navigate = useNavigate();
  const { restaurant, user, isDemo, isDemoLocked, globalStartDate, globalEndDate, setGlobalDateRange } = useAuthContext();
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const handleSignOut = async () => {
    if (isDemo) {
      setIsProfileOpen(false);
      navigate('/login');
      return;
    }
    try {
      await signOut(auth);
      toast.success('Logged out successfully');
    } catch (err) {
      console.error('Failed to log out:', err);
      toast.error('Failed to log out');
    }
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    }
    if (isProfileOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfileOpen]);

  const isStoreOpen = restaurant?.settings?.ordering?.qr !== false || restaurant?.settings?.ordering?.delivery === true;

  const handleToggleStore = async () => {
    if (!restaurant?.id) return;
    if (isDemoLocked) {
      toast.error(DEMO_LOCKED_MESSAGE);
      return;
    }
    try {
      const nextState = !isStoreOpen;
      const restRef = doc(db, 'restaurants', restaurant.id);
      await setDoc(
        restRef,
        {
          settings: {
            ...(restaurant.settings ?? {
              ordering: { qr: nextState, delivery: nextState },
              fees: { platformFee: 5, deliveryFee: 30 },
              delivery: { radius: 8, minimumOrder: 150, zones: [] },
              ai: { autoOrder: true },
            }),
            ordering: {
              qr: nextState,
              delivery: nextState,
            },
          },
        },
        { merge: true }
      );
      toast.success(
        nextState 
          ? 'Store Opened! Online delivery and QR Dine-In are enabled.' 
          : 'Store Closed! Online delivery and QR Dine-In are disabled.',
        { icon: '🏪' }
      );
    } catch (err) {
      console.error("Failed to toggle store status:", err);
      toast.error('Failed to change store status');
    }
  };

  // Initialize temp inputs when popover opens
  const [tempMode, setTempMode] = useState<'single' | 'range'>(globalStartDate === globalEndDate ? 'single' : 'range');
  const [tempStart, setTempStart] = useState(globalStartDate);
  const [tempEnd, setTempEnd] = useState(globalEndDate);

  // Reset temp inputs when global state changes or popover opens
  useEffect(() => {
    setTempStart(globalStartDate);
    setTempEnd(globalEndDate);
    setTempMode(globalStartDate === globalEndDate ? 'single' : 'range');
  }, [globalStartDate, globalEndDate, isPopoverOpen]);

  // Click outside to close popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsPopoverOpen(false);
      }
    }
    if (isPopoverOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isPopoverOpen]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
    toast.success(`${nextTheme === 'dark' ? 'Dark' : 'Light'} mode activated!`, { id: 'theme-toast' });
  };

  const handleRefresh = () => {
    toast.success('Dashboard metrics synchronized!', { icon: '🔄' });
  };

  const gapDays = useMemo(() => {
    if (!tempStart || !tempEnd) return 0;
    const start = new Date(tempStart);
    const end = new Date(tempEnd);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }, [tempStart, tempEnd]);

  const isTempRangeInvalid = tempMode === 'range' && gapDays > 30;

  const formatDateDMY = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  };

  const formattedDateRange = useMemo(() => {
    if (globalStartDate === globalEndDate) {
      return formatDateDMY(globalStartDate);
    }
    return `${formatDateDMY(globalStartDate)} - ${formatDateDMY(globalEndDate)}`;
  }, [globalStartDate, globalEndDate]);

  const handleApply = () => {
    if (tempMode === 'single') {
      setGlobalDateRange(tempStart, tempStart);
      toast.success(`Date applied: ${formatDateDMY(tempStart)}`);
    } else {
      if (isTempRangeInvalid) return;
      setGlobalDateRange(tempStart, tempEnd);
      toast.success(`Date range applied: ${formatDateDMY(tempStart)} - ${formatDateDMY(tempEnd)}`);
    }
    setIsPopoverOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 min-h-[56px] border-b border-slate-200 dark:border-premium-border flex items-center justify-between px-3 sm:px-6 lg:px-8 bg-white/95 dark:bg-premium-sidebar/90 backdrop-blur-md select-none transition-colors duration-200 gap-2">
      {/* Left section: Breadcrumbs & Date Selector */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {/* Mobile hamburger */}
        <button
          className="lg:hidden w-9 h-9 flex items-center justify-center text-slate-700 dark:text-premium-text bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border rounded-lg hover:bg-slate-100 dark:hover:bg-premium-hover transition shrink-0 mr-1"
          onClick={() => window.dispatchEvent(new CustomEvent('admin-open-sidebar'))}
          aria-label="Open sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-premium-muted whitespace-nowrap min-w-0">
          <span className="hidden sm:inline">Admin</span>
          <span className="hidden sm:inline">/</span>
          <span className="text-slate-950 dark:text-premium-text font-bold truncate">{title}</span>
        </div>
        {showDatePicker && (
          <div className="relative ml-1 sm:ml-3 border-l border-slate-200 dark:border-premium-border pl-1 sm:pl-3 select-none shrink-0" ref={popoverRef}>
            <button
              onClick={() => setIsPopoverOpen(!isPopoverOpen)}
              className="flex items-center gap-1.5 bg-slate-55/10 hover:bg-slate-100 dark:bg-premium-bg dark:hover:bg-premium-hover border border-slate-200 dark:border-premium-border px-2 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-premium-text transition shadow-sm shrink-0 whitespace-nowrap max-w-[130px] sm:max-w-none"
            >
              <Calendar className="w-3.5 h-3.5 text-premium-primary shrink-0" />
              <span className="whitespace-nowrap truncate">{formattedDateRange}</span>
            </button>

            {isPopoverOpen && (
              <div className="absolute left-0 mt-2 w-[min(290px,calc(100vw-2rem))] bg-white dark:bg-premium-sidebar border border-slate-200 dark:border-premium-border rounded-2xl p-4 shadow-xl z-50 text-left space-y-4 transition-all duration-150 transform origin-top-left">
                {/* Popover Header/Mode selector */}
                <div className="flex bg-slate-100 dark:bg-premium-bg p-1 rounded-xl">
                  <button
                    onClick={() => {
                      setTempMode('single');
                      setTempEnd(tempStart);
                    }}
                    className={`flex-1 text-center py-1.5 text-[11px] font-bold rounded-lg transition ${
                      tempMode === 'single'
                        ? 'bg-white dark:bg-premium-card text-premium-primary shadow-sm'
                        : 'text-slate-500 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text'
                    }`}
                  >
                    Single Date
                  </button>
                  <button
                    onClick={() => setTempMode('range')}
                    className={`flex-1 text-center py-1.5 text-[11px] font-bold rounded-lg transition ${
                      tempMode === 'range'
                        ? 'bg-white dark:bg-premium-card text-premium-primary shadow-sm'
                        : 'text-slate-500 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text'
                    }`}
                  >
                    Date Range
                  </button>
                </div>

                {/* Popover Date Inputs */}
                {tempMode === 'single' ? (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 dark:text-premium-muted uppercase tracking-wider">Select Date</label>
                    <input
                      type="date"
                      value={tempStart}
                      onChange={(e) => {
                        if (e.target.value) {
                          setTempStart(e.target.value);
                          setTempEnd(e.target.value);
                        }
                      }}
                      className="w-full bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-700 dark:text-premium-text text-xs font-bold rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-premium-primary transition"
                    />
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 dark:text-premium-muted uppercase tracking-wider">Start Date</label>
                      <input
                        type="date"
                        value={tempStart}
                        onChange={(e) => {
                          if (e.target.value) setTempStart(e.target.value);
                        }}
                        className="w-full bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-700 dark:text-premium-text text-xs font-bold rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-premium-primary transition"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 dark:text-premium-muted uppercase tracking-wider">End Date</label>
                      <input
                        type="date"
                        value={tempEnd}
                        onChange={(e) => {
                          if (e.target.value) setTempEnd(e.target.value);
                        }}
                        className="w-full bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-700 dark:text-premium-text text-xs font-bold rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-premium-primary transition"
                      />
                    </div>

                    {isTempRangeInvalid && (
                      <p className="text-[11px] font-semibold text-premium-danger">
                        Exceeds 30 days gap limit ({gapDays} days).
                      </p>
                    )}
                  </div>
                )}

                {/* Popover Footer Action */}
                <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-premium-border/40">
                  <button
                    onClick={() => setIsPopoverOpen(false)}
                    className="flex-1 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-premium-muted dark:hover:text-premium-text bg-slate-100 dark:bg-premium-bg hover:bg-slate-200 dark:hover:bg-premium-hover rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleApply}
                    disabled={isTempRangeInvalid}
                    className="flex-1 py-2 text-xs font-bold text-white bg-premium-primary hover:bg-blue-650 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition shadow-premium"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>



      {/* Right section: Actions, Switcher, Profile */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Children Actions (e.g. + Place Order) */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {children}
        </div>

        {/* Restaurant Switcher & Status Toggle */}
        {showStoreToggle && restaurant && (
          <div className="flex items-center gap-1.5 sm:gap-3 px-2 sm:px-3 py-1.5 bg-slate-50 dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-xl shrink-0">
            <div className="hidden md:flex items-center">
              <span className="truncate max-w-[140px] text-xs font-bold text-slate-800 dark:text-premium-text">
                {restaurant.name}
              </span>
            </div>
            
            <div className="flex items-center gap-1.5 sm:gap-2 md:border-l md:border-slate-200 md:dark:border-premium-border md:pl-2.5 shrink-0 select-none">
              <span className={`w-2 h-2 rounded-full shrink-0 ${isStoreOpen ? 'bg-premium-success animate-pulse' : 'bg-premium-danger'}`} />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-550 dark:text-premium-muted hidden sm:inline whitespace-nowrap">
                {isStoreOpen ? 'Open' : 'Closed'}
              </span>
              <button
                onClick={handleToggleStore}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  isStoreOpen ? 'bg-premium-primary' : 'bg-slate-350 dark:bg-slate-700'
                }`}
                title={isStoreOpen ? "Close Restaurant (Disable ordering)" : "Open Restaurant (Enable ordering)"}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    isStoreOpen ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {/* Profile Card & Popover Dropdown */}
        {showProfile && <div className="relative" ref={profileRef}>
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="w-8 h-8 rounded-full bg-premium-primary/10 border border-premium-primary/30 flex items-center justify-center text-xs font-bold text-premium-primary select-none hover:border-premium-primary transition focus:outline-none overflow-hidden"
            aria-label="Restaurant Profile"
          >
            {restaurant?.logoUrl ? (
              <img
                src={restaurant.logoUrl}
                alt={restaurant.name || 'Restaurant logo'}
                className="w-full h-full object-cover"
              />
            ) : (
              restaurant?.name?.charAt(0).toUpperCase() ||
              user?.displayName?.charAt(0).toUpperCase() ||
              user?.email?.charAt(0).toUpperCase() ||
              'R'
            )}
          </button>

          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-[240px] bg-white dark:bg-premium-sidebar border border-slate-200 dark:border-premium-border rounded-2xl p-4 shadow-xl z-50 text-left space-y-3.5 transition-all duration-150 transform origin-top-right">
              {/* User Header */}
              <div className="border-b border-slate-100 dark:border-premium-border/40 pb-2.5">
                <p className="text-xs font-bold text-slate-800 dark:text-premium-text truncate">
                  {restaurant?.name || user?.displayName || 'Administrator'}
                </p>
                <p className="text-[10px] font-medium text-slate-400 dark:text-premium-muted truncate mt-0.5">
                  {isDemo ? (restaurant?.slug ? `/${restaurant.slug}` : 'Preview mode') : (user?.email || 'admin@scanmenu.com')}
                </p>
              </div>

              {/* Menu items */}
              <div className="space-y-1 select-none">
                {/* Dark Mode Switcher */}
                <button
                  onClick={toggleTheme}
                  className="w-full flex items-center justify-between py-2 text-xs font-bold text-slate-700 dark:text-premium-text hover:text-premium-primary dark:hover:text-premium-primary transition"
                >
                  <div className="flex items-center gap-2">
                    {theme === 'dark' ? <Sun className="w-4 h-4 text-premium-warning" /> : <Moon className="w-4 h-4 text-slate-500" />}
                    <span>Dark Mode</span>
                  </div>
                  <div className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out ${theme === 'dark' ? 'bg-premium-primary' : 'bg-slate-200 dark:bg-slate-700'}`}>
                    <span className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${theme === 'dark' ? 'translate-x-3' : 'translate-x-0'}`} />
                  </div>
                </button>

                {/* Notifications Row */}
                <button
                  onClick={() => {
                    toast('No unread alerts today', { icon: '🔔' });
                    setIsProfileOpen(false);
                  }}
                  className="w-full flex items-center justify-between py-2 text-xs font-bold text-slate-700 dark:text-premium-text hover:text-premium-primary dark:hover:text-premium-primary transition relative"
                >
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-slate-500" />
                    <span>Notifications</span>
                  </div>
                  <span className="w-2 h-2 bg-premium-primary rounded-full border border-white dark:border-premium-sidebar" />
                </button>

                {/* Sync Data Row */}
                <button
                  onClick={() => {
                    handleRefresh();
                    setIsProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2 py-2 text-xs font-bold text-slate-700 dark:text-premium-text hover:text-premium-primary dark:hover:text-premium-primary transition"
                >
                  <RefreshCw className="w-4 h-4 text-slate-500" />
                  <span>Sync Data</span>
                </button>

                {/* Logout Row */}
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 py-2 text-xs font-bold text-premium-danger hover:text-red-650 transition border-t border-slate-100 dark:border-premium-border/40 pt-2.5 mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{isDemo ? 'Owner Sign In' : 'Sign Out'}</span>
                </button>
              </div>
            </div>
          )}
        </div>}
      </div>
    </header>
  );
}

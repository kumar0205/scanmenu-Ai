import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  QrCode,
  ClipboardList,
  BarChart2,
  CheckCircle2,
  UtensilsCrossed,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { doc, getDoc } from 'firebase/firestore';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { ScanMenuLogo } from '../components/ui/ScanMenuLogo';
import { signIn, resetPassword, signOut } from '../firebase/auth';
import { validateAndSignInStaff } from '../firebase/staffAuth';
import { db } from '../firebase/config';
import { useAuthContext } from '../context/AuthContext';
import { EASE_OUT_EXPO, SpotlightCard } from '../components/landing/motionPrimitives';

type RoleTab = 'owner' | 'waiter';

const ROLES: ReadonlyArray<{
  id: RoleTab;
  label: string;
  subtitle: string;
  iconSrc: string;
}> = [
  {
    id: 'owner',
    label: 'Owner',
    subtitle: 'Full restaurant dashboard & settings',
    iconSrc: '/owner-icon.png',
  },
  {
    id: 'waiter',
    label: 'Waiter',
    subtitle: 'Manage active orders with restaurant PIN',
    iconSrc: '/waiter-icon.png',
  },
];

function MaskedRoleIcon({ src, label, active }: { src: string; label: string; active: boolean }) {
  return (
    <span
      role="img"
      aria-label={label}
      className="w-5 h-5 inline-block shrink-0 transition-colors duration-200"
      style={{
        backgroundColor: active ? '#7C3AED' : '#64748B',
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
      }}
    />
  );
}

const HIGHLIGHTS = [
  {
    icon: QrCode,
    title: 'QR & WhatsApp ordering',
    desc: 'Instant table menus and direct delivery orders in one queue.',
  },
  {
    icon: ClipboardList,
    title: 'Live order control',
    desc: 'Accept, prepare, serve, and hand off orders in real time.',
  },
  {
    icon: BarChart2,
    title: 'Menu & insights',
    desc: 'Update pricing, track daily revenue, and review customer ratings.',
  },
];

export default function Login() {
  const navigate = useNavigate();
  const { user, userRole, loading: authLoading, setDemoRole } = useAuthContext();

  const [role, setRole] = useState<RoleTab>('owner');

  // Owner credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ownerLoading, setOwnerLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [ownerError, setOwnerError] = useState<string | null>(null);
  const [ownerErrorKey, setOwnerErrorKey] = useState(0);

  // Waiter PIN credentials
  const [restaurantCode, setRestaurantCode] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffErrorKey, setStaffErrorKey] = useState(0);

  useEffect(() => {
    if (!authLoading && user && !user.isAnonymous) {
      if (userRole === 'owner' || userRole === 'superAdmin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (userRole === 'waiter') {
        navigate('/admin/orders', { replace: true });
      }
    }
  }, [user, userRole, authLoading, navigate]);

  function setOwnerErr(msg: string) {
    setOwnerError(msg);
    setOwnerErrorKey((k) => k + 1);
  }

  function setStaffErr(msg: string) {
    setStaffError(msg);
    setStaffErrorKey((k) => k + 1);
  }

  function handleTabChange(nextRole: RoleTab) {
    if (nextRole === role) return;
    setRole(nextRole);
    setOwnerError(null);
    setStaffError(null);
  }

  async function handleOwnerSubmit(e: FormEvent) {
    e.preventDefault();
    setOwnerError(null);

    const rawIdentifier = email.trim().toLowerCase();
    const cleanEmail =
      !rawIdentifier.includes('@') &&
      (rawIdentifier === 'admin' ||
        rawIdentifier === 'superadmin' ||
        rawIdentifier === 'cjvkumarraja' ||
        rawIdentifier === 'kumar0205' ||
        rawIdentifier === 'kumarraja')
        ? 'cjvkumarraja@gmail.com'
        : rawIdentifier;
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanPassword) {
      setOwnerErr('Enter both your email and password.');
      return;
    }

    setOwnerLoading(true);
    try {
      const cred = await signIn(cleanEmail, cleanPassword);
      const userDoc = await getDoc(doc(db, 'users', cred.user.uid));
      const userDocRole = userDoc.exists() ? userDoc.data().role : null;

      if (userDocRole === 'superAdmin' || cleanEmail === 'cjvkumarraja@gmail.com') {
        localStorage.setItem('scanmenu_user_role', 'superAdmin');
        toast.success('Welcome back, Super Admin.');
        navigate('/super-admin/overview');
        return;
      }

      if (userDocRole !== 'owner' && userDocRole !== 'admin') {
        await signOut();
        const message = 'This account is not registered as an owner.';
        setOwnerErr(message);
        toast.error(message);
        return;
      }

      toast.success('Welcome back.');
      navigate('/admin/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to sign in';
      const friendly =
        msg.includes('wrong-password') || msg.includes('invalid-credential')
          ? 'Invalid email or password. Please try again.'
          : msg;
      setOwnerErr(friendly);
    } finally {
      setOwnerLoading(false);
    }
  }

  async function handleResetPassword() {
    setOwnerError(null);
    if (!email.trim()) {
      setOwnerErr('Enter your email address above before requesting a reset link.');
      return;
    }
    setResetting(true);
    try {
      await resetPassword(email.trim());
      toast.success('Password reset email sent.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send reset email.';
      setOwnerErr(msg);
    } finally {
      setResetting(false);
    }
  }

  async function handleWaiterSubmit(e: FormEvent) {
    e.preventDefault();
    setStaffError(null);

    const slug = restaurantCode.trim().toLowerCase();
    const cleanPin = pin.trim();

    if (!slug) {
      setStaffErr('Enter your restaurant code.');
      return;
    }
    if (cleanPin.length < 4) {
      setStaffErr('Enter a valid 4 to 8 digit PIN.');
      return;
    }

    setStaffLoading(true);
    try {
      const result = await validateAndSignInStaff(slug, 'waiter', cleanPin);
      if (result.isDemoWaiter) {
        setDemoRole('waiter');
        toast.success('Signed in as Demo Waiter.');
        navigate('/admin/orders', { replace: true });
        return;
      }
      toast.success('Signed in.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      if (
        msg.includes('resource-exhausted') ||
        msg.includes('not set up') ||
        msg.includes('Missing or insufficient permissions') ||
        msg.includes('Restaurant not found')
      ) {
        setStaffErr(msg);
      } else if (msg.includes('permission-denied') || msg.includes('Invalid PIN')) {
        setStaffErr('Invalid PIN or restaurant code. Please try again.');
      } else if (msg.includes('not-found')) {
        setStaffErr(
          msg.includes('Restaurant')
            ? 'Restaurant code not found.'
            : 'Waiter access is not set up for this restaurant yet.'
        );
      } else {
        setStaffErr(msg || 'Sign in failed. Please try again.');
      }
    } finally {
      setStaffLoading(false);
    }
  }

  const activeRole = ROLES.find((r) => r.id === role)!;

  return (
    <MotionConfig reducedMotion="user">
      <div className="scanmenu-admin min-h-screen bg-[#FAFAF8] text-[#161513] grid lg:grid-cols-12 relative overflow-x-clip selection:bg-[#7C3AED]/15 selection:text-[#4C1D95]">
        {/* Left Brand & Live Preview Panel (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 relative flex-col justify-between bg-[#F4F2EC] border-r border-[#E6E2D8] p-10 xl:p-12 overflow-hidden">
          {/* Subtle architectural grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.45]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #D6D2C7 1px, transparent 1px), linear-gradient(to bottom, #D6D2C7 1px, transparent 1px)',
              backgroundSize: '56px 56px',
              maskImage: 'radial-gradient(ellipse 85% 75% at 25% 35%, #000 10%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 85% 75% at 25% 35%, #000 10%, transparent 100%)',
            }}
          />

          {/* Ambient drifting glow */}
          <div
            aria-hidden="true"
            className="sm-aura-drift pointer-events-none absolute -top-24 -left-24 w-[380px] h-[380px] rounded-full bg-[#7C3AED]/[0.09] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 right-0 w-[300px] h-[300px] rounded-full bg-[#3B82F6]/[0.07] blur-3xl"
          />

          <div className="relative z-10">
            <Link
              to="/"
              className="inline-flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-xl"
            >
              <ScanMenuLogo className="w-9 h-9 rounded-lg shadow-md transition-transform duration-300 ease-out group-hover:scale-[1.07] group-hover:-rotate-3" />
              <span className="font-heading text-xl font-bold tracking-tight text-[#161513]">
                ScanMenu
              </span>
            </Link>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="relative z-10 max-w-md space-y-8 my-8"
          >
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border border-[#E6E2D8] px-3 py-1 shadow-sm">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="sm-pulse-ring absolute inset-0 rounded-full bg-[#10B981] text-[#10B981]" />
                  <span className="relative h-2 w-2 rounded-full bg-[#10B981]" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#475569]">
                  Restaurant Operations
                </span>
              </div>
              <h1 className="font-heading text-3xl xl:text-[38px] font-bold tracking-tight leading-[1.1] text-[#161513]">
                One calm workspace for menus, tables, and live orders.
              </h1>
              <p className="text-[14.5px] leading-relaxed text-[#57524B]">
                Sign in as a restaurant owner to manage your venue, or enter your waiter PIN to handle floor orders immediately.
              </p>
            </div>

            {/* Compact Live Workspace Snapshot Card */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="rounded-2xl bg-white border border-[#E6E2D8] p-4 space-y-3 shadow-[0_20px_48px_-24px_rgba(22,21,19,0.12)]"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE5] pb-2.5">
                <div className="flex items-center gap-2">
                  <UtensilsCrossed className="w-3.5 h-3.5 text-[#7C3AED]" />
                  <span className="text-xs font-bold text-[#161513]">Spice Restaurant</span>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#059669] bg-[#10B981]/10 border border-[#10B981]/25 px-2 py-0.5 rounded-full">
                  Live Queue
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAFAF8] border border-[#E6E2D8] px-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#7C3AED]/10 border border-[#7C3AED]/20 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#7C3AED]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#161513] truncate">
                      Order #04 · Table 02
                    </p>
                    <p className="text-[10.5px] text-[#64748B] truncate">
                      Paneer Tikka, 2× Garlic Naan
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#161513] tabular-nums shrink-0">
                  ₹370
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { label: 'T1', active: false },
                  { label: 'T2', active: true },
                  { label: 'T3', active: false },
                  { label: 'T4', active: true },
                  { label: 'VIP', active: false },
                ].map((t) => (
                  <div
                    key={t.label}
                    className={`rounded-lg py-1.5 text-center text-[10px] font-bold border ${
                      t.active
                        ? 'bg-[#7C3AED]/10 border-[#7C3AED]/35 text-[#6D28D9]'
                        : 'bg-[#FAFAF8] border-[#E6E2D8] text-[#64748B]'
                    }`}
                  >
                    {t.label}
                  </div>
                ))}
              </div>
            </motion.div>

            <div className="space-y-4">
              {HIGHLIGHTS.map(({ icon: Icon, title, desc }, idx) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.45, delay: 0.2 + idx * 0.06, ease: EASE_OUT_EXPO }}
                  className="group flex items-start gap-3.5"
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-[#E6E2D8] group-hover:border-[#7C3AED]/45 shadow-sm flex items-center justify-center shrink-0 mt-0.5 transition-colors duration-200">
                    <Icon className="w-4 h-4 text-[#7C3AED]" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#161513]">{title}</p>
                    <p className="text-xs text-[#57524B] leading-relaxed mt-0.5">{desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          <div className="relative z-10 flex items-center justify-between pt-6 border-t border-[#E6E2D8]">
            <span className="text-xs text-[#64748B]">Want to explore first?</span>
            <Link
              to="/admin/dashboard"
              className="group inline-flex items-center gap-1.5 text-xs font-bold text-[#7C3AED] hover:text-[#5B21B6] transition-colors"
            >
              <span>View Live Demo</span>
              <ArrowRight className="w-3.5 h-3.5 sm-arrow" />
            </Link>
          </div>
        </aside>

        {/* Right Sign-In Column */}
        <main className="lg:col-span-7 xl:col-span-7 relative flex flex-col min-h-screen px-5 py-6 sm:px-8 sm:py-8 overflow-hidden bg-[#FAFAF8]">
          {/* Subtle ambient radial light behind form */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-[#7C3AED]/[0.06] blur-3xl"
          />

          {/* Top Utility Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <Link
              to="/"
              className="sm-btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold text-[#57524B] hover:text-[#161513] hover:bg-white border border-transparent hover:border-[#E6E2D8] rounded-lg transition-colors px-3 py-2 -ml-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to home
            </Link>

            <Link
              to="/admin/dashboard"
              className="group lg:hidden inline-flex items-center gap-1 text-xs font-bold text-[#7C3AED] hover:text-[#5B21B6] transition-colors"
            >
              <span>Live Demo</span>
              <ArrowRight className="w-3.5 h-3.5 sm-arrow" />
            </Link>
          </div>

          {/* Centered Auth Form */}
          <div className="relative z-10 flex-1 flex items-center justify-center py-8 sm:py-12">
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.56, ease: EASE_OUT_EXPO }}
              className="w-full max-w-[440px]"
            >
              {/* Mobile Brand Header */}
              <div className="flex items-center gap-2.5 mb-8 lg:hidden">
                <ScanMenuLogo className="w-9 h-9 rounded-lg shadow-sm" />
                <span className="font-heading text-xl font-bold tracking-tight text-[#161513]">
                  ScanMenu
                </span>
              </div>

              <div className="mb-7">
                <h2 className="font-heading text-[28px] sm:text-3xl font-bold tracking-tight text-[#161513]">
                  Sign in to ScanMenu
                </h2>
                <p className="text-sm text-[#57524B] mt-1.5">
                  {activeRole.subtitle}
                </p>
              </div>

              {/* Segmented Role Switcher */}
              <div
                role="tablist"
                aria-label="Sign in role"
                className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#EFECE5] border border-[#E6E2D8] mb-5"
              >
                {ROLES.map((item) => {
                  const isActive = role === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      id={`role-tab-${item.id}`}
                      aria-selected={isActive}
                      onClick={() => handleTabChange(item.id)}
                      className={`relative flex items-center justify-center gap-2.5 h-11 rounded-xl text-sm font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]/40 active:scale-[0.98] ${
                        isActive
                          ? 'text-[#161513]'
                          : 'text-[#64748B] hover:text-[#161513]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="login-role-indicator"
                          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                          className="absolute inset-0 rounded-xl bg-white border border-[#E2DED3] shadow-sm"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-2.5">
                        <MaskedRoleIcon src={item.iconSrc} label={item.label} active={isActive} />
                        <span>{item.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Form Container with subtle cursor spotlight */}
              <SpotlightCard
                spotlightColor="rgba(124, 58, 237, 0.08)"
                className="bg-white border border-[#E6E2D8] rounded-3xl p-6 sm:p-8 shadow-[0_24px_56px_-24px_rgba(22,21,19,0.14)]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {role === 'owner' ? (
                    <motion.form
                      key="owner-form"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                      onSubmit={handleOwnerSubmit}
                      className="space-y-4"
                      noValidate
                    >
                      {ownerError && (
                        <div
                          key={ownerErrorKey}
                          role="alert"
                          className="sm-shake rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
                        >
                          {ownerError}
                        </div>
                      )}

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="owner-email"
                          className="text-xs font-semibold text-[#475569] uppercase tracking-wider"
                        >
                          Email or Username
                        </label>
                        <input
                          id="owner-email"
                          type="text"
                          placeholder="owner@restaurant.com"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (ownerError) setOwnerError(null);
                          }}
                          autoComplete="username"
                          autoCapitalize="none"
                          autoCorrect="off"
                          required
                          className="w-full h-[46px] bg-[#FAFAF8] border border-[#D8D3C8] rounded-xl px-4 text-sm font-medium text-[#161513] placeholder-[#94A3B8] focus:outline-none focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/15 focus:border-[#7C3AED] transition-all duration-200"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="owner-password"
                            className="text-xs font-semibold text-[#475569] uppercase tracking-wider"
                          >
                            Password
                          </label>
                          <button
                            type="button"
                            onClick={handleResetPassword}
                            disabled={resetting}
                            className="text-xs font-semibold text-[#7C3AED] hover:text-[#5B21B6] disabled:opacity-50 transition-colors"
                          >
                            {resetting ? 'Sending...' : 'Forgot password?'}
                          </button>
                        </div>
                        <div className="relative">
                          <input
                            id="owner-password"
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              if (ownerError) setOwnerError(null);
                            }}
                            autoComplete="current-password"
                            required
                            className="w-full h-[46px] bg-[#FAFAF8] border border-[#D8D3C8] rounded-xl pl-4 pr-11 text-sm font-medium text-[#161513] placeholder-[#94A3B8] focus:outline-none focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/15 focus:border-[#7C3AED] transition-all duration-200"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#161513] hover:bg-[#EFECE5] transition-colors"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={ownerLoading}
                        className="sm-btn-primary mt-2 w-full h-12 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_12px_28px_-10px_rgba(124,58,237,0.45)]"
                      >
                        {ownerLoading ? (
                          <span className="inline-flex items-center gap-2">
                            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>Signing in...</span>
                          </span>
                        ) : (
                          <>
                            <span>Sign In as Owner</span>
                            <ArrowRight className="w-4 h-4 sm-arrow" />
                          </>
                        )}
                      </button>
                    </motion.form>
                  ) : (
                    <motion.form
                      key="waiter-form"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                      onSubmit={handleWaiterSubmit}
                      className="space-y-4"
                      noValidate
                    >
                      {staffError && (
                        <div
                          key={staffErrorKey}
                          role="alert"
                          className="sm-shake rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
                        >
                          {staffError}
                        </div>
                      )}

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="waiter-restaurant-code"
                          className="text-xs font-semibold text-[#475569] uppercase tracking-wider"
                        >
                          Restaurant Code
                        </label>
                        <input
                          id="waiter-restaurant-code"
                          type="text"
                          placeholder="e.g. aaha001"
                          value={restaurantCode}
                          onChange={(e) => {
                            setRestaurantCode(e.target.value);
                            if (staffError) setStaffError(null);
                          }}
                          autoCapitalize="none"
                          autoCorrect="off"
                          required
                          className="w-full h-[46px] bg-[#FAFAF8] border border-[#D8D3C8] rounded-xl px-4 text-sm font-medium text-[#161513] placeholder-[#94A3B8] focus:outline-none focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/15 focus:border-[#7C3AED] transition-all duration-200"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="waiter-pin"
                            className="text-xs font-semibold text-[#475569] uppercase tracking-wider"
                          >
                            Waiter PIN
                          </label>
                          <span className="text-[11px] font-medium text-[#64748B]">
                            4 to 8 digits
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            id="waiter-pin"
                            type={showPin ? 'text' : 'password'}
                            inputMode="numeric"
                            pattern="\d{4,8}"
                            maxLength={8}
                            placeholder="Enter PIN"
                            value={pin}
                            onChange={(e) => {
                              setPin(e.target.value.replace(/\D/g, ''));
                              if (staffError) setStaffError(null);
                            }}
                            required
                            className="w-full h-[46px] bg-[#FAFAF8] border border-[#D8D3C8] rounded-xl pl-4 pr-11 text-sm font-semibold tracking-widest text-[#161513] placeholder-[#94A3B8] placeholder:tracking-normal focus:outline-none focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/15 focus:border-[#7C3AED] transition-all duration-200"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPin((v) => !v)}
                            aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#161513] hover:bg-[#EFECE5] transition-colors"
                          >
                            {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={staffLoading}
                        className="sm-btn-primary mt-2 w-full h-12 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_12px_28px_-10px_rgba(124,58,237,0.45)]"
                      >
                        {staffLoading ? (
                          <span className="inline-flex items-center gap-2">
                            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>Verifying PIN...</span>
                          </span>
                        ) : (
                          <>
                            <span>Enter Orders</span>
                            <ArrowRight className="w-4 h-4 sm-arrow" />
                          </>
                        )}
                      </button>

                      <p className="text-xs text-[#64748B] text-center pt-1">
                        Need a PIN? Ask your restaurant owner to set one in Settings.
                      </p>
                    </motion.form>
                  )}
                </AnimatePresence>
              </SpotlightCard>

              {/* Bottom quick demo helper */}
              <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[#64748B]">
                <span>Just looking around?</span>
                <Link
                  to="/admin/dashboard"
                  className="group sm-underline-link font-semibold text-[#7C3AED] hover:text-[#5B21B6] gap-1 transition-colors"
                >
                  <span>Try the interactive demo</span>
                  <ArrowRight className="w-3 h-3 sm-arrow" />
                </Link>
              </div>
            </motion.div>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}

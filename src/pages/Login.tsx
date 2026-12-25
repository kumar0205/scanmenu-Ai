import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, QrCode, ClipboardList, BarChart2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { doc, getDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import { ScanMenuLogo } from '../components/ui/ScanMenuLogo';
import { Button } from '../components/ui/Button';
import { signIn, resetPassword, signOut } from '../firebase/auth';
import { validateAndSignInStaff } from '../firebase/staffAuth';
import { db } from '../firebase/config';
import { useAuthContext } from '../context/AuthContext';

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
      className="w-5 h-5 inline-block shrink-0 transition-colors duration-150"
      style={{
        backgroundColor: active ? '#3B82F6' : '#94A3B8',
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
    title: 'QR & online ordering',
    desc: 'Instant table menus and direct restaurant delivery orders.',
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
  const { user, userRole, loading: authLoading } = useAuthContext();

  const [role, setRole] = useState<RoleTab>('owner');

  // Owner credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ownerLoading, setOwnerLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [ownerError, setOwnerError] = useState<string | null>(null);

  // Waiter PIN credentials
  const [restaurantCode, setRestaurantCode] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user && !user.isAnonymous) {
      if (userRole === 'owner' || userRole === 'superAdmin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (userRole === 'waiter') {
        navigate('/admin/orders', { replace: true });
      }
    }
  }, [user, userRole, authLoading, navigate]);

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
      setOwnerError('Enter both your email and password.');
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
        setOwnerError(message);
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
      setOwnerError(friendly);
    } finally {
      setOwnerLoading(false);
    }
  }

  async function handleResetPassword() {
    setOwnerError(null);
    if (!email.trim()) {
      setOwnerError('Enter your email address above before requesting a reset link.');
      return;
    }
    setResetting(true);
    try {
      await resetPassword(email.trim());
      toast.success('Password reset email sent.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send reset email.';
      setOwnerError(msg);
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
      setStaffError('Enter your restaurant code.');
      return;
    }
    if (cleanPin.length < 4) {
      setStaffError('Enter a valid 4 to 8 digit PIN.');
      return;
    }

    setStaffLoading(true);
    try {
      await validateAndSignInStaff(slug, 'waiter', cleanPin);
      toast.success('Signed in.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      if (msg.includes('resource-exhausted')) {
        setStaffError(msg);
      } else if (msg.includes('permission-denied') || msg.includes('Invalid PIN')) {
        setStaffError('Invalid PIN or restaurant code. Please try again.');
      } else if (msg.includes('not-found')) {
        setStaffError(
          msg.includes('Restaurant')
            ? 'Restaurant code not found.'
            : 'Waiter access is not set up for this restaurant yet.'
        );
      } else {
        setStaffError('Sign in failed. Please try again.');
      }
    } finally {
      setStaffLoading(false);
    }
  }

  const activeRole = ROLES.find((r) => r.id === role)!;

  return (
    <div className="min-h-screen bg-[#0B0F19] text-[#F8FAFC] grid lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between bg-[#111827] border-r border-[#1E293B] p-10 xl:p-14">
        <div>
          <Link to="/" className="inline-flex items-center gap-3 group">
            <ScanMenuLogo className="w-9 h-9 rounded-lg" />
            <span className="text-lg font-bold tracking-tight text-[#F8FAFC]">ScanMenu</span>
          </Link>
        </div>

        <div className="max-w-md space-y-10">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3B82F6]">
              Restaurant Operations
            </p>
            <h1 className="text-3xl xl:text-4xl font-bold tracking-tight leading-[1.15] text-[#F8FAFC]">
              One calm workspace for menus, tables, and live orders.
            </h1>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Sign in as a restaurant owner to manage your venue, or enter your waiter PIN to handle floor orders immediately.
            </p>
          </div>

          <div className="space-y-5 pt-2">
            {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-[#1E293B] border border-[#334155] flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-[#3B82F6]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">{title}</p>
                  <p className="text-xs text-[#94A3B8] leading-relaxed mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-6 border-t border-[#1E293B]">
          <span className="text-xs text-[#64748B]">Want to explore first?</span>
          <Link
            to="/admin/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] hover:text-[#60A5FA] transition-colors"
          >
            View Live Demo <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </aside>

      {/* Right Sign-In Column */}
      <main className="lg:col-span-7 xl:col-span-7 flex flex-col min-h-screen px-5 py-6 sm:px-8 sm:py-8">
        {/* Top Utility Bar */}
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors py-1.5 pr-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </Link>

          <Link
            to="/admin/dashboard"
            className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-[#3B82F6] hover:text-[#60A5FA] transition-colors"
          >
            Live Demo <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Centered Auth Form */}
        <div className="flex-1 flex items-center justify-center py-8 sm:py-12">
          <div className="w-full max-w-[420px]">
            {/* Mobile Brand Header */}
            <div className="flex items-center gap-2.5 mb-8 lg:hidden">
              <ScanMenuLogo className="w-9 h-9 rounded-lg" />
              <span className="text-lg font-bold tracking-tight text-[#F8FAFC]">ScanMenu</span>
            </div>

            <div className="mb-7">
              <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
                Sign in to ScanMenu
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1.5">
                {activeRole.subtitle}
              </p>
            </div>

            {/* Segmented Role Switcher */}
            <div
              role="tablist"
              aria-label="Sign in role"
              className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-[#111827] border border-[#1E293B] mb-6"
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
                    className={`relative flex items-center justify-center gap-2.5 h-11 rounded-lg text-sm font-semibold transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 ${
                      isActive
                        ? 'text-[#F8FAFC]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="login-role-indicator"
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-lg bg-[#1E293B] border border-[#334155]"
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

            {/* Form Container */}
            <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-6 sm:p-7">
              <AnimatePresence mode="wait" initial={false}>
                {role === 'owner' ? (
                  <motion.form
                    key="owner-form"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    onSubmit={handleOwnerSubmit}
                    className="space-y-4"
                    noValidate
                  >
                    {ownerError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/25 px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5]"
                      >
                        {ownerError}
                      </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="owner-email"
                        className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider"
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
                        className="w-full h-[44px] bg-[#0B0F19] border border-[#334155] rounded-xl px-4 text-sm font-semibold text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 focus:border-[#3B82F6] transition-all duration-150"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="owner-password"
                          className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          disabled={resetting}
                          className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] disabled:opacity-50 transition-colors"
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
                          className="w-full h-[44px] bg-[#0B0F19] border border-[#334155] rounded-xl pl-4 pr-11 text-sm font-semibold text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 focus:border-[#3B82F6] transition-all duration-150"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#F8FAFC] transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      fullWidth
                      loading={ownerLoading}
                      size="lg"
                      className="mt-2 !bg-[#3B82F6] hover:!bg-[#2563EB] !text-white !h-12"
                    >
                      Sign In as Owner
                    </Button>
                  </motion.form>
                ) : (
                  <motion.form
                    key="waiter-form"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    onSubmit={handleWaiterSubmit}
                    className="space-y-4"
                    noValidate
                  >
                    {staffError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/25 px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5]"
                      >
                        {staffError}
                      </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="waiter-restaurant-code"
                        className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider"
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
                        className="w-full h-[44px] bg-[#0B0F19] border border-[#334155] rounded-xl px-4 text-sm font-semibold text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 focus:border-[#3B82F6] transition-all duration-150"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="waiter-pin"
                          className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider"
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
                          className="w-full h-[44px] bg-[#0B0F19] border border-[#334155] rounded-xl pl-4 pr-11 text-sm font-semibold tracking-widest text-[#F8FAFC] placeholder-[#64748B] placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 focus:border-[#3B82F6] transition-all duration-150"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPin((v) => !v)}
                          aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#F8FAFC] transition-colors"
                        >
                          {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      fullWidth
                      loading={staffLoading}
                      size="lg"
                      className="mt-2 !bg-[#3B82F6] hover:!bg-[#2563EB] !text-white !h-12"
                    >
                      Enter Orders
                    </Button>

                    <p className="text-xs text-[#64748B] text-center pt-1">
                      Need a PIN? Ask your restaurant owner to set one in Settings.
                    </p>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, AlertCircle, User, Eye, EyeOff, CheckCircle2, ArrowLeft } from 'lucide-react';
import { ScanMenuLogo } from '../../components/ui/ScanMenuLogo';
import { signIn, signOut, signUp, resetPassword } from '../../firebase/auth';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuthContext } from '../../context/AuthContext';

const SUPERADMIN_PRIMARY_EMAIL = 'cjvkumarraja@gmail.com';

function resolveEmail(identifier: string): string {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return '';

  // If user entered a username (or admin alias), map to super admin account
  if (
    clean === 'admin' ||
    clean === 'superadmin' ||
    clean === 'super_admin' ||
    clean === 'super-admin' ||
    clean === 'admin@scanmenu.in' ||
    clean === 'cjvkumarraja' ||
    clean === 'kumar0205' ||
    clean === 'kumarraja' ||
    clean === 'owner' ||
    !clean.includes('@')
  ) {
    return SUPERADMIN_PRIMARY_EMAIL;
  }
  return clean;
}

export default function SuperLogin() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const navigate = useNavigate();
  const { user, userRole, loading: authLoading } = useAuthContext();

  // If already logged in as super admin, redirect to overview
  useEffect(() => {
    if (!authLoading && user && !user.isAnonymous && userRole === 'superAdmin') {
      navigate('/super-admin/overview', { replace: true });
    }
  }, [user, userRole, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    const emailToAuth = resolveEmail(identifier);
    const cleanPassword = password.trim();

    if (!emailToAuth) {
      setError('Please enter your admin username or email.');
      setLoading(false);
      return;
    }

    if (!cleanPassword) {
      setError('Please enter your password.');
      setLoading(false);
      return;
    }

    try {
      let userCred;
      try {
        userCred = await signIn(emailToAuth, cleanPassword);
      } catch (signInErr: unknown) {
        const fbErr = signInErr as { code?: string };
        // Auto-register super admin if not yet created in the project's Firebase Auth database
        if (
          (fbErr?.code === 'auth/user-not-found' || fbErr?.code === 'auth/invalid-credential') &&
          emailToAuth === SUPERADMIN_PRIMARY_EMAIL
        ) {
          try {
            userCred = await signUp(emailToAuth, cleanPassword);
          } catch {
            throw signInErr; // throw original sign-in error
          }
        } else {
          throw signInErr;
        }
      }

      // Check role in users collection
      const userDocRef = doc(db, 'users', userCred.user.uid);
      const userDoc = await getDoc(userDocRef);
      let role = userDoc.exists() ? userDoc.data().role : null;

      // Auto-provision role if it's the platform owner email
      if (!role && emailToAuth === SUPERADMIN_PRIMARY_EMAIL) {
        role = 'superAdmin';
        await setDoc(userDocRef, {
          email: emailToAuth,
          role: 'superAdmin',
          createdAt: Timestamp.now(),
        });
      }

      if (role === 'superAdmin') {
        localStorage.setItem('scanmenu_user_role', 'superAdmin');
        navigate('/super-admin/overview');
      } else {
        setError('Unauthorized access. This account does not have superAdmin permissions.');
        await signOut();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('wrong-password') ||
        msg.includes('invalid-credential') ||
        msg.includes('user-not-found')
      ) {
        setError('Invalid username/email or password.');
      } else if (msg.includes('too-many-requests')) {
        setError('Too many failed attempts. Please try again in a few minutes or reset your password.');
      } else if (msg.includes('invalid-email')) {
        setError('Invalid username or email format.');
      } else {
        setError(msg || 'Authentication failed. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    setSuccessMsg('');
    const targetEmail = resolveEmail(identifier) || SUPERADMIN_PRIMARY_EMAIL;
    setResetLoading(true);
    try {
      await resetPassword(targetEmail);
      setSuccessMsg(`Password reset email sent to ${targetEmail}. Please check your inbox.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send password reset email.';
      setError(msg);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] flex flex-col justify-center items-center px-4 font-sans">
      <div className="mb-8 text-center">
        <ScanMenuLogo className="w-16 h-16 mx-auto mb-4 shadow-lg shadow-violet-200 rounded-2xl" />
        <h1 className="text-2xl font-bold text-[#161513] tracking-tight">ScanMenu Super Admin</h1>
        <p className="text-[#57524B] text-sm mt-2">Platform Owner Control Panel</p>
      </div>

      <div className="w-full max-w-md bg-white border border-[#E6E2D8] rounded-2xl shadow-[0_24px_56px_-24px_rgba(22,21,19,0.14)] p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <p className="text-sm text-blue-700">{successMsg}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Admin Username or Email
            </label>
            <div className="relative">
              <User className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors text-gray-900 placeholder-gray-400"
                placeholder="admin or cjvkumarraja@gmail.com"
              />
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              Enter username (<span className="font-medium text-gray-600">admin</span>) or registered owner email.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-gray-700">Master Password</label>
              <button
                type="button"
                onClick={handleResetPassword}
                disabled={resetLoading}
                className="text-xs text-blue-600 hover:text-blue-700 font-medium hover:underline disabled:opacity-50"
              >
                {resetLoading ? 'Sending link...' : 'Forgot Password?'}
              </button>
            </div>
            <div className="relative">
              <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors text-gray-900 placeholder-gray-400"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl shadow-md transition-colors disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign In to Control Panel'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-gray-100 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 transition-colors font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to restaurant login
          </Link>
        </div>
      </div>
      
      <p className="mt-8 text-xs text-gray-500">
        Unauthorized access is strictly prohibited and logged.
      </p>
    </div>
  );
}

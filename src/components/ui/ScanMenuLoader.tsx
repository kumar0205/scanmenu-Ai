import { useLocation } from 'react-router-dom';
import { ScanMenuLogo } from './ScanMenuLogo';

const EXACT_ROUTE_MESSAGES: Record<string, string> = {
  '/': 'Loading ScanMenu…',
  '/login': 'Loading sign in…',
  '/admin': 'Loading dashboard…',
  '/admin/dashboard': 'Loading dashboard…',
  '/admin/orders': 'Loading orders…',
  '/admin/menu': 'Loading menu items…',
  '/admin/tables': 'Loading tables & QR codes…',
  '/admin/ratings': 'Loading ratings…',
  '/admin/analytics': 'Loading analytics…',
  '/admin/subscription': 'Loading subscription…',
  '/admin/settings': 'Loading settings…',
  '/super-admin': 'Loading platform overview…',
  '/super-admin/login': 'Loading admin sign in…',
  '/super-admin/overview': 'Loading platform overview…',
  '/super-admin/restaurants': 'Loading restaurants…',
  '/super-admin/owners': 'Loading owners…',
  '/super-admin/orders': 'Loading platform orders…',
  '/super-admin/revenue': 'Loading revenue…',
  '/super-admin/settings': 'Loading platform settings…',
};

export function getLoaderMessage(pathname: string): string {
  const normalized = pathname.replace(/\/+$/, '') || '/';

  if (EXACT_ROUTE_MESSAGES[normalized]) {
    return EXACT_ROUTE_MESSAGES[normalized];
  }

  if (normalized.startsWith('/admin/')) {
    return 'Loading admin panel…';
  }
  if (normalized.startsWith('/super-admin/')) {
    return 'Loading super admin…';
  }
  if (/^\/[^/]+\/success\/[^/]+$/.test(normalized)) {
    return 'Loading your order…';
  }
  if (/^\/[^/]+\/rate\/[^/]+$/.test(normalized)) {
    return 'Loading rating page…';
  }
  if (/^\/[^/]+$/.test(normalized)) {
    return 'Loading your menu…';
  }

  return 'Loading ScanMenu…';
}

interface ScanMenuLoaderProps {
  message?: string;
  fullScreen?: boolean;
}

export default function ScanMenuLoader({
  message,
  fullScreen = true,
}: ScanMenuLoaderProps) {
  const { pathname } = useLocation();
  const text = message ?? getLoaderMessage(pathname);

  return (
    <div
      className={fullScreen ? 'sm-loader' : 'sm-loader sm-loader--inline'}
      role="status"
      aria-live="polite"
    >
      <div className="sm-frame" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <ScanMenuLogo className="sm-logo" />
        <span className="sm-scan" />
      </div>
      <p className="sm-text">{text}</p>
    </div>
  );
}


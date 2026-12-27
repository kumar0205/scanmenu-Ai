import { useState, useEffect } from 'react';
import { 
  DollarSign, Navigation, ShieldAlert, Phone, Save, RefreshCw, Lock, Unlock, ExternalLink
} from 'lucide-react';
import { 
  doc, getDoc, setDoc, onSnapshot 
} from 'firebase/firestore';
import { db } from '../../firebase/config';
import { PREVIEW_RESTAURANT_SLUG } from '../../lib/previewData';
import toast from 'react-hot-toast';
import ScanMenuLoader from '../../components/ui/ScanMenuLoader';

export default function PlatformSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [platformFee, setPlatformFee] = useState<number>(3);
  const [defaultDeliveryFee, setDefaultDeliveryFee] = useState<number>(40);
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(false);
  const [demoModifyAccess, setDemoModifyAccess] = useState<boolean>(false);
  const [togglingDemo, setTogglingDemo] = useState<boolean>(false);
  const [defaultRadius, setDefaultRadius] = useState<number>(5);
  const [supportNumber, setSupportNumber] = useState<string>('9876543210');

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const docSnap = await getDoc(doc(db, 'platform', 'settings'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setPlatformFee(data.platformFee !== undefined ? Number(data.platformFee) : 3);
        setDefaultDeliveryFee(data.defaultDeliveryFee !== undefined ? Number(data.defaultDeliveryFee) : 40);
        setMaintenanceMode(!!data.maintenanceMode);
        setDemoModifyAccess(data.demoModifyAccess === true);
        setDefaultRadius(data.defaultRadius !== undefined ? Number(data.defaultRadius) : 5);
        setSupportNumber(data.supportNumber || '9876543210');
      }
    } catch (err: any) {
      console.error("Error reading platform settings from Firestore:", err);
      toast.error('Failed to load settings from database. Using default fallback configuration.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    const unsub = onSnapshot(doc(db, 'platform', 'settings'), (snap) => {
      if (snap.exists()) {
        setDemoModifyAccess(snap.data().demoModifyAccess === true);
      }
    });
    return () => unsub();
  }, []);

  const handleToggleDemoModifyAccess = async () => {
    const nextValue = !demoModifyAccess;
    setTogglingDemo(true);
    try {
      await setDoc(
        doc(db, 'platform', 'settings'),
        { demoModifyAccess: nextValue, updatedAt: new Date() },
        { merge: true }
      );
      setDemoModifyAccess(nextValue);
      toast.success(
        nextValue
          ? 'Demo Restaurant unlocked — all changes now save globally as a live restaurant.'
          : 'Settings, Menu & Tables locked (read-only). Orders, Ratings & Analytics continue working normally.'
      );
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to update Demo Modify Access: ' + err.message);
    } finally {
      setTogglingDemo(false);
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'platform', 'settings'), {
        platformFee,
        defaultDeliveryFee,
        maintenanceMode,
        demoModifyAccess,
        defaultRadius,
        supportNumber,
        updatedAt: new Date()
      }, { merge: true });
      toast.success('Platform configuration saved successfully.');
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to save settings: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <ScanMenuLoader fullScreen={false} />;
  }

  return (
    <div className="space-y-6 w-full px-4 sm:px-6 lg:px-8 py-4">
      {/* HEADER SECTION */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Platform Settings</h1>
          <p className="text-sm text-gray-500">Configure default commissions, radius parameters, and maintenance states</p>
        </div>
        <button 
          onClick={fetchSettings}
          className="p-2 text-gray-500 hover:text-blue-600 hover:bg-gray-50 rounded-xl transition-all"
          title="Reload configuration"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* DEMO RESTAURANT MODIFY ACCESS CARD */}
      <div className={`rounded-3xl border shadow-sm p-6 transition-colors ${
        demoModifyAccess
          ? 'bg-emerald-50/60 border-emerald-200'
          : 'bg-amber-50/60 border-amber-200'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
              demoModifyAccess
                ? 'bg-emerald-100 border-emerald-200 text-emerald-700'
                : 'bg-amber-100 border-amber-200 text-amber-700'
            }`}>
              {demoModifyAccess ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider">
                  Demo Restaurant Modify Access
                </h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                  demoModifyAccess
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-amber-100 text-amber-800 border-amber-300'
                }`}>
                  {demoModifyAccess ? 'ON · Live Global' : 'OFF · Locked'}
                </span>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed max-w-2xl">
                {demoModifyAccess
                  ? 'Anyone visiting the demo restaurant can edit settings, menu items, categories, tables, orders, and ratings. All updates write globally to Firestore like a real live restaurant.'
                  : 'Settings, menu items, categories, and tables are locked (full read access preserved so all data stays visible). Orders and ratings continue working normally with live updates. Super Admin retains full access.'}
              </p>
              <a
                href={`/${PREVIEW_RESTAURANT_SLUG}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline pt-0.5"
              >
                Open Demo Menu <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={demoModifyAccess}
            aria-label="Toggle Demo Restaurant Modify Access"
            disabled={togglingDemo}
            onClick={handleToggleDemoModifyAccess}
            className={`w-14 h-7 flex items-center rounded-full p-1 transition-colors shrink-0 disabled:opacity-60 ${
              demoModifyAccess ? 'bg-emerald-600 justify-end' : 'bg-gray-300 justify-start'
            }`}
          >
            <span className="w-5 h-5 bg-white rounded-full shadow-sm" />
          </button>
        </div>
      </div>

      {/* SETTINGS CARD */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Platform Fee input */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-blue-500" />
              <span>Platform Commission Fee (per order)</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-bold">₹</span>
              <input 
                type="number" 
                value={platformFee} 
                onChange={(e) => setPlatformFee(Number(e.target.value))}
                placeholder="3"
                className="w-full pl-7 pr-3 py-2.5 bg-white text-gray-900 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <span className="text-[10px] text-gray-400">Fixed rate collected from each restaurant transaction.</span>
          </div>

          {/* Default Delivery Fee input */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-blue-500" />
              <span>Default Delivery Base Fee</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-bold">₹</span>
              <input 
                type="number" 
                value={defaultDeliveryFee} 
                onChange={(e) => setDefaultDeliveryFee(Number(e.target.value))}
                placeholder="40"
                className="w-full pl-7 pr-3 py-2.5 bg-white text-gray-900 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <span className="text-[10px] text-gray-400">Standard starting fee for online deliveries.</span>
          </div>

          {/* Default Radius input */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <Navigation className="w-4 h-4 text-blue-500" />
              <span>Default Service Radius</span>
            </label>
            <div className="relative">
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-bold">KM</span>
              <input 
                type="number" 
                value={defaultRadius} 
                onChange={(e) => setDefaultRadius(Number(e.target.value))}
                placeholder="5"
                className="w-full pl-3 pr-9 py-2.5 bg-white text-gray-900 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <span className="text-[10px] text-gray-400">Default delivery range parameters for online orders.</span>
          </div>

          {/* Support phone input */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-blue-500" />
              <span>Customer Support Contact Number</span>
            </label>
            <input 
              type="text" 
              value={supportNumber} 
              onChange={(e) => setSupportNumber(e.target.value)}
              placeholder="9876543210"
              className="w-full px-3 py-2.5 bg-white text-gray-900 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-[10px] text-gray-400">Primary phone hotline for customer and restaurant assistance.</span>
          </div>
        </div>

        {/* Maintenance Toggle */}
        <div className="pt-2">
          <div className="flex items-center justify-between gap-4 p-4 bg-red-50/50 border border-red-200/50 rounded-2xl">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-red-500 shrink-0" />
              <div>
                <span className="text-xs font-bold text-red-700 uppercase tracking-wide block">Maintenance Mode Switch</span>
                <span className="text-[10px] text-red-500 block">Gracefully restrict new order creation during upgrades.</span>
              </div>
            </div>
            <button 
              onClick={() => setMaintenanceMode(!maintenanceMode)}
              className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ${
                maintenanceMode ? 'bg-red-500 justify-end' : 'bg-gray-200 justify-start'
              }`}
            >
              <span className="w-4 h-4 bg-white rounded-full shadow-sm" />
            </button>
          </div>
        </div>

        {/* Save button */}
        <div className="pt-4 border-t border-gray-100 flex justify-end">
          <button 
            onClick={handleSaveSettings}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-colors shadow-sm disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
          </button>
        </div>

      </div>
    </div>
  );
}

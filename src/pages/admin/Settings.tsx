import { useState, useRef, useEffect } from 'react';
import {
  Settings as SettingsIcon, Star, Gift, AlertTriangle, Loader2,
  Link2, ExternalLink, X, Plus, Globe,
  Volume2, Play, Square, Trash2, Smartphone, Download, Percent, Users, Copy, CheckCircle, Lock,
  Sparkles, RefreshCw, CheckCircle2, Image as ImageIcon, QrCode
} from 'lucide-react';
import QRCode from 'qrcode';

import { AdminHeader } from '../../components/layout/AdminHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Toggle } from '../../components/ui/Toggle';
import { Modal } from '../../components/ui/Modal';
import { useAuthContext } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { updateRestaurant, deleteAllMenuItems } from '../../firebase/db';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { usePWA } from '../../hooks/usePWA';
import {
  provisionStaffAccount,
  getStaffStatus,
  hasDemoWaiterPin,
  saveDemoWaiterPin,
} from '../../firebase/staffAuth';
import toast from 'react-hot-toast';
import type { Restaurant } from '../../types';
import { previewStore } from '../../lib/previewStore';
import { isPreviewRestaurantId } from '../../lib/previewData';
import { DEMO_LOCKED_MESSAGE } from '../../hooks/useDemoAccess';
import {
  fetchAiIndexStatus,
  indexRestaurantMenuForAi,
  formatAiIndexedAt,
  AiApiError,
  type AiIndexMeta,
} from '../../utils/aiApi';


type RewardSettings = Restaurant['rewards'];

const DEFAULT_REWARDS: RewardSettings = {
  active: false,
  discountPercent: 10,
  discountLabel: '10% Off',
  dessertLabel: 'Free Dessert',
  dessertDescription: 'On next order',
};

const DEFAULT_TAX: NonNullable<Restaurant['tax']> = {
  cgstEnabled: false,
  cgstPercent: 9,
  sgstEnabled: false,
  sgstPercent: 9,
};

export default function Settings() {
  const { restaurant, restaurantId, setRestaurant, isDemo, isDemoLocked } = useAuthContext();
  const { t, language, setLanguage } = useI18n();
  const blockIfLocked = () => {
    if (!isDemoLocked) return false;
    toast.error(DEMO_LOCKED_MESSAGE);
    return true;
  };
  const [name, setName] = useState(restaurant?.name ?? '');
  const [slug, setSlug] = useState(restaurant?.slug ?? '');
  const [streetArea, setStreetArea] = useState(restaurant?.streetArea ?? '');
  const [town, setTown] = useState(restaurant?.town ?? '');
  const [stateVal, setStateVal] = useState(restaurant?.state ?? '');
  const [phone, setPhone] = useState(restaurant?.phone ?? '');
  const [currency, setCurrency] = useState(restaurant?.currency ?? '₹');
  const [googleUrl, setGoogleUrl] = useState(restaurant?.googleReviewUrl ?? '');
  const [rewards, setRewards] = useState<RewardSettings>({ ...DEFAULT_REWARDS, ...(restaurant?.rewards ?? {}) });
  const [tax, setTax] = useState<NonNullable<Restaurant['tax']>>({ ...DEFAULT_TAX, ...(restaurant?.tax ?? {}) });
  const [upiId, setUpiId] = useState(restaurant?.payment?.upiId ?? '');
  const [upiName, setUpiName] = useState(restaurant?.payment?.upiName ?? '');
  const [upiType, setUpiType] = useState<'merchant' | 'personal'>(restaurant?.payment?.upiType ?? 'merchant');
  const [upiPreviewQr, setUpiPreviewQr] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const deletingAccount = false;
  const [deleteItemsModal, setDeleteItemsModal] = useState(false);
  const [deleteItemsConfirm, setDeleteItemsConfirm] = useState('');
  const [deletingItems, setDeletingItems] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const coverFilesRef = useRef<HTMLInputElement>(null);
  const [coverImages, setCoverImages] = useState<string[]>(restaurant?.coverImages ?? (restaurant?.coverImageUrl ? [restaurant.coverImageUrl] : []));
  const [coverUploadPct, setCoverUploadPct] = useState<number | null>(null);

  const [qrEnabled, setQrEnabled] = useState(restaurant?.settings?.ordering?.qr ?? true);
  const [deliveryEnabled, setDeliveryEnabled] = useState(restaurant?.settings?.ordering?.delivery ?? false);
  const [platformFee, setPlatformFee] = useState(restaurant?.settings?.fees?.platformFee ?? 2);
  const [deliveryFee, setDeliveryFee] = useState(restaurant?.settings?.fees?.deliveryFee ?? 40);
  const [deliveryPlaces, setDeliveryPlaces] = useState<Array<{ place: string; fee: number }>>(
    restaurant?.settings?.delivery?.places || []
  );
  const [newPlaceName, setNewPlaceName] = useState('');
  const [newPlaceFee, setNewPlaceFee] = useState('');
  const [deliveryRadius, setDeliveryRadius] = useState(restaurant?.settings?.delivery?.radius ?? 5);
  const [minimumOrder, setMinimumOrder] = useState(restaurant?.settings?.delivery?.minimumOrder ?? 200);
  const [deliveryZonesStr, setDeliveryZonesStr] = useState((restaurant?.settings?.delivery?.zones ?? []).join(', '));
  const [estimatedDeliveryTime, setEstimatedDeliveryTime] = useState(restaurant?.settings?.delivery?.estimatedDeliveryTime ?? '30-45 mins');
  const [customDomain, setCustomDomain] = useState(restaurant?.settings?.customDomain ?? '');

  // Active settings tab for full-width horizontal layout
  const [activeTab, setActiveTab] = useState<'general' | 'branding' | 'tax' | 'ai' | 'staff'>('general');

  // Staff Access state
  const [staffStatus, setStaffStatus] = useState({ waiterActive: false });
  const [staffSetupRole, setStaffSetupRole] = useState<'waiter' | null>(null);
  const [staffPin, setStaffPin] = useState('');
  const [staffPinConfirm, setStaffPinConfirm] = useState('');
  const [staffSaving, setStaffSaving] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  // AI Menu Assistant state
  const [aiAutoOrder, setAiAutoOrder] = useState(restaurant?.settings?.ai?.autoOrder ?? false);
  const [aiSaving, setAiSaving] = useState(false);
  const [aiIndexing, setAiIndexing] = useState(false);
  const [aiIndexMeta, setAiIndexMeta] = useState<AiIndexMeta | null>(restaurant?.aiIndexMeta ?? null);
  const [aiStatusError, setAiStatusError] = useState<string | null>(null);


  // Custom sound state and refs
  const [soundUrl, setSoundUrl] = useState(restaurant?.notificationSoundUrl ?? '');
  const [soundUploadPct, setSoundUploadPct] = useState<number | null>(null);
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const soundFileRef = useRef<HTMLInputElement>(null);

  // PWA states
  const { isInstallable, isStandalone, installApp, isIOS } = usePWA();

  const origin = window.location.origin;

  const menuUrl = `${origin}/${restaurant?.slug}`;

  useEffect(() => {
    if (!restaurantId) return;
    if (isDemo || isPreviewRestaurantId(restaurantId)) {
      setStaffStatus({ waiterActive: Boolean(restaurant?.demoWaiterPinHash) || hasDemoWaiterPin() });
    } else {
      getStaffStatus(restaurantId).then(setStaffStatus).catch(() => { });
    }
    fetchAiIndexStatus(restaurantId)
      .then((res) => {
        if (res.aiIndexMeta) {
          setAiIndexMeta(res.aiIndexMeta);
        }
        setAiStatusError(null);
      })
      .catch(() => {
        // Non-fatal: falls back to Firestore restaurant.aiIndexMeta snapshot
      });
  }, [restaurantId, isDemo, restaurant?.demoWaiterPinHash]);

  useEffect(() => {
    if (restaurant) {
      setName(restaurant.name ?? '');
      setSlug(restaurant.slug ?? '');
      setStreetArea(restaurant.streetArea ?? '');
      setTown(restaurant.town ?? '');
      setStateVal(restaurant.state ?? '');
      setPhone(restaurant.phone ?? '');
      setCurrency(restaurant.currency ?? '₹');
      setGoogleUrl(restaurant.googleReviewUrl ?? '');
      setRewards({ ...DEFAULT_REWARDS, ...(restaurant.rewards ?? {}) });
      setTax({ ...DEFAULT_TAX, ...(restaurant.tax ?? {}) });
      setUpiId(restaurant.payment?.upiId ?? '');
      setUpiName(restaurant.payment?.upiName ?? '');
      setUpiType(restaurant.payment?.upiType ?? 'merchant');
      if (restaurant.coverImages) setCoverImages(restaurant.coverImages);
      else if (restaurant.coverImageUrl) setCoverImages([restaurant.coverImageUrl]);
      setSoundUrl(restaurant.notificationSoundUrl ?? '');
      if (restaurant.settings) {
        setQrEnabled(restaurant.settings.ordering?.qr ?? true);
        setDeliveryEnabled(restaurant.settings.ordering?.delivery ?? false);
        setPlatformFee(restaurant.settings.fees?.platformFee ?? 2);
        setDeliveryFee(restaurant.settings.fees?.deliveryFee ?? 40);
        setDeliveryPlaces(restaurant.settings.delivery?.places || []);
        setDeliveryRadius(restaurant.settings.delivery?.radius ?? 5);
        setMinimumOrder(restaurant.settings.delivery?.minimumOrder ?? 200);
        setDeliveryZonesStr((restaurant.settings.delivery?.zones ?? []).join(', '));
        setEstimatedDeliveryTime(restaurant.settings.delivery?.estimatedDeliveryTime ?? '30-45 mins');
        setCustomDomain(restaurant.settings.customDomain ?? '');
        setAiAutoOrder(restaurant.settings.ai?.autoOrder ?? false);
      }
      if (restaurant.aiIndexMeta) {
        setAiIndexMeta(restaurant.aiIndexMeta);
      }
    }
  }, [restaurant]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const togglePlaySound = () => {
    if (isPlayingSound && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingSound(false);
    } else if (soundUrl) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      // Only append cache-busting timestamp to network URLs, not base64 data URLs
      const cacheBusterUrl = soundUrl.startsWith('data:')
        ? soundUrl
        : (soundUrl.includes('?') ? `${soundUrl}&t=${Date.now()}` : `${soundUrl}?t=${Date.now()}`);

      const audio = new Audio();
      audio.crossOrigin = "anonymous";
      audio.preload = "auto";
      audio.src = cacheBusterUrl;
      audio.volume = 1.0;

      audioRef.current = audio;
      setIsPlayingSound(true);

      audio.onerror = (e) => {
        console.error("Audio element error during preview:", e);
        toast.error("Failed to load audio preview. Format might not be supported or network error.");
        setIsPlayingSound(false);
      };

      audio.play().catch((err) => {
        console.error("Preview failed:", err);
        setIsPlayingSound(false);
      });
      audio.onended = () => {
        setIsPlayingSound(false);
      };
    }
  };

  async function handleSoundUpload(file: File) {
    if (blockIfLocked()) return;
    if (!restaurantId) return;

    // Limit file size to 800KB to ensure it fits comfortably within storage limits
    if (file.size > 800 * 1024) {
      toast.error('Sound file is too large. Please upload an audio file under 800KB.');
      return;
    }

    setSoundUploadPct(10);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
      });

      setSoundUploadPct(50);
      await updateRestaurant(restaurantId, { notificationSoundUrl: dataUrl });

      setSoundUploadPct(80);
      setRestaurant({ ...restaurant!, notificationSoundUrl: dataUrl });
      setSoundUrl(dataUrl);

      setSoundUploadPct(100);
      toast.success('Notification sound uploaded successfully!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to process sound file. Please try again.');
    } finally {
      setTimeout(() => setSoundUploadPct(null), 500);
    }
  }

  async function handleRemoveSound() {
    if (blockIfLocked()) return;
    if (!restaurantId) return;
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlayingSound(false);
      }
      await updateRestaurant(restaurantId, { notificationSoundUrl: '' });
      setRestaurant({ ...restaurant!, notificationSoundUrl: '' });
      setSoundUrl('');
      toast.success('Notification sound removed');
    } catch {
      toast.error('Failed to remove notification sound');
    }
  }

  const handleAddDeliveryPlace = () => {
    if (blockIfLocked()) return;
    const nameStr = newPlaceName.trim();
    const feeVal = Number(newPlaceFee);
    if (!nameStr) {
      toast.error("Place name is required");
      return;
    }
    if (isNaN(feeVal) || feeVal < 0) {
      toast.error("Valid delivery fee is required");
      return;
    }
    if (deliveryPlaces.some(p => p.place.toLowerCase() === nameStr.toLowerCase())) {
      toast.error("This place is already configured");
      return;
    }
    setDeliveryPlaces(prev => [...prev, { place: nameStr, fee: feeVal }]);
    setNewPlaceName('');
    setNewPlaceFee('');
  };

  async function saveInfo() {
    if (blockIfLocked()) return;
    const cleanSlug = slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
    if (!cleanSlug) {
      toast.error("URL Slug cannot be empty");
      return;
    }

    setSaving(true);
    try {
      const computedAddress = [streetArea.trim(), town.trim(), stateVal.trim()].filter(Boolean).join(', ');
      const cleanZones = deliveryZonesStr
        .split(',')
        .map(z => z.trim())
        .filter(Boolean);

      let cleanedDomain = customDomain.trim().toLowerCase();
      if (cleanedDomain) {
        try {
          if (cleanedDomain.includes('://')) {
            const urlObj = new URL(cleanedDomain);
            cleanedDomain = urlObj.hostname;
          } else {
            const firstPart = cleanedDomain.split('/')[0];
            cleanedDomain = firstPart.split(':')[0];
          }
        } catch (e) {
          cleanedDomain = cleanedDomain.replace(/https?:\/\//, '').split('/')[0].split(':')[0];
        }
      }

      const settingsPayload = {
        ordering: {
          qr: qrEnabled,
          delivery: deliveryEnabled,
        },
        ai: {
          autoOrder: aiAutoOrder
        },
        fees: {
          platformFee: Number(platformFee),
          deliveryFee: Number(deliveryFee)
        },
        delivery: {
          radius: Number(deliveryRadius),
          minimumOrder: Number(minimumOrder),
          zones: cleanZones,
          estimatedDeliveryTime: estimatedDeliveryTime.trim(),
          places: deliveryPlaces
        },
        customDomain: cleanedDomain
      };

      const updated = {
        ...restaurant!,
        name,
        slug: cleanSlug,
        address: computedAddress,
        streetArea,
        town,
        state: stateVal,
        phone,
        currency,
        googleReviewUrl: googleUrl,
        settings: settingsPayload
      };
      if (restaurantId) {
        await updateRestaurant(restaurantId, {
          name,
          slug: cleanSlug,
          address: computedAddress,
          streetArea,
          town,
          state: stateVal,
          phone,
          currency,
          googleReviewUrl: googleUrl,
          settings: settingsPayload
        });
      }
      setRestaurant(updated);
      toast.success(t('settings.settingsSaved'));
    } catch (err) {
      console.error('Failed to save settings:', err);
      toast.error('Failed to save settings. Please try again.');
    } finally { setSaving(false); }
  }

  async function saveGoogle() {
    if (blockIfLocked()) return;
    try {
      if (restaurantId) {
        await updateRestaurant(restaurantId, { googleReviewUrl: googleUrl });
      }
      setRestaurant({ ...restaurant!, googleReviewUrl: googleUrl });
      toast.success(t('generic.success'));
    } catch (err) {
      console.error('Failed to save Google review URL:', err);
      toast.error('Failed to save Google review URL');
    }
  }

  async function saveRewards() {
    if (blockIfLocked()) return;
    try {
      const payload: RewardSettings = {
        ...DEFAULT_REWARDS,
        ...(rewards ?? {}),
        discountPercent: Number.isFinite(Number(rewards?.discountPercent)) ? Number(rewards.discountPercent) : 0,
      };
      if (restaurantId) {
        await updateRestaurant(restaurantId, { rewards: payload });
      }
      setRewards(payload);
      setRestaurant({ ...restaurant!, rewards: payload });
      toast.success(t('generic.success'));
    } catch (err: any) {
      console.error('Failed to save rewards:', err);
      const code = err?.code ? ` (${err.code})` : '';
      toast.error(
        err?.code === 'permission-denied'
          ? 'Permission denied. Deploy latest firestore.rules and verify Demo Modify Access is ON.'
          : `Failed to save rewards settings${code}`
      );
    }
  }

  useEffect(() => {
    const cleanUpi = upiId.trim();
    if (!cleanUpi || !cleanUpi.includes('@')) {
      setUpiPreviewQr('');
      return;
    }
    const displayName = (upiName.trim() || name.trim() || restaurant?.name || 'Restaurant').trim();
    const previewLink =
      upiType === 'merchant'
        ? `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(displayName)}&am=100.00&tn=Preview&cu=INR`
        : `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(displayName)}&cu=INR`;
    let cancelled = false;
    QRCode.toDataURL(previewLink, {
      margin: 1,
      width: 220,
      color: { dark: '#1A1814', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setUpiPreviewQr(url);
      })
      .catch(() => {
        if (!cancelled) setUpiPreviewQr('');
      });
    return () => {
      cancelled = true;
    };
  }, [upiId, upiName, upiType, name, restaurant?.name]);

  async function savePaymentSettings() {
    if (blockIfLocked()) return;
    const cleanUpi = upiId.trim().replace(/\s+/g, '');
    if (cleanUpi && (!cleanUpi.includes('@') || cleanUpi.startsWith('@') || cleanUpi.endsWith('@'))) {
      toast.error('Enter a valid UPI ID (e.g. restaurant@okicici or merchant@ybl)');
      return;
    }
    setSavingPayment(true);
    try {
      const payload: NonNullable<Restaurant['payment']> = {
        upiId: cleanUpi,
        upiName: upiName.trim(),
        upiType,
      };
      if (restaurantId) {
        await updateRestaurant(restaurantId, { payment: payload });
      }
      setUpiId(cleanUpi);
      setRestaurant({ ...restaurant!, payment: payload });
      toast.success(cleanUpi ? 'Merchant UPI settings saved!' : 'UPI ID cleared');
    } catch (err: any) {
      console.error('Failed to save payment settings:', err);
      const code = err?.code ? ` (${err.code})` : '';
      toast.error(
        err?.code === 'permission-denied'
          ? 'Permission denied. Deploy latest firestore.rules and verify Demo Modify Access is ON.'
          : `Failed to save UPI settings${code}`
      );
    } finally {
      setSavingPayment(false);
    }
  }

  async function saveTax() {
    if (blockIfLocked()) return;
    try {
      const payload: NonNullable<Restaurant['tax']> = {
        cgstEnabled: Boolean(tax?.cgstEnabled),
        cgstPercent: Number.isFinite(Number(tax?.cgstPercent)) ? Math.max(0, Math.min(100, Number(tax.cgstPercent))) : 0,
        sgstEnabled: Boolean(tax?.sgstEnabled),
        sgstPercent: Number.isFinite(Number(tax?.sgstPercent)) ? Math.max(0, Math.min(100, Number(tax.sgstPercent))) : 0,
      };
      if (restaurantId) {
        await updateRestaurant(restaurantId, { tax: payload });
      }
      setTax(payload);
      setRestaurant({ ...restaurant!, tax: payload });
      toast.success(t('generic.success'));
    } catch (err: any) {
      console.error('Failed to save tax settings:', err);
      const code = err?.code ? ` (${err.code})` : '';
      toast.error(
        err?.code === 'permission-denied'
          ? 'Permission denied. Deploy latest firestore.rules and verify Demo Modify Access is ON.'
          : `Failed to save tax settings${code}`
      );
    }
  }

  async function saveAiSettings() {
    if (blockIfLocked()) return;
    if (!restaurant) return;
    setAiSaving(true);
    try {
      const cleanZones = deliveryZonesStr
        .split(',')
        .map(z => z.trim())
        .filter(Boolean);
      const nextSettings: NonNullable<Restaurant['settings']> = {
        ordering: restaurant.settings?.ordering ?? { qr: qrEnabled, delivery: deliveryEnabled },
        fees: restaurant.settings?.fees ?? { platformFee: Number(platformFee), deliveryFee: Number(deliveryFee) },
        delivery: restaurant.settings?.delivery ?? {
          radius: Number(deliveryRadius),
          minimumOrder: Number(minimumOrder),
          zones: cleanZones,
          estimatedDeliveryTime: estimatedDeliveryTime.trim(),
          places: deliveryPlaces,
        },
        ...(restaurant.settings?.customDomain !== undefined ? { customDomain: restaurant.settings.customDomain } : {}),
        ai: { autoOrder: aiAutoOrder },
      };

      if (restaurantId) {
        await updateRestaurant(restaurantId, { settings: nextSettings });
      }
      setRestaurant({ ...restaurant, settings: nextSettings });
      toast.success('AI assistant settings saved');
    } catch (err) {
      console.error('Failed to save AI settings:', err);
      toast.error('Failed to save AI settings');
    } finally {
      setAiSaving(false);
    }
  }

  async function handleIndexMenuForAi() {
    if (blockIfLocked()) return;
    if (!restaurantId) return;

    setAiIndexing(true);
    setAiStatusError(null);
    try {
      const result = await indexRestaurantMenuForAi(restaurantId);
      const nextMeta: AiIndexMeta = {
        lastIndexedAt: result.indexedAt,
        categoryCount: result.categoryCount,
        chunkCount: result.chunkCount,
        itemCount: result.itemCount,
        model: result.model,
      };
      setAiIndexMeta(nextMeta);
      if (restaurant) {
        setRestaurant({ ...restaurant, aiIndexMeta: nextMeta });
      }
      toast.success(`Indexed ${result.itemCount} items across ${result.categoryCount} categories`);
    } catch (err) {
      const message =
        err instanceof AiApiError
          ? err.message
          : 'Failed to index menu for AI. Check server logs and GEMINI_API_KEY.';
      setAiStatusError(message);
      toast.error(message);
    } finally {
      setAiIndexing(false);
    }
  }

  async function handleLogoUpload(file: File) {
    if (blockIfLocked()) return;
    if (!restaurantId) return;
    setUploadPct(0);
    try {
      let url = '';
      if (isDemo || isPreviewRestaurantId(restaurantId)) {
        url = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('Failed to read logo file'));
          reader.readAsDataURL(file);
        });
        setUploadPct(100);
        await updateRestaurant(restaurantId, { logoUrl: url });
      } else {
        url = await uploadToCloudinary(file, 'logos', setUploadPct);
        await updateRestaurant(restaurantId, { logoUrl: url });
      }
      setRestaurant({ ...restaurant!, logoUrl: url });
      toast.success('Logo uploaded successfully!');
    } catch (err) {
      console.error('Logo upload failed:', err);
      const msg = err instanceof Error ? err.message : 'Failed to upload logo';
      toast.error(msg);
    } finally {
      setUploadPct(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleCoverImagesUpload(files: FileList) {
    if (blockIfLocked()) return;
    if (!restaurantId) return;
    setCoverUploadPct(0);
    try {
      const uploadedUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        if (isDemo || isPreviewRestaurantId(restaurantId)) {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(new Error('Failed to read image file'));
            reader.readAsDataURL(files[i]);
          });
          setCoverUploadPct(Math.round(((i + 1) * 100) / files.length));
          uploadedUrls.push(dataUrl);
        } else {
          const url = await uploadToCloudinary(files[i], 'covers', (pct) => {
            setCoverUploadPct(Math.round(((i * 100) + pct) / files.length));
          });
          uploadedUrls.push(url);
        }
      }
      const newImages = [...coverImages, ...uploadedUrls];
      await updateRestaurant(restaurantId, { coverImages: newImages, coverImageUrl: newImages[0] });
      setRestaurant({ ...restaurant!, coverImages: newImages, coverImageUrl: newImages[0] });
      setCoverImages(newImages);
      toast.success(t('generic.success'));
    } catch (err) {
      console.error('Cover upload failed:', err);
      const msg = err instanceof Error ? err.message : 'Failed to upload photos';
      toast.error(msg);
    } finally {
      setCoverUploadPct(null);
      if (coverFilesRef.current) coverFilesRef.current.value = '';
    }
  }

  async function removeCoverImage(index: number) {
    if (blockIfLocked()) return;
    if (!restaurantId) return;
    const newImages = [...coverImages];
    newImages.splice(index, 1);
    await updateRestaurant(restaurantId, { coverImages: newImages, coverImageUrl: newImages[0] || '' });
    setRestaurant({ ...restaurant!, coverImages: newImages, coverImageUrl: newImages[0] || '' });
    setCoverImages(newImages);
    toast.success('Photo removed');
  }

  function copyLink() {
    navigator.clipboard.writeText(menuUrl);
    toast.success('Menu link copied!');
  }

  async function handleDeleteAllItems() {
    if (blockIfLocked()) return;
    if (!restaurantId) return;
    setDeletingItems(true);
    try {
      await deleteAllMenuItems(restaurantId);
      toast.success('All menu items deleted successfully!');
      setDeleteItemsModal(false);
      setDeleteItemsConfirm('');
    } catch {
      toast.error('Failed to delete menu items');
    } finally {
      setDeletingItems(false);
    }
  }

  async function handleDeleteAccount() {
    if (blockIfLocked()) return;
    if (deleteConfirm !== 'DELETE') return;
    toast.error('Account deletion is currently disabled. Please contact support.');
    setDeleteModal(false);
    setDeleteConfirm('');
  }

  const settingsTabs: Array<{
    id: 'general' | 'branding' | 'tax' | 'ai' | 'staff';
    label: string;
    icon: typeof SettingsIcon;
  }> = [
    { id: 'general', label: 'General & Ordering', icon: SettingsIcon },
    { id: 'branding', label: 'Branding & Sound', icon: ImageIcon },
    { id: 'tax', label: 'Tax, Pay & Rewards', icon: Percent },
    { id: 'ai', label: 'AI Assistant', icon: Sparkles },
    { id: 'staff', label: 'Staff & App', icon: Users },
  ];

  return (
    <div className="bg-[#F8FAFC] dark:bg-premium-bg min-h-screen text-slate-900 dark:text-premium-text transition-colors duration-200">
      <AdminHeader title={t('header.title.settings')} />
      <div className="w-full p-3 sm:p-5 lg:p-6 space-y-5">
        {isDemoLocked && (
          <div className="bg-rose-500/10 border border-rose-500/25 rounded-2xl px-4 py-3 flex items-center gap-3 text-sm text-rose-800 dark:text-rose-200">
            <Lock className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span className="font-semibold">
              Settings are locked. Super Admin has turned OFF Modify Access for the demo restaurant.
            </span>
          </div>
        )}
        {/* Horizontal Full-Width Section Tabs */}
        <div className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-1.5 shadow-sm dark:shadow-premium">
          <nav
            aria-label="Settings sections"
            className="flex items-center gap-1 overflow-x-auto"
          >
            {settingsTabs.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all shrink-0 sm:flex-1 ${
                    isActive
                      ? 'bg-[#3b82f6] text-white shadow-sm'
                      : 'text-slate-600 dark:text-premium-muted hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-premium-bg'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <fieldset disabled={isDemoLocked} className="space-y-5 border-0 p-0 m-0 min-w-0 disabled:opacity-75">
        {/* TAB 1: GENERAL & ORDERING */}
        {activeTab === 'general' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
              {/* Restaurant Info */}
              <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-premium-border">
                  <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2">
                    <SettingsIcon className="w-4 h-4 text-[#3b82f6]" /> {t('settings.restaurantInfo')}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button onClick={copyLink} className="flex items-center gap-1.5 border border-slate-200 dark:border-[#2a2a2a] text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-transparent text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all duration-150">
                      <Link2 className="w-3.5 h-3.5" /> Copy Link
                    </button>
                    <a href={menuUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 border border-slate-200 dark:border-[#2a2a2a] text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-transparent text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all duration-150">
                      <ExternalLink className="w-3.5 h-3.5" /> View Menu
                    </a>
                  </div>
                </div>

                <div className="space-y-4 flex-1">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input label={t('settings.restaurantName')} value={name} onChange={e => setName(e.target.value)} />
                    <div className="flex flex-col gap-1">
                      <Input
                        label="Table URL Slug"
                        value={slug}
                        onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                        placeholder="e.g. varahi"
                      />
                      <p className="text-[10px] text-slate-500 dark:text-[#71717a] leading-relaxed font-semibold truncate" title={`${origin}/${slug || 'restaurant'}`}>
                        URL: <span className="text-slate-900 dark:text-premium-text font-bold">{origin}/{slug || 'restaurant'}</span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Input label="Street / Area" value={streetArea} onChange={e => setStreetArea(e.target.value)} />
                    <Input label="Town" value={town} onChange={e => setTown(e.target.value)} />
                    <Input label="State" value={stateVal} onChange={e => setStateVal(e.target.value)} />
                  </div>

                  <div className="text-xs text-slate-500 dark:text-premium-muted bg-slate-50 dark:bg-premium-bg px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-premium-border flex flex-wrap justify-between items-center gap-2 shadow-sm">
                    <span className="font-semibold">Preview address</span>
                    <span className="font-bold text-slate-900 dark:text-premium-text text-right">
                      {[streetArea, town, stateVal].filter(Boolean).join(', ') || 'No address specified'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input label={t('settings.phone')} value={phone} onChange={e => setPhone(e.target.value)} />
                    <div className="flex flex-col gap-1.5 text-left">
                      <label className="text-xs font-bold text-slate-500 dark:text-premium-muted uppercase tracking-wider">{t('settings.currency')}</label>
                      <select
                        className="w-full bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border rounded-xl text-slate-900 dark:text-premium-text px-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#3b82f6] transition"
                        value={currency}
                        onChange={e => setCurrency(e.target.value)}
                      >
                        <option value="₹" className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">₹ INR</option>
                        <option value="$" className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">$ USD</option>
                        <option value="£" className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">£ GBP</option>
                        <option value="€" className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">€ EUR</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-premium-border">
                  <Button loading={saving} onClick={saveInfo}>{t('settings.saveChanges')}</Button>
                </div>
              </section>

              {/* Ordering & Delivery Settings */}
              <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col">
                <h3 className="font-bold text-slate-950 dark:text-white text-base mb-4 pb-3 border-b border-slate-100 dark:border-premium-border flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#3b82f6]" /> Ordering &amp; Delivery Settings
                </h3>

                <div className="space-y-4 flex-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex justify-between items-center bg-slate-50 dark:bg-[#1a1a1a] p-3.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] shadow-sm">
                      <span className="text-xs font-bold text-slate-700 dark:text-[#a1a1aa]">QR Dine-In Ordering</span>
                      <Toggle checked={qrEnabled} onChange={setQrEnabled} />
                    </div>
                    <div className="flex justify-between items-center bg-slate-50 dark:bg-[#1a1a1a] p-3.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] shadow-sm">
                      <span className="text-xs font-bold text-slate-700 dark:text-[#a1a1aa]">Online Delivery</span>
                      <Toggle checked={deliveryEnabled} onChange={setDeliveryEnabled} />
                    </div>
                  </div>

                  <div>
                    <Input
                      label="Custom Domain (e.g. aahajmd.com)"
                      value={customDomain}
                      onChange={e => setCustomDomain(e.target.value)}
                      placeholder="e.g. aahajmd.com"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-[#71717a] mt-1 text-left font-medium">
                      Map your own custom domain here. Visitors opening the root domain land directly on your delivery page.
                    </p>
                  </div>

                  {deliveryEnabled && (
                    <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-[#2a2a2a]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <Input
                          label="Delivery Fee"
                          type="number"
                          value={deliveryFee}
                          onChange={e => setDeliveryFee(Number(e.target.value))}
                        />
                        <Input
                          label="Platform Fee"
                          type="number"
                          value={platformFee}
                          onChange={e => setPlatformFee(Number(e.target.value))}
                        />
                        <Input
                          label="Radius (km)"
                          type="number"
                          value={deliveryRadius}
                          onChange={e => setDeliveryRadius(Number(e.target.value))}
                        />
                        <Input
                          label="Min Order"
                          type="number"
                          value={minimumOrder}
                          onChange={e => setMinimumOrder(Number(e.target.value))}
                        />
                        <Input
                          label="Est. Delivery Time"
                          value={estimatedDeliveryTime}
                          onChange={e => setEstimatedDeliveryTime(e.target.value)}
                          placeholder="30-45 mins"
                        />
                        <Input
                          label="Zones (comma separated)"
                          value={deliveryZonesStr}
                          onChange={e => setDeliveryZonesStr(e.target.value)}
                          placeholder="Mydukur, JMD"
                        />
                      </div>

                      {/* Places & Delivery Fees sub-card */}
                      <div className="bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 space-y-3 shadow-sm">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-[#a1a1aa] uppercase tracking-wider block">Places &amp; Delivery Fees</span>

                        {deliveryPlaces.length === 0 ? (
                          <p className="text-xs text-slate-400 dark:text-[#71717a] italic text-left font-semibold">No custom village/town delivery fees configured yet.</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[160px] overflow-y-auto pr-1">
                            {deliveryPlaces.map((p, idx) => (
                              <div key={idx} className="flex gap-2 items-center bg-white dark:bg-[#111111] p-2.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a]">
                                <div className="flex-1 min-w-0 text-left">
                                  <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">{p.place}</span>
                                  <span className="text-[10px] text-slate-500 dark:text-[#71717a] font-semibold">Fee: {currency}{p.fee}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeliveryPlaces(prev => prev.filter((_, i) => i !== idx));
                                  }}
                                  className="text-[#ef4444] hover:text-red-400 text-xs font-bold px-2 py-1 border border-transparent hover:border-[#ef4444]/30 rounded transition shrink-0"
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap sm:flex-nowrap gap-2 items-end pt-2 border-t border-slate-200 dark:border-[#2a2a2a]/50">
                          <div className="flex-1 min-w-[140px] text-left">
                            <label className="text-[10px] text-slate-500 dark:text-[#71717a] font-bold uppercase tracking-wider">Village / Town</label>
                            <input
                              type="text"
                              placeholder="e.g. RK Valley"
                              value={newPlaceName}
                              onChange={e => setNewPlaceName(e.target.value)}
                              className="w-full bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#2a2a2a] rounded-lg text-slate-900 dark:text-white px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#3b82f6] mt-1 font-semibold"
                            />
                          </div>
                          <div className="w-24 text-left">
                            <label className="text-[10px] text-slate-500 dark:text-[#71717a] font-bold uppercase tracking-wider">Fee ({currency})</label>
                            <input
                              type="number"
                              placeholder="30"
                              value={newPlaceFee}
                              onChange={e => setNewPlaceFee(e.target.value)}
                              className="w-full bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#2a2a2a] rounded-lg text-slate-900 dark:text-white px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#3b82f6] mt-1 font-semibold"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleAddDeliveryPlace}
                            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white font-bold text-xs px-3.5 py-2 rounded-lg transition shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-premium-border">
                  <Button loading={saving} onClick={saveInfo}>{t('settings.saveChanges')}</Button>
                </div>
              </section>
            </div>

            {/* Bottom 2-col row: Language + Google Business */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
              {/* Language Settings */}
              <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium">
                <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2 mb-1">
                  <Globe className="w-4 h-4 text-[#3b82f6]" /> {t('settings.language')}
                </h3>
                <p className="text-slate-500 dark:text-premium-muted text-xs mb-4 font-semibold">{t('settings.selectLanguage')}</p>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { code: 'en', native: 'English' },
                    { code: 'te', native: 'తెలుగు' },
                    { code: 'hi', native: 'हिंदी' }
                  ].map((lang) => {
                    const isSelected = language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        onClick={() => {
                          setLanguage(lang.code as 'en' | 'te' | 'hi');
                        }}
                        className={`p-3 rounded-lg border text-left transition-all duration-200 flex flex-col gap-1 ${isSelected
                            ? 'border-[#3b82f6] bg-[#3b82f6]/10 text-[#3b82f6] dark:text-white'
                            : 'border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#1a1a1a] text-slate-500 dark:text-[#a1a1aa] hover:border-slate-300 dark:hover:border-[#52525b] hover:text-slate-900 dark:hover:text-white'
                          }`}
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                          {lang.code}
                        </span>
                        <span className="text-sm font-bold">{lang.native}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Google Business */}
              <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col justify-between">
                <div>
                  <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2 mb-1">
                    <Star className="w-4 h-4 text-[#3b82f6]" /> Google Business Integration
                  </h3>
                  <p className="text-slate-500 dark:text-[#52525b] text-xs mb-4 font-semibold">Link your Google Business to direct customer ratings to your Google profile.</p>
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                    <div className="flex-1 min-w-0">
                      <Input
                        label="Google Business Review URL"
                        placeholder="https://g.page/r/YOUR_BUSINESS_ID/review"
                        value={googleUrl}
                        onChange={e => setGoogleUrl(e.target.value)}
                      />
                    </div>
                    <Button onClick={saveGoogle} className="shrink-0">{t('generic.save')}</Button>
                  </div>
                </div>
                <p className="text-slate-400 dark:text-[#52525b] text-[10px] font-semibold mt-2.5">Find your review link in Google Business Profile → Share → Get more reviews</p>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: BRANDING & AUDIO */}
        {activeTab === 'branding' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Logo Upload */}
              <section className="lg:col-span-5 bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col justify-center">
                <h3 className="text-slate-950 dark:text-premium-text font-bold mb-4">{t('settings.logo')}</h3>
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <div className="w-24 h-24 rounded-full bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border overflow-hidden flex items-center justify-center shrink-0">
                    {restaurant?.logoUrl ? (
                      <img src={restaurant.logoUrl} alt="logo" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-slate-400 dark:text-[#52525b] text-xs font-semibold">No logo</span>
                    )}
                  </div>
                  <div className="text-center sm:text-left">
                    {uploadPct !== null ? (
                      <div className="flex items-center gap-2 text-sm text-[#a1a1aa]">
                        <Loader2 className="w-4 h-4 animate-spin" /> Uploading {uploadPct}%
                      </div>
                    ) : (
                      <button onClick={() => fileRef.current?.click()} className="text-sm font-semibold text-[#3b82f6] hover:underline">
                        {t('settings.uploadLogo')}
                      </button>
                    )}
                    <p className="text-slate-500 dark:text-[#52525b] text-xs mt-1">PNG, JPG up to 2MB</p>
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f); }} />
                  </div>
                </div>
              </section>

              {/* Custom Notification Sound */}
              <section className="lg:col-span-7 bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col justify-center">
                <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2 mb-1">
                  <Volume2 className="w-4 h-4 text-[#3b82f6]" /> Order Notification Sound
                </h3>
                <p className="text-slate-500 dark:text-[#52525b] text-xs mb-4 font-semibold">
                  Upload a custom sound file to play when a new order is received. Plays at maximum volume.
                </p>

                <div className="space-y-3">
                  {soundUrl ? (
                    <div className="bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 flex items-center justify-between flex-wrap gap-3 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-[#3b82f6]/10 border border-[#3b82f6]/20 text-[#3b82f6] rounded-lg shrink-0">
                          <Volume2 className="w-5 h-5 animate-pulse" />
                        </div>
                        <div>
                          <span className="text-slate-900 dark:text-white text-sm font-bold block">Custom Notification Sound Active</span>
                          <span className="text-slate-500 dark:text-[#52525b] text-xs font-semibold">Maximum volume enabled</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={togglePlaySound}
                          className="flex items-center gap-1.5 border border-slate-200 dark:border-[#2a2a2a] hover:border-[#3b82f6] text-slate-700 dark:text-white hover:text-[#3b82f6] text-xs px-3 py-2 rounded-lg transition-all bg-white dark:bg-transparent"
                        >
                          {isPlayingSound ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current shrink-0" /> Stop Preview
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current shrink-0" /> Play Preview
                            </>
                          )}
                        </button>
                        <button
                          onClick={handleRemoveSound}
                          className="flex items-center gap-1.5 border border-slate-200 dark:border-[#2a2a2a] hover:border-[#ef4444] text-slate-600 dark:text-[#a1a1aa] hover:text-[#ef4444] text-xs px-3 py-2 rounded-lg transition-all bg-white dark:bg-transparent"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="border border-dashed border-slate-300 dark:border-[#2a2a2a] hover:border-premium-primary rounded-xl p-5 text-center cursor-pointer transition-colors"
                      onClick={() => soundFileRef.current?.click()}
                    >
                      <Volume2 className="w-7 h-7 text-slate-400 dark:text-[#52525b] mx-auto mb-1.5" />
                      <span className="text-sm font-bold text-slate-900 dark:text-white block">Upload Notification Sound</span>
                      <span className="text-slate-500 dark:text-[#52525b] text-xs font-semibold">Click to browse your device. MP3, WAV, M4A up to 800KB</span>
                    </div>
                  )}

                  {soundUploadPct !== null && (
                    <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-[#a1a1aa] bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] p-3 rounded-lg">
                      <Loader2 className="w-4 h-4 animate-spin text-[#3b82f6]" />
                      Uploading Sound File: {soundUploadPct}%
                    </div>
                  )}

                  <input
                    ref={soundFileRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleSoundUpload(file);
                        e.target.value = '';
                      }
                    }}
                  />
                </div>
              </section>
            </div>

            {/* Restaurant Photos — full width horizontal gallery */}
            <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium">
              <h3 className="text-slate-950 dark:text-premium-text font-bold mb-1">Restaurant Photos</h3>
              <p className="text-slate-500 dark:text-[#52525b] text-xs mb-4 font-semibold">Upload photos of your restaurant to show on the menu header. You can upload multiple photos.</p>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {coverImages.map((url, idx) => (
                  <div key={idx} className="relative aspect-[4/3] rounded-xl bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] overflow-hidden group shadow-sm">
                    <img src={url} alt={`Cover ${idx}`} className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeCoverImage(idx)}
                      aria-label={`Remove cover photo ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 bg-red-500/90 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                <button
                  onClick={() => coverFilesRef.current?.click()}
                  className="aspect-[4/3] rounded-xl border-2 border-dashed border-slate-300 dark:border-[#2a2a2a] hover:border-premium-primary flex flex-col items-center justify-center gap-1 text-slate-400 dark:text-[#52525b] hover:text-premium-primary transition-colors"
                >
                  {coverUploadPct !== null ? (
                    <div className="flex flex-col items-center gap-1">
                      <Loader2 className="w-5 h-5 animate-spin text-[#3b82f6]" />
                      <span className="text-xs">{coverUploadPct}%</span>
                    </div>
                  ) : (
                    <>
                      <Plus className="w-5 h-5" />
                      <span className="text-xs font-medium">Add Photos</span>
                    </>
                  )}
                </button>
                <input
                  ref={coverFilesRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={e => { if (e.target.files?.length) handleCoverImagesUpload(e.target.files); }}
                />
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: TAX, PAY & REWARDS */}
        {activeTab === 'tax' && (
          <div className="space-y-5">
            {/* Merchant UPI Payment Settings */}
            <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
                <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-emerald-500" /> Merchant UPI Payments
                </h3>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  upiId.trim()
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                }`}>
                  {upiId.trim() ? 'Active' : 'Not configured'}
                </span>
              </div>
              <p className="text-slate-500 dark:text-[#52525b] text-xs mb-5 font-semibold">
                Add your Merchant UPI ID so customer checkout QR codes and &ldquo;Pay directly via UPI Apps&rdquo; links open directly to your bank account with the exact order total pre-filled.
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Merchant UPI ID"
                      placeholder="e.g. yourshop@ybl or name@okicici"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value.replace(/\s+/g, ''))}
                    />
                    <Input
                      label="Merchant Display Name (optional)"
                      placeholder={restaurant?.name || 'Restaurant name'}
                      value={upiName}
                      onChange={(e) => setUpiName(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setUpiType('merchant')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        upiType === 'merchant'
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#161616] text-slate-600 dark:text-[#a1a1aa]'
                      }`}
                    >
                      <p className="text-xs font-bold">Merchant UPI (Recommended)</p>
                      <p className="text-[10px] opacity-75 mt-0.5">Auto-fills exact bill amount in GPay / PhonePe / Paytm</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUpiType('personal')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        upiType === 'personal'
                          ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          : 'border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#161616] text-slate-600 dark:text-[#a1a1aa]'
                      }`}
                    >
                      <p className="text-xs font-bold">Personal UPI</p>
                      <p className="text-[10px] opacity-75 mt-0.5">Customer enters amount manually in their UPI app</p>
                    </button>
                  </div>

                  <div className="flex justify-end">
                    <Button loading={savingPayment} onClick={savePaymentSettings}>
                      Save Merchant UPI
                    </Button>
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-col items-center justify-center bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4">
                  {upiPreviewQr ? (
                    <>
                      <img src={upiPreviewQr} alt="UPI QR preview" className="w-36 h-36 rounded-lg bg-white p-1.5 border border-slate-200" />
                      <p className="text-[11px] font-bold text-slate-800 dark:text-white mt-2 truncate max-w-full">{upiId.trim()}</p>
                      <p className="text-[10px] text-slate-500 dark:text-[#71717a] font-semibold">
                        Live preview ({upiType === 'merchant' ? 'amount pre-filled' : 'manual amount'})
                      </p>
                    </>
                  ) : (
                    <div className="text-center py-6 px-3">
                      <QrCode className="w-10 h-10 text-slate-300 dark:text-[#3a3a3a] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-slate-500 dark:text-[#71717a]">
                        Enter a valid UPI ID to preview the checkout QR
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
            {/* Tax Settings (CGST / SGST) */}
            <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#3b82f6]" /> Tax Settings (CGST / SGST)
                </h3>
              </div>
              <p className="text-slate-500 dark:text-[#52525b] text-xs mb-5 font-semibold">Configure GST rates applied on top of order subtotals. Tax is shown as a line-item breakdown on the order summary.</p>

              <div className="space-y-4 flex-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* CGST */}
                  <div className="bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 shadow-sm">
                    <div className="flex items-center justify-between mb-3 gap-2">
                      <div>
                        <p className="text-slate-900 dark:text-white text-sm font-semibold">CGST (Central GST)</p>
                        <p className="text-slate-500 dark:text-[#52525b] text-[11px] mt-0.5 font-semibold">Central Govt. tax</p>
                      </div>
                      <Toggle
                        checked={tax.cgstEnabled}
                        onChange={v => setTax(t => ({ ...t, cgstEnabled: v }))}
                      />
                    </div>
                    {tax.cgstEnabled && (
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <Input
                            label="CGST Rate"
                            type="number"
                            value={String(tax.cgstPercent)}
                            onChange={e => setTax(t => ({ ...t, cgstPercent: Math.max(0, Math.min(100, Number(e.target.value))) }))}
                            suffix="%"
                          />
                        </div>
                        <div className="mt-5 text-right font-bold shrink-0">
                          <p className="text-slate-500 dark:text-[#a1a1aa] text-[10px]">on {currency}100</p>
                          <p className="text-premium-success font-bold text-sm">{currency}{tax.cgstPercent}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* SGST */}
                  <div className="bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 shadow-sm">
                    <div className="flex items-center justify-between mb-3 gap-2">
                      <div>
                        <p className="text-slate-900 dark:text-white text-sm font-semibold">SGST (State GST)</p>
                        <p className="text-slate-500 dark:text-[#52525b] text-[11px] mt-0.5 font-semibold">State Govt. tax</p>
                      </div>
                      <Toggle
                        checked={tax.sgstEnabled}
                        onChange={v => setTax(t => ({ ...t, sgstEnabled: v }))}
                      />
                    </div>
                    {tax.sgstEnabled && (
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <Input
                            label="SGST Rate"
                            type="number"
                            value={String(tax.sgstPercent)}
                            onChange={e => setTax(t => ({ ...t, sgstPercent: Math.max(0, Math.min(100, Number(e.target.value))) }))}
                            suffix="%"
                          />
                        </div>
                        <div className="mt-5 text-right font-bold shrink-0">
                          <p className="text-slate-500 dark:text-[#a1a1aa] text-[10px]">on {currency}100</p>
                          <p className="text-premium-success font-bold text-sm">{currency}{tax.sgstPercent}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Live preview */}
                {(tax.cgstEnabled || tax.sgstEnabled) && (
                  <div className="bg-white dark:bg-[#0a0a0a] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 shadow-sm">
                    <p className="text-slate-500 dark:text-[#52525b] text-xs mb-3 font-semibold uppercase tracking-wider">Preview on {currency}1,000 order</p>
                    <div className="space-y-1.5 text-sm">
                      <div className="flex justify-between text-slate-700 dark:text-[#a1a1aa]">
                        <span>Subtotal</span><span>{currency}1,000.00</span>
                      </div>
                      {tax.cgstEnabled && (
                        <div className="flex justify-between text-slate-700 dark:text-[#a1a1aa]">
                          <span>CGST ({tax.cgstPercent}%)</span>
                          <span>{currency}{(1000 * tax.cgstPercent / 100).toFixed(2)}</span>
                        </div>
                      )}
                      {tax.sgstEnabled && (
                        <div className="flex justify-between text-slate-700 dark:text-[#a1a1aa]">
                          <span>SGST ({tax.sgstPercent}%)</span>
                          <span>{currency}{(1000 * tax.sgstPercent / 100).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-900 dark:text-white font-bold border-t border-slate-200 dark:border-[#2a2a2a] pt-2 mt-1">
                        <span>Grand Total</span>
                        <span>{currency}{(1000 + (tax.cgstEnabled ? 1000 * tax.cgstPercent / 100 : 0) + (tax.sgstEnabled ? 1000 * tax.sgstPercent / 100 : 0)).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end mt-5 pt-4 border-t border-slate-100 dark:border-premium-border">
                <Button onClick={saveTax}>{t('generic.save')}</Button>
              </div>
            </section>

            {/* Rewards */}
            <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#3b82f6]" /> Customer Rewards
                </h3>
                <Toggle checked={rewards.active} onChange={v => setRewards(r => ({ ...r, active: v }))} />
              </div>
              <p className="text-slate-500 dark:text-[#52525b] text-xs mb-4 font-semibold">Configure rewards customers receive when they rate their order.</p>

              <div className="space-y-4 flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input label="Discount %" type="number" value={String(rewards.discountPercent)} onChange={e => setRewards(r => ({ ...r, discountPercent: Number(e.target.value) }))} suffix="%" />
                  <Input label="Discount Label" value={rewards.discountLabel} onChange={e => setRewards(r => ({ ...r, discountLabel: e.target.value }))} />
                  <Input label="Dessert Label" value={rewards.dessertLabel} onChange={e => setRewards(r => ({ ...r, dessertLabel: e.target.value }))} />
                  <Input label="Dessert Description" value={rewards.dessertDescription} onChange={e => setRewards(r => ({ ...r, dessertDescription: e.target.value }))} />
                </div>
                <div className="bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 shadow-sm">
                  <p className="text-slate-500 dark:text-[#52525b] text-xs mb-3 font-semibold">Preview</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[#3b82f6]/10 border border-[#3b82f6]/20 rounded-lg p-3 text-center">
                      <p className="text-lg mb-1">💰</p>
                      <p className="text-[#3b82f6] text-sm font-medium">{rewards.discountLabel}</p>
                      <p className="text-slate-500 dark:text-[#52525b] text-xs">Next order</p>
                    </div>
                    <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#2a2a2a] rounded-lg p-3 text-center shadow-sm">
                      <p className="text-lg mb-1">🍰</p>
                      <p className="text-slate-900 dark:text-white text-sm font-medium">{rewards.dessertLabel}</p>
                      <p className="text-slate-500 dark:text-[#52525b] text-xs font-semibold">{rewards.dessertDescription}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end mt-5 pt-4 border-t border-slate-100 dark:border-premium-border">
                <Button onClick={saveRewards}>{t('generic.save')}</Button>
              </div>
            </section>
            </div>
          </div>
        )}

        {/* TAB 4: AI ASSISTANT */}
        {activeTab === 'ai' && (
          <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium">
            <div className="flex items-center justify-between gap-3 mb-1 flex-wrap">
              <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#3b82f6]" /> AI Menu Assistant
              </h3>
              {(isDemo || isPreviewRestaurantId(restaurantId)) && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#3b82f6]/10 text-[#3b82f6] border border-[#3b82f6]/20">
                  Local preview index
                </span>
              )}
            </div>
            <p className="text-slate-500 dark:text-[#52525b] text-xs mb-5 font-semibold">
              Let customers ask questions about your live menu, prices, combos, and offers. Index your menu after big updates so semantic search stays fresh.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-5 bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-5 shadow-sm flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-slate-900 dark:text-white text-sm font-semibold">AI Auto-Order</p>
                    <p className="text-slate-500 dark:text-[#71717a] text-xs mt-1 font-semibold">
                      Allow customers to draft and confirm dine-in orders or add delivery items to cart directly inside the AI chat.
                    </p>
                  </div>
                  <Toggle checked={aiAutoOrder} onChange={setAiAutoOrder} />
                </div>
                <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-[#2a2a2a]">
                  <Button
                    type="button"
                    loading={aiSaving}
                    onClick={saveAiSettings}
                  >
                    {t('generic.save')}
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-7 bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-5 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <p className="text-slate-900 dark:text-white text-sm font-semibold">Menu Knowledge Index</p>
                      <p className="text-slate-500 dark:text-[#71717a] text-xs mt-0.5 font-semibold">
                        Generates vector embeddings in Firestore for faster, more accurate menu answers.
                      </p>
                    </div>
                    {aiIndexMeta?.lastIndexedAt ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3b82f6] bg-[#3b82f6]/10 border border-[#3b82f6]/20 px-2.5 py-1 rounded-full">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Indexed
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-slate-500 dark:text-[#71717a] bg-slate-200/70 dark:bg-[#222] px-2.5 py-1 rounded-full">
                        Not indexed yet
                      </span>
                    )}
                  </div>

                  {aiIndexMeta && (aiIndexMeta.itemCount !== undefined || Boolean(aiIndexMeta.lastIndexedAt)) && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-[#2a2a2a] text-left">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#71717a]">Items</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{aiIndexMeta.itemCount ?? '—'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#71717a]">Categories</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{aiIndexMeta.categoryCount ?? '—'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#71717a]">Chunks</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{aiIndexMeta.chunkCount ?? '—'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#71717a]">Model</p>
                        <p className="text-xs font-semibold text-slate-700 dark:text-[#d4d4d8] truncate">{aiIndexMeta.model || '—'}</p>
                      </div>
                    </div>
                  )}

                  {formatAiIndexedAt(aiIndexMeta?.lastIndexedAt) && (
                    <p className="text-[11px] text-slate-500 dark:text-[#71717a] font-semibold">
                      Last indexed: {formatAiIndexedAt(aiIndexMeta?.lastIndexedAt)}
                    </p>
                  )}

                  {aiStatusError && (
                    <div className="text-xs text-[#ef4444] bg-[#ef4444]/10 border border-[#ef4444]/20 rounded-lg px-3 py-2 font-semibold">
                      {aiStatusError}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-[#2a2a2a]">
                  <Button
                    type="button"
                    variant="outline"
                    loading={aiIndexing}
                    onClick={handleIndexMenuForAi}
                  >
                    <RefreshCw className="w-4 h-4" />
                    {aiIndexMeta?.lastIndexedAt ? 'Re-index Menu for AI' : 'Index Menu for AI'}
                  </Button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: STAFF & APP */}
        {activeTab === 'staff' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
              {/* Staff Access */}
              <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium">
                <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2 mb-1">
                  <Users className="w-4 h-4 text-[#3b82f6]" /> Staff Access
                </h3>
                <p className="text-slate-500 dark:text-[#52525b] text-xs mb-4 font-semibold">
                  Give waiting staff PIN-based access. They use the Restaurant Code + their PIN to sign in.
                </p>

                {/* Restaurant Code */}
                <div className="bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 mb-4 shadow-sm">
                  <p className="text-slate-500 dark:text-[#a1a1aa] text-xs font-bold uppercase tracking-wider mb-2">Restaurant Code</p>
                  <div className="flex items-center gap-3">
                    <code className="text-slate-900 dark:text-white font-mono text-lg font-bold flex-1">{restaurant?.slug ?? '—'}</code>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(restaurant?.slug ?? '');
                        setCodeCopied(true);
                        setTimeout(() => setCodeCopied(false), 2000);
                      }}
                      className="flex items-center gap-1.5 text-xs text-[#3b82f6] hover:underline transition-all shrink-0"
                    >
                      {codeCopied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {codeCopied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-slate-400 dark:text-[#52525b] text-[10px] font-semibold mt-2.5">
                    {isDemo || isPreviewRestaurantId(restaurantId)
                      ? 'Demo mode: PIN is saved locally in your browser. Use this code + PIN on /login → Waiter.'
                      : 'Share this with your waiting staff'}
                  </p>
                </div>

                {/* Waiter PIN row */}
                {(['waiter'] as const).map(role => {
                  const isActive = staffStatus.waiterActive;
                  const isEditing = staffSetupRole === role;
                  const label = 'Waiter';

                  return (
                    <div key={role} className="border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 bg-slate-50 dark:bg-[#0d0d0d] shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[#3b82f6]/10 border border-[#3b82f6]/20 flex items-center justify-center shrink-0">
                            <span
                              role="img"
                              aria-label="Waiter"
                              className="w-5 h-5 inline-block"
                              style={{
                                backgroundColor: '#3b82f6',
                                WebkitMaskImage: 'url(/waiter-icon.png)',
                                maskImage: 'url(/waiter-icon.png)',
                                WebkitMaskSize: 'contain',
                                maskSize: 'contain',
                                WebkitMaskRepeat: 'no-repeat',
                                maskRepeat: 'no-repeat',
                                WebkitMaskPosition: 'center',
                                maskPosition: 'center',
                              }}
                            />
                          </div>
                          <div>
                            <p className="text-slate-900 dark:text-white text-sm font-bold">{label}</p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-[#3b82f6]' : 'bg-[#52525b]'}`}
                              />
                              <span className="text-slate-500 dark:text-[#71717a] text-xs font-semibold">
                                {isActive ? 'Active' : 'Not set up'}
                              </span>
                            </div>
                          </div>
                        </div>
                        {!isEditing && (
                          <button
                            onClick={() => {
                              if (blockIfLocked()) return;
                              setStaffSetupRole(role);
                              setStaffPin('');
                              setStaffPinConfirm('');
                            }}
                            className="text-xs text-[#3b82f6] hover:underline font-bold flex items-center gap-1 shrink-0"
                          >
                            <Lock className="w-3 h-3" />
                            {isActive ? 'Change PIN' : 'Set up'}
                          </button>
                        )}
                      </div>

                      {isEditing && (
                        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-[#2a2a2a] space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="text-xs font-bold text-slate-500 dark:text-[#a1a1aa] block mb-1">
                                {isActive ? 'New PIN' : 'Set PIN'} (4–8 digits)
                              </label>
                              <input
                                type="password"
                                inputMode="numeric"
                                pattern="\d{4,8}"
                                maxLength={8}
                                placeholder="Enter PIN"
                                value={staffPin}
                                onChange={e => setStaffPin(e.target.value.replace(/\D/g, ''))}
                                className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] rounded-lg text-slate-900 dark:text-white px-4 py-2.5 text-sm font-semibold font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                              />
                            </div>
                            <div>
                              <label className="text-xs font-bold text-slate-500 dark:text-[#a1a1aa] block mb-1">Confirm PIN</label>
                              <input
                                type="password"
                                inputMode="numeric"
                                maxLength={8}
                                placeholder="Confirm PIN"
                                value={staffPinConfirm}
                                onChange={e => setStaffPinConfirm(e.target.value.replace(/\D/g, ''))}
                                className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] rounded-lg text-slate-900 dark:text-white px-4 py-2.5 text-sm font-semibold font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                              />
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={async () => {
                                if (blockIfLocked()) return;
                                if (staffPin.length < 4) { toast.error('PIN must be at least 4 digits'); return; }
                                if (staffPin !== staffPinConfirm) { toast.error('PINs do not match'); return; }
                                if (!restaurantId) return;
                                setStaffSaving(true);
                                try {
                                  if (isDemo || isPreviewRestaurantId(restaurantId)) {
                                    const pinHash = await saveDemoWaiterPin(staffPin);
                                    await updateRestaurant(restaurantId, { demoWaiterPinHash: pinHash });
                                    if (restaurant) {
                                      setRestaurant({ ...restaurant, demoWaiterPinHash: pinHash });
                                    }
                                    setStaffStatus({ waiterActive: true });
                                    toast.success(`${label} ${isActive ? 'PIN updated' : 'account created'}!`);
                                    setStaffSetupRole(null);
                                    setStaffPin('');
                                    setStaffPinConfirm('');
                                    return;
                                  }
                                  await provisionStaffAccount(restaurantId, role, staffPin);
                                  const updated = await getStaffStatus(restaurantId);
                                  setStaffStatus(updated);
                                  toast.success(`${label} ${isActive ? 'PIN updated' : 'account created'}!`);
                                  setStaffSetupRole(null);
                                  setStaffPin('');
                                  setStaffPinConfirm('');
                                } catch (err: unknown) {
                                  toast.error(err instanceof Error ? err.message : 'Failed to save');
                                } finally {
                                  setStaffSaving(false);
                                }
                              }}
                              disabled={staffSaving}
                              className="flex-1 bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-50 text-white font-bold text-sm py-2 px-4 rounded-lg transition-all flex items-center justify-center gap-2"
                            >
                              {staffSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              {isActive ? 'Update PIN' : 'Create Account'}
                            </button>
                            <button
                              onClick={() => { setStaffSetupRole(null); setStaffPin(''); setStaffPinConfirm(''); }}
                              className="px-4 py-2 text-sm text-slate-500 dark:text-[#71717a] hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-[#2a2a2a] rounded-lg transition-all font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>

              {/* Download Admin App */}
              <section className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col justify-between">
                <div>
                  <h3 className="text-slate-950 dark:text-premium-text font-bold flex items-center gap-2 mb-1">
                    <Smartphone className="w-4 h-4 text-[#3b82f6]" /> Download Admin App
                  </h3>
                  <p className="text-slate-500 dark:text-[#52525b] text-xs mb-4 font-semibold">
                    Install ScanMenu on your phone or tablet for immediate order notifications and a native app experience.
                  </p>

                  {isStandalone ? (
                    <div className="bg-[#3b82f6]/10 border border-[#3b82f6]/20 rounded-xl p-4 flex items-center gap-3">
                      <span className="text-xl">📱</span>
                      <div>
                        <p className="text-[#3b82f6] text-sm font-semibold">App Installed Successfully</p>
                        <p className="text-slate-500 dark:text-[#a1a1aa] text-xs font-semibold">You are currently using the standalone application version of ScanMenu.</p>
                      </div>
                    </div>
                  ) : isInstallable ? (
                    <div className="space-y-3 text-left">
                      <p className="text-slate-500 dark:text-[#a1a1aa] text-xs font-semibold">Get quick access to your admin dashboard directly from your home screen.</p>
                      <Button
                        onClick={() => {
                          installApp().then(success => {
                            if (success) toast.success("App installed successfully!");
                          });
                        }}
                        className="flex items-center gap-2"
                      >
                        <Download className="w-4 h-4 text-white" /> Download ScanMenu App
                      </Button>
                    </div>
                  ) : isIOS ? (
                    <div className="bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 space-y-2.5 shadow-sm">
                      <p className="text-slate-900 dark:text-white text-xs font-bold uppercase tracking-wider">How to install on iOS (iPhone/iPad):</p>
                      <ol className="text-xs text-slate-500 dark:text-[#a1a1aa] list-decimal pl-4 space-y-1.5 font-semibold">
                        <li>Open this admin page in the <strong className="text-slate-900 dark:text-white">Safari</strong> browser.</li>
                        <li>Tap the <strong className="text-slate-900 dark:text-white">Share</strong> button (box with an arrow pointing up) at the bottom or top of your screen.</li>
                        <li>Scroll down the list and tap <strong className="text-slate-900 dark:text-white">Add to Home Screen</strong>.</li>
                      </ol>
                    </div>
                  ) : (
                    <div className="bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-[#2a2a2a] rounded-xl p-4 shadow-sm">
                      <p className="text-slate-500 dark:text-[#a1a1aa] text-xs font-semibold">
                        To download ScanMenu as an app on your mobile device, open this site in your default browser (Chrome on Android or Safari on iOS) and look for the option to install or add to home screen.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Danger Zone — Full-width horizontal bar */}
            <section className="bg-white dark:bg-premium-card border border-[rgba(239,68,68,0.3)] rounded-[16px] p-5 sm:p-6 shadow-sm dark:shadow-premium flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-[#ef4444] font-bold flex items-center gap-2 mb-1">
                  <AlertTriangle className="w-4 h-4" /> Danger Zone
                </h3>
                <p className="text-slate-500 dark:text-[#52525b] text-xs font-semibold">Permanently delete menu items or your entire restaurant account. This action cannot be undone.</p>
              </div>
              <div className="flex flex-wrap gap-3 select-none shrink-0">
                <Button variant="danger" disabled={isDemoLocked} onClick={() => { if (blockIfLocked()) return; setDeleteItemsModal(true); }}>Delete All Menu Items</Button>
                <Button variant="danger" disabled={isDemoLocked} onClick={() => { if (blockIfLocked()) return; setDeleteModal(true); }}>Delete Account</Button>
              </div>
            </section>
          </div>
        )}
        </fieldset>
      </div>

      <Modal open={deleteItemsModal} onClose={() => setDeleteItemsModal(false)} title="Delete All Menu Items">
        <p className="text-slate-500 dark:text-[#a1a1aa] text-sm mb-4 font-semibold">
          This will permanently delete all menu items in your restaurant. Type <strong className="text-slate-900 dark:text-white font-bold">DELETE ITEMS</strong> to confirm.
        </p>
        <Input placeholder="Type DELETE ITEMS" value={deleteItemsConfirm} onChange={e => setDeleteItemsConfirm(e.target.value)} />
        <Button variant="danger" fullWidth className="mt-4" disabled={deleteItemsConfirm !== 'DELETE ITEMS'} loading={deletingItems} onClick={handleDeleteAllItems}>
          Delete All Items
        </Button>
      </Modal>

      <Modal open={deleteModal} onClose={() => setDeleteModal(false)} title="Delete Account">
        <p className="text-slate-500 dark:text-[#a1a1aa] text-sm mb-4 font-semibold">
          This will permanently delete your restaurant, menu, orders, and all data. Type <strong className="text-slate-900 dark:text-white font-bold">DELETE</strong> to confirm.
        </p>
        <Input placeholder="Type DELETE" value={deleteConfirm} onChange={e => setDeleteConfirm(e.target.value)} />
        <Button variant="danger" fullWidth className="mt-4" disabled={deleteConfirm !== 'DELETE'} loading={deletingAccount} onClick={handleDeleteAccount}>
          Delete Everything
        </Button>
      </Modal>
    </div>
  );
}

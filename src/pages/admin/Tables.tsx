import { useState, useEffect } from 'react';
import { QrCode, Plus, Download, Printer, Grid3x3 as Grid3X3, RotateCcw, Lock } from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { useAuthContext } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { subscribeToTables, addTable, updateTable, deleteTable } from '../../firebase/db';
import { generateQRDataURL } from '../../utils/qr';
import toast from 'react-hot-toast';
import type { Table } from '../../types';
import { DEMO_LOCKED_MESSAGE } from '../../hooks/useDemoAccess';
import { DEFAULT_PREVIEW_TABLES, isPreviewRestaurantId } from '../../lib/previewData';
import { ensureDemoTablesSeeded } from '../../lib/bootstrapDemoFirestore';

function getTableQrToken(table: Table): string {
  return table.qrToken || table.id.substring(0, 4);
}

function generate4CharToken(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 4; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default function Tables() {
  const { restaurantId, restaurant, isDemoLocked } = useAuthContext();
  const blockIfLocked = () => {
    if (!isDemoLocked) return false;
    toast.error(DEMO_LOCKED_MESSAGE);
    return true;
  };
  const { t } = useI18n();
  const [tables, setTables] = useState<Table[]>([]);
  const [addModal, setAddModal] = useState(false);
  const [tableNum, setTableNum] = useState('');
  const [saving, setSaving] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [qrLoading, setQrLoading] = useState(true);

  const BASE_URL = window.location.origin;

  // Build a QR URL safely — strips any leading slash from slug so we
  // never produce double-slashes like //abhiruchi.
  function buildQrUrl(slug: string, tableNumber: string, token: string): string {
    const cleanSlug = slug.replace(/^\/+/, '');
    return `${BASE_URL}/${cleanSlug}?table=${encodeURIComponent(tableNumber)}&p=${encodeURIComponent(token)}`;
  }

  useEffect(() => {
    if (!restaurantId) return;
    const isDemoRest = isPreviewRestaurantId(restaurantId);
    const alreadySeeded = Boolean((restaurant as { demoSeeded?: { tables?: boolean } } | null)?.demoSeeded?.tables);
    return subscribeToTables(restaurantId, (list) => {
      // Show default demo tables only before the demo restaurant has been seeded in Firestore
      setTables(list.length > 0 || !isDemoRest || alreadySeeded ? list : DEFAULT_PREVIEW_TABLES);
    });
  }, [restaurantId, restaurant]);

  // Generate QR data URLs whenever tables or restaurant changes
  useEffect(() => {
    if (!restaurant?.slug || tables.length === 0) {
      setQrImages({});
      setQrLoading(false);
      return;
    }

    setQrLoading(true);
    let cancelled = false;

    async function generateAll() {
      const results: Record<string, string> = {};
      try {
        const promises = tables.map(async table => {
          try {
            const url = buildQrUrl(restaurant!.slug, table.number, getTableQrToken(table));
            results[table.id] = await generateQRDataURL(url);
          } catch (err) {
            console.error(`Failed to generate QR for table ${table.number}:`, err);
          }
        });
        await Promise.all(promises);
      } catch (err) {
        console.error("Failed to generate some or all QR codes:", err);
      } finally {
        if (!cancelled) {
          setQrImages(results);
          setQrLoading(false);
        }
      }
    }

    generateAll();
    return () => { cancelled = true; };
  }, [tables, restaurant, restaurant?.slug, BASE_URL]);

  async function handleAddTable() {
    if (blockIfLocked()) return;
    const number = tableNum.trim();
    if (!number) {
      toast.error('Table number is required');
      return;
    }
    if (tables.some(table => table.number.toLowerCase() === number.toLowerCase())) {
      toast.error('A table with this number already exists');
      return;
    }
    setSaving(true);
    try {
      if (restaurantId) {
        await ensureDemoTablesSeeded(restaurantId);
        await addTable(restaurantId, { number, status: 'available', currentOrderId: null });
      }
      toast.success(t('tables.tableSaved'));
      setAddModal(false);
      setTableNum('');
    } finally { setSaving(false); }
  }

  async function handleStatusChange(table: Table, status: Table['status']) {
    if (blockIfLocked()) return;
    if (restaurantId) {
      await ensureDemoTablesSeeded(restaurantId);
      await updateTable(restaurantId, table.id, { status });
    }
    setSelectedTable(null);
    toast.success(t('tables.tableSaved'));
  }

  async function handleRotateQrToken(table: Table) {
    if (blockIfLocked()) return;
    if (!confirm(`Regenerate QR code for ${t('generic.table')} ${table.number}? Old printed QR codes for this table will stop working.`)) return;
    const nextToken = generate4CharToken();
    if (restaurantId) {
      await ensureDemoTablesSeeded(restaurantId);
      await updateTable(restaurantId, table.id, { qrToken: nextToken });
    }
    setSelectedTable(null);
    toast.success('QR code regenerated');
  }

  async function handleDelete(table: Table) {
    if (blockIfLocked()) return;
    if (!confirm(`${t('generic.delete')} ${t('generic.table')} ${table.number}?`)) return;
    if (restaurantId) {
      await ensureDemoTablesSeeded(restaurantId);
      await deleteTable(restaurantId, table.id);
    }
    setSelectedTable(null);
    toast.success(t('tables.tableDeleted'));
  }

  function handleDownload(table: Table) {
    const dataUrl = qrImages[table.id];
    if (!dataUrl) {
      toast.error('QR code not ready yet');
      return;
    }
    const link = document.createElement('a');
    link.download = `table-${table.number}-qr.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleDownloadAll() {
    for (let i = 0; i < tables.length; i++) {
      handleDownload(tables[i]);
      if (i < tables.length - 1) await new Promise(r => setTimeout(r, 500));
    }
  }

  function handlePrint(table: Table) {
    const dataUrl = qrImages[table.id];
    if (!dataUrl) {
      toast.error('QR code not ready yet');
      return;
    }
    const win = window.open('', '_blank');
    if (!win) return;
    const safeRestaurantName = escapeHtml(restaurant?.name ?? 'Restaurant');
    const safeTableNumber = escapeHtml(table.number);
    win.document.write(`<!DOCTYPE html>
<html><head><title>Table ${safeTableNumber} QR</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  @media print { body { margin: 0; } }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    min-height: 100vh; background: white; text-align: center; padding: 40px 20px;
  }
  .logo { font-size: 24px; font-weight: 700; color: #111; margin-bottom: 4px; }
  .subtitle { color: #666; font-size: 14px; margin-bottom: 24px; }
  .qr-wrapper { border: 1px solid #e4e4e7; border-radius: 16px; padding: 16px; background: white; }
  .qr-wrapper img { display: block; width: 5cm; height: 5cm; border-radius: 8px; }
  .table-label { font-size: 32px; font-weight: 700; color: #111; margin-top: 24px; }
  .scan-text { color: #111; font-size: 14px; font-weight: 600; margin-top: 12px; display: flex; align-items: center; justify-content: center; gap: 6px; }
  .phone-icon { display: block; width: 18px; height: 18px; }
  .no-app-text { color: #71717a; font-size: 11px; font-weight: 500; margin-top: 2px; }
</style></head>
<body>
  <div class="logo">${safeRestaurantName}</div>
  <div class="subtitle">Scan to view menu &amp; order</div>
  <div class="qr-wrapper">
    <img src="${dataUrl}" alt="QR Code" />
  </div>
  <div class="table-label">Table ${safeTableNumber}</div>
  <div class="scan-text">
    <svg class="phone-icon" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <rect x="5" y="2" width="14" height="20" rx="3" ry="3" />
      <circle cx="12" cy="17" r="1.2" fill="black" />
    </svg>
    Scan with Camera / Google Lens
  </div>
  <div class="no-app-text">No App Required</div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 300);
    };
  </script>
</body></html>`);
    win.document.close();
  }

  return (
    <div className="bg-[#F8FAFC] dark:bg-premium-bg min-h-screen text-slate-900 dark:text-premium-text transition-colors duration-200">
      <AdminHeader title={t('header.title.tables')} />
      <div className="p-3 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
        {isDemoLocked && (
          <div className="bg-rose-500/10 border border-rose-500/25 rounded-2xl px-4 py-3 flex items-center gap-3 text-sm text-rose-800 dark:text-rose-200">
            <Lock className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span className="font-semibold">
              Tables &amp; QR management are locked. Super Admin has turned OFF Modify Access for the demo restaurant.
            </span>
          </div>
        )}
        {/* Table Management */}
        <div className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-xl p-5 shadow-sm dark:shadow-premium">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-slate-950 dark:text-premium-text font-semibold flex items-center gap-2"><Grid3X3 className="w-4 h-4 text-premium-primary" /> {t('header.title.tables')}</h3>
            <Button size="sm" disabled={isDemoLocked} onClick={() => { if (blockIfLocked()) return; setAddModal(true); }}><Plus className="w-4 h-4" /> {t('tables.addTable')}</Button>
          </div>
          {tables.length === 0 ? (
            <div className="text-center py-8 text-slate-500 dark:text-premium-muted text-sm">{t('tables.noTables')}</div>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3">
              {tables.map(table => (
                <div
                  key={table.id}
                  onClick={() => setSelectedTable(table)}
                  className={`w-full aspect-square rounded-xl border-2 flex flex-col items-center justify-center cursor-pointer transition-all duration-150 hover:scale-105 ${
                    table.status === 'available' ? 'border-[#3b82f6] bg-[#3b82f6]/10 text-[#3b82f6]' :
                    table.status === 'occupied' ? 'border-[#f59e0b] bg-[#f59e0b]/10 text-[#f59e0b]' :
                    'border-slate-200 dark:border-premium-border bg-slate-100 dark:bg-premium-bg text-slate-400 dark:text-premium-muted'
                  }`}
                >
                  <span className="font-bold text-xl">{table.number}</span>
                  <span className="text-[10px] mt-0.5 opacity-70">{table.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* QR Codes */}
        <div className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-xl p-5 shadow-sm dark:shadow-premium">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-slate-950 dark:text-premium-text font-semibold flex items-center gap-2"><QrCode className="w-4 h-4 text-premium-primary" /> {t('dashboard.qrCodes')}</h3>
            {tables.length > 0 && (
              <Button variant="outline" size="sm" onClick={handleDownloadAll} disabled={qrLoading}>
                <Download className="w-4 h-4" /> {t('tables.downloadQr')}
              </Button>
            )}
          </div>
          {tables.length === 0 ? (
            <div className="text-center py-8 text-slate-500 dark:text-premium-muted text-sm">{t('tables.noTables')}</div>
          ) : qrLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {tables.map(table => (
                <div key={table.id} className="bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border rounded-xl p-4 flex flex-col items-center gap-3">
                  <p className="text-slate-900 dark:text-premium-text font-semibold text-sm">{t('generic.table')} {table.number}</p>
                  <div className="w-full aspect-square max-w-[180px] bg-slate-100 dark:bg-premium-card rounded-lg animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {tables.map(table => {
                const qrSrc = qrImages[table.id];
                const qrUrl = buildQrUrl(restaurant?.slug ?? '', table.number, getTableQrToken(table));
                return (
                  <div key={table.id} className="bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border rounded-xl p-3 sm:p-4 flex flex-col items-center gap-2 sm:gap-3">
                    <p className="text-slate-900 dark:text-premium-text font-semibold text-sm">{t('generic.table')} {table.number}</p>
                    {qrSrc ? (
                      <img
                        src={qrSrc}
                        alt={`QR code for Table ${table.number}`}
                        className="w-full max-w-[160px] sm:max-w-[180px] aspect-square rounded-lg bg-white p-1"
                      />
                    ) : (
                      <div className="w-full max-w-[160px] sm:max-w-[180px] aspect-square bg-slate-100 dark:bg-premium-card rounded-lg flex items-center justify-center text-slate-500 dark:text-premium-muted text-xs">
                        Failed to generate
                      </div>
                    )}
                    <a
                      href={qrUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-premium-primary hover:underline text-[10px] text-center truncate w-full font-medium"
                      title={`Open Table ${table.number} menu: ${qrUrl}`}
                    >
                      {qrUrl}
                    </a>
                    <div className="flex gap-2 w-full">
                      <button
                        onClick={() => handleDownload(table)}
                        disabled={!qrSrc}
                        className="flex-1 flex items-center justify-center gap-1 border border-slate-200 dark:border-premium-border text-slate-600 dark:text-premium-text hover:text-premium-primary hover:border-premium-primary disabled:opacity-40 disabled:cursor-not-allowed text-xs py-1.5 rounded-lg transition-colors"
                      >
                        <Download className="w-3 h-3" /> PNG
                      </button>
                      <button
                        onClick={() => handlePrint(table)}
                        disabled={!qrSrc}
                        className="flex-1 flex items-center justify-center gap-1 border border-slate-200 dark:border-premium-border text-slate-600 dark:text-premium-text hover:text-premium-primary hover:border-premium-primary disabled:opacity-40 disabled:cursor-not-allowed text-xs py-1.5 rounded-lg transition-colors"
                      >
                        <Printer className="w-3 h-3" /> Print
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Modal open={addModal} onClose={() => setAddModal(false)} title={t('tables.addTable')}>
        <Input
          label={t('tables.tableNumber')}
          placeholder='e.g. "1", "VIP", "Terrace"'
          value={tableNum}
          onChange={e => setTableNum(e.target.value)}
        />
        <Button fullWidth className="mt-4" loading={saving} onClick={handleAddTable}>{t('tables.addTable')}</Button>
      </Modal>

      {selectedTable && (
        <Modal open={!!selectedTable} onClose={() => setSelectedTable(null)} title={`${t('generic.table')} ${selectedTable.number}`}>
          <p className="text-slate-500 dark:text-premium-muted text-sm mb-4">Current status: <span className="text-slate-900 dark:text-premium-text font-bold">{selectedTable.status}</span></p>
          <div className="space-y-2">
            {selectedTable.status !== 'available' && (
              <Button variant="outline" fullWidth disabled={isDemoLocked} onClick={() => handleStatusChange(selectedTable, 'available')}>
                Mark as Available
              </Button>
            )}
            {selectedTable.status !== 'inactive' && (
              <Button variant="outline" fullWidth disabled={isDemoLocked} onClick={() => handleStatusChange(selectedTable, 'inactive')}>
                Mark as Inactive
              </Button>
            )}
            <Button variant="outline" fullWidth disabled={isDemoLocked} onClick={() => handleRotateQrToken(selectedTable)}>
              <RotateCcw className="w-4 h-4" /> Regenerate QR Code
            </Button>
            <Button variant="danger" fullWidth disabled={isDemoLocked} onClick={() => handleDelete(selectedTable)}>
              {t('generic.delete')} {t('generic.table')}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

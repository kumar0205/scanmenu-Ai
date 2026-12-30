import { useState, useRef, useEffect, type FormEvent } from 'react';
import { X, Send, Loader2, CheckCircle2, ShoppingBag, UtensilsCrossed, Trash2 } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import {
  sendAiChatMessage,
  AiApiError,
  type AiCartSnapshotItem,
  type AiChatHistoryTurn,
  type AiDraftItem,
  type AiOrderPayload,
} from '../utils/aiApi';
import { useVisualViewportOverlay, isDesktopPointer } from '../hooks/useMobileViewport';

const AI_LOGO_PATH =
  'M22 64a28 26 0 0 1 56 0zM22 69h56a3.5 3.5 0 0 1 0 7H47L31 85l4-9H22a3.5 3.5 0 0 1 0-7zM50 14q2 10 12 12q-10 2-12 12q-2-10-12-12q10-2 12-12z';

function AiAssistantIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path fill="currentColor" d={AI_LOGO_PATH} />
    </svg>
  );
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  orderPreview?: AiOrderPayload | null;
  orderCompletedLabel?: string;
  previewDismissed?: boolean;
  isError?: boolean;
}

interface AiMenuAssistantProps {
  restaurantSlug: string;
  restaurantName: string;
  currency: string;
  isDineIn: boolean;
  tableNumber: string;
  autoOrderEnabled: boolean;
  cartItems: AiCartSnapshotItem[];
  defaultCustomerName: string;
  defaultNote: string;
  hasCartBar?: boolean;
  onPlaceDineInOrder: (payload: AiOrderPayload) => Promise<boolean>;
  onAddItemsToCart: (payload: AiOrderPayload) => void;
}

function renderBoldSegments(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-stone-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n').map((l) => l.trimEnd());
  return (
    <div className="space-y-1 text-[13px] leading-relaxed text-stone-700 break-words">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="mt-2 h-1 w-1 rounded-full bg-amber-600 shrink-0" />
              <span>{renderBoldSegments(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderBoldSegments(trimmed)}</p>;
      })}
    </div>
  );
}

interface DraftCardProps {
  preview: AiOrderPayload;
  currency: string;
  defaultCustomerName: string;
  defaultNote: string;
  submitting: boolean;
  onConfirm: (finalPayload: AiOrderPayload) => void;
  onDismiss: () => void;
}

function OrderDraftCard({
  preview,
  currency,
  defaultCustomerName,
  defaultNote,
  submitting,
  onConfirm,
  onDismiss,
}: DraftCardProps) {
  const [draftName, setDraftName] = useState(preview.customerName || defaultCustomerName || '');
  const [draftNote, setDraftNote] = useState(preview.note || defaultNote || '');
  const [draftParcel, setDraftParcel] = useState(Boolean(preview.isParcel));
  const isDineInAction = preview.type === 'place_dinein_order';

  return (
    <div className="mt-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-left space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
          {isDineInAction ? (
            <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" />
          ) : (
            <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
          )}
          <span>{isDineInAction ? 'Confirm Order' : 'Add Items to Cart'}</span>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
          {preview.items.reduce((sum, i) => sum + i.qty, 0)} items
        </span>
      </div>

      <div className="space-y-1.5 border-y border-amber-200/70 py-2">
        {preview.items.map((item) => (
          <div key={item.itemId} className="space-y-0.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-sm shrink-0 border flex items-center justify-center ${
                    item.isVeg ? 'border-green-600' : 'border-red-600'
                  }`}
                >
                  <span
                    className={`w-1 h-1 rounded-full ${item.isVeg ? 'bg-green-600' : 'bg-red-600'}`}
                  />
                </span>
                <span className="text-stone-800 font-semibold truncate">
                  {item.name} <span className="text-stone-500 font-medium">×{item.qty}</span>
                </span>
              </div>
              <span className="font-bold text-stone-900 shrink-0">
                {formatCurrency(item.price * item.qty, currency)}
              </span>
            </div>
            {item.notes && (
              <p className="pl-4 text-[11px] italic text-stone-500 break-words">Note: {item.notes}</p>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-1 text-xs">
        <div className="flex justify-between text-stone-600">
          <span>Subtotal</span>
          <span>{formatCurrency(preview.subtotal, currency)}</span>
        </div>
        {preview.taxes > 0 && (
          <div className="flex justify-between text-stone-600">
            <span>Taxes</span>
            <span>{formatCurrency(preview.taxes, currency)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-stone-900 pt-1">
          <span>Total</span>
          <span>{formatCurrency(preview.totalAmount, currency)}</span>
        </div>
      </div>

      {isDineInAction && (
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-1 gap-2">
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value.slice(0, 60))}
              placeholder="Your name (optional)"
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-amber-500"
            />
            <input
              type="text"
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value.slice(0, 200))}
              placeholder="Cooking note (optional)"
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-amber-500"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={draftParcel}
              onChange={(e) => setDraftParcel(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-amber-500"
            />
            Pack as takeaway / parcel
          </label>
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          disabled={submitting}
          onClick={() =>
            onConfirm({
              ...preview,
              customerName: draftName.trim(),
              note: draftNote.trim(),
              isParcel: draftParcel,
            })
          }
          className="flex-1 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-bold py-2.5 px-3 transition flex items-center justify-center gap-1.5"
        >
          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {isDineInAction ? 'Place Order' : 'Add to Cart'}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={onDismiss}
          className="rounded-xl border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-60 text-stone-600 text-xs font-semibold py-2.5 px-3 transition"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

const MAX_STORED_MESSAGES = 40;

function loadStoredMessages(storageKey: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          Boolean(m) &&
          typeof m === 'object' &&
          typeof m.id === 'string' &&
          (m.role === 'user' || m.role === 'model') &&
          typeof m.text === 'string'
      )
      .slice(-MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

function loadStoredDraft(storageKey: string): AiDraftItem[] {
  try {
    const raw = localStorage.getItem(`${storageKey}:draft`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (d): d is AiDraftItem =>
          Boolean(d) &&
          typeof d === 'object' &&
          typeof d.id === 'string' &&
          d.id.trim().length > 0 &&
          Number.isInteger(d.qty) &&
          d.qty > 0
      )
      .slice(0, 40);
  } catch {
    return [];
  }
}

function saveStoredDraft(storageKey: string, draft: AiDraftItem[]): void {
  try {
    if (draft.length === 0) {
      localStorage.removeItem(`${storageKey}:draft`);
    } else {
      localStorage.setItem(`${storageKey}:draft`, JSON.stringify(draft));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function saveStoredMessages(storageKey: string, messages: ChatMessage[]): void {
  try {
    const filtered = messages.filter((m) => !m.isError).slice(-MAX_STORED_MESSAGES);
    const lastPreviewIdx = [...filtered].reverse().findIndex((m) => Boolean(m.orderPreview));
    const keepPreviewIndex = lastPreviewIdx >= 0 ? filtered.length - 1 - lastPreviewIdx : -1;

    const toStore = filtered.map((m, idx) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      ...(idx === keepPreviewIndex && m.orderPreview ? { orderPreview: m.orderPreview } : {}),
      ...(m.orderCompletedLabel ? { orderCompletedLabel: m.orderCompletedLabel } : {}),
      ...(m.previewDismissed ? { previewDismissed: m.previewDismissed } : {}),
    }));
    if (toStore.length === 0) {
      localStorage.removeItem(storageKey);
    } else {
      localStorage.setItem(storageKey, JSON.stringify(toStore));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function AiMenuAssistant({
  restaurantSlug,
  restaurantName,
  currency,
  isDineIn,
  tableNumber,
  autoOrderEnabled,
  cartItems,
  defaultCustomerName,
  defaultNote,
  hasCartBar = false,
  onPlaceDineInOrder,
  onAddItemsToCart,
}: AiMenuAssistantProps) {
  const storageKey = `scanmenu_ai_chat:${restaurantSlug}:${isDineIn ? (tableNumber || 'dinein') : 'delivery'}`;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [executingOrderId, setExecutingOrderId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredMessages(storageKey));
  const [currentDraft, setCurrentDraft] = useState<AiDraftItem[]>(() => loadStoredDraft(storageKey));
  const lastStorageKeyRef = useRef(storageKey);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { overlayStyle, isKeyboardOpen } = useVisualViewportOverlay(open, 768);

  useEffect(() => {
    if (lastStorageKeyRef.current !== storageKey) {
      lastStorageKeyRef.current = storageKey;
      setMessages(loadStoredMessages(storageKey));
      setCurrentDraft(loadStoredDraft(storageKey));
    }
  }, [storageKey]);

  useEffect(() => {
    if (lastStorageKeyRef.current === storageKey) {
      saveStoredMessages(storageKey, messages);
    }
  }, [storageKey, messages]);

  useEffect(() => {
    if (lastStorageKeyRef.current === storageKey) {
      saveStoredDraft(storageKey, currentDraft);
    }
  }, [storageKey, currentDraft]);

  function handleClearChat() {
    setMessages([]);
    setCurrentDraft([]);
    try {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(`${storageKey}:draft`);
    } catch {
      // Ignore storage errors
    }
  }

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (isDesktopPointer()) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 180);
      return () => window.clearTimeout(timer);
    }
  }, [open, messages, sending]);

  useEffect(() => {
    if (open && isKeyboardOpen) {
      const timer = window.setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: 'auto' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [open, isKeyboardOpen]);

  const suggestions = autoOrderEnabled
    ? ['Best veg options?', 'Any combos or offers?', 'Popular dishes under 300?', 'Order 1 veg starter']
    : ['Best veg options?', 'Any combos or offers?', 'Spicy dishes?', 'Top desserts?'];

  function summarizeOrderItems(payload: AiOrderPayload): string {
    return payload.items.map((item) => `**${item.qty}× ${item.name}**`).join(', ');
  }

  async function executeOrderPayload(messageId: string, payload: AiOrderPayload) {
    if (executingOrderId) return;
    setExecutingOrderId(messageId);
    const itemsSummary = summarizeOrderItems(payload);
    const formattedTotal = formatCurrency(payload.totalAmount, currency);
    try {
      if (payload.type === 'place_dinein_order') {
        const ok = await onPlaceDineInOrder(payload);
        if (ok) {
          setCurrentDraft([]);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === messageId
                ? {
                    ...m,
                    text: `Order placed: ${itemsSummary} (**${formattedTotal}**).`,
                    orderPreview: null,
                    orderCompletedLabel: 'Order placed and sent to the kitchen.',
                  }
                : m
            )
          );
          setOpen(false);
        }
      } else {
        onAddItemsToCart(payload);
        setCurrentDraft([]);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  text: `Added to cart: ${itemsSummary} (**${formattedTotal}**).`,
                  orderPreview: null,
                  orderCompletedLabel: 'Added verified items to your cart.',
                }
              : m
          )
        );
        setOpen(false);
      }
    } finally {
      setExecutingOrderId(null);
    }
  }

  async function handleSend(textRaw: string) {
    const text = textRaw.trim();
    if (!text || sending) return;
    if (text.length > 500) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text,
    };

    const historyForApi: AiChatHistoryTurn[] = messages
      .filter((m) => !m.isError)
      .slice(-20)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await sendAiChatMessage({
        restaurantSlug,
        message: text,
        isDineIn,
        tableNumber: isDineIn ? tableNumber : '',
        cart: cartItems,
        history: historyForApi,
        currentDraft,
      });

      const modelMsgId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const nextDraft: AiDraftItem[] = Array.isArray(res.draftItems)
        ? res.draftItems
        : res.orderPreview
          ? res.orderPreview.items.map((item) => ({
              id: item.itemId,
              name: item.name,
              qty: item.qty,
              ...(item.notes ? { notes: item.notes } : {}),
            }))
          : [];

      const modelMsg: ChatMessage = {
        id: modelMsgId,
        role: 'model',
        text: res.reply,
        orderPreview: res.orderAction ? null : res.orderPreview,
      };

      setCurrentDraft(res.orderAction ? [] : nextDraft);
      // Keep only the latest draft card active so guests always tap Place Order on the full updated draft.
      setMessages((prev) => [
        ...(Array.isArray(res.draftItems) || res.orderPreview
          ? prev.map((m) => (m.orderPreview ? { ...m, orderPreview: null } : m))
          : prev),
        modelMsg,
      ]);

      if (res.orderAction) {
        await executeOrderPayload(modelMsgId, res.orderAction);
      }
    } catch (err) {
      const msg =
        err instanceof AiApiError
          ? err.code === 'AI_NOT_CONFIGURED'
            ? 'The menu assistant is not configured on the server yet.'
            : err.message
          : 'Could not reach the menu assistant right now. Please try again.';

      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'model',
          text: msg,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void handleSend(input);
  }

  function dismissPreview(messageId: string) {
    setCurrentDraft([]);
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        const itemsSummary = m.orderPreview ? summarizeOrderItems(m.orderPreview) : 'this order';
        return {
          ...m,
          text: `Cancelled draft for ${itemsSummary}.`,
          orderPreview: null,
          previewDismissed: true,
        };
      })
    );
  }

  const fabBottomClass = hasCartBar ? 'bottom-[152px] md:bottom-6' : 'bottom-[82px] md:bottom-6';

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ask AI menu assistant"
          className={`fixed right-5 md:right-6 ${fabBottomClass} z-40 flex items-center gap-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white px-4 py-2.5 text-xs font-bold shadow-[0_8px_28px_rgba(0,0,0,0.24)] border border-stone-700/60 transition active:scale-95`}
        >
          <AiAssistantIcon className="w-5 h-5 text-amber-400 shrink-0" />
          <span>Ask AI</span>
        </button>
      )}

      {open && (
        <div
          style={overlayStyle}
          className="fixed inset-x-0 top-0 bottom-0 z-[75] flex justify-center items-end md:items-end md:justify-end md:p-6 pointer-events-none"
        >
          <div
            className="absolute inset-0 bg-stone-950/55 md:bg-transparent pointer-events-auto"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-label={`${restaurantName} AI menu assistant`}
            className={`pointer-events-auto relative z-10 w-full max-w-[480px] md:w-[390px] ${
              isKeyboardOpen ? 'h-full rounded-t-2xl' : 'h-[82dvh] max-h-full rounded-t-3xl'
            } md:h-[min(560px,calc(100dvh-3rem))] md:rounded-2xl bg-white shadow-2xl border border-stone-200 flex flex-col overflow-hidden`}
          >
            {/* Header */}
            <div className="shrink-0 px-5 py-3.5 bg-stone-900 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <AiAssistantIcon className="w-6 h-6 text-amber-400" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-sm font-bold leading-tight truncate">Menu Assistant</p>
                  <p className="text-[11px] text-stone-400 truncate">
                    {restaurantName}
                    {isDineIn && tableNumber ? ` · Table ${tableNumber}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearChat}
                    aria-label="Clear chat history"
                    title="Clear chat"
                    className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close assistant"
                  className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 space-y-3 bg-stone-50">
              {messages.length === 0 && (
                <div className="space-y-4 pt-2 text-left">
                  <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-1.5">
                    <p className="text-sm font-bold text-stone-900">Ask anything about the menu</p>
                    <p className="text-xs text-stone-500 leading-relaxed">
                      Prices, veg options, combos, active offers
                      {autoOrderEnabled ? ', or ask me to prepare an order for you.' : '.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void handleSend(q)}
                        className="rounded-full bg-white border border-stone-200 hover:border-amber-400 hover:bg-amber-50 text-stone-700 text-xs font-semibold px-3 py-1.5 transition"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-left ${
                      msg.role === 'user'
                        ? 'bg-stone-900 text-white text-[13px] rounded-br-md'
                        : msg.isError
                          ? 'bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-bl-md'
                          : 'bg-white border border-stone-200 rounded-bl-md shadow-sm'
                    }`}
                  >
                    {msg.role === 'user' || msg.isError ? (
                      <p className="leading-relaxed break-words">{msg.text}</p>
                    ) : (
                      <FormattedReply text={msg.text} />
                    )}

                    {msg.orderCompletedLabel && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold px-2.5 py-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{msg.orderCompletedLabel}</span>
                      </div>
                    )}

                    {msg.previewDismissed && (
                      <p className="mt-2 text-[11px] font-semibold text-stone-400">Draft cancelled.</p>
                    )}
                  </div>

                  {msg.orderPreview && (
                    <div className="w-full max-w-[92%]">
                      <OrderDraftCard
                        preview={msg.orderPreview}
                        currency={currency}
                        defaultCustomerName={defaultCustomerName}
                        defaultNote={defaultNote}
                        submitting={executingOrderId === msg.id}
                        onConfirm={(finalPayload) => void executeOrderPayload(msg.id, finalPayload)}
                        onDismiss={() => dismissPreview(msg.id)}
                      />
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="flex items-start">
                  <div className="rounded-2xl rounded-bl-md bg-white border border-stone-200 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-stone-500">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
                    <span>Checking the menu...</span>
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleFormSubmit}
              className="shrink-0 border-t border-stone-200 bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, 500))}
                placeholder={
                  autoOrderEnabled ? 'Ask about dishes or place an order...' : 'Ask about dishes, prices, combos...'
                }
                disabled={sending}
                className="flex-1 min-w-0 rounded-full bg-stone-100 border border-stone-200 focus:bg-white focus:border-amber-500 px-4 py-2.5 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="h-10 w-10 rounded-full bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}


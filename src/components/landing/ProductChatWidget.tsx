import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, Send, Trash2, RotateCcw, AlertCircle } from 'lucide-react';
import { ProductChatAvatar } from './ProductChatAvatar';
import type { MascotState } from '../../vendor/zoro-avatar/zoro';
import {
  sendProductChatMessage,
  ProductChatApiError,
  PRODUCT_CHAT_MAX_MESSAGE_LENGTH,
  PRODUCT_CHAT_MAX_HISTORY_TURNS,
  type ProductChatHistoryTurn,
} from '../../utils/productChatApi';
import { useVisualViewportOverlay, isDesktopPointer } from '../../hooks/useMobileViewport';

const STORAGE_KEY = 'scanmenu_product_ai_chat_v1';
const MAX_STORED_MESSAGES = 40;
const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

const INITIAL_SUGGESTED_QUESTIONS = [
  'How do I set up ScanMenu for my restaurant?',
  'How does ScanMenu differ from Swiggy?',
  'How does QR table ordering work?',
  'What can restaurant owners manage?',
];

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  suggestedQuestions?: string[];
  isError?: boolean;
  retryPrompt?: string;
}

function loadStoredMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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
          typeof m.text === 'string' &&
          !m.isError
      )
      .slice(-MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

function saveStoredMessages(messages: ChatMessage[]): void {
  try {
    const toPersist = messages
      .filter((m) => !m.isError)
      .slice(-MAX_STORED_MESSAGES)
      .map(({ id, role, text, suggestedQuestions }) => ({
        id,
        role,
        text,
        ...(suggestedQuestions && suggestedQuestions.length > 0 ? { suggestedQuestions } : {}),
      }));
    if (toPersist.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function renderInlineFormatting(text: string, onNavigateContact?: () => void) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|cjvkumarraja@gmail\.com|#contact)/g);
  return tokens.map((token, idx) => {
    if (token === 'cjvkumarraja@gmail.com') {
      return (
        <a
          key={idx}
          href="mailto:cjvkumarraja@gmail.com"
          className="font-bold text-[#6D28D9] underline underline-offset-2 hover:text-[#5B21B6]"
        >
          cjvkumarraja@gmail.com
        </a>
      );
    }
    if (token === '#contact') {
      return (
        <a
          key={idx}
          href="#contact"
          onClick={onNavigateContact}
          className="font-bold text-[#7C3AED] underline underline-offset-2 hover:text-[#5B21B6]"
        >
          Contact form
        </a>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#161513]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      const inner = token.slice(1, -1);
      if (inner === 'cjvkumarraja@gmail.com') {
        return (
          <a
            key={idx}
            href="mailto:cjvkumarraja@gmail.com"
            className="font-bold text-[#6D28D9] underline underline-offset-2 hover:text-[#5B21B6]"
          >
            cjvkumarraja@gmail.com
          </a>
        );
      }
      if (inner === '#contact') {
        return (
          <a
            key={idx}
            href="#contact"
            onClick={onNavigateContact}
            className="font-bold text-[#7C3AED] underline underline-offset-2 hover:text-[#5B21B6]"
          >
            Contact form
          </a>
        );
      }
      return (
        <code
          key={idx}
          className="rounded-md bg-[#F0ECE3] px-1.5 py-0.5 text-[12px] font-semibold text-[#3B3630]"
        >
          {inner}
        </code>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

function FormattedProductReply({ text, onNavigateContact }: { text: string; onNavigateContact?: () => void }) {
  const lines = text.split('\n').map((l) => l.trimEnd());
  return (
    <div className="space-y-1.5 text-[13.5px] leading-[1.55] text-[#3A352F] break-words">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span
                className="mt-[9px] h-1.5 w-1.5 rounded-full bg-[#8B6CFF] shrink-0"
                aria-hidden="true"
              />
              <span>{renderInlineFormatting(trimmed.slice(2), onNavigateContact)}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatting(trimmed, onNavigateContact)}</p>;
      })}
    </div>
  );
}

function ProductBubbleBadge() {
  return (
    <div
      className="w-7 h-7 rounded-full bg-[#F1ECFF] border border-[#DDD3FF] flex items-center justify-center shrink-0 mt-0.5"
      aria-hidden="true"
    >
      <span className="w-2.5 h-2.5 rounded-full bg-[#8B6CFF]" />
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-8 h-8 rounded-full bg-[#1C1829]/85 backdrop-blur-md border border-[#A78BFA]/50 flex items-center justify-center shrink-0 mt-0.5 overflow-hidden shadow-sm">
        <ProductChatAvatar size={30} state="thinking" glow={0.2} shadow={false} followPointer={false} />
      </div>
      <div
        role="status"
        aria-live="polite"
        className="sm-liquid-glass-bubble rounded-2xl rounded-tl-md px-3.5 py-2.5 flex items-center gap-2.5"
      >
        <div className="flex items-center gap-1" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-pulse"
              style={{ animationDelay: `${dot * 160}ms` }}
            />
          ))}
        </div>
        <span className="text-[12px] font-semibold text-[#57524B]">Thinking...</span>
      </div>
    </div>
  );
}

export function ProductChatWidget() {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [happyPulse, setHappyPulse] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredMessages());

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const happyTimerRef = useRef<number | null>(null);
  const { overlayStyle, isKeyboardOpen } = useVisualViewportOverlay(open, 640);

  useEffect(() => {
    saveStoredMessages(messages);
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    if (isDesktopPointer()) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 160);
      return () => window.clearTimeout(timer);
    }
  }, [open, messages, sending, prefersReducedMotion]);

  useEffect(() => {
    if (open && isKeyboardOpen) {
      const timer = window.setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: 'auto' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [open, isKeyboardOpen]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (happyTimerRef.current) window.clearTimeout(happyTimerRef.current);
    };
  }, []);

  function buildHistory(sourceMessages: ChatMessage[]): ProductChatHistoryTurn[] {
    return sourceMessages
      .filter((m) => !m.isError)
      .slice(-PRODUCT_CHAT_MAX_HISTORY_TURNS)
      .map((m) => ({ role: m.role, text: m.text }));
  }

  async function sendQuestion(rawText: string, options?: { replaceErrorId?: string; skipUserAppend?: boolean }) {
    const text = rawText.trim();
    if (!text || sending) return;
    if (text.length > PRODUCT_CHAT_MAX_MESSAGE_LENGTH) return;

    const historySource = options?.replaceErrorId
      ? messages.filter((m) => m.id !== options.replaceErrorId)
      : messages;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text,
    };

    const nextMessages = options?.replaceErrorId
      ? messages.filter((m) => m.id !== options.replaceErrorId)
      : options?.skipUserAppend
        ? messages
        : [...messages, userMsg];

    const historyForApi = buildHistory(
      options?.skipUserAppend ? historySource.slice(0, -1) : historySource
    );

    setMessages(nextMessages);
    setInput('');
    setSending(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await sendProductChatMessage({
        message: text,
        history: historyForApi,
        signal: controller.signal,
      });

      const assistantMsg: ChatMessage = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'model',
        text: response.reply,
        suggestedQuestions: response.suggestedQuestions,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (response.grounded) {
        setHappyPulse(true);
        if (happyTimerRef.current) window.clearTimeout(happyTimerRef.current);
        happyTimerRef.current = window.setTimeout(() => setHappyPulse(false), 2600);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;

      let errorText = 'Could not reach the ScanMenu assistant right now. Please try again.';
      if (err instanceof ProductChatApiError) {
        if (err.status === 429) {
          errorText = err.retryAfterSeconds
            ? `Too many questions in a short time. Please wait about ${err.retryAfterSeconds}s and retry.`
            : err.message;
        } else if (err.code === 'AI_NOT_CONFIGURED' || err.code === 'KB_NOT_INDEXED') {
          errorText = err.message;
        } else {
          errorText = err.message;
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'model',
          text: errorText,
          isError: true,
          retryPrompt: text,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void sendQuestion(input);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendQuestion(input);
    }
  }

  function handleClearChat() {
    abortRef.current?.abort();
    setSending(false);
    setMessages([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    inputRef.current?.focus();
  }

  const lastMessage = messages[messages.length - 1];
  const latestSuggestions =
    !sending && lastMessage?.role === 'model' && !lastMessage.isError && lastMessage.suggestedQuestions?.length
      ? lastMessage.suggestedQuestions
      : [];

  const avatarState: MascotState = sending
    ? 'thinking'
    : lastMessage?.isError
      ? 'error'
      : happyPulse
        ? 'happy'
        : input.trim().length > 0
          ? 'listening'
          : 'idle';

  return (
    <>
      {/* Floating launcher button */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open ScanMenu AI product assistant"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
            className="sm-btn-primary sm-liquid-glass-launcher fixed right-4 bottom-4 sm:right-6 sm:bottom-6 z-40 group flex items-center gap-2.5 rounded-full text-[#FAFAF8] pl-1.5 pr-4 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B6CFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAF8]"
          >
            <span className="relative w-11 h-11 rounded-full bg-[#241F35]/80 border border-white/25 flex items-center justify-center shrink-0 overflow-hidden transition-transform duration-200 group-hover:scale-105 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
              <ProductChatAvatar size={42} state="idle" glow={0.32} shadow={false} />
            </span>
            <span className="text-left leading-tight">
              <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#FAFAF8] whitespace-nowrap">
                Ask ScanMenu AI
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="sm-pulse-ring absolute inset-0 rounded-full bg-[#C4B5FD] text-[#C4B5FD]" />
                  <span className="relative h-2 w-2 rounded-full bg-[#C4B5FD]" />
                </span>
              </span>
              <span className="hidden sm:block text-[10.5px] font-medium text-[#E5E0EE]/85 whitespace-nowrap">
                Product guide
              </span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat panel / mobile bottom sheet */}
      <AnimatePresence>
        {open && (
          <div
            style={overlayStyle}
            className="fixed inset-x-0 top-0 bottom-0 z-50 flex items-end justify-center sm:items-end sm:justify-end sm:p-6 pointer-events-none"
          >
            {/* Mobile backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-[#161513]/45 backdrop-blur-[2px] sm:bg-transparent sm:backdrop-blur-none pointer-events-auto"
              aria-hidden="true"
            />

            <motion.section
              role="dialog"
              aria-modal="false"
              aria-label="ScanMenu Product AI Assistant"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className={`sm-liquid-glass-panel pointer-events-auto relative z-10 w-full sm:w-[404px] ${
                isKeyboardOpen ? 'h-full rounded-t-[20px]' : 'h-[82dvh] max-h-full rounded-t-[28px]'
              } sm:h-[min(608px,calc(100dvh-3rem))] sm:rounded-[28px] flex flex-col overflow-hidden`}
            >
              {/* Subtle internal liquid tint blobs behind the glass (~30% intensity) */}
              <div
                aria-hidden="true"
                className="sm-aura-drift pointer-events-none absolute -top-12 -right-10 w-52 h-52 rounded-full bg-[#8B5CF6]/10 blur-3xl z-0"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-16 -left-14 w-48 h-48 rounded-full bg-[#3B82F6]/[0.06] blur-3xl z-0"
              />

              {/* Header */}
              <header className="sm-liquid-glass-header relative z-10 shrink-0 text-[#FAFAF8] px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#241F35]/80 border border-white/25 flex items-center justify-center shrink-0 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
                    <ProductChatAvatar size={42} state={avatarState} glow={0.28} shadow={false} />
                  </div>
                  <div className="min-w-0 text-left">
                    <h2 className="font-heading text-[15px] font-bold leading-tight text-[#FAFAF8] truncate">
                      ScanMenu AI
                    </h2>
                    <p className="text-[11px] font-medium text-[#DDD6FE]/85 truncate">
                      Product assistant
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearChat}
                      aria-label="Clear chat conversation"
                      title="Clear chat"
                      className="sm-liquid-glass-icon-btn h-8 w-8 rounded-full text-[#F5F3FF] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close ScanMenu AI assistant"
                    className="sm-liquid-glass-icon-btn h-8 w-8 rounded-full text-[#F5F3FF] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </header>

              {/* Message thread */}
              <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 scanmenu-landing-scroll">
                {/* Welcome empty state */}
                {messages.length === 0 && (
                  <div className="space-y-4 pt-1">
                    <div className="sm-liquid-glass-bubble rounded-2xl p-4 sm:p-5 text-left space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-20 h-20 rounded-2xl bg-[#191624]/90 border border-white/20 flex items-center justify-center shrink-0 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_24px_-12px_rgba(22,21,19,0.45)]">
                          <ProductChatAvatar size={78} state={avatarState} glow={0.35} shadow={true} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-heading text-[16px] font-bold text-[#161513] leading-snug">
                            Ask anything about ScanMenu
                          </p>
                          <p className="text-[12px] font-medium text-[#57524B] mt-0.5">
                            QR menus, dashboard, staff access, AI, and plans.
                          </p>
                        </div>
                      </div>
                      <p className="text-[13px] leading-relaxed text-[#403C36]">
                        Get quick answers about how ScanMenu works for your restaurant and guests.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#5E584F] px-0.5">
                        Suggested questions
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {INITIAL_SUGGESTED_QUESTIONS.map((question) => (
                          <button
                            key={question}
                            type="button"
                            onClick={() => void sendQuestion(question)}
                            className="sm-liquid-glass-chip w-full text-left rounded-xl px-3.5 py-2.5 text-[13px] font-semibold text-[#2B2723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B6CFF]"
                          >
                            {question}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Messages */}
                {messages.map((msg) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="sm-liquid-glass-user max-w-[85%] rounded-2xl rounded-br-md text-[#FAFAF8] px-3.5 py-2.5 text-[13.5px] leading-relaxed break-words">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  if (msg.isError) {
                    return (
                      <div key={msg.id} className="flex items-start gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-[#FDECEC]/85 backdrop-blur-md border border-[#F5C2C2] text-[#B91C1C] flex items-center justify-center shrink-0 mt-0.5">
                          <AlertCircle className="w-3.5 h-3.5" />
                        </div>
                        <div className="max-w-[86%] rounded-2xl rounded-tl-md bg-[#FEF3F2]/85 backdrop-blur-md border border-[#F4C7C3] px-3.5 py-2.5 text-left space-y-2 shadow-sm">
                          <p className="text-[12.5px] font-semibold leading-snug text-[#991B1B]">
                            {msg.text}
                          </p>
                          {msg.retryPrompt && (
                            <button
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                void sendQuestion(msg.retryPrompt!, {
                                  replaceErrorId: msg.id,
                                  skipUserAppend: true,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 hover:bg-white border border-[#E5B8B4] px-2.5 py-1 text-[11.5px] font-bold text-[#7F1D1D] transition-colors disabled:opacity-50"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Retry
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex items-start gap-2.5">
                      <ProductBubbleBadge />
                      <div className="sm-liquid-glass-bubble max-w-[88%] rounded-2xl rounded-tl-md px-3.5 py-2.5 text-left">
                        <FormattedProductReply
                          text={msg.text}
                          onNavigateContact={() => setOpen(false)}
                        />
                      </div>
                    </div>
                  );
                })}

                {sending && <TypingIndicator />}

                {/* Follow-up suggestions */}
                {latestSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-9 pt-0.5">
                    {latestSuggestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => void sendQuestion(question)}
                        className="sm-liquid-glass-chip rounded-full px-3 py-1 text-[11.5px] font-semibold text-[#3B3630] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B6CFF]"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSubmit}
                className="sm-liquid-glass-composer relative z-10 shrink-0 px-3.5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
              >
                <div className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value.slice(0, PRODUCT_CHAT_MAX_MESSAGE_LENGTH))}
                    onKeyDown={handleInputKeyDown}
                    placeholder="Ask how ScanMenu works..."
                    disabled={sending}
                    aria-label="Ask a question about ScanMenu"
                    className="sm-liquid-glass-input flex-1 min-w-0 rounded-full px-4 py-2.5 text-base sm:text-[13.5px] text-[#161513] placeholder:text-[#6E675E] focus:outline-none transition-all duration-200 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    aria-label="Send message"
                    className="sm-btn-primary sm-liquid-glass-send h-10 w-10 rounded-full disabled:text-[#78716A] disabled:hover:transform-none disabled:hover:shadow-none text-[#FAFAF8] flex items-center justify-center shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B6CFF]"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>

                {input.length >= 400 && (
                  <p className="mt-1.5 text-right text-[10.5px] font-semibold text-[#5E584F] tabular-nums">
                    {input.length}/{PRODUCT_CHAT_MAX_MESSAGE_LENGTH}
                  </p>
                )}
              </form>
            </motion.section>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}


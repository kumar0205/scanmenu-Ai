import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Modal({ open, onClose, title, children, className, bodyClassName }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handler);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handler);
    };
  }, [open, onClose]);

  // Determine if caller has provided their own max-w-* class
  const hasMaxWidth = className && /max-w-/.test(className);

  const modalContent = (
    <AnimatePresence>
      {open && (
        <div className="scanmenu-admin fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5">
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-slate-900/60 dark:bg-[#0B0F19]/80 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Modal Container */}
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', damping: 26, stiffness: 360 }}
            className={clsx(
              'relative z-10 bg-white dark:bg-premium-sidebar border border-slate-200 dark:border-premium-border rounded-[20px] shadow-premium w-full max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.5rem)] flex flex-col overflow-hidden text-left',
              !hasMaxWidth && 'max-w-lg',
              className
            )}
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-premium-border">
              {title && <h3 className="text-slate-900 dark:text-premium-text font-bold text-base truncate pr-3">{title}</h3>}
              <button
                type="button"
                onClick={onClose}
                className="ml-auto shrink-0 text-slate-500 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text transition-colors p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-premium-hover"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* Body */}
            <div className={clsx('flex-1 min-h-0 overflow-y-auto overscroll-contain', bodyClassName || 'p-5 text-slate-900 dark:text-premium-text')}>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
}

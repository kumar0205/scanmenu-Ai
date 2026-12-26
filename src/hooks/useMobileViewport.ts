import { useEffect, useState, type CSSProperties } from 'react';

interface ViewportRect {
  top: number;
  height: number;
}

/**
 * Tracks the live visual viewport (height + offsetTop) while a mobile bottom-sheet
 * or chat modal is open so the sheet header and composer stay visible above the
 * virtual keyboard on Android Chrome and iOS Safari.
 */
export function useVisualViewportOverlay(
  active: boolean,
  breakpointPx = 768
): { overlayStyle: CSSProperties | undefined; isKeyboardOpen: boolean } {
  const [rect, setRect] = useState<ViewportRect | null>(null);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    if (!active || typeof window === 'undefined') {
      setRect(null);
      setIsKeyboardOpen(false);
      return;
    }

    const isMobileWidth = () => window.innerWidth < breakpointPx;
    const vv = window.visualViewport;

    const update = () => {
      if (!isMobileWidth()) {
        setRect(null);
        setIsKeyboardOpen(false);
        return;
      }
      if (!vv) {
        setRect({ top: 0, height: window.innerHeight });
        setIsKeyboardOpen(false);
        return;
      }
      const height = Math.round(vv.height);
      const top = Math.max(0, Math.round(vv.offsetTop));
      setRect({ top, height });
      setIsKeyboardOpen(window.innerHeight - height > 120);
    };

    update();

    const prevOverflow = document.body.style.overflow;
    if (isMobileWidth()) {
      document.body.style.overflow = 'hidden';
    }

    window.addEventListener('resize', update);
    if (vv) {
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('resize', update);
      if (vv) {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      }
    };
  }, [active, breakpointPx]);

  const overlayStyle: CSSProperties | undefined = rect
    ? {
        top: `${rect.top}px`,
        height: `${rect.height}px`,
        bottom: 'auto',
      }
    : undefined;

  return { overlayStyle, isKeyboardOpen };
}

/**
 * True only on devices with a fine pointer (desktop/laptop mouse or trackpad).
 * Avoids slamming open the virtual keyboard on touch devices when a modal opens.
 */
export function isDesktopPointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: fine)').matches;
}


import {
  type ReactNode,
  type MouseEvent,
  useRef,
} from 'react';
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion';

export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_OUT_QUINT: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const VIEWPORT_ONCE = { once: true, amount: 0.18 } as const;

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  y?: number;
  x?: number;
  scale?: number;
  amount?: number;
}

export function Reveal({
  children,
  className,
  delay = 0,
  duration = 0.56,
  y = 20,
  x = 0,
  scale = 1,
  amount = 0.18,
}: RevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y, x, scale }}
      whileInView={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      viewport={{ once: true, amount }}
      transition={{ duration, delay, ease: EASE_OUT_QUINT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
}

/**
 * Updates CSS custom properties (--mx, --my) directly on the DOM node
 * so pointer-tracking glow runs smoothly without React re-renders.
 */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(124, 58, 237, 0.10)',
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    el.style.setProperty('--my', `${event.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={`sm-spotlight ${className}`}
      style={{ '--spotlight-color': spotlightColor } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

interface MagneticWrapProps {
  children: ReactNode;
  className?: string;
  strength?: number;
}

/**
 * Subtle spring-driven magnetic pull on pointer hover for high-emphasis CTAs.
 */
export function MagneticWrap({
  children,
  className = '',
  strength = 0.22,
}: MagneticWrapProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 280, damping: 22, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 280, damping: 22, mass: 0.4 });

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const offsetX = event.clientX - (rect.left + rect.width / 2);
    const offsetY = event.clientY - (rect.top + rect.height / 2);
    rawX.set(Math.max(-9, Math.min(9, offsetX * strength)));
    rawY.set(Math.max(-6, Math.min(6, offsetY * strength)));
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={prefersReduced ? undefined : { x, y }}
      className={`inline-flex ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scroll-linked reading progress hairline anchored along the bottom of the navbar.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="origin-left h-[2px] w-full bg-[#7C3AED] pointer-events-none"
    />
  );
}

interface ScrollParallaxImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  offset?: number;
  loading?: 'lazy' | 'eager';
}

/**
 * Gentle GPU-composited scroll parallax inside an overflow-hidden photo frame.
 */
export function ScrollParallaxImage({
  src,
  alt,
  className = '',
  containerClassName = '',
  offset = 24,
  loading = 'lazy',
}: ScrollParallaxImageProps) {
  const prefersReduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-offset, offset]);

  return (
    <div ref={containerRef} className={`overflow-hidden ${containerClassName}`}>
      <motion.img
        src={src}
        alt={alt}
        loading={loading}
        style={prefersReduced ? undefined : { y, scale: 1.09 }}
        className={`w-full h-full object-cover transition-transform duration-700 ease-out will-change-transform ${className}`}
      />
    </div>
  );
}


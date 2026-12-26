import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Leaf,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { generateQRDataURL } from '../../utils/qr';
import { ScanMenuLogo } from '../ui/ScanMenuLogo';
import { LANDING_PHOTOS, LIVE_MENU_PATH } from './landingData';
import {
  EASE_OUT_EXPO,
  EASE_OUT_QUINT,
  Reveal,
  SpotlightCard,
} from './motionPrimitives';

type StageIndex = 0 | 1 | 2;
type PhoneStep = 0 | 1 | 2 | 3;

const STAGES: ReadonlyArray<{
  index: StageIndex;
  code: string;
  label: string;
  shortLabel: string;
}> = [
  { index: 0, code: 'STAGE 01', label: 'My Experience', shortLabel: 'My Experience' },
  {
    index: 1,
    code: 'STAGE 02',
    label: 'The Repeated Frustration',
    shortLabel: 'The Frustration',
  },
  {
    index: 2,
    code: 'STAGE 03',
    label: 'The Idea That Changed Everything',
    shortLabel: 'The Idea',
  },
];

const FRUSTRATION_TIMELINE = [
  {
    step: '01',
    icon: Clock,
    timeValue: '5–10',
    timeUnit: 'min',
    label: 'Wait for waiter',
    detail:
      'After sitting down with friends, we often waited approximately 5 to 10 minutes just to place our first order.',
    barFlex: 'sm:w-[30%]',
    tone: 'wait' as const,
  },
  {
    step: '02',
    icon: RefreshCw,
    timeValue: '5–10',
    timeUnit: 'min',
    label: 'Request another item',
    detail:
      'Wanting garlic naan or a cold drink mid-meal meant calling the waiter again and waiting another 5 to 10 minutes.',
    barFlex: 'sm:w-[30%]',
    tone: 'repeat' as const,
  },
  {
    step: '03',
    icon: UtensilsCrossed,
    timeValue: '10–15',
    timeUnit: 'min',
    label: 'Food preparation',
    detail:
      'Only after the order reached the kitchen did cooking begin, taking another 10 to 15 minutes depending on the dish.',
    barFlex: 'sm:w-[40%]',
    tone: 'cook' as const,
  },
];

const PHONE_STEPS: ReadonlyArray<{
  id: PhoneStep;
  label: string;
  caption: string;
  icon: typeof QrCode;
}> = [
  {
    id: 0,
    label: 'Scan QR code',
    caption: 'Point any phone camera at the table QR.',
    icon: QrCode,
  },
  {
    id: 1,
    label: 'Explore digital menu',
    caption: 'Browse dishes, categories, and filters right away.',
    icon: Search,
  },
  {
    id: 2,
    label: 'Add food items',
    caption: 'Add garlic naan, a cold drink, or anything extra anytime.',
    icon: ShoppingBag,
  },
  {
    id: 3,
    label: 'Place order',
    caption: 'Confirmed straight from the phone to the kitchen.',
    icon: CheckCircle2,
  },
];

const stageVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 48 : -48,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -48 : 48,
  }),
};

export function ProblemSection() {
  const prefersReduced = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeStage, setActiveStage] = useState<StageIndex>(0);
  const [direction, setDirection] = useState(1);
  const [phoneStep, setPhoneStep] = useState<PhoneStep>(0);
  const [phoneAutoPaused, setPhoneAutoPaused] = useState(false);
  const [qrUrl, setQrUrl] = useState('');

  // Subtle parallax depth on the cinematic Stage 1 photograph
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const photoY = useTransform(scrollYProgress, [0, 1], [-22, 22]);

  useEffect(() => {
    const targetUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${LIVE_MENU_PATH}`
        : `https://scanmenu-ai.vercel.app${LIVE_MENU_PATH}`;
    generateQRDataURL(targetUrl)
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, []);

  // Gentle auto-play for the Stage 3 smartphone flow when visible
  useEffect(() => {
    if (activeStage !== 2 || phoneAutoPaused || prefersReduced) return;
    const id = window.setInterval(() => {
      setPhoneStep((prev) => (((prev + 1) % 4) as PhoneStep));
    }, 2800);
    return () => window.clearInterval(id);
  }, [activeStage, phoneAutoPaused, prefersReduced]);

  function goToStage(next: StageIndex) {
    if (next === activeStage) return;
    setDirection(next > activeStage ? 1 : -1);
    setActiveStage(next);
    if (next === 2) {
      setPhoneStep(0);
      setPhoneAutoPaused(false);
    }
  }

  function stepStage(delta: -1 | 1) {
    const next = Math.max(0, Math.min(2, activeStage + delta)) as StageIndex;
    goToStage(next);
  }

  return (
    <section
      ref={sectionRef}
      id="problems"
      className="relative overflow-x-clip scroll-mt-20 border-t border-[#E5E0D8] bg-[#F4F1EA]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        {/* Intro Header */}
        <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-3xl space-y-3.5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
              The Everyday Friction · Why ScanMenu Exists
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight leading-[1.06] text-[#161513]">
              It started with my own frustration at the dinner table.
            </h2>
            <p className="text-[15.5px] sm:text-[16.5px] leading-relaxed text-[#57524B] max-w-2xl">
              ScanMenu was not born from a random business idea. It came from sitting down with friends at local restaurants and experiencing the same avoidable wait every single visit.
            </p>
          </div>

          {/* Stage Prev / Next Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => stepStage(-1)}
              disabled={activeStage === 0}
              aria-label="Previous story stage"
              className="sm-btn-secondary inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FFFFFF] border border-[#DDD6C8] text-[#161513] disabled:opacity-40 disabled:pointer-events-none hover:border-[#BDB6A8]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-bold text-[#57524B] tabular-nums select-none">
              0{activeStage + 1} / 03
            </span>
            <button
              type="button"
              onClick={() => stepStage(1)}
              disabled={activeStage === 2}
              aria-label="Next story stage"
              className="sm-btn-secondary inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FFFFFF] border border-[#DDD6C8] text-[#161513] disabled:opacity-40 disabled:pointer-events-none hover:border-[#BDB6A8]"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </Reveal>

        {/* Horizontal 3-Stage Navigation Rail */}
        <div
          role="tablist"
          aria-label="Founder story stages"
          className="grid grid-cols-3 gap-2 sm:gap-3 mb-7"
        >
          {STAGES.map((stage) => {
            const isActive = stage.index === activeStage;
            const isPast = stage.index < activeStage;
            return (
              <button
                key={stage.code}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => goToStage(stage.index)}
                className={`relative text-left rounded-2xl border px-3.5 sm:px-5 py-3.5 sm:py-4 transition-colors duration-200 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                  isActive
                    ? 'border-[#161513] text-[#FAFAF8]'
                    : 'bg-[#FAF8F4] border-[#E0D9CE] text-[#4C4740] hover:bg-[#FFFFFF] hover:border-[#CFC7B8]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sm-story-stage-pill"
                    transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                    className="absolute inset-0 bg-[#161513]"
                    aria-hidden="true"
                  />
                )}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums ${
                      isActive
                        ? 'text-[#C4B5FD]'
                        : isPast
                          ? 'text-[#7C3AED]'
                          : 'text-[#8B857B]'
                    }`}
                  >
                    {stage.code}
                  </span>
                  {isPast && (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-[#7C3AED] shrink-0 hidden sm:block"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p
                  className={`relative z-10 font-heading text-xs sm:text-[15px] font-bold mt-1 leading-snug truncate ${
                    isActive ? 'text-[#FAFAF8]' : 'text-[#161513]'
                  }`}
                >
                  <span className="sm:hidden">{stage.shortLabel}</span>
                  <span className="hidden sm:inline">{stage.label}</span>
                </p>
              </button>
            );
          })}
        </div>

        {/* Cinematic Horizontal Stage Viewport */}
        <div className="relative rounded-[28px] sm:rounded-[32px] border border-[#DDD7CB] bg-[#FAF8F4] shadow-[0_24px_60px_-32px_rgba(22,21,19,0.22)] overflow-hidden">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            {/* ================= STAGE 1: MY EXPERIENCE ================= */}
            {activeStage === 0 && (
              <motion.div
                key="stage-01"
                custom={direction}
                variants={prefersReduced ? undefined : stageVariants}
                initial={prefersReduced ? { opacity: 0 } : 'enter'}
                animate={prefersReduced ? { opacity: 1 } : 'center'}
                exit={prefersReduced ? { opacity: 0 } : 'exit'}
                transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
                className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[500px]"
              >
                {/* Cinematic full-bleed restaurant photograph */}
                <div className="lg:col-span-7 relative min-h-[300px] sm:min-h-[390px] lg:min-h-[520px] overflow-hidden group bg-[#1C1917]">
                  <motion.img
                    src="/founder-story-waiting.jpg"
                    alt="Three friends sitting at a wooden table inside a warmly lit restaurant with closed paper menus, waiting for a waiter"
                    style={prefersReduced ? undefined : { y: photoY, scale: 1.09 }}
                    className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-700 ease-out will-change-transform group-hover:scale-[1.12]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#161513]/92 via-[#161513]/30 to-[#161513]/15"
                  />

                  {/* Stage badge on photo */}
                  <div className="absolute top-5 left-5 right-5 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full bg-[#161513]/80 border border-white/15 backdrop-blur-sm px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFAF8]">
                      Stage 01 · My Experience
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#161513]/75 border border-white/15 backdrop-blur-sm px-3 py-1.5 text-[11px] font-semibold text-[#DED8CE]">
                      <Clock className="w-3 h-3 text-[#C4B5FD]" />
                      First-order wait
                    </span>
                  </div>

                  {/* Large waiting-time editorial overlay */}
                  <div className="absolute bottom-6 left-5 right-5 sm:bottom-8 sm:left-8 sm:right-8 text-[#FAFAF8]">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-heading text-[48px] sm:text-[64px] font-bold leading-none tracking-[-0.03em] tabular-nums">
                        5–10
                      </span>
                      <span className="font-heading text-xl sm:text-2xl font-semibold text-[#C4B5FD]">
                        minutes
                      </span>
                    </div>
                    <p className="text-[13.5px] sm:text-[14.5px] text-[#E6E0D6] mt-2 max-w-md leading-relaxed">
                      Just sitting at the table with menus closed, waiting for someone to come over and take our very first order.
                    </p>
                  </div>
                </div>

                {/* First-person editorial narrative column */}
                <div className="lg:col-span-5 p-6 sm:p-10 lg:p-11 flex flex-col justify-between gap-8 bg-[#FAF8F4]">
                  <div className="space-y-5">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
                      Stage 1 · My Experience
                    </p>
                    <h3 className="font-heading text-[28px] sm:text-[34px] font-bold tracking-tight leading-[1.1] text-[#161513]">
                      A simple restaurant visit. Too much waiting.
                    </h3>
                    <div className="space-y-4 text-[15px] leading-[1.68] text-[#4E4942]">
                      <p>
                        Whenever I visited restaurants with my friends, the moment followed the same script. We would find a table, sit down, talk about what we wanted to eat, and then simply wait.
                      </p>
                      <p>
                        Often, we waited approximately <strong className="font-semibold text-[#161513]">5 to 10 minutes</strong> just for a waiter to arrive and take our initial order.
                      </p>
                      <p className="text-[13.5px] text-[#6B655D]">
                        Note: This waiting estimate comes from my own personal restaurant visits, not an industry-wide study.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#E6E0D6]">
                    <span className="text-xs font-semibold text-[#6B655D]">
                      Next: what happened mid-meal
                    </span>
                    <button
                      type="button"
                      onClick={() => goToStage(1)}
                      className="sm-btn-primary sm-btn-dark inline-flex items-center gap-2 rounded-xl bg-[#161513] hover:bg-[#2A2621] text-[#FAFAF8] px-5 py-3 text-sm font-bold"
                    >
                      <span>See Stage 02</span>
                      <ArrowRight className="w-4 h-4 sm-arrow" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ================= STAGE 2: THE REPEATED FRUSTRATION ================= */}
            {activeStage === 1 && (
              <motion.div
                key="stage-02"
                custom={direction}
                variants={prefersReduced ? undefined : stageVariants}
                initial={prefersReduced ? { opacity: 0 } : 'enter'}
                animate={prefersReduced ? { opacity: 1 } : 'center'}
                exit={prefersReduced ? { opacity: 0 } : 'exit'}
                transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
                className="p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-9 min-h-[520px] bg-[#FAF8F4]"
              >
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                  <div className="space-y-3 max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
                      Stage 2 · The Repeated Frustration
                    </p>
                    <h3 className="font-heading text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.08] text-[#161513]">
                      And every extra order meant waiting all over again.
                    </h3>
                    <p className="text-[15px] leading-relaxed text-[#57524B]">
                      Halfway through eating, wanting one more garlic naan or a cold drink meant trying to catch someone’s attention and restarting the wait from scratch.
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#EFECE5] border border-[#DDD6C8] px-4 py-2.5 text-[12px] font-medium text-[#4E4942] max-w-xs shrink-0">
                    Personal experience estimates from my own visits, not industry-wide statistics.
                  </div>
                </div>

                {/* Visual Timeline Bar + Large Typography Cards */}
                <div className="space-y-5">
                  {/* Proportional horizontal timeline ribbon */}
                  <div className="hidden sm:flex items-center gap-1.5 h-3 w-full" aria-hidden="true">
                    {FRUSTRATION_TIMELINE.map((item, idx) => (
                      <motion.div
                        key={item.step}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.55, delay: 0.1 + idx * 0.12, ease: EASE_OUT_EXPO }}
                        className={`h-full rounded-full origin-left ${item.barFlex} ${
                          item.tone === 'wait'
                            ? 'bg-[#D6CFC2]'
                            : item.tone === 'repeat'
                              ? 'bg-[#7C3AED]'
                              : 'bg-[#161513]'
                        }`}
                      />
                    ))}
                  </div>

                  {/* 3 Timeline Phase Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
                    {FRUSTRATION_TIMELINE.map((item, idx) => {
                      const Icon = item.icon;
                      const isRepeat = item.tone === 'repeat';
                      const isCook = item.tone === 'cook';
                      return (
                        <motion.div
                          key={item.step}
                          initial={{ opacity: 0, y: 18 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.46, delay: 0.08 + idx * 0.08, ease: EASE_OUT_QUINT }}
                          className={`rounded-2xl border p-6 flex flex-col justify-between gap-6 ${
                            isRepeat
                              ? 'bg-[#F5F3FF] border-[#C4B5FD] text-[#161513]'
                              : isCook
                                ? 'bg-[#161513] border-[#2C2824] text-[#FAFAF8]'
                                : 'bg-[#FFFFFF] border-[#E2DCD2] text-[#161513]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span
                              className={`text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums ${
                                isRepeat
                                  ? 'text-[#6D28D9]'
                                  : isCook
                                    ? 'text-[#C4B5FD]'
                                    : 'text-[#7A746A]'
                              }`}
                            >
                              Step {item.step}
                            </span>
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                isRepeat
                                  ? 'bg-[#7C3AED] text-[#FAFAF8]'
                                  : isCook
                                    ? 'bg-[#2A2621] text-[#C4B5FD]'
                                    : 'bg-[#F3EFE8] text-[#161513]'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                          </div>

                          <div>
                            <p
                              className={`text-[11px] font-bold uppercase tracking-[0.1em] ${
                                isCook ? 'text-[#A8A29E]' : 'text-[#6B655D]'
                              }`}
                            >
                              Approximately
                            </p>
                            <div className="flex items-baseline gap-2 mt-1">
                              <span className="font-heading text-[42px] lg:text-[48px] font-bold leading-none tracking-[-0.03em] tabular-nums">
                                {item.timeValue}
                              </span>
                              <span
                                className={`font-heading text-lg font-semibold ${
                                  isRepeat
                                    ? 'text-[#6D28D9]'
                                    : isCook
                                      ? 'text-[#C4B5FD]'
                                      : 'text-[#57524B]'
                                }`}
                              >
                                {item.timeUnit}
                              </span>
                            </div>
                          </div>

                          <div
                            className={`pt-4 border-t space-y-1.5 ${
                              isRepeat
                                ? 'border-[#DDD6FE]'
                                : isCook
                                  ? 'border-[#2E2A25]'
                                  : 'border-[#EFECE6]'
                            }`}
                          >
                            <h4 className="font-heading text-lg font-bold leading-snug">
                              {item.label}
                            </h4>
                            <p
                              className={`text-[13.5px] leading-relaxed ${
                                isCook ? 'text-[#CEC8BE]' : 'text-[#57524B]'
                              }`}
                            >
                              {item.detail}
                            </p>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                {/* Emotional Beat + Next CTA */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-5 border-t border-[#E6E0D6]">
                  <p className="text-[14.5px] text-[#4E4942] max-w-2xl leading-relaxed">
                    That repeated waiting broke the flow of dining together. Sometimes we even skipped ordering an extra dish just because calling the waiter again felt like too much hassle.
                  </p>
                  <button
                    type="button"
                    onClick={() => goToStage(2)}
                    className="sm-btn-primary inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FAFAF8] px-5 py-3 text-sm font-bold shrink-0"
                  >
                    <span>See the Idea</span>
                    <ArrowRight className="w-4 h-4 sm-arrow" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* ================= STAGE 3: THE IDEA THAT CHANGED EVERYTHING ================= */}
            {activeStage === 2 && (
              <motion.div
                key="stage-03"
                custom={direction}
                variants={prefersReduced ? undefined : stageVariants}
                initial={prefersReduced ? { opacity: 0 } : 'enter'}
                animate={prefersReduced ? { opacity: 1 } : 'center'}
                exit={prefersReduced ? { opacity: 0 } : 'exit'}
                transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 p-6 sm:p-10 lg:p-12 items-center min-h-[520px] bg-[#161513] text-[#FAFAF8] relative overflow-hidden"
              >
                {/* Soft drifting violet ambiance */}
                <div
                  aria-hidden="true"
                  className="sm-aura-drift pointer-events-none absolute -top-20 right-1/4 w-[380px] h-[380px] rounded-full bg-[#7C3AED]/20 blur-3xl z-0"
                />

                {/* Left Story + Before / After Transition */}
                <div className="lg:col-span-7 relative z-10 space-y-6">
                  <div className="space-y-3">
                    <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#C4B5FD]">
                      <Sparkles className="w-3.5 h-3.5" />
                      Stage 3 · The Idea That Changed Everything
                    </p>
                    <h3 className="font-heading text-[30px] sm:text-[40px] font-bold tracking-tight leading-[1.07] text-[#FAFAF8]">
                      What if customers could order without repeatedly waiting?
                    </h3>
                    <p className="text-[15.5px] leading-relaxed text-[#CFCAC2] max-w-xl">
                      Seeing similar friction at restaurants around my local town made me realize it was not just my experience. I asked one simple question:
                    </p>
                    <blockquote className="rounded-2xl bg-[#221F1B] border border-[#35302A] px-5 py-4 text-[15px] leading-relaxed text-[#F5F2EC] italic max-w-xl">
                      “What if customers could scan a QR code, explore the restaurant’s digital menu, and place their orders directly from their phones?”
                    </blockquote>
                  </div>

                  {/* Visual Before & After Contrast */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="rounded-2xl bg-[#201D19] border border-[#332E29] p-4 space-y-2.5">
                      <span className="inline-block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#A8A29E]">
                        Before
                      </span>
                      <ul className="space-y-1.5 text-[13px] text-[#BEB7AC]">
                        <li>Wait 5 to 10 min for first order</li>
                        <li>Wave down staff for garlic naan or drinks</li>
                        <li>Wait again just to add extra items</li>
                      </ul>
                    </div>
                    <div className="rounded-2xl bg-[#2E1065]/70 border border-[#6D28D9]/70 p-4 space-y-2.5">
                      <span className="inline-block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#DDD6FE]">
                        After ScanMenu
                      </span>
                      <ul className="space-y-1.5 text-[13px] text-[#F5F3FF] font-medium">
                        <li>Scan table QR and open menu instantly</li>
                        <li>Add dishes or extras straight from your phone</li>
                        <li>Orders go directly to the restaurant dashboard</li>
                      </ul>
                    </div>
                  </div>

                  {/* Step Selector Controls for the Animated Phone */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-2">
                      {PHONE_STEPS.map((s) => {
                        const Icon = s.icon;
                        const active = s.id === phoneStep;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setPhoneAutoPaused(true);
                              setPhoneStep(s.id);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-all duration-200 ${
                              active
                                ? 'bg-[#7C3AED] border-[#8B5CF6] text-[#FAFAF8]'
                                : 'bg-[#221F1B] border-[#38332D] text-[#CFCAC2] hover:border-[#7C3AED]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{s.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="font-heading text-lg sm:text-xl font-bold text-[#FAFAF8] pt-2">
                      This question became <span className="text-[#C4B5FD]">ScanMenu</span>.
                    </p>
                  </div>
                </div>

                {/* Right Animated Smartphone Mockup */}
                <div className="lg:col-span-5 relative z-10 flex flex-col items-center">
                  <div className="relative w-full max-w-[274px] rounded-[38px] bg-[#0B0F19] p-[10px] border border-[#334155] shadow-[0_32px_70px_-20px_rgba(0,0,0,0.68)]">
                    <div className="absolute top-[16px] left-1/2 -translate-x-1/2 w-16 h-[4px] rounded-full bg-[#334155] z-20" />
                    <div className="rounded-[29px] overflow-hidden bg-[#FAFAF8] text-[#161513] h-[396px] flex flex-col justify-between">
                      {/* Phone Top Status */}
                      <div className="px-4 pt-6 pb-2.5 bg-[#FFFFFF] border-b border-[#ECE7DE] flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#161513]">
                          <ScanMenuLogo className="w-4 h-4 rounded-[4px]" />
                          Spice Restaurant
                        </span>
                        <span className="text-[10px] font-bold text-[#6D28D9] bg-[#EDE9FE] px-2 py-0.5 rounded-full">
                          Table 01
                        </span>
                      </div>

                      {/* Animated 4-Step Screen */}
                      <div className="flex-1 p-4 flex flex-col justify-center overflow-hidden">
                        <AnimatePresence mode="wait">
                          {phoneStep === 0 && (
                            <motion.div
                              key="ps-0"
                              initial={{ opacity: 0, y: 12, scale: 0.96 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -12, scale: 0.96 }}
                              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                              className="flex flex-col items-center text-center gap-3"
                            >
                              <div className="relative w-36 h-36 rounded-2xl bg-[#FFFFFF] border border-[#E2DCD2] p-2.5 shadow-sm overflow-hidden">
                                {qrUrl ? (
                                  <img
                                    src={qrUrl}
                                    alt="Live QR code for Spice Restaurant menu"
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-[#EFECE6] rounded animate-pulse" />
                                )}
                                <span className="sm-qr-scan-track" aria-hidden="true">
                                  <span className="sm-qr-scanline" />
                                </span>
                              </div>
                              <div>
                                <p className="font-heading text-sm font-bold text-[#161513]">
                                  Scan QR code
                                </p>
                                <p className="text-[11px] text-[#6B655D] mt-0.5">
                                  Menu opens right in your browser
                                </p>
                              </div>
                            </motion.div>
                          )}

                          {phoneStep === 1 && (
                            <motion.div
                              key="ps-1"
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -12 }}
                              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                              className="space-y-3"
                            >
                              <div className="flex items-center gap-2 rounded-lg bg-[#FFFFFF] border border-[#E5E0D8] px-2.5 py-1.5 text-[11px] text-[#7A746A]">
                                <Search className="w-3 h-3" />
                                <span>Search dishes...</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="px-2.5 py-1 rounded-full bg-[#161513] text-[#FAFAF8] text-[9.5px] font-bold">
                                  All
                                </span>
                                <span className="px-2 py-1 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] text-[9.5px] font-bold inline-flex items-center gap-1">
                                  <Leaf className="w-2.5 h-2.5 text-green-600" /> Veg
                                </span>
                                <span className="px-2 py-1 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] text-[9.5px] font-bold inline-flex items-center gap-1">
                                  <Flame className="w-2.5 h-2.5 text-red-600" /> Non-Veg
                                </span>
                              </div>
                              <div className="space-y-2">
                                <div className="rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] p-2 flex items-center gap-2.5">
                                  <img
                                    src={LANDING_PHOTOS.paneerTikka}
                                    alt="Paneer Tikka"
                                    className="w-11 h-11 rounded-lg object-cover shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[11px] font-bold truncate">Paneer Tikka</p>
                                    <p className="text-[10.5px] font-semibold text-[#6D28D9] tabular-nums">
                                      ₹240
                                    </p>
                                  </div>
                                  <span className="w-6 h-6 rounded-lg bg-[#EDE9FE] text-[#5B21B6] flex items-center justify-center">
                                    <Plus className="w-3 h-3" />
                                  </span>
                                </div>
                                <div className="rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] p-2 flex items-center gap-2.5">
                                  <img
                                    src={LANDING_PHOTOS.chickenBiryani}
                                    alt="Chicken Dum Biryani"
                                    className="w-11 h-11 rounded-lg object-cover shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[11px] font-bold truncate">Chicken Biryani</p>
                                    <p className="text-[10.5px] font-semibold text-[#6D28D9] tabular-nums">
                                      ₹320
                                    </p>
                                  </div>
                                  <span className="w-6 h-6 rounded-lg bg-[#EDE9FE] text-[#5B21B6] flex items-center justify-center">
                                    <Plus className="w-3 h-3" />
                                  </span>
                                </div>
                              </div>
                            </motion.div>
                          )}

                          {phoneStep === 2 && (
                            <motion.div
                              key="ps-2"
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -12 }}
                              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                              className="space-y-3"
                            >
                              <div className="flex items-center justify-between">
                                <p className="font-heading text-xs font-bold text-[#161513]">
                                  Your Table Cart
                                </p>
                                <span className="text-[9.5px] font-bold bg-[#EDE9FE] text-[#5B21B6] px-2 py-0.5 rounded-full">
                                  + Extra added
                                </span>
                              </div>
                              <div className="space-y-2 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] p-3 text-[11px]">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold">Paneer Tikka × 1</span>
                                  <span className="font-bold tabular-nums">₹240</span>
                                </div>
                                <motion.div
                                  initial={{ opacity: 0, x: -8 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.14, duration: 0.28, ease: EASE_OUT_EXPO }}
                                  className="flex items-center justify-between pt-2 border-t border-[#F0ECE4] text-[#5B21B6]"
                                >
                                  <span className="font-bold">Garlic Butter Naan × 2</span>
                                  <span className="font-bold tabular-nums">₹130</span>
                                </motion.div>
                                <motion.div
                                  initial={{ opacity: 0, x: -8 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.28, duration: 0.28, ease: EASE_OUT_EXPO }}
                                  className="flex items-center justify-between pt-2 border-t border-[#F0ECE4] text-[#5B21B6]"
                                >
                                  <span className="font-bold">Cold Drink × 1</span>
                                  <span className="font-bold tabular-nums">₹60</span>
                                </motion.div>
                              </div>
                              <div className="rounded-xl bg-[#7C3AED] text-[#FAFAF8] py-2.5 text-center text-[11.5px] font-bold">
                                Place Order · ₹430
                              </div>
                            </motion.div>
                          )}

                          {phoneStep === 3 && (
                            <motion.div
                              key="ps-3"
                              initial={{ opacity: 0, scale: 0.94 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.94 }}
                              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                              className="rounded-2xl bg-[#0B0F19] text-[#F8FAFC] p-5 text-center space-y-3 border border-[#1E293B]"
                            >
                              <div className="w-12 h-12 rounded-2xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 mx-auto flex items-center justify-center">
                                <CheckCircle2 className="w-6 h-6 text-[#C4B5FD]" />
                              </div>
                              <div>
                                <p className="font-heading text-sm font-bold">
                                  Order sent to kitchen
                                </p>
                                <p className="text-[11px] text-[#94A3B8] mt-1">
                                  Table 01 · No repeated waiting needed
                                </p>
                              </div>
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 border border-[#10B981]/30 px-2.5 py-1 text-[10px] font-bold text-[#34D399]">
                                Live in Owner Dashboard
                              </span>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Phone Progress Rail */}
                      <div className="px-4 pb-4 pt-2.5 bg-[#FFFFFF] border-t border-[#ECE7DE] space-y-2">
                        <div className="flex gap-1.5">
                          {PHONE_STEPS.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              aria-label={`Phone preview step: ${s.label}`}
                              onClick={() => {
                                setPhoneAutoPaused(true);
                                setPhoneStep(s.id);
                              }}
                              className="relative h-1.5 flex-1 rounded-full bg-[#E6E0D6] overflow-hidden"
                            >
                              <motion.span
                                initial={false}
                                animate={{ scaleX: s.id <= phoneStep ? 1 : 0 }}
                                transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                                className="absolute inset-0 bg-[#7C3AED] origin-left rounded-full"
                              />
                            </button>
                          ))}
                        </div>
                        <p className="text-[10.5px] font-semibold text-[#57524B] text-center truncate">
                          {PHONE_STEPS[phoneStep].caption}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Core Founder Insight Bar (Always visible below the deck) */}
        <Reveal delay={0.08} className="mt-6">
          <SpotlightCard
            spotlightColor="rgba(167, 139, 250, 0.16)"
            className="rounded-2xl bg-[#161513] border border-[#2C2824] text-[#FAFAF8] px-6 sm:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_18px_40px_-24px_rgba(22,21,19,0.5)]"
          >
            <div className="space-y-1 max-w-3xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C4B5FD]">
                The Core Insight
              </p>
              <p className="font-heading text-lg sm:text-xl font-bold leading-snug text-[#FAFAF8]">
                Customers shouldn’t have to repeatedly wait for staff just to place or add an order.
              </p>
            </div>
            <button
              type="button"
              onClick={() => goToStage(activeStage === 2 ? 0 : ((activeStage + 1) as StageIndex))}
              className="sm-btn-secondary inline-flex items-center justify-center gap-2 rounded-xl bg-[#272420] hover:bg-[#35312B] border border-[#3E3932] text-[#FAFAF8] px-4 py-2.5 text-xs font-bold shrink-0"
            >
              <span>{activeStage === 2 ? 'Replay story' : 'Next chapter'}</span>
              <ArrowRight className="w-3.5 h-3.5 sm-arrow" />
            </button>
          </SpotlightCard>
        </Reveal>
      </div>
    </section>
  );
}

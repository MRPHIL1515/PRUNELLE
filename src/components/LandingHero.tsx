import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { ArrowRight, Moon, Sparkles, Sun } from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO, SPRING_SOFT } from './MotionPrimitives';

interface LandingHeroProps {
  onStart: () => void;
}

const PETAL_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function LandingHero({ onStart }: LandingHeroProps) {
  const { resolvedDark, updateGeneralProfile, analysis } = useCycleCare();
  const [imgFailed, setImgFailed] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);

  const hasExistingData = analysis.cycles.length > 0 || analysis.currentCycleDay !== null;

  // Smooth pointer parallax for the orbital centerpiece
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 120, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 120, damping: 24 });

  const layerBackX = useTransform(smoothX, [-1, 1], [-14, 14]);
  const layerBackY = useTransform(smoothY, [-1, 1], [-14, 14]);
  const layerFrontX = useTransform(smoothX, [-1, 1], [10, -10]);
  const layerFrontY = useTransform(smoothY, [-1, 1], [10, -10]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = heroRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <motion.div
      ref={heroRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.985, y: -12 }}
      transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
      className="min-h-screen flex flex-col bg-[var(--cc-bg)] text-[var(--cc-text)] overflow-hidden relative"
    >
      {/* Flowing ambient silk ribbons & soft aura */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{
            scale: [1, 1.12, 0.98, 1],
            opacity: [0.5, 0.72, 0.48, 0.5],
            x: [0, 28, -10, 0],
            y: [0, -18, 12, 0],
          }}
          transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-40 -right-28 h-[480px] w-[480px] rounded-full bg-[#F5D6E3]/80 dark:bg-[#4B2748]/50 blur-3xl"
        />
        <motion.div
          animate={{
            scale: [1, 1.14, 1.02, 1],
            opacity: [0.42, 0.62, 0.38, 0.42],
            x: [0, -24, 14, 0],
            y: [0, 20, -14, 0],
          }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
          className="absolute -bottom-44 -left-28 h-[440px] w-[440px] rounded-full bg-[#E8D7F4]/80 dark:bg-[#352049]/50 blur-3xl"
        />

        {/* Animated silk wave ribbons */}
        <motion.svg
          viewBox="0 0 1440 520"
          fill="none"
          preserveAspectRatio="none"
          animate={{ y: [0, -14, 0], x: [0, 12, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-0 left-[-5%] w-[110%] h-[42vh] opacity-55 dark:opacity-30"
        >
          <defs>
            <linearGradient id="silk-wave-1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--cc-rose)" stopOpacity="0.18" />
              <stop offset="50%" stopColor="var(--cc-primary)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--cc-crimson)" stopOpacity="0.12" />
            </linearGradient>
          </defs>
          <motion.path
            d="M0 320 C 260 220, 480 420, 760 290 C 1030 165, 1240 350, 1440 240"
            stroke="url(#silk-wave-1)"
            strokeWidth="2.2"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.8, ease: EASE_OUT_EXPO }}
          />
          <motion.path
            d="M0 370 C 310 270, 560 460, 860 330 C 1110 220, 1280 390, 1440 295"
            stroke="url(#silk-wave-1)"
            strokeWidth="1.4"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 0.75 }}
            transition={{ duration: 2.1, ease: EASE_OUT_EXPO, delay: 0.25 }}
          />
        </motion.svg>
      </div>

      {/* Minimal Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-6">
        <motion.span
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
          className="font-display text-xl font-semibold tracking-tight text-[var(--cc-primary)] whitespace-nowrap"
        >
          PRUNELLE CARE
        </motion.span>

        <motion.button
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
          whileHover={{ scale: 1.06, rotate: 8 }}
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={() => updateGeneralProfile({ theme: resolvedDark ? 'light' : 'dark' })}
          aria-label={resolvedDark ? 'Activer le mode clair' : 'Activer le mode sombre'}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)]/85 backdrop-blur-md text-[var(--cc-text)] hover:bg-[var(--cc-surface-alt)] transition-colors"
        >
          {resolvedDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </motion.button>
      </header>

      {/* Main Hero */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-6 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left: Editorial Motion Typography + Primary CTA */}
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
          <div className="overflow-hidden">
            <motion.p
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.65, ease: EASE_OUT_EXPO, delay: 0.08 }}
              className="text-xs font-medium tracking-wide text-[var(--cc-primary)]"
            >
              Bien-être féminin · Suivi personnel
            </motion.p>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.55rem] font-semibold leading-[1.08] tracking-tight">
            <span className="block overflow-hidden">
              <motion.span
                className="block"
                initial={{ y: '110%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.75, ease: EASE_OUT_EXPO, delay: 0.14 }}
              >
                Écoutez votre cycle
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-1.5">
              <motion.span
                className="block"
                initial={{ y: '110%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.75, ease: EASE_OUT_EXPO, delay: 0.24 }}
              >
                en toute{' '}
                <span className="relative inline-block italic font-normal text-[var(--cc-primary)]">
                  sérénité.
                  <svg
                    viewBox="0 0 210 18"
                    fill="none"
                    aria-hidden="true"
                    className="absolute -bottom-1 left-0 w-full h-3 overflow-visible"
                  >
                    <motion.path
                      d="M4 11 C 55 3, 145 3, 206 10"
                      stroke="var(--cc-rose)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: 0.9 }}
                      transition={{ duration: 0.9, ease: EASE_OUT_EXPO, delay: 0.65 }}
                    />
                  </svg>
                </span>
              </motion.span>
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT_EXPO, delay: 0.34 }}
            className="text-base sm:text-lg leading-relaxed text-[var(--cc-text-muted)] max-w-md mx-auto lg:mx-0"
          >
            Règles, période fertile, symptômes et contraception dans un espace doux, clair et pensé rien que pour vous.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE_OUT_EXPO, delay: 0.44 }}
            className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4"
          >
            <motion.button
              type="button"
              onClick={onStart}
              whileHover={{ scale: 1.03, y: -2 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SOFT}
              className="group relative overflow-hidden min-h-[54px] px-8 py-3.5 rounded-2xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-3 shadow-xl shadow-[#7C4D8B]/25 whitespace-nowrap"
            >
              {/* Soft travelling light sheen */}
              <motion.span
                aria-hidden="true"
                animate={{ x: ['-130%', '230%'] }}
                transition={{
                  duration: 3.2,
                  repeat: Infinity,
                  repeatDelay: 2.2,
                  ease: 'easeInOut',
                }}
                className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12"
              />
              <span className="relative z-10">
                {hasExistingData ? 'Continuer mon suivi' : 'Commencer'}
              </span>
              <ArrowRight className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5" />
            </motion.button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE_OUT_EXPO, delay: 0.56 }}
            className="pt-3 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 text-xs text-[var(--cc-text-muted)]"
          >
            <span>Calendrier interactif</span>
            <span aria-hidden="true">·</span>
            <span>Rappels discrets</span>
            <span aria-hidden="true">·</span>
            <span>Statistiques & PDF</span>
          </motion.div>
        </div>

        {/* Right: Multi-layered Motion Design Botanical Orbit */}
        <div className="lg:col-span-6 flex items-center justify-center py-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: EASE_OUT_EXPO, delay: 0.18 }}
            className="relative w-80 h-80 sm:w-[420px] sm:h-[420px] flex items-center justify-center"
          >
            {/* Blooming Botanical Petal Halo (Back Parallax Layer) */}
            <motion.div
              style={{ x: layerBackX, y: layerBackY }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <motion.svg
                viewBox="0 0 400 400"
                aria-hidden="true"
                animate={{ rotate: 360 }}
                transition={{ duration: 64, repeat: Infinity, ease: 'linear' }}
                className="w-full h-full"
              >
                <defs>
                  <radialGradient id="petal-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="var(--cc-rose)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="var(--cc-primary)" stopOpacity="0.04" />
                  </radialGradient>
                </defs>
                {PETAL_ANGLES.map((deg, idx) => (
                  <motion.ellipse
                    key={deg}
                    cx="200"
                    cy="94"
                    rx="44"
                    ry="92"
                    fill="url(#petal-glow)"
                    stroke="var(--cc-rose)"
                    strokeOpacity="0.24"
                    strokeWidth="1"
                    transform={`rotate(${deg} 200 200)`}
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: [0.55, 0.9, 0.55], scale: 1 }}
                    transition={{
                      opacity: { duration: 4.5, repeat: Infinity, delay: idx * 0.35, ease: 'easeInOut' },
                      scale: { duration: 1, delay: 0.25 + idx * 0.05, ease: EASE_OUT_EXPO },
                    }}
                  />
                ))}
              </motion.svg>
            </motion.div>

            {/* Outer Cycle Orbit Track + Animated Stroke Reveal */}
            <motion.svg
              viewBox="0 0 380 380"
              aria-hidden="true"
              animate={{ rotate: 360 }}
              transition={{ duration: 42, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-2 w-[calc(100%-1rem)] h-[calc(100%-1rem)] pointer-events-none"
            >
              <circle
                cx="190"
                cy="190"
                r="176"
                fill="none"
                stroke="var(--cc-primary)"
                strokeWidth="1.2"
                strokeDasharray="6 11"
                className="opacity-35"
              />
              {/* Animated menstrual & fertile arc segments */}
              <motion.circle
                cx="190"
                cy="190"
                r="176"
                fill="none"
                stroke="var(--cc-crimson)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="95 1010"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.4, ease: EASE_OUT_EXPO, delay: 0.4 }}
              />
              <motion.circle
                cx="190"
                cy="190"
                r="176"
                fill="none"
                stroke="var(--cc-primary)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="130 980"
                strokeDashoffset="-360"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.8 }}
                transition={{ duration: 1.2, delay: 0.6 }}
              />
              {/* Orbiting phase pearls */}
              <circle cx="190" cy="14" r="6" className="fill-[var(--cc-crimson)]" />
              <circle cx="366" cy="190" r="5" className="fill-[var(--cc-primary)]" />
              <circle cx="64" cy="313" r="5" className="fill-[var(--cc-rose)]" />
            </motion.svg>

            {/* Inner Counter-Rotating Ring */}
            <motion.svg
              viewBox="0 0 320 320"
              aria-hidden="true"
              animate={{ rotate: -360 }}
              transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-10 w-[calc(100%-5rem)] h-[calc(100%-5rem)] pointer-events-none"
            >
              <motion.circle
                cx="160"
                cy="160"
                r="146"
                fill="none"
                stroke="var(--cc-rose)"
                strokeWidth="1.5"
                strokeDasharray="52 18 12 18"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.7 }}
                transition={{ duration: 1.5, ease: EASE_OUT_EXPO, delay: 0.35 }}
              />
            </motion.svg>

            {/* Center Portrait Frame with Breathing Float + Pointer Parallax */}
            <motion.div
              style={{ x: layerFrontX, y: layerFrontY }}
              className="relative flex items-center justify-center"
            >
              {/* Soft breathing halo behind portrait */}
              <motion.div
                aria-hidden="true"
                animate={{ scale: [1, 1.07, 1], opacity: [0.4, 0.68, 0.4] }}
                transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute w-60 h-60 sm:w-72 sm:h-72 rounded-full bg-gradient-to-tr from-[var(--cc-rose)]/35 via-[var(--cc-primary)]/20 to-transparent blur-xl"
              />

              <motion.div
                animate={{ y: [0, -7, 0] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                className="relative w-52 h-52 sm:w-68 sm:h-68 rounded-full overflow-hidden border-2 border-[var(--cc-bg)] ring-1 ring-[var(--cc-border)] bg-[var(--cc-surface)] shadow-2xl shadow-[#7C4D8B]/15"
              >
                {!imgFailed ? (
                  <motion.img
                    initial={{ scale: 1.1 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 1.2, ease: EASE_OUT_EXPO }}
                    src="/src/assets/images/cycle_care_welcome_1796130128847.jpg"
                    alt="Illustration douce Prunelle Care"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#F8ECF2] via-[#EFE3F4] to-[#FDF5F8] dark:from-[#2A1F2E] dark:via-[#211726] dark:to-[#1F1722] flex items-center justify-center">
                    <Sparkles className="h-10 w-10 text-[var(--cc-primary)]" />
                  </div>
                )}
              </motion.div>

              {/* Floating minimal cycle day card */}
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.92 }}
                animate={{ opacity: 1, y: [0, -6, 0], scale: 1 }}
                transition={{
                  opacity: { duration: 0.6, delay: 0.55 },
                  scale: { ...SPRING_SOFT, delay: 0.55 },
                  y: { duration: 4.6, repeat: Infinity, ease: 'easeInOut', delay: 0.8 },
                }}
                className="absolute -bottom-3 -right-2 sm:right-0 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-bg)]/92 backdrop-blur-md px-4 py-2.5 shadow-lg"
              >
                <p className="text-[11px] text-[var(--cc-text-muted)]">Aujourd&apos;hui</p>
                <p className="text-xs font-semibold text-[var(--cc-primary)] tabular-nums">
                  {analysis.currentCycleDay !== null
                    ? `Jour ${analysis.currentCycleDay} du cycle`
                    : 'Prêt à démarrer'}
                </p>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
      </main>
    </motion.div>
  );
}

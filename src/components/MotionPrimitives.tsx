import React from 'react';
import { motion } from 'motion/react';

export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 280,
  damping: 26,
  mass: 0.9,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
};

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: EASE_OUT_EXPO },
  },
};

interface CycleOrbitalDialProps {
  currentDay: number | null;
  cycleLength: number;
  periodLength: number;
  fertileStartDay?: number;
  fertileEndDay?: number;
  ovulationDay?: number;
}

/**
 * Animated SVG cycle dial visualizing current day, menstrual phase,
 * fertile window, and estimated ovulation on a smooth circular arc.
 */
export function CycleOrbitalDial({
  currentDay,
  cycleLength,
  periodLength,
  fertileStartDay,
  fertileEndDay,
  ovulationDay,
}: CycleOrbitalDialProps) {
  const total = Math.max(21, cycleLength || 28);
  const size = 148;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  const clampDay = currentDay ? Math.min(Math.max(1, currentDay), total) : 1;
  const progressRatio = currentDay ? clampDay / total : 0;

  // Menstrual arc
  const periodFrac = Math.min(periodLength || 5, total) / total;
  const periodArcLen = periodFrac * circumference;

  // Fertile window arc
  const fStart = fertileStartDay ?? Math.max(periodLength + 2, total - 19);
  const fEnd = fertileEndDay ?? Math.max(fStart + 3, total - 13);
  const ovDay = ovulationDay ?? Math.max(fStart + 2, total - 14);

  const fertileStartAngle = ((fStart - 1) / total) * 360 - 90;
  const fertileSpanFrac = Math.max(0.06, (fEnd - fStart + 1) / total);
  const fertileArcLen = fertileSpanFrac * circumference;

  // Angle for current day dot & ovulation dot
  const currentAngleRad = (((clampDay - 0.5) / total) * 360 - 90) * (Math.PI / 180);
  const currentDotX = cx + radius * Math.cos(currentAngleRad);
  const currentDotY = cy + radius * Math.sin(currentAngleRad);

  const ovAngleRad = (((ovDay - 0.5) / total) * 360 - 90) * (Math.PI / 180);
  const ovDotX = cx + radius * Math.cos(ovAngleRad);
  const ovDotY = cy + radius * Math.sin(ovAngleRad);

  return (
    <div className="relative w-[148px] h-[148px] shrink-0 flex items-center justify-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="prunelle-dial-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--cc-crimson)" />
            <stop offset="55%" stopColor="var(--cc-rose)" />
            <stop offset="100%" stopColor="var(--cc-primary)" />
          </linearGradient>
        </defs>

        {/* Track circle */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--cc-border)"
          strokeWidth="8"
          className="opacity-70"
        />

        {/* Delicate outer orbit guide */}
        <motion.circle
          cx={cx}
          cy={cy}
          r={radius + 11}
          fill="none"
          stroke="var(--cc-primary)"
          strokeWidth="1"
          strokeDasharray="3 7"
          className="opacity-30"
          animate={{ rotate: 360 }}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />

        {/* Menstrual arc */}
        <motion.circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--cc-crimson)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${periodArcLen} ${circumference}`}
          transform={`rotate(-90 ${cx} ${cy})`}
          initial={{ strokeDashoffset: periodArcLen, opacity: 0 }}
          animate={{ strokeDashoffset: 0, opacity: 0.88 }}
          transition={{ duration: 0.9, ease: EASE_OUT_EXPO, delay: 0.1 }}
        />

        {/* Fertile window arc */}
        <motion.circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--cc-primary)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${fertileArcLen} ${circumference}`}
          transform={`rotate(${fertileStartAngle} ${cx} ${cy})`}
          initial={{ strokeDashoffset: fertileArcLen, opacity: 0 }}
          animate={{ strokeDashoffset: 0, opacity: 0.35 }}
          transition={{ duration: 0.9, ease: EASE_OUT_EXPO, delay: 0.2 }}
        />

        {/* Animated active cycle progress arc */}
        {currentDay !== null && (
          <motion.circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="url(#prunelle-dial-grad)"
            strokeWidth="3"
            strokeLinecap="round"
            transform={`rotate(-90 ${cx} ${cy})`}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: Math.min(1, Math.max(0.03, progressRatio)), opacity: 1 }}
            transition={{ duration: 1.05, ease: EASE_OUT_EXPO, delay: 0.15 }}
          />
        )}

        {/* Ovulation marker */}
        <motion.circle
          cx={ovDotX}
          cy={ovDotY}
          r="4.5"
          fill="var(--cc-primary)"
          stroke="var(--cc-bg)"
          strokeWidth="2"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ ...SPRING_SNAPPY, delay: 0.45 }}
        />

        {/* Current day glowing cursor */}
        {currentDay !== null && (
          <motion.g
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...SPRING_SNAPPY, delay: 0.5 }}
          >
            <motion.circle
              cx={currentDotX}
              cy={currentDotY}
              r="10"
              fill="var(--cc-primary)"
              animate={{ scale: [1, 1.45, 1], opacity: [0.28, 0.06, 0.28] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: `${currentDotX}px ${currentDotY}px` }}
            />
            <circle
              cx={currentDotX}
              cy={currentDotY}
              r="5.5"
              fill="var(--cc-bg)"
              stroke="var(--cc-primary)"
              strokeWidth="3"
            />
          </motion.g>
        )}
      </svg>

      {/* Center readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-[10px] font-medium text-[var(--cc-text-muted)]">
          {currentDay !== null ? 'Cycle' : 'Début'}
        </span>
        <span className="font-display text-2xl font-semibold tabular-nums text-[var(--cc-primary)] leading-tight">
          {currentDay !== null ? `J${currentDay}` : '—'}
        </span>
        <span className="text-[10px] text-[var(--cc-text-muted)] tabular-nums">
          / {total} j
        </span>
      </div>
    </div>
  );
}

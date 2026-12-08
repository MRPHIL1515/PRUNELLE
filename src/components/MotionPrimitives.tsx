import React from 'react';

export const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 32,
  mass: 0.85,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 36,
};

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.18,
      ease: EASE_OUT_EXPO,
    },
  },
};

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 4 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: EASE_OUT_EXPO },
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
 * Clean circular cycle dial visualizing current day, menstrual phase,
 * fertile window, and estimated ovulation without distracting loops.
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
  const size = 140;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const clampDay = currentDay ? Math.min(Math.max(1, currentDay), total) : 1;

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

  const currentAngleRad = (((clampDay - 0.5) / total) * 360 - 90) * (Math.PI / 180);
  const currentDotX = cx + radius * Math.cos(currentAngleRad);
  const currentDotY = cy + radius * Math.sin(currentAngleRad);

  const ovAngleRad = (((ovDay - 0.5) / total) * 360 - 90) * (Math.PI / 180);
  const ovDotX = cx + radius * Math.cos(ovAngleRad);
  const ovDotY = cy + radius * Math.sin(ovAngleRad);

  return (
    <div className="relative w-[136px] h-[136px] shrink-0 flex items-center justify-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full h-full"
        aria-hidden="true"
      >
        {/* Base track */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--cc-border)"
          strokeWidth="8"
        />

        {/* Menstrual arc */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--cc-crimson)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${periodArcLen} ${circumference}`}
          transform={`rotate(-90 ${cx} ${cy})`}
          opacity="0.88"
        />

        {/* Fertile window arc */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--cc-primary)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${fertileArcLen} ${circumference}`}
          transform={`rotate(${fertileStartAngle} ${cx} ${cy})`}
          opacity="0.32"
        />

        {/* Ovulation marker */}
        <circle
          cx={ovDotX}
          cy={ovDotY}
          r="4"
          fill="var(--cc-primary)"
          stroke="var(--cc-surface)"
          strokeWidth="2"
        />

        {/* Current day indicator */}
        {currentDay !== null && (
          <circle
            cx={currentDotX}
            cy={currentDotY}
            r="5.5"
            fill="var(--cc-surface)"
            stroke="var(--cc-primary)"
            strokeWidth="3"
          />
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-[11px] font-medium text-[var(--cc-text-muted)]">
          {currentDay !== null ? 'Cycle' : 'Début'}
        </span>
        <span className="font-display text-2xl font-semibold tabular-nums text-[var(--cc-text)] leading-tight">
          {currentDay !== null ? `J${currentDay}` : '—'}
        </span>
        <span className="text-[11px] text-[var(--cc-text-muted)] tabular-nums">
          sur {total} j
        </span>
      </div>
    </div>
  );
}

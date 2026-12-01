import { addDays, differenceInDays, format, parseISO, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import { DailyLog, PregnancyTest, UserProfile } from '../types/cycleCare';

export interface CyclePeriodSegment {
  startDate: string;
  endDate: string;
  periodLength: number;
  cycleLength: number | null; // Days from this startDate to next startDate
}

export type CyclePhase =
  | 'regles'
  | 'folliculaire'
  | 'fertile'
  | 'luteale'
  | 'retard'
  | 'indetermine';

export interface PregnancyEstimate {
  active: boolean;
  reason: 'test_positif' | 'mode_grossesse';
  gestationalWeeks: number | null;
  gestationalDaysRemainder: number | null;
  estimatedDueDate: string | null;
  latestPositiveTestDate: string | null;
}

export interface CycleAnalysis {
  todayStr: string;
  cycles: CyclePeriodSegment[];
  averageCycleLength: number;
  averagePeriodLength: number;
  cycleVariation: {
    min: number | null;
    max: number | null;
    spread: number | null;
  };
  lastPeriodStart: string | null;
  lastPeriodEnd: string | null;
  currentCycleDay: number | null;
  nextPeriodDate: string | null;
  daysUntilNextPeriod: number | null;
  isDelayed: boolean;
  delayDays: number;
  ovulationDate: string | null;
  fertileWindow: { start: string; end: string } | null;
  currentPhase: CyclePhase;
  currentPhaseLabel: string;
  pregnancyEstimate: PregnancyEstimate;
}

export function toDateStr(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function formatFrenchDate(dateStr: string, pattern = 'd MMMM yyyy'): string {
  try {
    return format(parseISO(dateStr), pattern, { locale: fr });
  } catch {
    return dateStr;
  }
}

export function formatFrenchDateFull(date: Date): string {
  const formatted = format(date, 'EEEE d MMMM yyyy', { locale: fr });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function analyzeCycleData(
  dailyLogs: DailyLog[],
  pregnancyTests: PregnancyTest[],
  profile: UserProfile | null,
  referenceDate: Date = new Date()
): CycleAnalysis {
  const todayStr = toDateStr(referenceDate);
  const defaultCycle = profile?.defaultCycleLength ?? 28;
  const defaultPeriod = profile?.defaultPeriodLength ?? 5;

  const sortedLogs = [...dailyLogs].sort((a, b) => a.date.localeCompare(b.date));
  const bleedingLogs = sortedLogs.filter(
    (log) => log.periodStatus !== 'none' || log.flowIntensity !== 'none'
  );

  // Group bleeding logs into distinct periods
  const rawPeriods: { startDate: string; endDate: string; dates: string[] }[] = [];
  for (const log of bleedingLogs) {
    const lastPeriod = rawPeriods[rawPeriods.length - 1];
    if (!lastPeriod) {
      rawPeriods.push({ startDate: log.date, endDate: log.date, dates: [log.date] });
      continue;
    }

    const gap = differenceInDays(parseISO(log.date), parseISO(lastPeriod.endDate));
    const explicitStart = log.periodStatus === 'start' && gap >= 1;
    if (explicitStart || gap > 3) {
      rawPeriods.push({ startDate: log.date, endDate: log.date, dates: [log.date] });
    } else {
      lastPeriod.endDate = log.date;
      lastPeriod.dates.push(log.date);
    }
  }

  // Compute cycle lengths between consecutive period starts
  const cycles: CyclePeriodSegment[] = rawPeriods.map((period, index) => {
    const nextPeriod = rawPeriods[index + 1];
    let cycleLength: number | null = null;
    if (nextPeriod) {
      const diff = differenceInDays(parseISO(nextPeriod.startDate), parseISO(period.startDate));
      if (diff >= 15 && diff <= 90) {
        cycleLength = diff;
      }
    }
    const periodLength =
      differenceInDays(parseISO(period.endDate), parseISO(period.startDate)) + 1;
    return {
      startDate: period.startDate,
      endDate: period.endDate,
      periodLength: Math.max(1, Math.min(15, periodLength)),
      cycleLength,
    };
  });

  const completedCycleLengths = cycles
    .map((c) => c.cycleLength)
    .filter((len): len is number => len !== null);

  const averageCycleLength =
    completedCycleLengths.length > 0
      ? Math.round(
          completedCycleLengths.reduce((acc, n) => acc + n, 0) / completedCycleLengths.length
        )
      : defaultCycle;

  const averagePeriodLength =
    cycles.length > 0
      ? Math.round(cycles.reduce((acc, c) => acc + c.periodLength, 0) / cycles.length)
      : defaultPeriod;

  const cycleVariation =
    completedCycleLengths.length >= 2
      ? {
          min: Math.min(...completedCycleLengths),
          max: Math.max(...completedCycleLengths),
          spread: Math.max(...completedCycleLengths) - Math.min(...completedCycleLengths),
        }
      : { min: null, max: null, spread: null };

  const lastSegment = cycles.length > 0 ? cycles[cycles.length - 1] : null;
  const lastPeriodStart = lastSegment?.startDate ?? null;
  const lastPeriodEnd = lastSegment?.endDate ?? null;

  let currentCycleDay: number | null = null;
  let nextPeriodDate: string | null = null;
  let daysUntilNextPeriod: number | null = null;
  let ovulationDate: string | null = null;
  let fertileWindow: { start: string; end: string } | null = null;

  if (lastPeriodStart) {
    const startObj = parseISO(lastPeriodStart);
    const diffFromStart = differenceInDays(parseISO(todayStr), startObj);
    if (diffFromStart >= 0) {
      currentCycleDay = diffFromStart + 1;
    }

    const nextObj = addDays(startObj, averageCycleLength);
    nextPeriodDate = toDateStr(nextObj);
    daysUntilNextPeriod = differenceInDays(nextObj, parseISO(todayStr));

    const ovObj = subDays(nextObj, 14);
    ovulationDate = toDateStr(ovObj);
    fertileWindow = {
      start: toDateStr(subDays(ovObj, 5)),
      end: toDateStr(addDays(ovObj, 1)),
    };
  }

  const todayLog = dailyLogs.find((l) => l.date === todayStr);
  const manualLate = sortedLogs.some(
    (l) => l.periodLate && lastPeriodStart && l.date >= lastPeriodStart
  );
  const isDelayed =
    (daysUntilNextPeriod !== null && daysUntilNextPeriod < 0) || manualLate;
  const delayDays =
    daysUntilNextPeriod !== null && daysUntilNextPeriod < 0 ? Math.abs(daysUntilNextPeriod) : 0;

  let currentPhase: CyclePhase = 'indetermine';
  if (
    todayLog &&
    (todayLog.periodStatus !== 'none' || todayLog.flowIntensity !== 'none')
  ) {
    currentPhase = 'regles';
  } else if (isDelayed) {
    currentPhase = 'retard';
  } else if (
    fertileWindow &&
    todayStr >= fertileWindow.start &&
    todayStr <= fertileWindow.end
  ) {
    currentPhase = 'fertile';
  } else if (currentCycleDay !== null && ovulationDate) {
    if (todayStr < ovulationDate) {
      currentPhase = 'folliculaire';
    } else {
      currentPhase = 'luteale';
    }
  }

  const phaseLabels: Record<CyclePhase, string> = {
    regles: 'Phase menstruelle (règles)',
    folliculaire: 'Phase folliculaire',
    fertile: 'Fenêtre fertile estimée',
    luteale: 'Phase lutéale',
    retard: 'Retard des règles constaté',
    indetermine: 'En attente de premières données',
  };

  // Pregnancy estimation (indicative only)
  const sortedTests = [...pregnancyTests].sort((a, b) => b.date.localeCompare(a.date));
  const latestPositive = sortedTests.find((t) => t.result === 'positif') ?? null;
  const pregnancyActive = Boolean(profile?.pregnancyMode || latestPositive);

  let gestationalWeeks: number | null = null;
  let gestationalDaysRemainder: number | null = null;
  let estimatedDueDate: string | null = null;

  if (pregnancyActive && lastPeriodStart) {
    const daysSinceLmp = differenceInDays(parseISO(todayStr), parseISO(lastPeriodStart));
    if (daysSinceLmp >= 0 && daysSinceLmp <= 300) {
      gestationalWeeks = Math.floor(daysSinceLmp / 7);
      gestationalDaysRemainder = daysSinceLmp % 7;
      estimatedDueDate = toDateStr(addDays(parseISO(lastPeriodStart), 280));
    }
  }

  return {
    todayStr,
    cycles,
    averageCycleLength,
    averagePeriodLength,
    cycleVariation,
    lastPeriodStart,
    lastPeriodEnd,
    currentCycleDay,
    nextPeriodDate,
    daysUntilNextPeriod,
    isDelayed,
    delayDays,
    ovulationDate,
    fertileWindow,
    currentPhase,
    currentPhaseLabel: phaseLabels[currentPhase],
    pregnancyEstimate: {
      active: pregnancyActive,
      reason: latestPositive ? 'test_positif' : 'mode_grossesse',
      gestationalWeeks,
      gestationalDaysRemainder,
      estimatedDueDate,
      latestPositiveTestDate: latestPositive?.date ?? null,
    },
  };
}

export interface DayPredictionBadges {
  isPredictedPeriod: boolean;
  isPredictedOvulation: boolean;
  isPredictedFertile: boolean;
  isPredictedDelayed: boolean;
}

export function getDayPredictionStatus(
  dateStr: string,
  analysis: CycleAnalysis,
  dailyLog?: DailyLog
): DayPredictionBadges {
  const hasActualPeriod =
    Boolean(dailyLog) &&
    (dailyLog!.periodStatus !== 'none' || dailyLog!.flowIntensity !== 'none');

  if (!analysis.nextPeriodDate || !analysis.lastPeriodStart) {
    return {
      isPredictedPeriod: false,
      isPredictedOvulation: false,
      isPredictedFertile: false,
      isPredictedDelayed: Boolean(dailyLog?.periodLate),
    };
  }

  // Project upcoming 2 future cycles for forward planning
  const cycleLen = analysis.averageCycleLength;
  const periodLen = analysis.averagePeriodLength;
  let isPredictedPeriod = false;
  let isPredictedOvulation = false;
  let isPredictedFertile = false;

  for (let cycleOffset = 0; cycleOffset <= 2; cycleOffset += 1) {
    const projStart = addDays(parseISO(analysis.nextPeriodDate), cycleOffset * cycleLen);
    const projStartStr = toDateStr(projStart);
    const projEndStr = toDateStr(addDays(projStart, periodLen - 1));

    if (!hasActualPeriod && dateStr >= projStartStr && dateStr <= projEndStr) {
      isPredictedPeriod = true;
    }

    const projOv = subDays(projStart, 14);
    const projOvStr = toDateStr(projOv);
    const fertStartStr = toDateStr(subDays(projOv, 5));
    const fertEndStr = toDateStr(addDays(projOv, 1));

    if (dateStr === projOvStr) {
      isPredictedOvulation = true;
    }
    if (dateStr >= fertStartStr && dateStr <= fertEndStr) {
      isPredictedFertile = true;
    }
  }

  const isPredictedDelayed =
    Boolean(dailyLog?.periodLate) ||
    (!hasActualPeriod &&
      analysis.isDelayed &&
      dateStr >= analysis.nextPeriodDate &&
      dateStr <= analysis.todayStr);

  return {
    isPredictedPeriod,
    isPredictedOvulation,
    isPredictedFertile,
    isPredictedDelayed,
  };
}

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { addDays, format, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  AlertCircle,
  Bell,
  Calendar as CalendarIcon,
  ChevronRight,
  Droplets,
  Heart,
  Pill,
  Sparkles,
} from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import {
  CycleOrbitalDial,
  EASE_OUT_EXPO,
  SPRING_SNAPPY,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
} from './MotionPrimitives';
import {
  formatFrenchDate,
  formatFrenchDateFull,
  getDayPredictionStatus,
  toDateStr,
} from '../lib/cycleEngine';
import {
  CONTRACEPTION_METHOD_LABELS,
  EJACULATION_LABELS,
  FLOW_LABELS,
  SYMPTOMS_CATALOG,
  parseSymptomsList,
} from '../types/cycleCare';

interface DashboardViewProps {
  onOpenDay: (dateStr: string, tab?: 'cycle' | 'symptoms' | 'intimacy' | 'extra') => void;
  onNavigate: (tab: 'calendrier' | 'suivi' | 'parametres', subTab?: 'stats' | 'rapports' | 'symptomes' | 'contraception' | 'grossesse') => void;
}

export function DashboardView({ onOpenDay, onNavigate }: DashboardViewProps) {
  const {
    profile,
    dailyLogs,
    intimacyLogs,
    contraceptionLogs,
    reminders,
    analysis,
    saveDailyLog,
    addContraceptionLog,
  } = useCycleCare();

  const [imgFailed, setImgFailed] = useState(false);
  const today = new Date();
  const todayStr = analysis.todayStr;
  const todayLog = dailyLogs.find((d) => d.date === todayStr);

  // Simple 7-day strip centered around today (-3 to +3)
  const weekDays = Array.from({ length: 7 }, (_, idx) => {
    const d = addDays(subDays(today, 3), idx);
    const ds = toDateStr(d);
    const log = dailyLogs.find((l) => l.date === ds);
    const pred = getDayPredictionStatus(ds, analysis, log);
    const hasIntimacy = intimacyLogs.some((i) => i.date === ds);
    return { date: d, dateStr: ds, log, pred, hasIntimacy };
  });

  // Recent intimacy summary
  const sortedIntimacy = [...intimacyLogs].sort((a, b) => b.date.localeCompare(a.date));
  const latestIntimacy = sortedIntimacy[0] ?? null;

  // Recent symptoms (last 7 days)
  const sevenDaysAgoStr = toDateStr(subDays(today, 6));
  const recentLogsWithSymptoms = [...dailyLogs]
    .filter((l) => l.date >= sevenDaysAgoStr && l.symptoms.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  const recentSymptomCounts = new Map<string, number>();
  for (const l of recentLogsWithSymptoms) {
    for (const s of parseSymptomsList(l.symptoms)) {
      recentSymptomCounts.set(s.id, (recentSymptomCounts.get(s.id) ?? 0) + 1);
    }
  }
  const topRecentSymptoms = Array.from(recentSymptomCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  // Today's contraception check
  const todayContraLogs = contraceptionLogs.filter((c) => c.date === todayStr);
  const activeReminders = reminders.filter((r) => r.enabled);
  const periodReminderDue = activeReminders.some(
    (r) =>
      r.type === 'regles' &&
      analysis.daysUntilNextPeriod !== null &&
      analysis.daysUntilNextPeriod >= 0 &&
      analysis.daysUntilNextPeriod <= r.daysBefore
  );

  const hasPeriodToday = Boolean(
    todayLog && (todayLog.periodStatus !== 'none' || todayLog.flowIntensity !== 'none')
  );

  const handleQuickPeriod = async () => {
    if (hasPeriodToday) {
      onOpenDay(todayStr, 'cycle');
      return;
    }
    await saveDailyLog({
      date: todayStr,
      periodStatus: 'start',
      flowIntensity: 'moyenne',
      spotting: todayLog?.spotting ?? false,
      discharge: todayLog?.discharge ?? 'aucune',
      periodLate: false,
      symptoms: todayLog?.symptoms ?? [],
      notes: todayLog?.notes ?? '',
    });
  };

  const handleQuickContraception = async () => {
    if (profile?.contraceptionMethod === 'pilule') {
      await addContraceptionLog({
        method: 'pilule',
        eventType: 'prise',
        date: todayStr,
        time: format(new Date(), 'HH:mm'),
        notes: '',
      });
    } else {
      onOpenDay(todayStr, 'extra');
    }
  };

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Simple Date Header */}
      <motion.div variants={STAGGER_ITEM} className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--cc-primary)] mb-0.5">
            {formatFrenchDateFull(today)}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
            Aujourd&apos;hui
          </h1>
        </div>
      </motion.div>

      {/* Active Alerts / Reminders strip */}
      <AnimatePresence>
        {(periodReminderDue || analysis.isDelayed) && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <Bell className="h-5 w-5 text-[var(--cc-crimson)] shrink-0 mt-0.5" />
              <div className="text-sm">
                {analysis.isDelayed ? (
                  <p>
                    <span className="font-semibold text-[var(--cc-crimson)]">
                      Retard estimé de {analysis.delayDays > 0 ? `${analysis.delayDays} j` : 'règles'}
                    </span>
                    {' · '}
                    <span className="text-[var(--cc-text-muted)]">
                      Touchez pour mettre à jour ou noter un test.
                    </span>
                  </p>
                ) : (
                  <p>
                    <span className="font-semibold">Rappel prochaines règles</span>
                    {' · '}
                    <span className="text-[var(--cc-text-muted)]">
                      Dans {analysis.daysUntilNextPeriod} jour
                      {analysis.daysUntilNextPeriod !== 1 ? 's' : ''}.
                    </span>
                  </p>
                )}
              </div>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onOpenDay(todayStr, analysis.isDelayed ? 'extra' : 'cycle')}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs font-semibold hover:bg-[var(--cc-surface-alt)] transition-colors whitespace-nowrap shrink-0"
            >
              Mettre à jour
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Hero Cycle Card */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm"
      >
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <CycleOrbitalDial
                currentDay={analysis.currentCycleDay}
                cycleLength={analysis.averageCycleLength}
                periodLength={analysis.averagePeriodLength}
              />
              <div>
                <p className="text-xs font-medium text-[var(--cc-text-muted)] mb-1">
                  {analysis.currentPhaseLabel}
                </p>
                <span className="font-display text-3xl sm:text-4xl font-semibold tabular-nums text-[var(--cc-primary)] block">
                  {analysis.currentCycleDay !== null ? `Jour ${analysis.currentCycleDay}` : 'Bienvenue'}
                </span>
                <p className="text-sm font-medium text-[var(--cc-text-muted)] tabular-nums mt-1">
                  {analysis.daysUntilNextPeriod !== null
                    ? analysis.daysUntilNextPeriod > 0
                      ? `Prochaines règles dans ${analysis.daysUntilNextPeriod} jour${analysis.daysUntilNextPeriod > 1 ? 's' : ''}`
                      : analysis.daysUntilNextPeriod === 0
                        ? 'Règles prévues aujourd’hui'
                        : `Retard de ${Math.abs(analysis.daysUntilNextPeriod)} j`
                    : 'Touchez « Règles » ci-dessous pour démarrer'}
                </p>
              </div>
            </div>

            {analysis.pregnancyEstimate.active && analysis.pregnancyEstimate.gestationalWeeks !== null && (
              <div className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] px-4 py-2.5 sm:text-right shrink-0">
                <p className="text-[11px] text-[var(--cc-text-muted)]">Grossesse (indicatif)</p>
                <p className="text-sm font-semibold tabular-nums text-[var(--cc-primary)]">
                  {analysis.pregnancyEstimate.gestationalWeeks} SA + {analysis.pregnancyEstimate.gestationalDaysRemainder} j
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[var(--cc-border)]">
            <div>
              <p className="text-xs text-[var(--cc-text-muted)] mb-0.5">Prochaines règles</p>
              <p className="text-sm font-semibold tabular-nums">
                {analysis.nextPeriodDate ? formatFrenchDate(analysis.nextPeriodDate, 'd MMMM') : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--cc-text-muted)] mb-0.5">Ovulation estimée</p>
              <p className="text-sm font-semibold tabular-nums text-[var(--cc-primary)]">
                {analysis.ovulationDate ? formatFrenchDate(analysis.ovulationDate, 'd MMMM') : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--cc-text-muted)] mb-0.5">Période fertile</p>
              <p className="text-sm font-semibold tabular-nums">
                {analysis.fertileWindow
                  ? `${formatFrenchDate(analysis.fertileWindow.start, 'd MMM')} – ${formatFrenchDate(analysis.fertileWindow.end, 'd MMM')}`
                  : '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="hidden lg:block lg:col-span-4 border-l border-[var(--cc-border)] relative min-h-[180px] bg-[var(--cc-surface-alt)] overflow-hidden">
          {!imgFailed ? (
            <motion.img
              initial={{ scale: 1.07, opacity: 0.85 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.85, ease: EASE_OUT_EXPO }}
              whileHover={{ scale: 1.04 }}
              src="/src/assets/images/cycle_care_wellness_1796130127902.jpg"
              alt="Illustration botanique Prunelle Care"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
              <Sparkles className="h-8 w-8 text-[var(--cc-primary)] mb-2" />
              <p className="text-sm font-medium">PRUNELLE CARE</p>
            </div>
          )}
        </div>
      </motion.section>

      {/* 4 Big 1-Tap Quick Actions */}
      <motion.section variants={STAGGER_ITEM} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={handleQuickPeriod}
          className={`min-h-[72px] rounded-2xl border p-4 flex items-center gap-3.5 text-left transition-colors ${
            hasPeriodToday
              ? 'border-[var(--cc-crimson)] bg-[var(--cc-crimson)] text-white shadow-md shadow-[#C83E59]/20'
              : 'border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md hover:bg-[var(--cc-surface-alt)]'
          }`}
        >
          <span
            className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
              hasPeriodToday ? 'bg-white/20 text-white' : 'bg-rose-100 dark:bg-rose-950/60 text-[var(--cc-crimson)]'
            }`}
          >
            <Droplets className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">Règles</p>
            <p className={`text-xs truncate ${hasPeriodToday ? 'text-white/85' : 'text-[var(--cc-text-muted)]'}`}>
              {hasPeriodToday ? 'En cours · Modifier' : 'Début aujourd’hui'}
            </p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={() => onOpenDay(todayStr, 'symptoms')}
          className="min-h-[72px] rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md hover:bg-[var(--cc-surface-alt)] p-4 flex items-center gap-3.5 text-left transition-colors"
        >
          <span className="h-10 w-10 rounded-xl bg-[var(--cc-surface-alt)] text-[var(--cc-primary)] flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">Symptômes</p>
            <p className="text-xs text-[var(--cc-text-muted)] truncate">
              {todayLog && todayLog.symptoms.length > 0
                ? `${todayLog.symptoms.length} noté(s)`
                : 'Noter mon ressenti'}
            </p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={() => onOpenDay(todayStr, 'intimacy')}
          className="min-h-[72px] rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md hover:bg-[var(--cc-surface-alt)] p-4 flex items-center gap-3.5 text-left transition-colors"
        >
          <span className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-[var(--cc-crimson)] flex items-center justify-center shrink-0">
            <Heart className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">Rapport</p>
            <p className="text-xs text-[var(--cc-text-muted)] truncate">Ajouter aujourd&apos;hui</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={handleQuickContraception}
          className="min-h-[72px] rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md hover:bg-[var(--cc-surface-alt)] p-4 flex items-center gap-3.5 text-left transition-colors"
        >
          <span className="h-10 w-10 rounded-xl bg-[var(--cc-surface-alt)] text-[var(--cc-primary)] flex items-center justify-center shrink-0">
            <Pill className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">
              {profile.contraceptionMethod === 'pilule' ? 'Pilule' : 'Contraception'}
            </p>
            <p className="text-xs text-[var(--cc-text-muted)] truncate">
              {profile.contraceptionMethod === 'pilule'
                ? todayContraLogs.length > 0
                  ? 'Prise enregistrée'
                  : '+ Marquer prise'
                : 'Noter / Test'}
            </p>
          </div>
        </motion.button>
      </motion.section>

      {/* Simple 7-Day Week Strip */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5"
      >
        <div className="flex items-center justify-between gap-4 mb-3.5">
          <h2 className="font-display text-lg font-semibold">Cette semaine</h2>
          <button
            type="button"
            onClick={() => onNavigate('calendrier')}
            className="min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold text-[var(--cc-primary)] hover:bg-[var(--cc-surface-alt)] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Tout le calendrier
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {weekDays.map(({ date, dateStr, log, pred, hasIntimacy }) => {
            const isToday = dateStr === todayStr;
            const hasPeriod = log && (log.periodStatus !== 'none' || log.flowIntensity !== 'none');
            const isFertile = pred.isPredictedFertile;
            const isOv = pred.isPredictedOvulation;

            let tileStyle = 'border-[var(--cc-border)] bg-[var(--cc-bg)] text-[var(--cc-text)]';
            if (hasPeriod) {
              tileStyle = 'border-[var(--cc-crimson)] bg-rose-50 dark:bg-rose-950/50 text-[var(--cc-crimson)]';
            } else if (pred.isPredictedPeriod) {
              tileStyle = 'border-dashed border-[var(--cc-crimson)] bg-[var(--cc-bg)]';
            } else if (isOv) {
              tileStyle = 'border-[var(--cc-primary)] bg-[var(--cc-primary)] text-white';
            } else if (isFertile) {
              tileStyle = 'border-[var(--cc-primary)]/40 bg-[var(--cc-surface-alt)]';
            }

            return (
              <motion.button
                key={dateStr}
                type="button"
                whileHover={{ y: -2, scale: 1.03 }}
                whileTap={{ scale: 0.94 }}
                transition={SPRING_SNAPPY}
                onClick={() => onOpenDay(dateStr, 'cycle')}
                className={`min-h-[68px] rounded-xl border p-1.5 flex flex-col items-center justify-between transition-colors ${tileStyle} ${
                  isToday ? 'ring-2 ring-[var(--cc-primary)] ring-offset-1 ring-offset-[var(--cc-surface)]' : ''
                }`}
              >
                <span className="text-[10px] opacity-75 capitalize">
                  {format(date, 'EEE', { locale: fr }).slice(0, 3)}
                </span>
                <span className="text-sm font-mono-num font-semibold">{format(date, 'd')}</span>
                <span className="flex items-center gap-0.5 h-2">
                  {hasPeriod && <span className="h-1.5 w-1.5 rounded-full bg-[var(--cc-crimson)]" />}
                  {hasIntimacy && (
                    <Heart
                      className={`h-2.5 w-2.5 ${isOv ? 'text-white' : 'text-[var(--cc-primary)]'}`}
                    />
                  )}
                </span>
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* Clean 3-Card Summary */}
      <motion.section variants={STAGGER_ITEM} className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5 flex flex-col justify-between"
        >
          <div>
            <p className="text-xs text-[var(--cc-text-muted)] mb-1.5">Dernières règles</p>
            <p className="text-base font-semibold tabular-nums">
              {analysis.lastPeriodStart
                ? formatFrenchDate(analysis.lastPeriodStart, 'd MMMM yyyy')
                : 'Aucune enregistrée'}
            </p>
            <p className="text-xs text-[var(--cc-text-muted)] mt-1 tabular-nums">
              Cycle moyen : {analysis.averageCycleLength} j · Règles : {analysis.averagePeriodLength} j
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('suivi', 'stats')}
            className="mt-4 text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1 hover:underline"
          >
            Voir mes statistiques
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        <motion.div
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5 flex flex-col justify-between"
        >
          <div>
            <p className="text-xs text-[var(--cc-text-muted)] mb-1.5">Dernier rapport</p>
            {latestIntimacy ? (
              <>
                <p className="text-base font-semibold tabular-nums">
                  {formatFrenchDate(latestIntimacy.date, 'd MMMM')}
                </p>
                <p className="text-xs text-[var(--cc-text-muted)] mt-1">
                  {latestIntimacy.protected ? 'Protégé' : 'Non protégé'} ·{' '}
                  {EJACULATION_LABELS[latestIntimacy.ejaculation]}
                </p>
              </>
            ) : (
              <p className="text-sm text-[var(--cc-text-muted)]">Aucun rapport noté</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('suivi', 'rapports')}
            className="mt-4 text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1 hover:underline"
          >
            Historique des rapports
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        <motion.div
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5 flex flex-col justify-between"
        >
          <div>
            <p className="text-xs text-[var(--cc-text-muted)] mb-1.5">Symptômes & contraception</p>
            {topRecentSymptoms.length > 0 ? (
              <p className="text-sm font-medium leading-relaxed">
                {topRecentSymptoms
                  .map(([id]) => SYMPTOMS_CATALOG.find((s) => s.id === id)?.label ?? id)
                  .join(' · ')}
              </p>
            ) : (
              <p className="text-sm font-medium">
                {todayLog?.flowIntensity && todayLog.flowIntensity !== 'none'
                  ? `Flux : ${FLOW_LABELS[todayLog.flowIntensity]}`
                  : CONTRACEPTION_METHOD_LABELS[profile.contraceptionMethod]}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('suivi', 'symptomes')}
            className="mt-4 text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1 hover:underline"
          >
            Ouvrir le journal
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      </motion.section>

      {/* Quiet non-diagnostic footer */}
      <motion.footer
        variants={STAGGER_ITEM}
        className="pt-2 border-t border-[var(--cc-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--cc-text-muted)]"
      >
        <p className="flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          Estimations indicatives uniquement, sans valeur de diagnostic médical.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('calendrier')}
          className="inline-flex items-center gap-1.5 text-[var(--cc-primary)] font-medium hover:underline whitespace-nowrap shrink-0"
        >
          <CalendarIcon className="h-3.5 w-3.5" />
          Ouvrir le calendrier
        </button>
      </motion.footer>
    </motion.div>
  );
}

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { addDays, format, parseISO, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  AlertCircle,
  Bell,
  Calendar as CalendarIcon,
  ChevronRight,
  Droplets,
  Heart,
  Pill,
  Plus,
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
  onNavigate: (tab: string) => void;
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

  // Quick 14-day calendar strip centered around today (-7 to +6)
  const quickDays = Array.from({ length: 14 }, (_, idx) => {
    const d = addDays(subDays(today, 7), idx);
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
    .slice(0, 5);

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

  const handleQuickPeriodStartToday = async () => {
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

  const handleQuickPillToday = async () => {
    const nowTime = format(new Date(), 'HH:mm');
    await addContraceptionLog({
      method: 'pilule',
      eventType: 'prise',
      date: todayStr,
      time: nowTime,
      notes: '',
    });
  };

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* Header row with today's date */}
      <motion.div
        variants={STAGGER_ITEM}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div>
          <p className="text-xs font-medium text-[var(--cc-primary)] mb-1">
            {formatFrenchDateFull(today)}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
            Tableau de bord
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(!todayLog || todayLog.periodStatus === 'none') && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleQuickPeriodStartToday}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--cc-crimson)] text-[var(--cc-crimson)] text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Droplets className="h-4 w-4" />
              Début des règles aujourd&apos;hui
            </motion.button>
          )}
          <motion.button
            type="button"
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onOpenDay(todayStr, 'cycle')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center gap-1.5 shadow-md shadow-[#7C4D8B]/15 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Saisir ma journée
          </motion.button>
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
            className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <Bell className="h-5 w-5 text-[var(--cc-crimson)] shrink-0 mt-0.5" />
              <div className="text-sm">
                {analysis.isDelayed ? (
                  <p>
                    <span className="font-semibold text-[var(--cc-crimson)]">
                      Retard estimé de {analysis.delayDays > 0 ? `${analysis.delayDays} jour${analysis.delayDays > 1 ? 's' : ''}` : 'règles signalé'}
                    </span>
                    {' · '}
                    <span className="text-[var(--cc-text-muted)]">
                      Vous pouvez enregistrer un test de grossesse ou ajuster vos règles sur le calendrier.
                    </span>
                  </p>
                ) : (
                  <p>
                    <span className="font-semibold">Rappel prochaines règles</span>
                    {' · '}
                    <span className="text-[var(--cc-text-muted)]">
                      Vos règles sont estimées dans {analysis.daysUntilNextPeriod} jour
                      {analysis.daysUntilNextPeriod !== 1 ? 's' : ''}.
                    </span>
                  </p>
                )}
              </div>
            </div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onOpenDay(todayStr, analysis.isDelayed ? 'extra' : 'cycle')}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs font-semibold hover:bg-[var(--cc-surface-alt)] transition-colors whitespace-nowrap shrink-0"
            >
              Mettre à jour
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Hero Cycle Card (Focal Anchor) */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm"
      >
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <CycleOrbitalDial
                currentDay={analysis.currentCycleDay}
                cycleLength={analysis.averageCycleLength}
                periodLength={analysis.averagePeriodLength}
              />
              <div>
                <p className="text-xs font-medium text-[var(--cc-text-muted)] mb-1">
                  État du cycle · {analysis.currentPhaseLabel}
                </p>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-display text-3xl sm:text-4xl font-semibold tabular-nums text-[var(--cc-primary)]">
                    {analysis.currentCycleDay !== null ? `Jour ${analysis.currentCycleDay}` : 'Nouveau suivi'}
                  </span>
                </div>
                {analysis.daysUntilNextPeriod !== null && (
                  <p className="text-sm font-medium text-[var(--cc-text-muted)] tabular-nums mt-1">
                    {analysis.daysUntilNextPeriod > 0
                      ? `Prochaines règles dans ${analysis.daysUntilNextPeriod} j`
                      : analysis.daysUntilNextPeriod === 0
                        ? 'Règles prévues aujourd’hui'
                        : `Retard de ${Math.abs(analysis.daysUntilNextPeriod)} j`}
                  </p>
                )}
              </div>
            </div>

            {analysis.pregnancyEstimate.active && analysis.pregnancyEstimate.gestationalWeeks !== null && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] px-4 py-2.5 sm:text-right shrink-0"
              >
                <p className="text-[11px] text-[var(--cc-text-muted)]">Estimation indicative</p>
                <p className="text-sm font-semibold tabular-nums text-[var(--cc-primary)]">
                  {analysis.pregnancyEstimate.gestationalWeeks} SA + {analysis.pregnancyEstimate.gestationalDaysRemainder} j
                </p>
              </motion.div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 pt-5 border-t border-[var(--cc-border)]">
            <div>
              <p className="text-xs text-[var(--cc-text-muted)] mb-1">Prochaines règles estimées</p>
              <p className="text-base font-semibold tabular-nums">
                {analysis.nextPeriodDate ? formatFrenchDate(analysis.nextPeriodDate, 'd MMM yyyy') : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--cc-text-muted)] mb-1">Ovulation estimée</p>
              <p className="text-base font-semibold tabular-nums text-[var(--cc-primary)]">
                {analysis.ovulationDate ? formatFrenchDate(analysis.ovulationDate, 'd MMM yyyy') : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--cc-text-muted)] mb-1">Période fertile estimée</p>
              <p className="text-sm font-semibold tabular-nums">
                {analysis.fertileWindow
                  ? `${formatFrenchDate(analysis.fertileWindow.start, 'd MMM')} – ${formatFrenchDate(analysis.fertileWindow.end, 'd MMM')}`
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--cc-text-muted)] mb-1">Dernières règles</p>
              <p className="text-sm font-semibold tabular-nums">
                {analysis.lastPeriodStart
                  ? `${formatFrenchDate(analysis.lastPeriodStart, 'd MMM')}${
                      analysis.lastPeriodEnd && analysis.lastPeriodEnd !== analysis.lastPeriodStart
                        ? ` – ${formatFrenchDate(analysis.lastPeriodEnd, 'd MMM')}`
                        : ''
                    }`
                  : 'Aucune enregistrée'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[var(--cc-border)] relative min-h-[180px] bg-[var(--cc-surface-alt)] overflow-hidden">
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

      {/* Quick Interactive Calendar Strip */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Calendrier rapide</h2>
            <p className="text-xs text-[var(--cc-text-muted)]">
              Touchez un jour pour consulter ou modifier vos événements
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendrier')}
            className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--cc-primary)] hover:bg-[var(--cc-surface-alt)] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Calendrier complet
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
          {quickDays.map(({ date, dateStr, log, pred, hasIntimacy }) => {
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
                whileHover={{ y: -3, scale: 1.04 }}
                whileTap={{ scale: 0.94 }}
                transition={SPRING_SNAPPY}
                onClick={() => onOpenDay(dateStr, 'cycle')}
                className={`min-h-[64px] rounded-xl border p-1.5 flex flex-col items-center justify-between transition-colors ${tileStyle} ${
                  isToday ? 'ring-2 ring-[var(--cc-primary)] ring-offset-1 ring-offset-[var(--cc-surface)]' : ''
                }`}
              >
                <span className="text-[10px] opacity-75">
                  {format(date, 'EEE', { locale: fr }).slice(0, 3)}
                </span>
                <span className="text-sm font-mono-num font-semibold">{format(date, 'd')}</span>
                <span className="flex items-center gap-0.5 h-2">
                  {hasPeriod && <span className="h-1.5 w-1.5 rounded-full bg-[var(--cc-crimson)]" />}
                  {log?.spotting && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}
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

      {/* Summary & Stat Cards Grid */}
      <motion.section
        variants={STAGGER_ITEM}
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5"
      >
        {/* Cycle Averages Card */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <p className="text-xs text-[var(--cc-text-muted)] mb-2">Moyennes du cycle</p>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-2xl font-display font-semibold tabular-nums">
                {analysis.averageCycleLength} jours
              </span>
              <span className="text-xs text-[var(--cc-text-muted)]">cycle</span>
            </div>
            <p className="text-xs text-[var(--cc-text-muted)] tabular-nums">
              Règles moyennes : {analysis.averagePeriodLength} j · {analysis.cycles.length} cycle
              {analysis.cycles.length > 1 ? 's' : ''} suivi{analysis.cycles.length > 1 ? 's' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('statistiques')}
            className="mt-4 text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1 hover:underline"
          >
            Voir les graphiques
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        {/* Last Intimacy Card */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs text-[var(--cc-text-muted)]">Dernier rapport sexuel</p>
              <Heart className="h-4 w-4 text-[var(--cc-primary)]" />
            </div>
            {latestIntimacy ? (
              <>
                <p className="text-base font-semibold tabular-nums mb-1">
                  {formatFrenchDate(latestIntimacy.date, 'd MMMM yyyy')}
                </p>
                <p className="text-xs text-[var(--cc-text-muted)]">
                  {latestIntimacy.protected ? 'Protégé' : 'Non protégé'} · Éjaculation :{' '}
                  {EJACULATION_LABELS[latestIntimacy.ejaculation]}
                </p>
                {latestIntimacy.emergencyContraception && (
                  <p className="text-xs text-[var(--cc-crimson)] mt-1 font-medium">
                    Contraception d&apos;urgence enregistrée
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-[var(--cc-text-muted)]">Aucun rapport enregistré</p>
            )}
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpenDay(todayStr, 'intimacy')}
              className="text-xs font-semibold text-[var(--cc-primary)] hover:underline"
            >
              + Ajouter aujourd&apos;hui
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rapports')}
              className="text-xs text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]"
            >
              Historique
            </button>
          </div>
        </motion.div>

        {/* Recent Symptoms Card */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs text-[var(--cc-text-muted)]">Symptômes récents (7 j)</p>
              <Sparkles className="h-4 w-4 text-[var(--cc-primary)]" />
            </div>
            {topRecentSymptoms.length > 0 ? (
              <ul className="space-y-1 text-xs">
                {topRecentSymptoms.map(([symId, count]) => {
                  const found = SYMPTOMS_CATALOG.find((s) => s.id === symId);
                  return (
                    <li key={symId} className="flex items-center justify-between">
                      <span>{found?.label ?? symId}</span>
                      <span className="font-mono-num text-[var(--cc-text-muted)]">{count}×</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-[var(--cc-text-muted)]">
                {todayLog?.flowIntensity && todayLog.flowIntensity !== 'none'
                  ? `Flux du jour : ${FLOW_LABELS[todayLog.flowIntensity]}`
                  : 'Aucun symptôme saisi récemment'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenDay(todayStr, 'symptoms')}
            className="mt-4 text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1 hover:underline"
          >
            Noter mes symptômes
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        {/* Contraception Card */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs text-[var(--cc-text-muted)]">Contraception</p>
              <Pill className="h-4 w-4 text-[var(--cc-primary)]" />
            </div>
            <p className="text-sm font-semibold mb-1">
              {profile
                ? CONTRACEPTION_METHOD_LABELS[profile.contraceptionMethod]
                : 'Non configurée'}
            </p>
            <p className="text-xs text-[var(--cc-text-muted)]">
              {todayContraLogs.length > 0
                ? `${todayContraLogs.length} événement${todayContraLogs.length > 1 ? 's' : ''} enregistré${todayContraLogs.length > 1 ? 's' : ''} aujourd'hui`
                : 'Aucune prise enregistrée ce jour'}
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            {profile?.contraceptionMethod === 'pilule' ? (
              <button
                type="button"
                onClick={handleQuickPillToday}
                className="text-xs font-semibold text-[var(--cc-primary)] hover:underline"
              >
                + Pilule prise
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('contraception')}
                className="text-xs font-semibold text-[var(--cc-primary)] hover:underline"
              >
                Gérer le suivi
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('contraception')}
              className="text-xs text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]"
            >
              Journal
            </button>
          </div>
        </motion.div>
      </motion.section>

      {/* Non-diagnostic clinical disclaimer */}
      <motion.footer
        variants={STAGGER_ITEM}
        className="pt-2 border-t border-[var(--cc-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--cc-text-muted)]"
      >
        <p className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Les estimations d&apos;ovulation, de fenêtre fertile et de grossesse sont indicatives et ne constituent pas un diagnostic médical.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('calendrier')}
          className="inline-flex items-center gap-1.5 text-[var(--cc-primary)] font-medium hover:underline whitespace-nowrap shrink-0"
        >
          <CalendarIcon className="h-3.5 w-3.5" />
          Ouvrir le calendrier interactif
        </button>
      </motion.footer>
    </motion.div>
  );
}

import React, { useState } from 'react';
import { addDays, format, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Droplets,
  Heart,
  Pill,
  Sparkles,
} from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { CycleOrbitalDial } from './MotionPrimitives';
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
import nayaCartoonAvatar from '../assets/images/naya_cartoon_avatar_1796662957880.jpg';

interface DashboardViewProps {
  onOpenDay: (dateStr: string, tab?: 'cycle' | 'symptoms' | 'intimacy' | 'extra') => void;
  onNavigate: (
    tab:
      | 'calendrier'
      | 'rapports'
      | 'symptomes'
      | 'contraception'
      | 'grossesse'
      | 'statistiques'
      | 'parametres'
      | 'naya'
  ) => void;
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

  // 7-day strip centered on today (-3 to +3)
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

  const cycleSubtitle =
    analysis.daysUntilNextPeriod !== null
      ? analysis.daysUntilNextPeriod > 0
        ? `Prochaines règles estimées dans ${analysis.daysUntilNextPeriod} jour${analysis.daysUntilNextPeriod > 1 ? 's' : ''}.`
        : analysis.daysUntilNextPeriod === 0
          ? 'Règles prévues aujourd’hui.'
          : `Retard estimé de ${Math.abs(analysis.daysUntilNextPeriod)} jour${Math.abs(analysis.daysUntilNextPeriod) > 1 ? 's' : ''}.`
      : 'Notez votre premier jour de règles pour lancer les estimations.';

  return (
    <div className="max-w-4xl mx-auto space-y-10">
      {/* Editorial Masthead */}
      <header className="pb-6 border-b border-[var(--cc-border)] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-[var(--cc-text-muted)] capitalize">
            {formatFrenchDateFull(today)}
          </p>
          <h1 className="font-display text-3xl sm:text-[2.6rem] font-medium tracking-tight leading-none text-[var(--cc-text)]">
            Aujourd&apos;hui
          </h1>
        </div>

        {/* Quiet, integrated access to Naya right inside the header flow */}
        <button
          type="button"
          onClick={() => onNavigate('naya')}
          className="group self-start sm:self-auto inline-flex items-center gap-2.5 text-left py-1.5 pr-2 pl-1.5 rounded-full hover:bg-[var(--cc-surface-alt)] transition-colors"
        >
          <img
            src={nayaCartoonAvatar}
            alt="Naya"
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-full object-cover object-[50%_20%] border border-[var(--cc-border)] shrink-0"
          />
          <span className="text-xs font-medium text-[var(--cc-text)]">
            Écrire à Naya
          </span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--cc-text-muted)] group-hover:text-[var(--cc-primary)] transition-colors" />
        </button>
      </header>

      {/* Discreet Inline Reminder / Delay Note */}
      {(periodReminderDue || analysis.isDelayed) && (
        <div className="border-l-2 border-[var(--cc-crimson)] pl-4 py-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm">
            <Bell className="h-4 w-4 text-[var(--cc-crimson)] shrink-0 mt-0.5" />
            {analysis.isDelayed ? (
              <p className="text-[var(--cc-text)]">
                <span className="font-medium text-[var(--cc-crimson)]">
                  Retard estimé{analysis.delayDays > 0 ? ` de ${analysis.delayDays} j` : ''}
                </span>
                {' · '}
                <span className="text-[var(--cc-text-muted)]">
                  Mettez à jour votre journal ou notez un test si besoin.
                </span>
              </p>
            ) : (
              <p className="text-[var(--cc-text)]">
                <span className="font-medium">Prochaines règles proches</span>
                {' · '}
                <span className="text-[var(--cc-text-muted)]">
                  Dans {analysis.daysUntilNextPeriod} jour
                  {analysis.daysUntilNextPeriod !== 1 ? 's' : ''}.
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenDay(todayStr, analysis.isDelayed ? 'extra' : 'cycle')}
            className="self-start sm:self-auto text-xs font-semibold text-[var(--cc-primary)] hover:underline whitespace-nowrap shrink-0"
          >
            Mettre à jour
          </button>
        </div>
      )}

      {/* Main Editorial Cycle Overview */}
      <section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 space-y-7">
          {/* Dial + Calm Headline */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            <CycleOrbitalDial
              currentDay={analysis.currentCycleDay}
              cycleLength={analysis.averageCycleLength}
              periodLength={analysis.averagePeriodLength}
            />
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-medium text-[var(--cc-primary)]">
                {analysis.currentPhaseLabel}
                {analysis.pregnancyEstimate.active &&
                  analysis.pregnancyEstimate.gestationalWeeks !== null && (
                    <span className="text-[var(--cc-text-muted)]">
                      {' '}
                      · {analysis.pregnancyEstimate.gestationalWeeks} SA +{' '}
                      {analysis.pregnancyEstimate.gestationalDaysRemainder} j
                    </span>
                  )}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight tabular-nums text-[var(--cc-text)]">
                {analysis.currentCycleDay !== null ? `Jour ${analysis.currentCycleDay}` : 'Bienvenue'}
              </h2>
              <p className="text-sm text-[var(--cc-text-muted)] leading-relaxed max-w-md">
                {cycleSubtitle}
              </p>
            </div>
          </div>

          {/* Quiet Inline Key Dates */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[var(--cc-border)]">
            <div>
              <dt className="text-xs text-[var(--cc-text-muted)]">Prochaines règles</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--cc-text)]">
                {analysis.nextPeriodDate ? formatFrenchDate(analysis.nextPeriodDate, 'd MMMM') : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--cc-text-muted)]">Ovulation estimée</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--cc-primary)]">
                {analysis.ovulationDate ? formatFrenchDate(analysis.ovulationDate, 'd MMMM') : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--cc-text-muted)]">Période fertile</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--cc-text)]">
                {analysis.fertileWindow
                  ? `${formatFrenchDate(analysis.fertileWindow.start, 'd MMM')} – ${formatFrenchDate(analysis.fertileWindow.end, 'd MMM')}`
                  : '—'}
              </dd>
            </div>
          </dl>

          {/* Understated Single-Line Quick Actions */}
          <div className="pt-5 border-t border-[var(--cc-border)] space-y-2.5">
            <p className="text-xs text-[var(--cc-text-muted)]">Noter aujourd&apos;hui</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleQuickPeriod}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                  hasPeriodToday
                    ? 'border-[var(--cc-primary)] bg-[var(--cc-primary)] text-white'
                    : 'border-[var(--cc-border)] bg-[var(--cc-bg)] text-[var(--cc-text)] hover:border-[var(--cc-primary)]'
                }`}
              >
                <Droplets className="h-3.5 w-3.5 shrink-0" />
                <span>{hasPeriodToday ? 'Règles en cours' : 'Règles'}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenDay(todayStr, 'symptoms')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:border-[var(--cc-primary)] text-xs font-medium text-[var(--cc-text)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--cc-primary)] shrink-0" />
                <span>
                  Symptômes
                  {todayLog && todayLog.symptoms.length > 0 ? ` (${todayLog.symptoms.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenDay(todayStr, 'intimacy')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:border-[var(--cc-primary)] text-xs font-medium text-[var(--cc-text)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Heart className="h-3.5 w-3.5 text-[var(--cc-primary)] shrink-0" />
                <span>Rapport</span>
              </button>

              <button
                type="button"
                onClick={handleQuickContraception}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:border-[var(--cc-primary)] text-xs font-medium text-[var(--cc-text)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Pill className="h-3.5 w-3.5 text-[var(--cc-primary)] shrink-0" />
                <span>
                  {profile.contraceptionMethod === 'pilule'
                    ? todayContraLogs.length > 0
                      ? 'Pilule prise'
                      : 'Marquer pilule'
                    : 'Contraception'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Quiet Editorial Illustration Frame (Desktop) */}
        <div className="hidden lg:block lg:col-span-4">
          <div className="aspect-[3/4] w-full rounded-xl overflow-hidden border border-[var(--cc-border)] bg-[var(--cc-surface-alt)]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/cycle_care_wellness_1796130127902.jpg"
                alt="Illustration botanique Prunelle Care"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="font-display text-3xl font-medium text-[var(--cc-primary)]/45">
                  P
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Open 7-Day Week Strip (no heavy nested container) */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-medium text-[var(--cc-text)]">
            Cette semaine
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('calendrier')}
            className="text-xs font-medium text-[var(--cc-primary)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Calendrier complet</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {weekDays.map(({ date, dateStr, log, pred, hasIntimacy }) => {
            const isToday = dateStr === todayStr;
            const hasPeriod = log && (log.periodStatus !== 'none' || log.flowIntensity !== 'none');
            const isFertile = pred.isPredictedFertile;
            const isOv = pred.isPredictedOvulation;

            let tileStyle =
              'border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text)] hover:border-[var(--cc-primary)]/60';
            if (hasPeriod) {
              tileStyle =
                'border-[var(--cc-crimson)]/60 bg-[var(--cc-crimson)]/10 text-[var(--cc-crimson)]';
            } else if (pred.isPredictedPeriod) {
              tileStyle = 'border-dashed border-[var(--cc-crimson)]/60 bg-[var(--cc-surface)]';
            } else if (isOv) {
              tileStyle = 'border-[var(--cc-primary)] bg-[var(--cc-primary)] text-white';
            } else if (isFertile) {
              tileStyle = 'border-[var(--cc-primary)]/30 bg-[var(--cc-surface-alt)]';
            }

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => onOpenDay(dateStr, 'cycle')}
                className={`min-h-[68px] rounded-xl border py-2 px-1 flex flex-col items-center justify-between transition-colors ${tileStyle} ${
                  isToday
                    ? 'ring-1 ring-[var(--cc-primary)] ring-offset-2 ring-offset-[var(--cc-bg)]'
                    : ''
                }`}
              >
                <span className="text-[11px] opacity-75 capitalize">
                  {format(date, 'EEE', { locale: fr }).slice(0, 3)}
                </span>
                <span className="text-sm font-semibold tabular-nums">{format(date, 'd')}</span>
                <span className="flex items-center gap-1 h-2">
                  {hasPeriod && <span className="h-1.5 w-1.5 rounded-full bg-[var(--cc-crimson)]" />}
                  {hasIntimacy && (
                    <Heart
                      className={`h-2.5 w-2.5 ${isOv ? 'text-white' : 'text-[var(--cc-primary)]'}`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Calm Hairline Editorial Ledger (Replaces 3-Box Template + Isolated Promo Banner) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-medium text-[var(--cc-text)]">
            Vos repères
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('parametres')}
            className="text-xs font-medium text-[var(--cc-text-muted)] hover:text-[var(--cc-primary)] transition-colors whitespace-nowrap"
          >
            Rappels &amp; réglages
          </button>
        </div>

        <div className="border-t border-[var(--cc-border)] divide-y divide-[var(--cc-border)]">
          {/* Row 1: Cycle & Stats */}
          <button
            type="button"
            onClick={() => onNavigate('statistiques')}
            className="w-full py-4 flex items-center justify-between gap-4 text-left group hover:bg-[var(--cc-surface)]/70 px-2 -mx-2 rounded-lg transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs text-[var(--cc-text-muted)]">Dernières règles</p>
              <p className="mt-0.5 text-sm sm:text-base font-medium text-[var(--cc-text)] tabular-nums">
                {analysis.lastPeriodStart
                  ? formatFrenchDate(analysis.lastPeriodStart, 'd MMMM yyyy')
                  : 'Aucune enregistrée'}
                <span className="text-xs font-normal text-[var(--cc-text-muted)]">
                  {' '}
                  · Cycle moyen {analysis.averageCycleLength} j · Règles {analysis.averagePeriodLength} j
                </span>
              </p>
            </div>
            <span className="text-xs font-medium text-[var(--cc-primary)] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              Statistiques
              <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Row 2: Intimacy */}
          <button
            type="button"
            onClick={() => onNavigate('rapports')}
            className="w-full py-4 flex items-center justify-between gap-4 text-left group hover:bg-[var(--cc-surface)]/70 px-2 -mx-2 rounded-lg transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs text-[var(--cc-text-muted)]">Dernier rapport</p>
              <p className="mt-0.5 text-sm sm:text-base font-medium text-[var(--cc-text)] tabular-nums">
                {latestIntimacy ? (
                  <>
                    {formatFrenchDate(latestIntimacy.date, 'd MMMM')}
                    <span className="text-xs font-normal text-[var(--cc-text-muted)]">
                      {' '}
                      · {latestIntimacy.protected ? 'Protégé' : 'Non protégé'} ·{' '}
                      {EJACULATION_LABELS[latestIntimacy.ejaculation]}
                    </span>
                  </>
                ) : (
                  <span className="text-[var(--cc-text-muted)] font-normal">Aucun rapport noté</span>
                )}
              </p>
            </div>
            <span className="text-xs font-medium text-[var(--cc-primary)] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              Historique
              <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Row 3: Symptoms & Contraception */}
          <button
            type="button"
            onClick={() => onNavigate('symptomes')}
            className="w-full py-4 flex items-center justify-between gap-4 text-left group hover:bg-[var(--cc-surface)]/70 px-2 -mx-2 rounded-lg transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs text-[var(--cc-text-muted)]">Symptômes &amp; contraception</p>
              <p className="mt-0.5 text-sm sm:text-base font-medium text-[var(--cc-text)] truncate">
                {topRecentSymptoms.length > 0
                  ? topRecentSymptoms
                      .map(([id]) => SYMPTOMS_CATALOG.find((s) => s.id === id)?.label ?? id)
                      .join(' · ')
                  : todayLog?.flowIntensity && todayLog.flowIntensity !== 'none'
                    ? `Flux : ${FLOW_LABELS[todayLog.flowIntensity]}`
                    : CONTRACEPTION_METHOD_LABELS[profile.contraceptionMethod]}
              </p>
            </div>
            <span className="text-xs font-medium text-[var(--cc-primary)] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              Journal
              <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Row 4: Naya woven naturally into the same editorial ledger */}
          <button
            type="button"
            onClick={() => onNavigate('naya')}
            className="w-full py-4 flex items-center justify-between gap-4 text-left group hover:bg-[var(--cc-surface)]/70 px-2 -mx-2 rounded-lg transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={nayaCartoonAvatar}
                alt="Naya"
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover object-[50%_20%] border border-[var(--cc-border)] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs text-[var(--cc-text-muted)]">Espace d&apos;écoute · Naya</p>
                <p className="mt-0.5 text-sm sm:text-base font-medium text-[var(--cc-text)] truncate">
                  Relations, sentiments ou confidences, à l&apos;écrit ou en vocal
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-[var(--cc-primary)] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              Ouvrir
              <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        </div>
      </section>

      {/* Quiet Non-Diagnostic Footer */}
      <footer className="pt-4 border-t border-[var(--cc-border)] flex items-center gap-2 text-xs text-[var(--cc-text-muted)]">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        <p>Estimations indicatives uniquement, sans valeur de diagnostic médical.</p>
      </footer>
    </div>
  );
}

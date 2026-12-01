import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  Edit3,
  Heart,
  Sparkles,
  TestTube,
} from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './MotionPrimitives';
import { formatFrenchDate, getDayPredictionStatus, toDateStr } from '../lib/cycleEngine';
import {
  DISCHARGE_LABELS,
  FLOW_LABELS,
  PERIOD_STATUS_LABELS,
  PREGNANCY_RESULT_LABELS,
  SYMPTOMS_CATALOG,
  parseSymptomsList,
} from '../types/cycleCare';

interface CalendarViewProps {
  onOpenDay: (dateStr: string, tab?: 'cycle' | 'symptoms' | 'intimacy' | 'extra') => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export function CalendarView({ onOpenDay }: CalendarViewProps) {
  const { dailyLogs, intimacyLogs, pregnancyTests, contraceptionLogs, analysis } = useCycleCare();
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [monthDirection, setMonthDirection] = useState<number>(1);
  const [selectedDate, setSelectedDate] = useState<string>(() => analysis.todayStr);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const monthKey = format(currentMonth, 'yyyy-MM');

  const monthTitle = useMemo(() => {
    const raw = format(currentMonth, 'MMMM yyyy', { locale: fr });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [currentMonth]);

  const selectedDaily = dailyLogs.find((d) => d.date === selectedDate);
  const selectedIntimacy = intimacyLogs.filter((i) => i.date === selectedDate);
  const selectedTests = pregnancyTests.filter((t) => t.date === selectedDate);
  const selectedContra = contraceptionLogs.filter((c) => c.date === selectedDate);
  const selectedPred = getDayPredictionStatus(selectedDate, analysis, selectedDaily);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Calendrier menstruel
          </h1>
          <p className="text-sm text-[var(--cc-text-muted)]">
            Sélectionnez une journée pour marquer vos règles, pertes, symptômes, rapports ou tests.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => {
              setMonthDirection(-1);
              setCurrentMonth((m) => subMonths(m, 1));
            }}
            aria-label="Mois précédent"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] hover:bg-[var(--cc-surface-alt)] transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              const now = new Date();
              setMonthDirection(now >= currentMonth ? 1 : -1);
              setCurrentMonth(now);
              setSelectedDate(toDateStr(now));
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs font-semibold hover:bg-[var(--cc-surface-alt)] transition-colors whitespace-nowrap shrink-0"
          >
            Aujourd&apos;hui
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => {
              setMonthDirection(1);
              setCurrentMonth((m) => addMonths(m, 1));
            }}
            aria-label="Mois suivant"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] hover:bg-[var(--cc-surface-alt)] transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </motion.button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Calendar Grid */}
        <div className="lg:col-span-8 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 sm:p-6 overflow-hidden">
          <div className="flex items-center justify-between mb-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.h2
                key={monthKey}
                initial={{ opacity: 0, x: monthDirection * 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: monthDirection * -18 }}
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                className="font-display text-xl font-semibold"
              >
                {monthTitle}
              </motion.h2>
            </AnimatePresence>
            <span className="text-xs text-[var(--cc-text-muted)] tabular-nums">
              Cycle moyen : {analysis.averageCycleLength} j
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-xs font-medium text-[var(--cc-text-muted)] py-1"
              >
                {day}
              </div>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={monthKey}
              initial={{ opacity: 0, x: monthDirection * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: monthDirection * -24 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className="grid grid-cols-7 gap-1.5"
            >
              {calendarDays.map((dayObj) => {
              const dateStr = toDateStr(dayObj);
              const inMonth = isSameMonth(dayObj, currentMonth);
              const isToday = dateStr === analysis.todayStr;
              const isSelected = dateStr === selectedDate;

              const log = dailyLogs.find((d) => d.date === dateStr);
              const dayInt = intimacyLogs.filter((i) => i.date === dateStr);
              const dayTests = pregnancyTests.filter((t) => t.date === dateStr);
              const pred = getDayPredictionStatus(dateStr, analysis, log);

              const hasPeriod = log && (log.periodStatus !== 'none' || log.flowIntensity !== 'none');
              const flow = log?.flowIntensity ?? 'none';

              let bgClass = 'bg-[var(--cc-bg)] border-[var(--cc-border)]';
              if (hasPeriod) {
                if (flow === 'abondante') {
                  bgClass = 'bg-[#C83E59] text-white border-[#C83E59]';
                } else if (flow === 'moyenne') {
                  bgClass = 'bg-rose-500/85 text-white border-rose-500';
                } else {
                  bgClass = 'bg-rose-200 dark:bg-rose-900/70 text-rose-950 dark:text-rose-100 border-rose-300 dark:border-rose-700';
                }
              } else if (pred.isPredictedDelayed) {
                bgClass = 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700';
              } else if (pred.isPredictedPeriod) {
                bgClass = 'bg-rose-50/70 dark:bg-rose-950/25 border-dashed border-[var(--cc-crimson)]';
              } else if (pred.isPredictedOvulation) {
                bgClass = 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]';
              } else if (pred.isPredictedFertile) {
                bgClass = 'bg-[#EFE3F4] dark:bg-[#2F2136] border-[#C9ABD6] dark:border-[#624670]';
              }

              return (
                <motion.button
                  key={dateStr}
                  type="button"
                  whileHover={{ scale: 1.04, y: -1 }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => {
                    setSelectedDate(dateStr);
                    if (window.innerWidth < 1024) {
                      onOpenDay(dateStr, 'cycle');
                    }
                  }}
                  onDoubleClick={() => onOpenDay(dateStr, 'cycle')}
                  className={`min-h-[68px] sm:min-h-[78px] rounded-xl border p-1.5 flex flex-col justify-between text-left transition-colors ${bgClass} ${
                    !inMonth ? 'opacity-40' : ''
                  } ${
                    isSelected
                      ? 'ring-2 ring-[var(--cc-primary)] ring-offset-2 ring-offset-[var(--cc-surface)]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs sm:text-sm font-mono-num font-semibold ${
                        isToday && !hasPeriod && !pred.isPredictedOvulation
                          ? 'underline decoration-2 underline-offset-2 text-[var(--cc-primary)]'
                          : ''
                      }`}
                    >
                      {format(dayObj, 'd')}
                    </span>

                    {dayInt.length > 0 && (
                      <span
                        title={`${dayInt.length} rapport(s)`}
                        className={`inline-flex items-center gap-0.5 text-[10px] font-mono-num ${
                          hasPeriod || pred.isPredictedOvulation ? 'text-white' : 'text-[var(--cc-crimson)]'
                        }`}
                      >
                        <Heart className="h-3 w-3 fill-current" />
                        {dayInt.length > 1 ? dayInt.length : ''}
                      </span>
                    )}
                  </div>

                  {/* Secondary indicators */}
                  <div className="flex flex-wrap items-center gap-1 mt-1">
                    {log?.periodStatus === 'start' && (
                      <span className="text-[9px] font-bold tracking-tight">Début</span>
                    )}
                    {log?.periodStatus === 'end' && (
                      <span className="text-[9px] font-bold tracking-tight">Fin</span>
                    )}
                    {log?.spotting && !hasPeriod && (
                      <span
                        title="Spotting"
                        className="h-2 w-2 rounded-full bg-rose-400 inline-block"
                      />
                    )}
                    {log && log.discharge !== 'aucune' && (
                      <span
                        title={`Pertes : ${DISCHARGE_LABELS[log.discharge]}`}
                        className="h-2 w-2 rounded-full bg-sky-400 inline-block"
                      />
                    )}
                    {pred.isPredictedOvulation && (
                      <span className="text-[9px] font-semibold">Ov.</span>
                    )}
                    {pred.isPredictedDelayed && (
                      <span className="text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                        Retard
                      </span>
                    )}
                    {log && log.symptoms.length > 0 && (
                      <Sparkles
                        className={`h-2.5 w-2.5 ${
                          hasPeriod || pred.isPredictedOvulation ? 'text-white' : 'text-[var(--cc-primary)]'
                        }`}
                      />
                    )}
                    {dayTests.length > 0 && (
                      <TestTube
                        className={`h-2.5 w-2.5 ${
                          dayTests[0].result === 'positif' ? 'text-emerald-600 dark:text-emerald-400' : ''
                        }`}
                      />
                    )}
                  </div>
                </motion.button>
              );
            })}
            </motion.div>
          </AnimatePresence>

          {/* Explicit accessible legend */}
          <div className="mt-6 pt-4 border-t border-[var(--cc-border)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[var(--cc-text-muted)]">
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded bg-[#C83E59] shrink-0" />
              <span>Règles (légère à abondante)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded border border-dashed border-[var(--cc-crimson)] shrink-0" />
              <span>Règles estimées</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded bg-[var(--cc-primary)] shrink-0" />
              <span>Ovulation estimée</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded bg-[#EFE3F4] dark:bg-[#2F2136] border border-[#C9ABD6] shrink-0" />
              <span>Période fertile</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400 shrink-0" />
              <span>Spotting</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shrink-0" />
              <span>Pertes vaginales</span>
            </div>
            <div className="flex items-center gap-2">
              <Heart className="h-3.5 w-3.5 text-[var(--cc-crimson)] fill-current shrink-0" />
              <span>Rapport sexuel</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded bg-amber-100 border border-amber-400 shrink-0" />
              <span>Retard estimé</span>
            </div>
          </div>
        </div>

        {/* Selected Day Details Panel */}
        <aside className="lg:col-span-4 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedDate}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              className="space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[var(--cc-text-muted)]">Journée sélectionnée</p>
                  <h3 className="font-display text-xl font-semibold">
                    {formatFrenchDate(selectedDate, 'EEEE d MMMM')}
                  </h3>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onOpenDay(selectedDate, 'cycle')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Modifier
                </motion.button>
              </div>

          <div className="space-y-3 text-sm border-t border-[var(--cc-border)] pt-4">
            {/* Predictions context */}
            {(selectedPred.isPredictedOvulation ||
              selectedPred.isPredictedFertile ||
              selectedPred.isPredictedPeriod ||
              selectedPred.isPredictedDelayed) && (
              <div className="text-xs text-[var(--cc-primary)] font-medium space-y-1">
                {selectedPred.isPredictedOvulation && <p>• Ovulation estimée ce jour</p>}
                {selectedPred.isPredictedFertile && !selectedPred.isPredictedOvulation && (
                  <p>• Fenêtre fertile estimée</p>
                )}
                {selectedPred.isPredictedPeriod && <p>• Début/période de règles estimée</p>}
                {selectedPred.isPredictedDelayed && (
                  <p className="text-amber-700 dark:text-amber-300">• Retard des règles constaté</p>
                )}
              </div>
            )}

            {/* Daily cycle info */}
            {selectedDaily ? (
              <div className="space-y-2 text-xs">
                <p>
                  <span className="text-[var(--cc-text-muted)]">Règles : </span>
                  <span className="font-semibold">
                    {PERIOD_STATUS_LABELS[selectedDaily.periodStatus]}
                  </span>
                  {selectedDaily.flowIntensity !== 'none' &&
                    ` · Flux ${FLOW_LABELS[selectedDaily.flowIntensity].toLowerCase()}`}
                </p>
                {selectedDaily.spotting && <p>• Spotting signalé</p>}
                {selectedDaily.discharge !== 'aucune' && (
                  <p>
                    <span className="text-[var(--cc-text-muted)]">Pertes vaginales : </span>
                    {DISCHARGE_LABELS[selectedDaily.discharge]}
                  </p>
                )}
                {selectedDaily.symptoms.length > 0 && (
                  <div>
                    <p className="text-[var(--cc-text-muted)] mb-1">Symptômes :</p>
                    <p className="font-medium">
                      {parseSymptomsList(selectedDaily.symptoms)
                        .map((s) => {
                          const found = SYMPTOMS_CATALOG.find((c) => c.id === s.id);
                          return `${found?.label ?? s.id} (${s.intensity}/3)`;
                        })
                        .join(' · ')}
                    </p>
                  </div>
                )}
                {selectedDaily.notes && (
                  <p className="pt-1 text-[var(--cc-text)]">{selectedDaily.notes}</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--cc-text-muted)]">
                Aucune donnée de cycle ou symptôme saisie pour cette date.
              </p>
            )}

            {/* Intimacy count */}
            <div className="pt-3 border-t border-[var(--cc-border)] flex items-center justify-between text-xs">
              <span className="text-[var(--cc-text-muted)]">
                Rapports enregistrés : <strong className="text-[var(--cc-text)]">{selectedIntimacy.length}</strong>
              </span>
              <button
                type="button"
                onClick={() => onOpenDay(selectedDate, 'intimacy')}
                className="font-semibold text-[var(--cc-primary)] hover:underline"
              >
                + Ajouter
              </button>
            </div>

            {/* Contraception & tests */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--cc-text-muted)]">
                Contraception ({selectedContra.length}) · Tests ({selectedTests.length})
              </span>
              <button
                type="button"
                onClick={() => onOpenDay(selectedDate, 'extra')}
                className="font-semibold text-[var(--cc-primary)] hover:underline"
              >
                Gérer
              </button>
            </div>

            {selectedTests.length > 0 && (
              <div className="text-xs pt-1">
                {selectedTests.map((t) => (
                  <p key={t.id} className="font-medium">
                    Test de grossesse : {PREGNANCY_RESULT_LABELS[t.result]}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onOpenDay(selectedDate, 'cycle')}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--cc-surface-alt)]"
            >
              <Droplets className="h-3.5 w-3.5 text-[var(--cc-crimson)]" />
              Flux & pertes
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onOpenDay(selectedDate, 'symptoms')}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--cc-surface-alt)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--cc-primary)]" />
              Symptômes
            </motion.button>
          </div>
            </motion.div>
          </AnimatePresence>
        </aside>
      </div>
    </motion.div>
  );
}

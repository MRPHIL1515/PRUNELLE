import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Trash2 } from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO, SPRING_SNAPPY, STAGGER_CONTAINER, STAGGER_ITEM } from './MotionPrimitives';
import { formatFrenchDate } from '../lib/cycleEngine';
import {
  CONTRACEPTION_EVENT_LABELS,
  CONTRACEPTION_LOG_METHOD_LABELS,
  EJACULATION_LABELS,
  FLOW_LABELS,
  PREGNANCY_RESULT_LABELS,
  SYMPTOMS_CATALOG,
  parseSymptomsList,
} from '../types/cycleCare';

type HistoryTab = 'cycles' | 'rapports' | 'symptomes' | 'contraception' | 'tests';

interface StatsHistoryViewProps {
  onOpenDay: (dateStr: string, tab?: 'cycle' | 'symptoms' | 'intimacy' | 'extra') => void;
}

export function StatsHistoryView({ onOpenDay }: StatsHistoryViewProps) {
  const {
    dailyLogs,
    intimacyLogs,
    contraceptionLogs,
    pregnancyTests,
    analysis,
    deleteDailyLog,
    deleteIntimacyLog,
    deleteContraceptionLog,
    deletePregnancyTest,
  } = useCycleCare();

  const [historyTab, setHistoryTab] = useState<HistoryTab>('cycles');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const chartCycles = useMemo(() => {
    return analysis.cycles.slice(-8);
  }, [analysis.cycles]);

  const maxChartCycle = useMemo(() => {
    const vals = chartCycles
      .map((c) => c.cycleLength ?? analysis.averageCycleLength)
      .concat([analysis.averageCycleLength, 32]);
    return Math.max(...vals);
  }, [chartCycles, analysis.averageCycleLength]);

  const symptomFrequency = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of dailyLogs) {
      for (const s of parseSymptomsList(log.symptoms)) {
        counts.set(s.id, (counts.get(s.id) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({
        id,
        label: SYMPTOMS_CATALOG.find((c) => c.id === id)?.label ?? id,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [dailyLogs]);

  const maxSymCount = symptomFrequency[0]?.count ?? 1;

  const sortedIntimacy = [...intimacyLogs].sort((a, b) => b.date.localeCompare(a.date));
  const sortedSymptomLogs = [...dailyLogs]
    .filter((d) => d.symptoms.length > 0 || d.flowIntensity !== 'none')
    .sort((a, b) => b.date.localeCompare(a.date));
  const sortedContra = [...contraceptionLogs].sort((a, b) => b.date.localeCompare(a.date));
  const sortedTests = [...pregnancyTests].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      <motion.div variants={STAGGER_ITEM}>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Historique et statistiques
        </h1>
        <p className="text-sm text-[var(--cc-text-muted)]">
          Évolution de vos cycles sur plusieurs mois et journal complet de vos événements.
        </p>
      </motion.div>

      {/* KPI Metrics Row */}
      <motion.section
        variants={STAGGER_ITEM}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <motion.div
          whileHover={{ y: -3 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 hover:shadow-md transition-shadow"
        >
          <p className="text-xs text-[var(--cc-text-muted)] mb-1">Durée moyenne du cycle</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-[var(--cc-primary)]">
            {analysis.averageCycleLength} <span className="text-base font-normal">jours</span>
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -3 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 hover:shadow-md transition-shadow"
        >
          <p className="text-xs text-[var(--cc-text-muted)] mb-1">Durée moyenne des règles</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-[var(--cc-crimson)]">
            {analysis.averagePeriodLength} <span className="text-base font-normal">jours</span>
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -3 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 hover:shadow-md transition-shadow"
        >
          <p className="text-xs text-[var(--cc-text-muted)] mb-1">Variations du cycle</p>
          <p className="font-display text-2xl font-semibold tabular-nums">
            {analysis.cycleVariation.min !== null
              ? `${analysis.cycleVariation.min}–${analysis.cycleVariation.max} j`
              : '—'}
          </p>
          <p className="text-xs text-[var(--cc-text-muted)] mt-0.5 tabular-nums">
            {analysis.cycleVariation.spread !== null
              ? `Amplitude de ${analysis.cycleVariation.spread} jour${analysis.cycleVariation.spread > 1 ? 's' : ''}`
              : 'Enregistrez au moins 3 règles'}
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -3 }}
          transition={SPRING_SNAPPY}
          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 hover:shadow-md transition-shadow"
        >
          <p className="text-xs text-[var(--cc-text-muted)] mb-1">Cycles enregistrés</p>
          <p className="font-display text-3xl font-semibold tabular-nums">
            {analysis.cycles.length}
          </p>
          <p className="text-xs text-[var(--cc-text-muted)] mt-0.5 tabular-nums">
            {intimacyLogs.length} rapports · {pregnancyTests.length} tests
          </p>
        </motion.div>
      </motion.section>

      {/* Multi-month SVG Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cycle & Period Evolution SVG Chart */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold">
                Évolution des cycles et des règles
              </h2>
              <p className="text-xs text-[var(--cc-text-muted)]">
                Durée totale du cycle (violet) et durée des règles (rouge) sur vos derniers cycles
              </p>
            </div>
            <BarChart3 className="h-5 w-5 text-[var(--cc-primary)] shrink-0" />
          </div>

          {chartCycles.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-[var(--cc-text-muted)]">
              Enregistrez vos règles sur le calendrier pour afficher le graphique d&apos;évolution.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 560 220"
                  className="w-full min-w-[420px] h-52"
                  role="img"
                  aria-label="Graphique d'évolution de la durée des cycles et des règles"
                >
                  {/* Reference average line */}
                  {(() => {
                    const avgY = 180 - (analysis.averageCycleLength / maxChartCycle) * 145;
                    return (
                      <>
                        <line
                          x1="36"
                          y1={avgY}
                          x2="540"
                          y2={avgY}
                          stroke="currentColor"
                          strokeDasharray="4 4"
                          className="text-[var(--cc-primary)] opacity-45"
                        />
                        <text
                          x="4"
                          y={avgY + 4}
                          className="fill-[var(--cc-text-muted)] text-[10px] font-mono-num"
                        >
                          {analysis.averageCycleLength}j
                        </text>
                      </>
                    );
                  })()}

                  {/* Baseline */}
                  <line
                    x1="36"
                    y1="180"
                    x2="540"
                    y2="180"
                    stroke="currentColor"
                    className="text-[var(--cc-border)]"
                  />

                  {chartCycles.map((c, idx) => {
                    const step = 490 / Math.max(chartCycles.length, 1);
                    const xCenter = 48 + idx * step + step / 2;
                    const cycleVal = c.cycleLength ?? analysis.averageCycleLength;
                    const cycleH = Math.max(10, (cycleVal / maxChartCycle) * 145);
                    const periodH = Math.max(6, (c.periodLength / maxChartCycle) * 145);
                    const isEstimated = c.cycleLength === null;
                    const isHovered = hoveredBarIdx === idx;

                    return (
                      <g
                        key={c.startDate}
                        onMouseEnter={() => setHoveredBarIdx(idx)}
                        onMouseLeave={() => setHoveredBarIdx(null)}
                        className="cursor-pointer"
                      >
                        {/* Cycle bar */}
                        <motion.rect
                          x={xCenter - 15}
                          y={180 - cycleH}
                          width={16}
                          height={cycleH}
                          rx={4}
                          initial={{ scaleY: 0, opacity: 0 }}
                          animate={{ scaleY: 1, opacity: 1 }}
                          transition={{ duration: 0.55, ease: EASE_OUT_EXPO, delay: idx * 0.06 }}
                          style={{ transformOrigin: `${xCenter - 7}px 180px` }}
                          className={
                            isEstimated
                              ? 'fill-[var(--cc-primary)]/40'
                              : isHovered
                                ? 'fill-[var(--cc-primary-hover)]'
                                : 'fill-[var(--cc-primary)]'
                          }
                        />
                        {/* Period bar */}
                        <motion.rect
                          x={xCenter + 3}
                          y={180 - periodH}
                          width={12}
                          height={periodH}
                          rx={4}
                          initial={{ scaleY: 0, opacity: 0 }}
                          animate={{ scaleY: 1, opacity: 1 }}
                          transition={{ duration: 0.5, ease: EASE_OUT_EXPO, delay: idx * 0.06 + 0.08 }}
                          style={{ transformOrigin: `${xCenter + 9}px 180px` }}
                          className="fill-[var(--cc-crimson)]"
                        />
                        {/* Value above */}
                        <text
                          x={xCenter - 7}
                          y={174 - cycleH}
                          textAnchor="middle"
                          className="fill-[var(--cc-text)] text-[10px] font-mono-num font-semibold"
                        >
                          {c.cycleLength !== null ? `${c.cycleLength}j` : 'en cours'}
                        </text>
                        {/* Date label */}
                        <text
                          x={xCenter}
                          y="198"
                          textAnchor="middle"
                          className="fill-[var(--cc-text-muted)] text-[10px]"
                        >
                          {formatFrenchDate(c.startDate, 'dd/MM')}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {hoveredBarIdx !== null && chartCycles[hoveredBarIdx] && (
                <p className="text-xs text-[var(--cc-text-muted)] tabular-nums">
                  Cycle du {formatFrenchDate(chartCycles[hoveredBarIdx].startDate)} · Durée des règles :{' '}
                  <strong className="text-[var(--cc-crimson)]">
                    {chartCycles[hoveredBarIdx].periodLength} j
                  </strong>
                  {chartCycles[hoveredBarIdx].cycleLength !== null
                    ? ` · Durée du cycle : ${chartCycles[hoveredBarIdx].cycleLength} j`
                    : ' · Cycle en cours'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Most Frequent Symptoms Chart */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold mb-1">Symptômes les plus fréquents</h2>
          <p className="text-xs text-[var(--cc-text-muted)] mb-5">
            Répartition sur l&apos;ensemble de votre historique
          </p>

          {symptomFrequency.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-[var(--cc-text-muted)]">
              Aucun symptôme enregistré pour le moment.
            </div>
          ) : (
            <div className="space-y-3.5">
              {symptomFrequency.map((item, idx) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{item.label}</span>
                    <span className="font-mono-num text-[var(--cc-text-muted)]">
                      {item.count} jour{item.count > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[var(--cc-bg)] border border-[var(--cc-border)] overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.6, ease: EASE_OUT_EXPO, delay: idx * 0.06 }}
                      className="h-full rounded-full bg-[var(--cc-primary)] origin-left"
                      style={{ width: `${Math.max(10, (item.count / maxSymCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Complete History Tabs */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--cc-bg)] border border-[var(--cc-border)] w-fit">
          {[
            { id: 'cycles', label: `Cycles (${analysis.cycles.length})` },
            { id: 'rapports', label: `Rapports (${sortedIntimacy.length})` },
            { id: 'symptomes', label: `Symptômes & Flux (${sortedSymptomLogs.length})` },
            { id: 'contraception', label: `Contraception (${sortedContra.length})` },
            { id: 'tests', label: `Tests (${sortedTests.length})` },
          ].map((t) => {
            const active = historyTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setHistoryTab(t.id as HistoryTab)}
                className={`relative min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-white'
                    : 'text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="history-tab-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg bg-[var(--cc-primary)]"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={historyTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
          >

        {historyTab === 'cycles' && (
          <div className="divide-y divide-[var(--cc-border)]">
            {analysis.cycles.length === 0 ? (
              <p className="py-6 text-xs text-[var(--cc-text-muted)]">
                Aucun cycle complet ou partiel enregistré.
              </p>
            ) : (
              [...analysis.cycles].reverse().map((c) => (
                <div
                  key={c.startDate}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenDay(c.startDate, 'cycle')}
                      className="font-semibold text-[var(--cc-primary)] hover:underline tabular-nums"
                    >
                      {formatFrenchDate(c.startDate)} → {formatFrenchDate(c.endDate)}
                    </button>
                    <p className="text-xs text-[var(--cc-text-muted)] tabular-nums">
                      Durée des règles : {c.periodLength} jour{c.periodLength > 1 ? 's' : ''}
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-semibold">
                    {c.cycleLength !== null ? `Cycle de ${c.cycleLength} jours` : 'Cycle en cours'}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {historyTab === 'rapports' && (
          <div className="divide-y divide-[var(--cc-border)]">
            {sortedIntimacy.length === 0 ? (
              <p className="py-6 text-xs text-[var(--cc-text-muted)]">Aucun rapport enregistré.</p>
            ) : (
              sortedIntimacy.map((r) => (
                <div key={r.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenDay(r.date, 'intimacy')}
                      className="text-sm font-semibold text-[var(--cc-primary)] hover:underline tabular-nums"
                    >
                      {formatFrenchDate(r.date)} {r.time ? `· ${r.time}` : ''}
                    </button>
                    <p className="text-[var(--cc-text-muted)]">
                      {r.protected ? 'Protégé' : 'Non protégé'} · Éjaculation :{' '}
                      {EJACULATION_LABELS[r.ejaculation]}
                      {r.emergencyContraception ? " · Contraception d'urgence" : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteIntimacyLog(r.id)}
                    aria-label="Supprimer"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[var(--cc-crimson)] hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {historyTab === 'symptomes' && (
          <div className="divide-y divide-[var(--cc-border)]">
            {sortedSymptomLogs.length === 0 ? (
              <p className="py-6 text-xs text-[var(--cc-text-muted)]">
                Aucune saisie quotidienne enregistrée.
              </p>
            ) : (
              sortedSymptomLogs.map((l) => (
                <div key={l.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenDay(l.date, 'symptoms')}
                      className="text-sm font-semibold text-[var(--cc-primary)] hover:underline tabular-nums"
                    >
                      {formatFrenchDate(l.date)}
                    </button>
                    <p className="text-[var(--cc-text-muted)]">
                      {l.flowIntensity !== 'none' ? `Flux ${FLOW_LABELS[l.flowIntensity]} · ` : ''}
                      {parseSymptomsList(l.symptoms)
                        .map((s) => SYMPTOMS_CATALOG.find((c) => c.id === s.id)?.label ?? s.id)
                        .join(', ') || 'Aucun symptôme'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteDailyLog(l.date)}
                    aria-label="Supprimer"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[var(--cc-crimson)] hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {historyTab === 'contraception' && (
          <div className="divide-y divide-[var(--cc-border)]">
            {sortedContra.length === 0 ? (
              <p className="py-6 text-xs text-[var(--cc-text-muted)]">
                Aucun événement de contraception enregistré.
              </p>
            ) : (
              sortedContra.map((c) => (
                <div key={c.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="text-sm font-semibold">
                      {CONTRACEPTION_LOG_METHOD_LABELS[c.method]} ·{' '}
                      {CONTRACEPTION_EVENT_LABELS[c.eventType]}
                    </p>
                    <p className="text-[var(--cc-text-muted)] tabular-nums">
                      {formatFrenchDate(c.date)} {c.time ? `à ${c.time}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteContraceptionLog(c.id)}
                    aria-label="Supprimer"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[var(--cc-crimson)] hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {historyTab === 'tests' && (
          <div className="divide-y divide-[var(--cc-border)]">
            {sortedTests.length === 0 ? (
              <p className="py-6 text-xs text-[var(--cc-text-muted)]">
                Aucun test de grossesse enregistré.
              </p>
            ) : (
              sortedTests.map((t) => (
                <div key={t.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="text-sm font-semibold tabular-nums">
                      {formatFrenchDate(t.date)} · {PREGNANCY_RESULT_LABELS[t.result]}
                    </p>
                    {t.notes && <p className="text-[var(--cc-text-muted)]">{t.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => deletePregnancyTest(t.id)}
                    aria-label="Supprimer"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[var(--cc-crimson)] hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
          </motion.div>
        </AnimatePresence>
      </motion.section>
    </motion.div>
  );
}

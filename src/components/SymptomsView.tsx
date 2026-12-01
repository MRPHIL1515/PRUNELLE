import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Sparkles, Trash2 } from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO, SPRING_SNAPPY, STAGGER_CONTAINER, STAGGER_ITEM } from './MotionPrimitives';
import { formatFrenchDate } from '../lib/cycleEngine';
import {
  SYMPTOMS_CATALOG,
  SymptomSelection,
  parseSymptomsList,
  serializeSymptomsList,
} from '../types/cycleCare';

export function SymptomsView() {
  const { dailyLogs, analysis, saveDailyLog, deleteDailyLog } = useCycleCare();
  const [date, setDate] = useState(analysis.todayStr);
  const [selected, setSelected] = useState<SymptomSelection[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const existingLog = dailyLogs.find((d) => d.date === date);

  useEffect(() => {
    if (existingLog) {
      setSelected(parseSymptomsList(existingLog.symptoms));
      setNotes(existingLog.notes);
    } else {
      setSelected([]);
      setNotes('');
    }
  }, [date, existingLog]);

  const toggleSymptom = (id: string) => {
    setSelected((prev) => {
      const found = prev.find((s) => s.id === id);
      if (found) return prev.filter((s) => s.id !== id);
      if (prev.length >= 15) return prev;
      return [...prev, { id, intensity: 1 }];
    });
  };

  const setIntensity = (id: string, intensity: 1 | 2 | 3) => {
    setSelected((prev) => prev.map((s) => (s.id === id ? { ...s, intensity } : s)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveDailyLog({
        date,
        periodStatus: existingLog?.periodStatus ?? 'none',
        flowIntensity: existingLog?.flowIntensity ?? 'none',
        spotting: existingLog?.spotting ?? false,
        discharge: existingLog?.discharge ?? 'aucune',
        periodLate: existingLog?.periodLate ?? false,
        symptoms: serializeSymptomsList(selected),
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  const logsWithSymptoms = [...dailyLogs]
    .filter((l) => l.symptoms.length > 0 || l.notes)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      <motion.div variants={STAGGER_ITEM}>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Suivi des symptômes
        </h1>
        <p className="text-sm text-[var(--cc-text-muted)]">
          Sélectionnez plusieurs symptômes par jour, notez leur intensité et ajoutez vos observations.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">Saisie des symptômes</h2>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SYMPTOMS_CATALOG.map((sym) => {
              const found = selected.find((s) => s.id === sym.id);
              const active = Boolean(found);
              return (
                <motion.div
                  key={sym.id}
                  layout="position"
                  transition={SPRING_SNAPPY}
                  className={`rounded-xl border p-3 flex flex-col gap-2.5 transition-colors ${
                    active
                      ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                      : 'border-[var(--cc-border)] bg-[var(--cc-bg)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSymptom(sym.id)}
                    className="flex items-center gap-2.5 text-left min-h-[32px]"
                  >
                    <motion.span
                      animate={{ scale: active ? [0.85, 1.12, 1] : 1 }}
                      transition={SPRING_SNAPPY}
                      className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[var(--cc-primary)] border-[var(--cc-primary)] text-white'
                          : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                    </motion.span>
                    <span className="text-sm font-medium">{sym.label}</span>
                  </button>

                  <AnimatePresence>
                    {active && found && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                        className="flex items-center gap-1.5 pl-7"
                      >
                        {([1, 2, 3] as const).map((lvl) => (
                          <motion.button
                            key={lvl}
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => setIntensity(sym.id, lvl)}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                              found.intensity === lvl
                                ? 'bg-[var(--cc-primary)] text-white'
                                : 'bg-[var(--cc-surface)] border border-[var(--cc-border)] text-[var(--cc-text-muted)]'
                            }`}
                          >
                            {lvl === 1 ? 'Légère' : lvl === 2 ? 'Modérée' : 'Intense'}
                          </motion.button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>

          <div>
            <label htmlFor="symptoms-notes" className="block text-xs font-medium mb-1">
              Observations personnelles
            </label>
            <textarea
              id="symptoms-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contexte, alimentation, sommeil, douleurs particulières..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Check className="h-4 w-4" />
            {saving ? 'Enregistrement...' : `Enregistrer pour le ${formatFrenchDate(date, 'd MMM')}`}
          </button>
        </form>

        {/* Recent symptom logs */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-semibold">Journal des symptômes</h2>

          {logsWithSymptoms.length === 0 ? (
            <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-8 text-center">
              <Sparkles className="h-8 w-8 mx-auto text-[var(--cc-primary)] mb-3 opacity-80" />
              <p className="text-sm font-semibold mb-1">Aucun symptôme enregistré</p>
              <p className="text-xs text-[var(--cc-text-muted)]">
                Vos saisies quotidiennes apparaîtront ici avec leur intensité.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {logsWithSymptoms.map((log) => {
                  const parsed = parseSymptomsList(log.symptoms);
                  return (
                    <motion.div
                      key={log.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                      className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setDate(log.date)}
                          className="text-sm font-semibold text-[var(--cc-primary)] hover:underline tabular-nums"
                        >
                          {formatFrenchDate(log.date)}
                        </button>
                        {parsed.length > 0 && (
                          <p className="text-[var(--cc-text)] leading-relaxed">
                            {parsed
                              .map((s) => {
                                const item = SYMPTOMS_CATALOG.find((c) => c.id === s.id);
                                return `${item?.label ?? s.id} (${s.intensity}/3)`;
                              })
                              .join(' · ')}
                          </p>
                        )}
                        {log.notes && (
                          <p className="text-[var(--cc-text-muted)]">{log.notes}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteDailyLog(log.date)}
                        aria-label="Supprimer cette entrée"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--cc-crimson)] hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

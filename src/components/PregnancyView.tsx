import React, { useState } from 'react';
import { AlertCircle, Edit3, Plus, TestTube, Trash2 } from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { formatFrenchDate } from '../lib/cycleEngine';
import {
  PREGNANCY_RESULT_LABELS,
  PregnancyTest,
  PregnancyTestResult,
  SYMPTOMS_CATALOG,
  parseSymptomsList,
} from '../types/cycleCare';

interface PregnancyViewProps {
  onOpenDay: (dateStr: string, tab?: 'cycle' | 'symptoms' | 'intimacy' | 'extra') => void;
}

export function PregnancyView({ onOpenDay }: PregnancyViewProps) {
  const {
    profile,
    pregnancyTests,
    dailyLogs,
    analysis,
    updateGeneralProfile,
    addPregnancyTest,
    updatePregnancyTest,
    deletePregnancyTest,
  } = useCycleCare();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(analysis.todayStr);
  const [result, setResult] = useState<PregnancyTestResult>('negatif');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const sortedTests = [...pregnancyTests].sort((a, b) => b.date.localeCompare(a.date));

  const recentSymptomsLogs = [...dailyLogs]
    .filter((l) => l.symptoms.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const handleEdit = (test: PregnancyTest) => {
    setEditingId(test.id);
    setDate(test.date);
    setResult(test.result);
    setNotes(test.notes);
  };

  const resetForm = () => {
    setEditingId(null);
    setDate(analysis.todayStr);
    setResult('negatif');
    setNotes('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editingId) {
        await updatePregnancyTest(editingId, { date, result, notes });
      } else {
        await addPregnancyTest({ date, result, notes });
      }
      resetForm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Suivi de la grossesse
          </h1>
          <p className="text-sm text-[var(--cc-text-muted)]">
            Section facultative pour enregistrer vos tests de grossesse, vos symptômes et obtenir une estimation indicative.
          </p>
        </div>

        <button
          type="button"
          onClick={() => updateGeneralProfile({ pregnancyMode: !profile?.pregnancyMode })}
          className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            profile?.pregnancyMode
              ? 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]'
              : 'bg-[var(--cc-surface)] border-[var(--cc-border)] text-[var(--cc-text)]'
          }`}
        >
          {profile?.pregnancyMode ? 'Mode suivi grossesse actif' : 'Activer le suivi grossesse'}
        </button>
      </div>

      {/* Explicit non-diagnostic disclaimer */}
      <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 flex items-start gap-3 text-xs text-[var(--cc-text-muted)]">
        <AlertCircle className="h-4 w-4 text-[var(--cc-primary)] shrink-0 mt-0.5" />
        <p>
          Les estimations présentées dans cette rubrique sont calculées à titre purement indicatif à partir de la date de vos dernières règles enregistrées. Elles ne constituent jamais un diagnostic médical et ne remplacent pas une consultation auprès d&apos;un médecin ou d&apos;une sage-femme.
        </p>
      </div>

      {/* Indicative pregnancy estimate card when relevant */}
      {analysis.pregnancyEstimate.active && (
        <section className="rounded-2xl border border-[var(--cc-primary)]/40 bg-[var(--cc-surface)] p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <p className="text-xs text-[var(--cc-text-muted)] mb-1">Âge gestationnel indicatif</p>
            <p className="font-display text-2xl font-semibold tabular-nums text-[var(--cc-primary)]">
              {analysis.pregnancyEstimate.gestationalWeeks !== null
                ? `${analysis.pregnancyEstimate.gestationalWeeks} SA + ${analysis.pregnancyEstimate.gestationalDaysRemainder} j`
                : 'Date des dernières règles requise'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--cc-text-muted)] mb-1">Terme théorique indicatif</p>
            <p className="text-lg font-semibold tabular-nums">
              {analysis.pregnancyEstimate.estimatedDueDate
                ? formatFrenchDate(analysis.pregnancyEstimate.estimatedDueDate)
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--cc-text-muted)] mb-1">Base du calcul</p>
            <p className="text-sm font-medium">
              {analysis.lastPeriodStart
                ? `Dernières règles le ${formatFrenchDate(analysis.lastPeriodStart, 'd MMM yyyy')}`
                : 'Enregistrez vos dernières règles'}
            </p>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Pregnancy test form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">
              {editingId ? 'Modifier le test' : 'Enregistrer un test de grossesse'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[var(--cc-primary)] underline"
              >
                Annuler
              </button>
            )}
          </div>

          <div>
            <label htmlFor="preg-date" className="block text-xs font-medium mb-1">
              Date du test
            </label>
            <input
              id="preg-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            />
          </div>

          <div>
            <span className="block text-xs font-medium mb-1.5">Résultat du test</span>
            <div className="grid grid-cols-3 gap-2">
              {(['positif', 'negatif', 'invalide'] as PregnancyTestResult[]).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => setResult(res)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                    result === res
                      ? res === 'positif'
                        ? 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]'
                        : res === 'negatif'
                          ? 'bg-slate-700 text-white border-slate-700'
                          : 'bg-amber-600 text-white border-amber-600'
                      : 'bg-[var(--cc-bg)] border-[var(--cc-border)]'
                  }`}
                >
                  {PREGNANCY_RESULT_LABELS[res]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="preg-notes" className="block text-xs font-medium mb-1">
              Notes (facultatif)
            </label>
            <textarea
              id="preg-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Marque, heure du test, dosage hCG..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Mettre à jour' : 'Enregistrer le test'}
          </button>
        </form>

        {/* Tests list & recent symptoms */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold">Historique des tests</h2>
            {sortedTests.length === 0 ? (
              <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-8 text-center">
                <TestTube className="h-8 w-8 mx-auto text-[var(--cc-primary)] mb-3 opacity-80" />
                <p className="text-sm font-semibold mb-1">Aucun test enregistré</p>
                <p className="text-xs text-[var(--cc-text-muted)]">
                  Ajoutez vos tests de grossesse pour conserver un suivi daté et confidentiel.
                </p>
              </div>
            ) : (
              sortedTests.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <p className="text-sm font-semibold">
                      Résultat :{' '}
                      <span
                        className={
                          t.result === 'positif'
                            ? 'text-[var(--cc-primary)]'
                            : t.result === 'invalide'
                              ? 'text-amber-600 dark:text-amber-400'
                              : ''
                        }
                      >
                        {PREGNANCY_RESULT_LABELS[t.result]}
                      </span>
                    </p>
                    <p className="text-[var(--cc-text-muted)] tabular-nums">
                      {formatFrenchDate(t.date)}
                    </p>
                    {t.notes && <p className="text-[var(--cc-text)] pt-1">{t.notes}</p>}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(t)}
                      aria-label="Modifier"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[var(--cc-surface-alt)] text-[var(--cc-text-muted)]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePregnancyTest(t.id)}
                      aria-label="Supprimer"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[var(--cc-crimson)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Associated symptoms summary */}
          <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Symptômes associés récents</h3>
              <button
                type="button"
                onClick={() => onOpenDay(analysis.todayStr, 'symptoms')}
                className="text-xs font-semibold text-[var(--cc-primary)] hover:underline"
              >
                + Noter aujourd&apos;hui
              </button>
            </div>
            {recentSymptomsLogs.length === 0 ? (
              <p className="text-xs text-[var(--cc-text-muted)]">
                Aucun symptôme saisi récemment.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {recentSymptomsLogs.map((l) => (
                  <div key={l.id} className="flex items-start justify-between gap-3 py-1.5 border-b last:border-b-0 border-[var(--cc-border)]">
                    <span className="font-mono-num text-[var(--cc-text-muted)] shrink-0">
                      {formatFrenchDate(l.date, 'd MMM')}
                    </span>
                    <span className="text-right">
                      {parseSymptomsList(l.symptoms)
                        .map((s) => SYMPTOMS_CATALOG.find((c) => c.id === s.id)?.label ?? s.id)
                        .join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

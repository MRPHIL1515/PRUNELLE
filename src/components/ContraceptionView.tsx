import React, { useState } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Bell, Check, Edit3, Pill, Plus, Trash2 } from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { formatFrenchDate } from '../lib/cycleEngine';
import {
  CONTRACEPTION_EVENT_LABELS,
  CONTRACEPTION_LOG_METHOD_LABELS,
  CONTRACEPTION_METHOD_LABELS,
  ContraceptionEventType,
  ContraceptionLog,
  ContraceptionLogMethod,
  ContraceptionMethod,
} from '../types/cycleCare';

interface ContraceptionViewProps {
  onNavigateReminders: () => void;
}

export function ContraceptionView({ onNavigateReminders }: ContraceptionViewProps) {
  const {
    profile,
    contraceptionLogs,
    reminders,
    analysis,
    updateGeneralProfile,
    addContraceptionLog,
    updateContraceptionLog,
    deleteContraceptionLog,
  } = useCycleCare();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [method, setMethod] = useState<ContraceptionLogMethod>('pilule');
  const [eventType, setEventType] = useState<ContraceptionEventType>('prise');
  const [date, setDate] = useState(analysis.todayStr);
  const [time, setTime] = useState(() => format(new Date(), 'HH:mm'));
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const sortedLogs = [...contraceptionLogs].sort((a, b) => {
    const cmp = b.date.localeCompare(a.date);
    if (cmp !== 0) return cmp;
    return (b.time || '').localeCompare(a.time || '');
  });

  const activeContraReminders = reminders.filter(
    (r) => r.enabled && r.type === 'contraception'
  );

  const handleQuickEvent = async (
    m: ContraceptionLogMethod,
    ev: ContraceptionEventType,
    noteText = ''
  ) => {
    await addContraceptionLog({
      method: m,
      eventType: ev,
      date: analysis.todayStr,
      time: format(new Date(), 'HH:mm'),
      notes: noteText,
    });
  };

  const handleEdit = (item: ContraceptionLog) => {
    setEditingId(item.id);
    setMethod(item.method);
    setEventType(item.eventType);
    setDate(item.date);
    setTime(item.time || '08:00');
    setNotes(item.notes);
  };

  const resetForm = () => {
    setEditingId(null);
    setMethod('pilule');
    setEventType('prise');
    setDate(analysis.todayStr);
    setTime(format(new Date(), 'HH:mm'));
    setNotes('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { method, eventType, date, time, notes };
      if (editingId) {
        await updateContraceptionLog(editingId, payload);
      } else {
        await addContraceptionLog(payload);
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
            Suivi de la contraception
          </h1>
          <p className="text-sm text-[var(--cc-text-muted)]">
            Enregistrez vos prises, oublis de pilule, poses/renouvellements et contraceptions d&apos;urgence.
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateReminders}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs font-semibold hover:bg-[var(--cc-surface-alt)] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Bell className="h-4 w-4 text-[var(--cc-primary)]" />
          Rappels contraception ({activeContraReminders.length})
        </button>
      </div>

      {/* Primary Method Selector + Quick Actions */}
      <section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Méthode principale</h2>
            <p className="text-xs text-[var(--cc-text-muted)]">
              Utilisée par défaut lors de vos saisies quotidiennes.
            </p>
          </div>
          <select
            value={profile?.contraceptionMethod ?? 'aucune'}
            onChange={(e) =>
              updateGeneralProfile({ contraceptionMethod: e.target.value as ContraceptionMethod })
            }
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm font-medium md:w-72"
          >
            {(Object.keys(CONTRACEPTION_METHOD_LABELS) as ContraceptionMethod[]).map((k) => (
              <option key={k} value={k}>
                {CONTRACEPTION_METHOD_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[var(--cc-border)]">
          <button
            type="button"
            onClick={() => handleQuickEvent('pilule', 'prise')}
            className="min-h-[48px] px-4 py-3 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-2"
          >
            <Check className="h-4 w-4" />
            Pilule prise maintenant
          </button>
          <button
            type="button"
            onClick={() => handleQuickEvent('pilule', 'oubli', 'Oubli constaté')}
            className="min-h-[48px] px-4 py-3 rounded-xl border border-amber-500 text-amber-700 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 text-xs font-semibold hover:bg-amber-100/70 transition-colors inline-flex items-center justify-center gap-2"
          >
            <AlertTriangle className="h-4 w-4" />
            Signaler un oubli de pilule
          </button>
          <button
            type="button"
            onClick={() => handleQuickEvent('urgence', 'urgence')}
            className="min-h-[48px] px-4 py-3 rounded-xl border border-[var(--cc-crimson)] text-[var(--cc-crimson)] bg-rose-50/70 dark:bg-rose-950/30 text-xs font-semibold hover:bg-rose-100/70 transition-colors inline-flex items-center justify-center gap-2"
          >
            <Pill className="h-4 w-4" />
            Contraception d&apos;urgence
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">
              {editingId ? 'Modifier l’événement' : 'Enregistrer un événement'}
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
            <label className="block text-xs font-medium mb-1">Méthode</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as ContraceptionLogMethod)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            >
              {(Object.keys(CONTRACEPTION_LOG_METHOD_LABELS) as ContraceptionLogMethod[]).map((k) => (
                <option key={k} value={k}>
                  {CONTRACEPTION_LOG_METHOD_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Type d&apos;événement</label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as ContraceptionEventType)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            >
              {(Object.keys(CONTRACEPTION_EVENT_LABELS) as ContraceptionEventType[]).map((k) => (
                <option key={k} value={k}>
                  {CONTRACEPTION_EVENT_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Heure de prise</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nom de la pilule, lot, remarque..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Mettre à jour' : 'Enregistrer'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-display text-lg font-semibold">Historique de contraception</h2>
          {sortedLogs.length === 0 ? (
            <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-10 text-center">
              <Pill className="h-8 w-8 mx-auto text-[var(--cc-primary)] mb-3 opacity-80" />
              <p className="text-sm font-semibold mb-1">Aucun événement enregistré</p>
              <p className="text-xs text-[var(--cc-text-muted)]">
                Enregistrez vos prises de pilule, poses de DIU, implants ou oublis ici.
              </p>
            </div>
          ) : (
            sortedLogs.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 flex items-start justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <p className="text-sm font-semibold">
                    {CONTRACEPTION_LOG_METHOD_LABELS[item.method]}
                    <span
                      className={`ml-2 text-xs font-medium ${
                        item.eventType === 'oubli' || item.eventType === 'urgence'
                          ? 'text-[var(--cc-crimson)]'
                          : 'text-[var(--cc-primary)]'
                      }`}
                    >
                      · {CONTRACEPTION_EVENT_LABELS[item.eventType]}
                    </span>
                  </p>
                  <p className="text-[var(--cc-text-muted)] tabular-nums">
                    {formatFrenchDate(item.date)}
                    {item.time ? ` à ${item.time}` : ''}
                  </p>
                  {item.notes && <p className="text-[var(--cc-text)] pt-1">{item.notes}</p>}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    aria-label="Modifier"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[var(--cc-surface-alt)] text-[var(--cc-text-muted)]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteContraceptionLog(item.id)}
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
      </div>
    </div>
  );
}

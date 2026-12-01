import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Edit3, Heart, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO, SPRING_SNAPPY, STAGGER_CONTAINER, STAGGER_ITEM } from './MotionPrimitives';
import { formatFrenchDate } from '../lib/cycleEngine';
import { EJACULATION_LABELS, EjaculationType, IntimacyLog } from '../types/cycleCare';

export function IntimacyView() {
  const {
    profile,
    intimacyLogs,
    analysis,
    addIntimacyLog,
    updateIntimacyLog,
    deleteIntimacyLog,
  } = useCycleCare();

  const [filter, setFilter] = useState<'all' | 'protected' | 'unprotected' | 'emergency'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(analysis.todayStr);
  const [time, setTime] = useState('');
  const [isProtected, setIsProtected] = useState(true);
  const [condomUsed, setCondomUsed] = useState(true);
  const [condomCorrect, setCondomCorrect] = useState(true);
  const [ejaculation, setEjaculation] = useState<EjaculationType>('externe');
  const [contraceptionUsed, setContraceptionUsed] = useState(
    profile?.contraceptionMethod && profile.contraceptionMethod !== 'aucune'
      ? profile.contraceptionMethod
      : ''
  );
  const [emergencyContraception, setEmergencyContraception] = useState(false);
  const [emergencyDateTime, setEmergencyDateTime] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const sorted = [...intimacyLogs].sort((a, b) => {
      const cmp = b.date.localeCompare(a.date);
      if (cmp !== 0) return cmp;
      return (b.time || '').localeCompare(a.time || '');
    });
    if (filter === 'protected') return sorted.filter((l) => l.protected);
    if (filter === 'unprotected') return sorted.filter((l) => !l.protected);
    if (filter === 'emergency') return sorted.filter((l) => l.emergencyContraception);
    return sorted;
  }, [intimacyLogs, filter]);

  const resetForm = () => {
    setEditingId(null);
    setDate(analysis.todayStr);
    setTime('');
    setIsProtected(true);
    setCondomUsed(true);
    setCondomCorrect(true);
    setEjaculation('externe');
    setContraceptionUsed(
      profile?.contraceptionMethod && profile.contraceptionMethod !== 'aucune'
        ? profile.contraceptionMethod
        : ''
    );
    setEmergencyContraception(false);
    setEmergencyDateTime('');
    setNotes('');
    setFormError(null);
  };

  const handleEdit = (item: IntimacyLog) => {
    setEditingId(item.id);
    setDate(item.date);
    setTime(item.time);
    setIsProtected(item.protected);
    setCondomUsed(item.condomUsed);
    setCondomCorrect(item.condomCorrectlyUsed);
    setEjaculation(item.ejaculation);
    setContraceptionUsed(item.contraceptionUsed);
    setEmergencyContraception(item.emergencyContraception);
    setEmergencyDateTime(item.emergencyDateTime);
    setNotes(item.notes);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError('Veuillez sélectionner une date valide.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const payload = {
        date,
        time,
        protected: isProtected,
        condomUsed,
        condomCorrectlyUsed: condomUsed ? condomCorrect : false,
        ejaculation,
        contraceptionUsed,
        emergencyContraception,
        emergencyDateTime: emergencyContraception ? emergencyDateTime : '',
        notes,
      };
      if (editingId) {
        await updateIntimacyLog(editingId, payload);
      } else {
        await addIntimacyLog(payload);
      }
      resetForm();
    } finally {
      setBusy(false);
    }
  };

  const totalCount = intimacyLogs.length;
  const protectedCount = intimacyLogs.filter((l) => l.protected).length;
  const emergencyCount = intimacyLogs.filter((l) => l.emergencyContraception).length;

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      <motion.div variants={STAGGER_ITEM} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Suivi des rapports sexuels
          </h1>
          <p className="text-sm text-[var(--cc-text-muted)]">
            Journal strictement privé. Plusieurs rapports peuvent être enregistrés sur une même journée.
          </p>
        </div>

        <div className="text-xs text-[var(--cc-text-muted)] tabular-nums">
          Total : <strong className="text-[var(--cc-text)]">{totalCount}</strong> · Protégés :{' '}
          <strong className="text-[var(--cc-text)]">{protectedCount}</strong> · Urgence :{' '}
          <strong className="text-[var(--cc-text)]">{emergencyCount}</strong>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">
              {editingId ? 'Modifier le rapport' : 'Nouveau rapport'}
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

          {formError && (
            <p className="text-xs text-[var(--cc-crimson)] font-medium">{formError}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="int-date" className="block text-xs font-medium mb-1">
                Date du rapport *
              </label>
              <input
                id="int-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
              />
            </div>
            <div>
              <label htmlFor="int-time" className="block text-xs font-medium mb-1">
                Heure (facultatif)
              </label>
              <input
                id="int-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium mb-1.5">Statut de protection</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsProtected(true)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                  isProtected
                    ? 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]'
                    : 'bg-[var(--cc-bg)] border-[var(--cc-border)]'
                }`}
              >
                Rapport protégé
              </button>
              <button
                type="button"
                onClick={() => setIsProtected(false)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                  !isProtected
                    ? 'bg-[var(--cc-crimson)] text-white border-[var(--cc-crimson)]'
                    : 'bg-[var(--cc-bg)] border-[var(--cc-border)]'
                }`}
              >
                Rapport non protégé
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setCondomUsed((v) => !v)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                condomUsed
                  ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                  : 'border-[var(--cc-border)] bg-[var(--cc-bg)]'
              }`}
            >
              <span>Préservatif utilisé</span>
              <span className="font-semibold">{condomUsed ? 'Oui' : 'Non'}</span>
            </button>

            {condomUsed && (
              <button
                type="button"
                onClick={() => setCondomCorrect((v) => !v)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                  condomCorrect
                    ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                    : 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                }`}
              >
                <span>Utilisé correctement</span>
                <span className="font-semibold">{condomCorrect ? 'Oui' : 'Non'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="int-ejac" className="block text-xs font-medium mb-1">
                Éjaculation
              </label>
              <select
                id="int-ejac"
                value={ejaculation}
                onChange={(e) => setEjaculation(e.target.value as EjaculationType)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
              >
                {(Object.keys(EJACULATION_LABELS) as EjaculationType[]).map((k) => (
                  <option key={k} value={k}>
                    {EJACULATION_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="int-contra" className="block text-xs font-medium mb-1">
                Contraception utilisée
              </label>
              <input
                id="int-contra"
                type="text"
                value={contraceptionUsed}
                onChange={(e) => setContraceptionUsed(e.target.value)}
                placeholder="Ex: Pilule, DIU, préservatif..."
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setEmergencyContraception((v) => !v)}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                emergencyContraception
                  ? 'border-[var(--cc-crimson)] bg-rose-50 dark:bg-rose-950/40 text-[var(--cc-crimson)]'
                  : 'border-[var(--cc-border)] bg-[var(--cc-bg)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="h-4 w-4" />
                Prise d&apos;une contraception d&apos;urgence
              </span>
              <span className="font-semibold">{emergencyContraception ? 'Oui' : 'Non'}</span>
            </button>

            {emergencyContraception && (
              <div>
                <label htmlFor="int-emerg-dt" className="block text-xs font-medium mb-1">
                  Date et heure de prise
                </label>
                <input
                  id="int-emerg-dt"
                  type="datetime-local"
                  value={emergencyDateTime}
                  onChange={(e) => setEmergencyDateTime(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="int-notes" className="block text-xs font-medium mb-1">
              Observations personnelles
            </label>
            <textarea
              id="int-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes personnelles confidentielles..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Mettre à jour' : 'Enregistrer ce rapport'}
          </button>
        </form>

        {/* History list */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--cc-surface)] border border-[var(--cc-border)] w-fit">
            {[
              { id: 'all', label: 'Tous' },
              { id: 'protected', label: 'Protégés' },
              { id: 'unprotected', label: 'Non protégés' },
              { id: 'emergency', label: 'Urgence' },
            ].map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id as typeof filter)}
                  className={`relative min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-white'
                      : 'text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="intimacy-filter-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-[var(--cc-primary)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {filteredLogs.length === 0 ? (
            <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-10 text-center">
              <Heart className="h-8 w-8 mx-auto text-[var(--cc-primary)] mb-3 opacity-80" />
              <p className="text-sm font-semibold mb-1">Aucun rapport enregistré</p>
              <p className="text-xs text-[var(--cc-text-muted)]">
                Utilisez le formulaire à côté pour enregistrer un rapport en toute confidentialité.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {filteredLogs.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                    className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 sm:p-5 flex items-start justify-between gap-4"
                  >
                  <div className="space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      <span className="tabular-nums">{formatFrenchDate(item.date)}</span>
                      {item.time && (
                        <span className="font-mono-num text-xs text-[var(--cc-text-muted)]">
                          · {item.time}
                        </span>
                      )}
                      <span
                        className={
                          item.protected ? 'text-[var(--cc-primary)]' : 'text-[var(--cc-crimson)]'
                        }
                      >
                        · {item.protected ? 'Protégé' : 'Non protégé'}
                      </span>
                    </div>

                    <p className="text-[var(--cc-text-muted)]">
                      Préservatif :{' '}
                      {item.condomUsed
                        ? item.condomCorrectlyUsed
                          ? 'Oui (usage correct)'
                          : 'Oui (incident signalé)'
                        : 'Non'}
                      {' · '}
                      Éjaculation : {EJACULATION_LABELS[item.ejaculation]}
                      {item.contraceptionUsed ? ` · Contraception : ${item.contraceptionUsed}` : ''}
                    </p>

                    {item.emergencyContraception && (
                      <p className="text-[var(--cc-crimson)] font-medium">
                        Contraception d&apos;urgence prise
                        {item.emergencyDateTime ? ` le ${item.emergencyDateTime.replace('T', ' à ')}` : ''}
                      </p>
                    )}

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
                      onClick={() => deleteIntimacyLog(item.id)}
                      aria-label="Supprimer"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[var(--cc-crimson)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  ChevronDown,
  Cloud,
  Download,
  Edit3,
  LogOut,
  Moon,
  Pill,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Smartphone,
} from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { PWAInstallButton } from './PWAInstallButton';
import { PrivateArchiveVault } from './PrivateArchiveVault';
import { exportCycleCarePdf } from '../lib/pdfExport';
import { SPRING_SNAPPY } from './MotionPrimitives';
import {
  REMINDER_TYPE_LABELS,
  Reminder,
  ReminderFrequency,
  ReminderType,
  ThemeMode,
} from '../types/cycleCare';

export function RemindersPrivacyView() {
  const {
    user,
    profile,
    dailyLogs,
    intimacyLogs,
    contraceptionLogs,
    pregnancyTests,
    reminders,
    analysis,
    theme,
    showToast,
    signInWithGoogle,
    signOutUser,
    updateGeneralProfile,
    addReminder,
    updateReminder,
    deleteReminder,
    deleteAccountAndData,
  } = useCycleCare();

  const [subTab, setSubTab] = useState<'reminders' | 'settings'>('reminders');
  const [showCustomForm, setShowCustomForm] = useState(false);

  // Reminder form state
  const [remEditingId, setRemEditingId] = useState<string | null>(null);
  const [remType, setRemType] = useState<ReminderType>('regles');
  const [remTitle, setRemTitle] = useState('Prochaines règles estimées');
  const [remTime, setRemTime] = useState('09:00');
  const [remDaysBefore, setRemDaysBefore] = useState(2);
  const [remTargetDate, setRemTargetDate] = useState('');
  const [remFreq, setRemFreq] = useState<ReminderFrequency>('cycle');
  const [remNotes, setRemNotes] = useState('');

  // Settings state
  const [cycleLen, setCycleLen] = useState(profile.defaultCycleLength);
  const [periodLen, setPeriodLen] = useState(profile.defaultPeriodLength);
  const [includeIntimacyPdf, setIncludeIntimacyPdf] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [busy, setBusy] = useState(false);

  const handleReminderTypeChange = (nextType: ReminderType) => {
    setRemType(nextType);
    if (!remEditingId) {
      setRemTitle(REMINDER_TYPE_LABELS[nextType]);
      if (nextType === 'contraception' || nextType === 'saisie_quotidienne') {
        setRemFreq('quotidien');
      } else if (nextType === 'regles') {
        setRemFreq('cycle');
      } else {
        setRemFreq('ponctuel');
      }
    }
  };

  const resetReminderForm = () => {
    setRemEditingId(null);
    setRemType('regles');
    setRemTitle('Prochaines règles estimées');
    setRemTime('09:00');
    setRemDaysBefore(2);
    setRemTargetDate('');
    setRemFreq('cycle');
    setRemNotes('');
    setShowCustomForm(false);
  };

  const handleEditReminder = (r: Reminder) => {
    setRemEditingId(r.id);
    setRemType(r.type);
    setRemTitle(r.title);
    setRemTime(r.time || '09:00');
    setRemDaysBefore(r.daysBefore);
    setRemTargetDate(r.targetDate);
    setRemFreq(r.frequency);
    setRemNotes(r.notes);
    setShowCustomForm(true);
  };

  const handleQuickPreset = async (preset: 'pilule' | 'regles' | 'soir') => {
    setBusy(true);
    try {
      if (preset === 'pilule') {
        await addReminder({
          type: 'contraception',
          title: 'Prise de pilule',
          time: '08:00',
          daysBefore: 0,
          targetDate: '',
          frequency: 'quotidien',
          enabled: true,
          notes: '',
        });
      } else if (preset === 'regles') {
        await addReminder({
          type: 'regles',
          title: 'Prochaines règles estimées',
          time: '09:00',
          daysBefore: 2,
          targetDate: '',
          frequency: 'cycle',
          enabled: true,
          notes: '',
        });
      } else {
        await addReminder({
          type: 'saisie_quotidienne',
          title: 'Saisie du soir',
          time: '21:00',
          daysBefore: 0,
          targetDate: '',
          frequency: 'quotidien',
          enabled: true,
          notes: '',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    setBusy(true);
    try {
      const payload = {
        type: remType,
        title: remTitle.trim(),
        time: remTime,
        daysBefore: remDaysBefore,
        targetDate: remTargetDate,
        frequency: remFreq,
        enabled: true,
        notes: remNotes,
      };
      if (remEditingId) {
        await updateReminder(remEditingId, payload);
      } else {
        await addReminder(payload);
      }
      resetReminderForm();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReminder = async (r: Reminder) => {
    await updateReminder(r.id, {
      type: r.type,
      title: r.title,
      time: r.time,
      daysBefore: r.daysBefore,
      targetDate: r.targetDate,
      frequency: r.frequency,
      enabled: !r.enabled,
      notes: r.notes,
    });
  };

  const handleRequestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      showToast('Les notifications navigateur ne sont pas disponibles ici ; les rappels restent actifs dans l’application.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      showToast('Notifications activées sur ce navigateur.');
    } else {
      showToast('Autorisation refusée ; les rappels restent affichés dans votre tableau de bord.');
    }
  };

  const handleExportPdf = () => {
    exportCycleCarePdf({
      profile,
      analysis,
      dailyLogs,
      intimacyLogs,
      contraceptionLogs,
      pregnancyTests,
      includeIntimacyDetails: includeIntimacyPdf,
    });
    showToast('Document PDF généré et téléchargé.');
  };

  const handleDeleteAllData = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'SUPPRIMER') {
      showToast('Tapez SUPPRIMER pour confirmer.');
      return;
    }
    setBusy(true);
    try {
      await deleteAccountAndData();
      setDeleteConfirmText('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Réglages &amp; rappels
          </h1>
          <p className="text-sm text-[var(--cc-text-muted)]">
            Activez un rappel en un clic ou ajustez votre cycle et vos sauvegardes.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--cc-surface)] border border-[var(--cc-border)] backdrop-blur-md w-fit">
          <button
            type="button"
            onClick={() => setSubTab('reminders')}
            className={`relative min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'reminders'
                ? 'text-white'
                : 'text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
            }`}
          >
            {subTab === 'reminders' && (
              <motion.span
                layoutId="settings-subtab"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-[var(--cc-primary)]"
              />
            )}
            <span className="relative z-10">Rappels</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('settings')}
            className={`relative min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'settings'
                ? 'text-white'
                : 'text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
            }`}
          >
            {subTab === 'settings' && (
              <motion.span
                layoutId="settings-subtab"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-[var(--cc-primary)]"
              />
            )}
            <span className="relative z-10">Réglages, PDF &amp; cloud</span>
          </button>
        </div>
      </div>

      {subTab === 'reminders' && (
        <div className="space-y-5">
          {/* 1-Click Quick Reminder Presets */}
          <section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold">Ajouter en 1 clic</h2>
              <button
                type="button"
                onClick={handleRequestBrowserNotifications}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs font-semibold hover:bg-[var(--cc-surface-alt)] whitespace-nowrap shrink-0 w-fit"
              >
                Autoriser les alertes navigateur
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={busy}
                onClick={() => handleQuickPreset('pilule')}
                className="min-h-[54px] px-4 py-3 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:bg-[var(--cc-surface-alt)] flex items-center gap-3 text-left transition-colors"
              >
                <Pill className="h-4 w-4 text-[var(--cc-primary)] shrink-0" />
                <div>
                  <p className="text-xs font-semibold">+ Rappel pilule</p>
                  <p className="text-[11px] text-[var(--cc-text-muted)]">Chaque jour à 08h00</p>
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={busy}
                onClick={() => handleQuickPreset('regles')}
                className="min-h-[54px] px-4 py-3 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:bg-[var(--cc-surface-alt)] flex items-center gap-3 text-left transition-colors"
              >
                <Bell className="h-4 w-4 text-[var(--cc-crimson)] shrink-0" />
                <div>
                  <p className="text-xs font-semibold">+ Prochaines règles</p>
                  <p className="text-[11px] text-[var(--cc-text-muted)]">2 jours avant à 09h00</p>
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={busy}
                onClick={() => handleQuickPreset('soir')}
                className="min-h-[54px] px-4 py-3 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:bg-[var(--cc-surface-alt)] flex items-center gap-3 text-left transition-colors"
              >
                <Sparkles className="h-4 w-4 text-[var(--cc-primary)] shrink-0" />
                <div>
                  <p className="text-xs font-semibold">+ Saisie du soir</p>
                  <p className="text-[11px] text-[var(--cc-text-muted)]">Chaque jour à 21h00</p>
                </div>
              </motion.button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (remEditingId) {
                  resetReminderForm();
                } else {
                  setShowCustomForm((v) => !v);
                }
              }}
              className="text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1 pt-1"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showCustomForm ? 'rotate-180' : ''}`}
              />
              {remEditingId ? 'Fermer la modification' : 'Autre rappel personnalisé'}
            </button>

            <AnimatePresence initial={false}>
              {showCustomForm && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22 }}
                  onSubmit={handleSubmitReminder}
                  className="overflow-hidden pt-3 border-t border-[var(--cc-border)] space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Type de rappel</label>
                      <select
                        value={remType}
                        onChange={(e) => handleReminderTypeChange(e.target.value as ReminderType)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
                      >
                        {(Object.keys(REMINDER_TYPE_LABELS) as ReminderType[]).map((k) => (
                          <option key={k} value={k}>
                            {REMINDER_TYPE_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nom du rappel</label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={remTitle}
                        onChange={(e) => setRemTitle(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Heure</label>
                      <input
                        type="time"
                        value={remTime}
                        onChange={(e) => setRemTime(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Fréquence</label>
                      <select
                        value={remFreq}
                        onChange={(e) => setRemFreq(e.target.value as ReminderFrequency)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
                      >
                        <option value="quotidien">Quotidien</option>
                        <option value="cycle">Chaque cycle</option>
                        <option value="ponctuel">Date précise</option>
                      </select>
                    </div>
                    {remType === 'regles' && (
                      <div>
                        <label className="block text-xs font-medium mb-1">Jours avant</label>
                        <input
                          type="number"
                          min={0}
                          max={14}
                          value={remDaysBefore}
                          onChange={(e) => setRemDaysBefore(Number(e.target.value))}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
                        />
                      </div>
                    )}
                    {remFreq === 'ponctuel' && (
                      <div>
                        <label className="block text-xs font-medium mb-1">Date prévue</label>
                        <input
                          type="date"
                          value={remTargetDate}
                          onChange={(e) => setRemTargetDate(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={500}
                      value={remNotes}
                      onChange={(e) => setRemNotes(e.target.value)}
                      placeholder="Note facultative (ex : avec un verre d'eau)"
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                      {remEditingId ? 'Mettre à jour' : 'Enregistrer'}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </section>

          {/* Active Reminders List */}
          {reminders.length === 0 ? (
            <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-10 text-center">
              <Bell className="h-8 w-8 mx-auto text-[var(--cc-primary)] mb-3 opacity-80" />
              <p className="text-sm font-semibold mb-1">Aucun rappel configuré</p>
              <p className="text-xs text-[var(--cc-text-muted)]">
                Touchez un bouton ci-dessus pour créer votre premier rappel en un instant.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reminders.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-4 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <p className="text-sm font-semibold">{r.title}</p>
                    <p className="text-[var(--cc-text-muted)]">
                      {REMINDER_TYPE_LABELS[r.type]} · {r.time || '09:00'}
                      {r.type === 'regles' ? ` · ${r.daysBefore} j avant` : ''}
                      {r.targetDate ? ` · ${r.targetDate}` : ''}
                    </p>
                    {r.notes && <p className="text-[var(--cc-text)]">{r.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleReminder(r)}
                      className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                        r.enabled
                          ? 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]'
                          : 'bg-[var(--cc-bg)] border-[var(--cc-border)] text-[var(--cc-text-muted)]'
                      }`}
                    >
                      {r.enabled ? 'Actif' : 'Inactif'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditReminder(r)}
                      aria-label="Modifier"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-[var(--cc-surface-alt)] text-[var(--cc-text-muted)]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReminder(r.id)}
                      aria-label="Supprimer"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[var(--cc-crimson)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Appearance & Cycle Defaults */}
          <section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold">Apparence et durée du cycle</h2>

            <div>
              <span className="block text-xs font-medium mb-2">Thème</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'light', label: 'Clair', icon: Sun },
                    { id: 'dark', label: 'Sombre', icon: Moon },
                    { id: 'system', label: 'Système', icon: ShieldCheck },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateGeneralProfile({ theme: item.id as ThemeMode })}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                        theme === item.id
                          ? 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]'
                          : 'bg-[var(--cc-bg)] border-[var(--cc-border)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Durée de cycle (jours)
                </label>
                <input
                  type="number"
                  min={18}
                  max={60}
                  value={cycleLen}
                  onChange={(e) => setCycleLen(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Durée de règles (jours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={periodLen}
                  onChange={(e) => setPeriodLen(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm font-mono-num"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await updateGeneralProfile({
                  defaultCycleLength: cycleLen,
                  defaultPeriodLength: periodLen,
                });
                showToast('Paramètres de cycle enregistrés.');
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors"
            >
              Enregistrer
            </button>
          </section>

          {/* Optional Cloud Sync */}
          <section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold inline-flex items-center gap-2">
                <Cloud className="h-5 w-5 text-[var(--cc-primary)]" />
                Sauvegarde cloud
              </h2>
              <span className="text-xs text-[var(--cc-text-muted)]">
                {user ? 'Synchronisée' : 'Locale (automatique)'}
              </span>
            </div>

            <p className="text-xs text-[var(--cc-text-muted)]">
              Tout est enregistré automatiquement sur cet appareil. Connectez votre compte Google si vous souhaitez retrouver vos données sur un autre téléphone.
            </p>

            {user ? (
              <div className="space-y-3 pt-1">
                <p className="text-xs font-medium">
                  Connectée avec : <span className="text-[var(--cc-primary)]">{user.email}</span>
                </p>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[var(--cc-surface-alt)]"
                >
                  <LogOut className="h-4 w-4" />
                  Revenir au mode local seul
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center gap-2"
              >
                <Cloud className="h-4 w-4" />
                Activer la sauvegarde Google
              </button>
            )}
          </section>

          {/* PDF Export */}
          <section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Exporter en PDF</h2>
            <p className="text-xs text-[var(--cc-text-muted)]">
              Téléchargez un résumé clair de vos cycles et symptômes pour vos rendez-vous médicaux.
            </p>

            <button
              type="button"
              onClick={() => setIncludeIntimacyPdf((v) => !v)}
              className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs font-medium ${
                includeIntimacyPdf
                  ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                  : 'border-[var(--cc-border)] bg-[var(--cc-bg)]'
              }`}
            >
              <span>Inclure l&apos;historique des rapports dans le PDF</span>
              <span className="font-semibold">{includeIntimacyPdf ? 'Oui' : 'Non'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Télécharger mon bilan PDF
            </button>
          </section>

          {/* Install as Mobile App (iPhone / Android) */}
          <section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] backdrop-blur-md p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold inline-flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-[var(--cc-primary)]" />
              Installer sur iPhone &amp; Android
            </h2>
            <p className="text-xs text-[var(--cc-text-muted)]">
              Ajoutez PRUNELLE CARE sur votre écran d&apos;accueil pour l&apos;utiliser en plein écran comme une application.
            </p>
            <PWAInstallButton variant="full" alwaysShowGuideFallback />
          </section>

          <PrivateArchiveVault />

          {/* Clear all data */}
          <section className="lg:col-span-2 rounded-2xl border border-rose-300 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/30 backdrop-blur-md p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[var(--cc-crimson)]">
              Effacer toutes mes données
            </h2>
            <p className="text-xs text-[var(--cc-text-muted)]">
              Supprime tout votre historique enregistré sur cet appareil (et sur votre sauvegarde cloud si activée).
            </p>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder='Tapez "SUPPRIMER" pour confirmer'
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-900 bg-[var(--cc-bg)] text-sm"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteAllData}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cc-crimson)] text-white text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                Tout effacer
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

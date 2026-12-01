import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Droplets,
  Heart,
  Pill,
  Plus,
  Sparkles,
  Trash2,
  X,
  Edit3,
  AlertCircle,
  Check,
} from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO, SPRING_SOFT, SPRING_SNAPPY } from './MotionPrimitives';
import { formatFrenchDate } from '../lib/cycleEngine';
import {
  CONTRACEPTION_EVENT_LABELS,
  CONTRACEPTION_LOG_METHOD_LABELS,
  ContraceptionEventType,
  ContraceptionLogMethod,
  DISCHARGE_LABELS,
  DischargeType,
  EJACULATION_LABELS,
  EjaculationType,
  FLOW_LABELS,
  FlowIntensity,
  IntimacyLog,
  PERIOD_STATUS_LABELS,
  PREGNANCY_RESULT_LABELS,
  PeriodStatus,
  PregnancyTestResult,
  SYMPTOMS_CATALOG,
  SymptomSelection,
  parseSymptomsList,
  serializeSymptomsList,
} from '../types/cycleCare';

type SheetTab = 'cycle' | 'symptoms' | 'intimacy' | 'extra';

interface DayEditorSheetProps {
  dateStr: string | null;
  initialTab?: SheetTab;
  onClose: () => void;
}

export function DayEditorSheet({ dateStr, initialTab = 'cycle', onClose }: DayEditorSheetProps) {
  const {
    profile,
    dailyLogs,
    intimacyLogs,
    contraceptionLogs,
    pregnancyTests,
    saveDailyLog,
    deleteDailyLog,
    addIntimacyLog,
    updateIntimacyLog,
    deleteIntimacyLog,
    addContraceptionLog,
    deleteContraceptionLog,
    addPregnancyTest,
    deletePregnancyTest,
  } = useCycleCare();

  const [activeTab, setActiveTab] = useState<SheetTab>(initialTab);
  const [saving, setSaving] = useState(false);

  // Daily log state
  const [periodStatus, setPeriodStatus] = useState<PeriodStatus>('none');
  const [flowIntensity, setFlowIntensity] = useState<FlowIntensity>('none');
  const [spotting, setSpotting] = useState(false);
  const [discharge, setDischarge] = useState<DischargeType>('aucune');
  const [periodLate, setPeriodLate] = useState(false);
  const [selectedSymptoms, setSelectedSymptoms] = useState<SymptomSelection[]>([]);
  const [dailyNotes, setDailyNotes] = useState('');

  // Intimacy form state
  const [editingIntimacyId, setEditingIntimacyId] = useState<string | null>(null);
  const [intTime, setIntTime] = useState('');
  const [intProtected, setIntProtected] = useState(true);
  const [intCondomUsed, setIntCondomUsed] = useState(true);
  const [intCondomCorrect, setIntCondomCorrect] = useState(true);
  const [intEjaculation, setIntEjaculation] = useState<EjaculationType>('externe');
  const [intContraUsed, setIntContraUsed] = useState('');
  const [intEmergency, setIntEmergency] = useState(false);
  const [intEmergencyDt, setIntEmergencyDt] = useState('');
  const [intNotes, setIntNotes] = useState('');

  // Contraception & Pregnancy test quick form state
  const [contraMethod, setContraMethod] = useState<ContraceptionLogMethod>('pilule');
  const [contraEvent, setContraEvent] = useState<ContraceptionEventType>('prise');
  const [contraTime, setContraTime] = useState('08:00');
  const [contraNotes, setContraNotes] = useState('');

  const [testResult, setTestResult] = useState<PregnancyTestResult>('negatif');
  const [testNotes, setTestNotes] = useState('');

  const existingDaily = dateStr ? dailyLogs.find((d) => d.date === dateStr) : undefined;
  const dayIntimacy = dateStr ? intimacyLogs.filter((i) => i.date === dateStr) : [];
  const dayContraception = dateStr ? contraceptionLogs.filter((c) => c.date === dateStr) : [];
  const dayTests = dateStr ? pregnancyTests.filter((t) => t.date === dateStr) : [];

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, dateStr]);

  useEffect(() => {
    if (!dateStr) return;
    if (existingDaily) {
      setPeriodStatus(existingDaily.periodStatus);
      setFlowIntensity(existingDaily.flowIntensity);
      setSpotting(existingDaily.spotting);
      setDischarge(existingDaily.discharge);
      setPeriodLate(existingDaily.periodLate);
      setSelectedSymptoms(parseSymptomsList(existingDaily.symptoms));
      setDailyNotes(existingDaily.notes);
    } else {
      setPeriodStatus('none');
      setFlowIntensity('none');
      setSpotting(false);
      setDischarge('aucune');
      setPeriodLate(false);
      setSelectedSymptoms([]);
      setDailyNotes('');
    }
    setEditingIntimacyId(null);
    setIntTime('');
    setIntProtected(true);
    setIntCondomUsed(true);
    setIntCondomCorrect(true);
    setIntEjaculation('externe');
    setIntContraUsed(
      profile?.contraceptionMethod && profile.contraceptionMethod !== 'aucune'
        ? profile.contraceptionMethod
        : ''
    );
    setIntEmergency(false);
    setIntEmergencyDt('');
    setIntNotes('');
  }, [dateStr, existingDaily, profile?.contraceptionMethod]);

  if (!dateStr) return null;

  const toggleSymptom = (id: string) => {
    setSelectedSymptoms((prev) => {
      const exists = prev.find((s) => s.id === id);
      if (exists) {
        return prev.filter((s) => s.id !== id);
      }
      if (prev.length >= 15) return prev;
      return [...prev, { id, intensity: 1 }];
    });
  };

  const setSymptomIntensity = (id: string, intensity: 1 | 2 | 3) => {
    setSelectedSymptoms((prev) =>
      prev.map((s) => (s.id === id ? { ...s, intensity } : s))
    );
  };

  const handleSaveDaily = async () => {
    setSaving(true);
    try {
      let resolvedFlow = flowIntensity;
      if (periodStatus !== 'none' && flowIntensity === 'none') {
        resolvedFlow = 'moyenne';
      }
      await saveDailyLog({
        date: dateStr,
        periodStatus,
        flowIntensity: resolvedFlow,
        spotting,
        discharge,
        periodLate,
        symptoms: serializeSymptomsList(selectedSymptoms),
        notes: dailyNotes,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEditIntimacy = (item: IntimacyLog) => {
    setEditingIntimacyId(item.id);
    setIntTime(item.time);
    setIntProtected(item.protected);
    setIntCondomUsed(item.condomUsed);
    setIntCondomCorrect(item.condomCorrectlyUsed);
    setIntEjaculation(item.ejaculation);
    setIntContraUsed(item.contraceptionUsed);
    setIntEmergency(item.emergencyContraception);
    setIntEmergencyDt(item.emergencyDateTime);
    setIntNotes(item.notes);
  };

  const handleSaveIntimacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        date: dateStr,
        time: intTime,
        protected: intProtected,
        condomUsed: intCondomUsed,
        condomCorrectlyUsed: intCondomUsed ? intCondomCorrect : false,
        ejaculation: intEjaculation,
        contraceptionUsed: intContraUsed,
        emergencyContraception: intEmergency,
        emergencyDateTime: intEmergency ? intEmergencyDt : '',
        notes: intNotes,
      };
      if (editingIntimacyId) {
        await updateIntimacyLog(editingIntimacyId, payload);
        setEditingIntimacyId(null);
      } else {
        await addIntimacyLog(payload);
      }
      setIntTime('');
      setIntNotes('');
      setIntEmergency(false);
      setIntEmergencyDt('');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveContraception = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addContraceptionLog({
        method: contraMethod,
        eventType: contraEvent,
        date: dateStr,
        time: contraTime,
        notes: contraNotes,
      });
      setContraNotes('');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addPregnancyTest({
        date: dateStr,
        result: testResult,
        notes: testNotes,
      });
      setTestNotes('');
    } finally {
      setSaving(false);
    }
  };

  const sheetTabs: {
    id: SheetTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'cycle', label: 'Cycle & flux', icon: Droplets },
    { id: 'symptoms', label: `Symptômes (${selectedSymptoms.length})`, icon: Sparkles },
    { id: 'intimacy', label: `Rapports (${dayIntimacy.length})`, icon: Heart },
    { id: 'extra', label: 'Contraception & Test', icon: Pill },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-black/45 backdrop-blur-xs"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`Événements du ${formatFrenchDate(dateStr)}`}
        initial={{ opacity: 0, y: 44, x: 24 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        exit={{ opacity: 0, y: 36, x: 24 }}
        transition={SPRING_SOFT}
        className="w-full md:max-w-xl bg-[var(--cc-bg)] text-[var(--cc-text)] rounded-t-3xl md:rounded-t-none md:rounded-l-2xl border-t md:border-l border-[var(--cc-border)] max-h-[92dvh] md:max-h-screen flex flex-col shadow-2xl"
      >
        {/* Mobile drag handle */}
        <div className="md:hidden w-10 h-1.5 bg-[var(--cc-border)] rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--cc-border)] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[var(--cc-text-muted)]">Journal de la journée</p>
            <h2 className="font-display text-xl font-semibold">
              {formatFrenchDate(dateStr, 'EEEE d MMMM yyyy')}
            </h2>
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--cc-border)] hover:bg-[var(--cc-surface)] transition-colors"
          >
            <X className="h-5 w-5" />
          </motion.button>
        </div>

        {/* Segmented tabs with shared spring indicator */}
        <div className="px-6 pt-3 pb-2 border-b border-[var(--cc-border)] flex items-center gap-1.5 overflow-x-auto">
          {sheetTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'bg-[var(--cc-surface)] text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="day-sheet-tab-bg"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg bg-[var(--cc-primary)]"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="space-y-6"
            >
          {activeTab === 'cycle' && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-2">Statut des règles</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['none', 'start', 'ongoing', 'end'] as PeriodStatus[]).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => {
                        setPeriodStatus(status);
                        if (status !== 'none' && flowIntensity === 'none') {
                          setFlowIntensity('moyenne');
                        }
                        if (status === 'none') {
                          setFlowIntensity('none');
                        }
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors ${
                        periodStatus === status
                          ? 'border-[var(--cc-crimson)] bg-rose-50 dark:bg-rose-950/50 text-[var(--cc-crimson)]'
                          : 'border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text)]'
                      }`}
                    >
                      {PERIOD_STATUS_LABELS[status]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">Intensité des saignements</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['none', 'legere', 'moyenne', 'abondante'] as FlowIntensity[]).map((flow) => (
                    <button
                      key={flow}
                      type="button"
                      onClick={() => {
                        setFlowIntensity(flow);
                        if (flow !== 'none' && periodStatus === 'none') {
                          setPeriodStatus('ongoing');
                        }
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                        flowIntensity === flow
                          ? 'border-[var(--cc-crimson)] bg-[var(--cc-crimson)] text-white'
                          : 'border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text)]'
                      }`}
                    >
                      {FLOW_LABELS[flow]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSpotting((v) => !v)}
                  className={`min-h-[48px] px-4 py-3 rounded-xl border flex items-center justify-between text-sm transition-colors ${
                    spotting
                      ? 'border-[var(--cc-crimson)] bg-rose-50 dark:bg-rose-950/40'
                      : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                  }`}
                >
                  <span>Spotting (petits saignements)</span>
                  <span className="text-xs font-semibold">{spotting ? 'Oui' : 'Non'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPeriodLate((v) => !v)}
                  className={`min-h-[48px] px-4 py-3 rounded-xl border flex items-center justify-between text-sm transition-colors ${
                    periodLate
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                      : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                  }`}
                >
                  <span>Retard des règles</span>
                  <span className="text-xs font-semibold">{periodLate ? 'Signalé' : 'Non'}</span>
                </button>
              </div>

              <div>
                <label htmlFor="day-discharge" className="block text-sm font-semibold mb-2">
                  Pertes vaginales
                </label>
                <select
                  id="day-discharge"
                  value={discharge}
                  onChange={(e) => setDischarge(e.target.value as DischargeType)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                >
                  {(Object.keys(DISCHARGE_LABELS) as DischargeType[]).map((key) => (
                    <option key={key} value={key}>
                      {DISCHARGE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="day-notes" className="block text-sm font-semibold mb-2">
                  Observations personnelles
                </label>
                <textarea
                  id="day-notes"
                  rows={3}
                  value={dailyNotes}
                  onChange={(e) => setDailyNotes(e.target.value)}
                  placeholder="Notes libres sur votre ressenti, flux ou contexte..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                {existingDaily ? (
                  <button
                    type="button"
                    onClick={() => deleteDailyLog(dateStr)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-900 text-[var(--cc-crimson)] text-sm font-medium inline-flex items-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                    Supprimer ce jour
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDaily}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'symptoms' && (
            <div className="space-y-5">
              <p className="text-xs text-[var(--cc-text-muted)]">
                Sélectionnez un ou plusieurs symptômes et ajustez leur intensité (1 : légère, 2 : modérée, 3 : intense).
              </p>

              <div className="space-y-2.5">
                {SYMPTOMS_CATALOG.map((sym) => {
                  const found = selectedSymptoms.find((s) => s.id === sym.id);
                  const active = Boolean(found);
                  return (
                    <div
                      key={sym.id}
                      className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        active
                          ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                          : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSymptom(sym.id)}
                        className="flex items-center gap-3 text-left min-h-[36px] flex-1"
                      >
                        <span
                          className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[var(--cc-primary)] border-[var(--cc-primary)] text-white'
                              : 'border-[var(--cc-border)] bg-[var(--cc-bg)]'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span className="text-sm font-medium">{sym.label}</span>
                      </button>

                      {active && found && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {([1, 2, 3] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setSymptomIntensity(sym.id, lvl)}
                              className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                                found.intensity === lvl
                                  ? 'bg-[var(--cc-primary)] text-white'
                                  : 'bg-[var(--cc-bg)] border border-[var(--cc-border)] text-[var(--cc-text-muted)]'
                              }`}
                            >
                              {lvl === 1 ? 'Légère' : lvl === 2 ? 'Modérée' : 'Intense'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <label htmlFor="sym-notes" className="block text-sm font-semibold mb-2">
                  Observations sur les symptômes
                </label>
                <textarea
                  id="sym-notes"
                  rows={2}
                  value={dailyNotes}
                  onChange={(e) => setDailyNotes(e.target.value)}
                  placeholder="Précisions complémentaires..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDaily}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {saving ? 'Enregistrement...' : 'Enregistrer les symptômes'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'intimacy' && (
            <div className="space-y-6">
              {dayIntimacy.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold">
                    Rapports enregistrés ce jour ({dayIntimacy.length})
                  </h3>
                  {dayIntimacy.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 text-xs">
                        <p className="text-sm font-semibold">
                          {item.protected ? 'Rapport protégé' : 'Rapport non protégé'}
                          {item.time ? ` · ${item.time}` : ''}
                        </p>
                        <p className="text-[var(--cc-text-muted)]">
                          Préservatif : {item.condomUsed ? (item.condomCorrectlyUsed ? 'Oui (usage correct)' : 'Oui (incident signalé)') : 'Non'}
                          {' · '}
                          Éjaculation : {EJACULATION_LABELS[item.ejaculation]}
                        </p>
                        {item.contraceptionUsed && (
                          <p className="text-[var(--cc-text-muted)]">
                            Contraception : {item.contraceptionUsed}
                          </p>
                        )}
                        {item.emergencyContraception && (
                          <p className="text-[var(--cc-crimson)] font-medium">
                            Contraception d&apos;urgence prise
                            {item.emergencyDateTime ? ` (${item.emergencyDateTime})` : ''}
                          </p>
                        )}
                        {item.notes && <p className="text-[var(--cc-text)] pt-1">{item.notes}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditIntimacy(item)}
                          aria-label="Modifier ce rapport"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[var(--cc-surface-alt)] text-[var(--cc-text-muted)]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteIntimacyLog(item.id)}
                          aria-label="Supprimer ce rapport"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[var(--cc-crimson)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSaveIntimacy} className="space-y-4 pt-2 border-t border-[var(--cc-border)]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    {editingIntimacyId ? 'Modifier le rapport' : 'Ajouter un rapport'}
                  </h3>
                  {editingIntimacyId && (
                    <button
                      type="button"
                      onClick={() => setEditingIntimacyId(null)}
                      className="text-xs text-[var(--cc-primary)] underline"
                    >
                      Annuler la modification
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Heure (facultatif)</label>
                    <input
                      type="time"
                      value={intTime}
                      onChange={(e) => setIntTime(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Protection</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setIntProtected(true)}
                        className={`min-h-[44px] rounded-xl border text-xs font-medium ${
                          intProtected
                            ? 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]'
                            : 'bg-[var(--cc-surface)] border-[var(--cc-border)]'
                        }`}
                      >
                        Protégé
                      </button>
                      <button
                        type="button"
                        onClick={() => setIntProtected(false)}
                        className={`min-h-[44px] rounded-xl border text-xs font-medium ${
                          !intProtected
                            ? 'bg-[var(--cc-crimson)] text-white border-[var(--cc-crimson)]'
                            : 'bg-[var(--cc-surface)] border-[var(--cc-border)]'
                        }`}
                      >
                        Non protégé
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setIntCondomUsed((v) => !v)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                      intCondomUsed
                        ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                        : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                    }`}
                  >
                    <span>Préservatif utilisé</span>
                    <span>{intCondomUsed ? 'Oui' : 'Non'}</span>
                  </button>

                  {intCondomUsed && (
                    <button
                      type="button"
                      onClick={() => setIntCondomCorrect((v) => !v)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                        intCondomCorrect
                          ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                          : 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                      }`}
                    >
                      <span>Utilisé correctement</span>
                      <span>{intCondomCorrect ? 'Oui' : 'Non'}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Éjaculation</label>
                    <select
                      value={intEjaculation}
                      onChange={(e) => setIntEjaculation(e.target.value as EjaculationType)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                    >
                      {(Object.keys(EJACULATION_LABELS) as EjaculationType[]).map((k) => (
                        <option key={k} value={k}>
                          {EJACULATION_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Contraception utilisée</label>
                    <input
                      type="text"
                      value={intContraUsed}
                      onChange={(e) => setIntContraUsed(e.target.value)}
                      placeholder="Ex: Pilule, DIU, aucune..."
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setIntEmergency((v) => !v)}
                    className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                      intEmergency
                        ? 'border-[var(--cc-crimson)] bg-rose-50 dark:bg-rose-950/40'
                        : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                    }`}
                  >
                    <span>Prise d&apos;une contraception d&apos;urgence</span>
                    <span>{intEmergency ? 'Oui' : 'Non'}</span>
                  </button>
                  {intEmergency && (
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Date et heure de prise
                      </label>
                      <input
                        type="datetime-local"
                        value={intEmergencyDt}
                        onChange={(e) => setIntEmergencyDt(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Observations personnelles</label>
                  <textarea
                    rows={2}
                    value={intNotes}
                    onChange={(e) => setIntNotes(e.target.value)}
                    placeholder="Notes confidentielles..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {editingIntimacyId ? 'Mettre à jour le rapport' : 'Ajouter ce rapport'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'extra' && (
            <div className="space-y-6">
              {/* Contraception section */}
              <form onSubmit={handleSaveContraception} className="space-y-3">
                <h3 className="text-sm font-semibold">Contraception ce jour</h3>
                {dayContraception.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {dayContraception.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <span className="font-semibold">
                            {CONTRACEPTION_LOG_METHOD_LABELS[c.method]}
                          </span>
                          {' · '}
                          <span>{CONTRACEPTION_EVENT_LABELS[c.eventType]}</span>
                          {c.time ? ` · ${c.time}` : ''}
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteContraceptionLog(c.id)}
                          aria-label="Supprimer"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[var(--cc-crimson)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={contraMethod}
                    onChange={(e) => setContraMethod(e.target.value as ContraceptionLogMethod)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                  >
                    {(Object.keys(CONTRACEPTION_LOG_METHOD_LABELS) as ContraceptionLogMethod[]).map((k) => (
                      <option key={k} value={k}>
                        {CONTRACEPTION_LOG_METHOD_LABELS[k]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={contraEvent}
                    onChange={(e) => setContraEvent(e.target.value as ContraceptionEventType)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                  >
                    {(Object.keys(CONTRACEPTION_EVENT_LABELS) as ContraceptionEventType[]).map((k) => (
                      <option key={k} value={k}>
                        {CONTRACEPTION_EVENT_LABELS[k]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={contraTime}
                    onChange={(e) => setContraTime(e.target.value)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={contraNotes}
                  onChange={(e) => setContraNotes(e.target.value)}
                  placeholder="Observation contraception (facultatif)..."
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors"
                >
                  Enregistrer l&apos;événement de contraception
                </button>
              </form>

              {/* Pregnancy test section */}
              <form onSubmit={handleSaveTest} className="space-y-3 pt-5 border-t border-[var(--cc-border)]">
                <h3 className="text-sm font-semibold">Test de grossesse ce jour</h3>
                {dayTests.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {dayTests.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <span className="font-semibold">
                            Résultat : {PREGNANCY_RESULT_LABELS[t.result]}
                          </span>
                          {t.notes ? ` · ${t.notes}` : ''}
                        </div>
                        <button
                          type="button"
                          onClick={() => deletePregnancyTest(t.id)}
                          aria-label="Supprimer le test"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[var(--cc-crimson)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  {(['negatif', 'positif', 'invalide'] as PregnancyTestResult[]).map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => setTestResult(res)}
                      className={`min-h-[44px] rounded-xl border text-xs font-medium ${
                        testResult === res
                          ? 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]'
                          : 'bg-[var(--cc-surface)] border-[var(--cc-border)]'
                      }`}
                    >
                      {PREGNANCY_RESULT_LABELS[res]}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={testNotes}
                  onChange={(e) => setTestNotes(e.target.value)}
                  placeholder="Observation du test (facultatif)..."
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors"
                >
                  Enregistrer le test
                </button>
                <p className="text-[11px] text-[var(--cc-text-muted)] flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  Suivi personnel uniquement, ne constitue pas un diagnostic médical.
                </p>
              </form>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}

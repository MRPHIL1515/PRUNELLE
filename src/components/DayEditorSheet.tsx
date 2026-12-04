import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { format } from 'date-fns';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Droplets,
  Edit3,
  Heart,
  Pill,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO, SPRING_SNAPPY, SPRING_SOFT } from './MotionPrimitives';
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

  // Progressive disclosure toggles
  const [showCycleMore, setShowCycleMore] = useState(false);
  const [showIntimacyMore, setShowIntimacyMore] = useState(false);
  const [showContraMore, setShowContraMore] = useState(false);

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
      setShowCycleMore(
        existingDaily.spotting ||
          existingDaily.periodLate ||
          existingDaily.discharge !== 'aucune' ||
          Boolean(existingDaily.notes)
      );
    } else {
      setPeriodStatus('none');
      setFlowIntensity('none');
      setSpotting(false);
      setDischarge('aucune');
      setPeriodLate(false);
      setSelectedSymptoms([]);
      setDailyNotes('');
      setShowCycleMore(false);
    }
    setEditingIntimacyId(null);
    setShowIntimacyMore(false);
    setShowContraMore(false);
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
      if (exists) return prev.filter((s) => s.id !== id);
      if (prev.length >= 15) return prev;
      return [...prev, { id, intensity: 1 }];
    });
  };

  const setSymptomIntensity = (id: string, intensity: 1 | 2 | 3) => {
    setSelectedSymptoms((prev) => prev.map((s) => (s.id === id ? { ...s, intensity } : s)));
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
    if (item.time || item.emergencyContraception || item.notes || item.contraceptionUsed) {
      setShowIntimacyMore(true);
    }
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

  const handleQuickPill = async (eventType: 'prise' | 'oubli') => {
    setSaving(true);
    try {
      await addContraceptionLog({
        method: 'pilule',
        eventType,
        date: dateStr,
        time: format(new Date(), 'HH:mm'),
        notes: '',
      });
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
    { id: 'cycle', label: 'Règles', icon: Droplets },
    { id: 'symptoms', label: `Symptômes (${selectedSymptoms.length})`, icon: Sparkles },
    { id: 'intimacy', label: `Rapports (${dayIntimacy.length})`, icon: Heart },
    { id: 'extra', label: 'Pilule & Test', icon: Pill },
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
        className="w-full md:max-w-lg bg-[var(--cc-bg)] text-[var(--cc-text)] rounded-t-3xl md:rounded-t-none md:rounded-l-2xl border-t md:border-l border-[var(--cc-border)] max-h-[90dvh] md:max-h-screen flex flex-col shadow-2xl"
      >
        <div className="md:hidden w-10 h-1.5 bg-[var(--cc-border)] rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--cc-border)] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[var(--cc-text-muted)]">Saisie rapide</p>
            <h2 className="font-display text-xl font-semibold capitalize">
              {formatFrenchDate(dateStr, 'EEEE d MMMM')}
            </h2>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[var(--cc-border)] hover:bg-[var(--cc-surface)]"
          >
            <X className="h-5 w-5" />
          </motion.button>
        </div>

        {/* 4 Simple Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[var(--cc-border)] grid grid-cols-4 gap-1.5">
          {sheetTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative min-h-[40px] px-2 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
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
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                <span className="relative z-10 truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="space-y-5"
            >
              {activeTab === 'cycle' && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold mb-2">Règles ce jour ?</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['none', 'start', 'ongoing', 'end'] as PeriodStatus[]).map((status) => (
                        <motion.button
                          key={status}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => {
                            setPeriodStatus(status);
                            if (status !== 'none' && flowIntensity === 'none') {
                              setFlowIntensity('moyenne');
                            }
                            if (status === 'none') {
                              setFlowIntensity('none');
                            }
                          }}
                          className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                            periodStatus === status
                              ? 'border-[var(--cc-crimson)] bg-[var(--cc-crimson)] text-white'
                              : 'border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text)]'
                          }`}
                        >
                          {PERIOD_STATUS_LABELS[status]}
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  {periodStatus !== 'none' && (
                    <div>
                      <label className="block text-sm font-semibold mb-2">Intensité du flux</label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['legere', 'moyenne', 'abondante'] as FlowIntensity[]).map((flow) => (
                          <motion.button
                            key={flow}
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() => setFlowIntensity(flow)}
                            className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                              flowIntensity === flow
                                ? 'border-[var(--cc-crimson)] bg-rose-50 dark:bg-rose-950/50 text-[var(--cc-crimson)] font-semibold'
                                : 'border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text)]'
                            }`}
                          >
                            {FLOW_LABELS[flow]}
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Optional details toggle */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowCycleMore((v) => !v)}
                      className="text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1"
                    >
                      <span>{showCycleMore ? 'Masquer les options' : 'Spotting, pertes ou note'}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${showCycleMore ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {showCycleMore && (
                      <div className="mt-3 space-y-3 pt-3 border-t border-[var(--cc-border)]">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setSpotting((v) => !v)}
                            className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${
                              spotting
                                ? 'border-[var(--cc-crimson)] bg-rose-50 dark:bg-rose-950/40 font-semibold'
                                : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                            }`}
                          >
                            <span>Spotting</span>
                            <span>{spotting ? 'Oui' : 'Non'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPeriodLate((v) => !v)}
                            className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${
                              periodLate
                                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 font-semibold'
                                : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                            }`}
                          >
                            <span>Retard</span>
                            <span>{periodLate ? 'Oui' : 'Non'}</span>
                          </button>
                        </div>

                        <div>
                          <label htmlFor="day-discharge" className="block text-xs font-medium mb-1">
                            Pertes vaginales
                          </label>
                          <select
                            id="day-discharge"
                            value={discharge}
                            onChange={(e) => setDischarge(e.target.value as DischargeType)}
                            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                          >
                            {(Object.keys(DISCHARGE_LABELS) as DischargeType[]).map((key) => (
                              <option key={key} value={key}>
                                {DISCHARGE_LABELS[key]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <textarea
                          rows={2}
                          value={dailyNotes}
                          onChange={(e) => setDailyNotes(e.target.value)}
                          placeholder="Une petite note personnelle..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-sm"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    {existingDaily ? (
                      <button
                        type="button"
                        onClick={() => deleteDailyLog(dateStr)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-900 text-[var(--cc-crimson)] text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="h-4 w-4" />
                        Effacer
                      </button>
                    ) : (
                      <span />
                    )}
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      disabled={saving}
                      onClick={handleSaveDaily}
                      className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] inline-flex items-center gap-2 disabled:opacity-60"
                    >
                      <Check className="h-4 w-4" />
                      {saving ? 'Enregistrement...' : 'Enregistrer'}
                    </motion.button>
                  </div>
                </div>
              )}

              {activeTab === 'symptoms' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SYMPTOMS_CATALOG.map((sym) => {
                      const found = selectedSymptoms.find((s) => s.id === sym.id);
                      const active = Boolean(found);
                      return (
                        <div
                          key={sym.id}
                          className={`rounded-xl border p-2.5 flex flex-col gap-2 transition-colors ${
                            active
                              ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                              : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleSymptom(sym.id)}
                            className="flex items-center gap-2.5 text-left min-h-[34px]"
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
                            <span className="text-xs font-medium">{sym.label}</span>
                          </button>

                          {active && found && (
                            <div className="flex items-center gap-1 pl-7">
                              {([1, 2, 3] as const).map((lvl) => (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => setSymptomIntensity(sym.id, lvl)}
                                  className={`min-h-[28px] px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                    found.intensity === lvl
                                      ? 'bg-[var(--cc-primary)] text-white'
                                      : 'bg-[var(--cc-bg)] border border-[var(--cc-border)] text-[var(--cc-text-muted)]'
                                  }`}
                                >
                                  {lvl === 1 ? 'Léger' : lvl === 2 ? 'Moyen' : 'Fort'}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={saving}
                    onClick={handleSaveDaily}
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    {saving ? 'Enregistrement...' : 'Enregistrer les symptômes'}
                  </motion.button>
                </div>
              )}

              {activeTab === 'intimacy' && (
                <div className="space-y-5">
                  {dayIntimacy.length > 0 && (
                    <div className="space-y-2">
                      {dayIntimacy.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="text-xs">
                            <p className="text-sm font-semibold">
                              {item.protected ? 'Protégé' : 'Non protégé'}
                              {item.time ? ` · ${item.time}` : ''}
                            </p>
                            <p className="text-[var(--cc-text-muted)]">
                              Préservatif : {item.condomUsed ? 'Oui' : 'Non'} · Éjaculation :{' '}
                              {EJACULATION_LABELS[item.ejaculation]}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleEditIntimacy(item)}
                              aria-label="Modifier"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[var(--cc-text-muted)]"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteIntimacyLog(item.id)}
                              aria-label="Supprimer"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[var(--cc-crimson)]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleSaveIntimacy} className="space-y-4">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setIntProtected(true)}
                        className={`min-h-[46px] rounded-xl border text-xs font-semibold ${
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
                        className={`min-h-[46px] rounded-xl border text-xs font-semibold ${
                          !intProtected
                            ? 'bg-[var(--cc-crimson)] text-white border-[var(--cc-crimson)]'
                            : 'bg-[var(--cc-surface)] border-[var(--cc-border)]'
                        }`}
                      >
                        Non protégé
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setIntCondomUsed((v) => !v)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                          intCondomUsed
                            ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                            : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                        }`}
                      >
                        <span>Préservatif</span>
                        <span className="font-semibold">{intCondomUsed ? 'Oui' : 'Non'}</span>
                      </button>

                      <select
                        value={intEjaculation}
                        onChange={(e) => setIntEjaculation(e.target.value as EjaculationType)}
                        aria-label="Éjaculation"
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs font-medium"
                      >
                        {(Object.keys(EJACULATION_LABELS) as EjaculationType[]).map((k) => (
                          <option key={k} value={k}>
                            Éjac. : {EJACULATION_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => setShowIntimacyMore((v) => !v)}
                        className="text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1"
                      >
                        <span>
                          {showIntimacyMore
                            ? 'Masquer les détails'
                            : 'Plus de détails (heure, urgence, note)'}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${showIntimacyMore ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {showIntimacyMore && (
                        <div className="mt-3 space-y-3 pt-3 border-t border-[var(--cc-border)]">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="time"
                              value={intTime}
                              onChange={(e) => setIntTime(e.target.value)}
                              aria-label="Heure"
                              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                            />
                            <input
                              type="text"
                              value={intContraUsed}
                              onChange={(e) => setIntContraUsed(e.target.value)}
                              placeholder="Contraception..."
                              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                            />
                          </div>

                          {intCondomUsed && (
                            <button
                              type="button"
                              onClick={() => setIntCondomCorrect((v) => !v)}
                              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                                intCondomCorrect
                                  ? 'border-[var(--cc-primary)] bg-[var(--cc-surface-alt)]'
                                  : 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                              }`}
                            >
                              <span>Préservatif utilisé correctement</span>
                              <span>{intCondomCorrect ? 'Oui' : 'Non'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setIntEmergency((v) => !v)}
                            className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-medium ${
                              intEmergency
                                ? 'border-[var(--cc-crimson)] bg-rose-50 dark:bg-rose-950/40'
                                : 'border-[var(--cc-border)] bg-[var(--cc-surface)]'
                            }`}
                          >
                            <span>Contraception d&apos;urgence</span>
                            <span>{intEmergency ? 'Oui' : 'Non'}</span>
                          </button>

                          {intEmergency && (
                            <input
                              type="datetime-local"
                              value={intEmergencyDt}
                              onChange={(e) => setIntEmergencyDt(e.target.value)}
                              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                            />
                          )}

                          <textarea
                            rows={2}
                            value={intNotes}
                            onChange={(e) => setIntNotes(e.target.value)}
                            placeholder="Note confidentielle..."
                            className="w-full px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                          />
                        </div>
                      )}
                    </div>

                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.96 }}
                      disabled={saving}
                      className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-sm font-semibold hover:bg-[var(--cc-primary-hover)] inline-flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Plus className="h-4 w-4" />
                      {editingIntimacyId ? 'Mettre à jour' : 'Enregistrer ce rapport'}
                    </motion.button>
                  </form>
                </div>
              )}

              {activeTab === 'extra' && (
                <div className="space-y-6">
                  {/* 1-tap Pill Actions */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold">Contraception</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        disabled={saving}
                        onClick={() => handleQuickPill('prise')}
                        className="min-h-[46px] px-3 py-2 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)]"
                      >
                        + Pilule prise
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        disabled={saving}
                        onClick={() => handleQuickPill('oubli')}
                        className="min-h-[46px] px-3 py-2 rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-semibold"
                      >
                        Oubli de pilule
                      </motion.button>
                    </div>

                    {dayContraception.length > 0 && (
                      <div className="space-y-1.5">
                        {dayContraception.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3.5 py-2 flex items-center justify-between text-xs"
                          >
                            <span>
                              <strong>{CONTRACEPTION_LOG_METHOD_LABELS[c.method]}</strong> ·{' '}
                              {CONTRACEPTION_EVENT_LABELS[c.eventType]}
                              {c.time ? ` (${c.time})` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => deleteContraceptionLog(c.id)}
                              aria-label="Supprimer"
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[var(--cc-crimson)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowContraMore((v) => !v)}
                      className="text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1"
                    >
                      <span>{showContraMore ? 'Masquer' : 'Autre méthode (DIU, implant, urgence...)'}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${showContraMore ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {showContraMore && (
                      <form onSubmit={handleSaveContraception} className="space-y-2.5 pt-2">
                        <div className="grid grid-cols-3 gap-2">
                          <select
                            value={contraMethod}
                            onChange={(e) => setContraMethod(e.target.value as ContraceptionLogMethod)}
                            className="min-h-[42px] px-2.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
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
                            className="min-h-[42px] px-2.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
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
                            className="min-h-[42px] px-2.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-xs"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={saving}
                          className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--cc-primary)] text-[var(--cc-primary)] text-xs font-semibold"
                        >
                          Ajouter
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Pregnancy test */}
                  <form onSubmit={handleSaveTest} className="space-y-3 pt-4 border-t border-[var(--cc-border)]">
                    <h3 className="text-sm font-semibold">Test de grossesse</h3>
                    {dayTests.length > 0 && (
                      <div className="space-y-1.5">
                        {dayTests.map((t) => (
                          <div
                            key={t.id}
                            className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3.5 py-2 flex items-center justify-between text-xs"
                          >
                            <span className="font-semibold">
                              Test : {PREGNANCY_RESULT_LABELS[t.result]}
                            </span>
                            <button
                              type="button"
                              onClick={() => deletePregnancyTest(t.id)}
                              aria-label="Supprimer"
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[var(--cc-crimson)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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

                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)]"
                    >
                      Enregistrer le test
                    </button>

                    <p className="text-[11px] text-[var(--cc-text-muted)] flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      Suivi personnel uniquement, ne remplace pas un avis médical.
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

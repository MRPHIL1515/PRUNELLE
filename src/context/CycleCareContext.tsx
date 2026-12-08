import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from '../lib/firebase';
import { CycleAnalysis, analyzeCycleData, toDateStr } from '../lib/cycleEngine';
import {
  ContraceptionEventType,
  ContraceptionLog,
  ContraceptionLogMethod,
  ContraceptionMethod,
  DailyLog,
  DischargeType,
  EjaculationType,
  FlowIntensity,
  IntimacyLog,
  PeriodStatus,
  PregnancyTest,
  PregnancyTestResult,
  Reminder,
  ReminderFrequency,
  ReminderType,
  ThemeMode,
  UserProfile,
} from '../types/cycleCare';

const STORAGE_KEY = 'prunelle_care_local_v1';

interface LocalStorePayload {
  profile: UserProfile;
  dailyLogs: DailyLog[];
  intimacyLogs: IntimacyLog[];
  contraceptionLogs: ContraceptionLog[];
  pregnancyTests: PregnancyTest[];
  reminders: Reminder[];
}

function createDefaultLocalProfile(theme: ThemeMode = 'light'): UserProfile {
  return {
    uid: 'local-user',
    displayName: 'Mon suivi personnel',
    defaultCycleLength: 28,
    defaultPeriodLength: 5,
    theme,
    pregnancyMode: false,
    contraceptionMethod: 'aucune',
    pinEnabled: false,
    pinHash: '',
    pinSalt: '',
    encryptionEnabled: false,
    encryptionSalt: '',
    encryptionCheck: '',
  };
}

function loadLocalStore(): LocalStorePayload {
  const needsLightMigration = (() => {
    try {
      if (localStorage.getItem('prunelle_ivory_default_v1') !== '1') {
        localStorage.setItem('prunelle_ivory_default_v1', '1');
        localStorage.setItem('cc_theme', 'light');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  })();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalStorePayload>;
      const mergedProfile = { ...createDefaultLocalProfile('light'), ...(parsed.profile || {}) };
      if (needsLightMigration) {
        mergedProfile.theme = 'light';
      }
      return {
        profile: mergedProfile,
        dailyLogs: Array.isArray(parsed.dailyLogs) ? parsed.dailyLogs : [],
        intimacyLogs: Array.isArray(parsed.intimacyLogs) ? parsed.intimacyLogs : [],
        contraceptionLogs: Array.isArray(parsed.contraceptionLogs) ? parsed.contraceptionLogs : [],
        pregnancyTests: Array.isArray(parsed.pregnancyTests) ? parsed.pregnancyTests : [],
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      };
    }
  } catch {
    // Fallback to clean store
  }
  const savedTheme = needsLightMigration ? 'light' : localStorage.getItem('cc_theme');
  const initialTheme: ThemeMode =
    savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'system' ? savedTheme : 'light';
  return {
    profile: createDefaultLocalProfile(initialTheme),
    dailyLogs: [],
    intimacyLogs: [],
    contraceptionLogs: [],
    pregnancyTests: [],
    reminders: [],
  };
}

function saveLocalStore(data: LocalStorePayload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export interface DailyLogInput {
  date: string;
  periodStatus: PeriodStatus;
  flowIntensity: FlowIntensity;
  spotting: boolean;
  discharge: DischargeType;
  periodLate: boolean;
  symptoms: string[];
  notes: string;
}

export interface IntimacyLogInput {
  date: string;
  time: string;
  protected: boolean;
  condomUsed: boolean;
  condomCorrectlyUsed: boolean;
  ejaculation: EjaculationType;
  contraceptionUsed: string;
  emergencyContraception: boolean;
  emergencyDateTime: string;
  notes: string;
}

export interface ContraceptionLogInput {
  method: ContraceptionLogMethod;
  eventType: ContraceptionEventType;
  date: string;
  time: string;
  notes: string;
}

export interface PregnancyTestInput {
  date: string;
  result: PregnancyTestResult;
  notes: string;
}

export interface ReminderInput {
  type: ReminderType;
  title: string;
  time: string;
  daysBefore: number;
  targetDate: string;
  frequency: ReminderFrequency;
  enabled: boolean;
  notes: string;
}

interface CycleCareContextValue {
  user: User | null;
  authReady: boolean;
  loadingData: boolean;
  profile: UserProfile;
  dailyLogs: DailyLog[];
  intimacyLogs: IntimacyLog[];
  contraceptionLogs: ContraceptionLog[];
  pregnancyTests: PregnancyTest[];
  reminders: Reminder[];
  analysis: CycleAnalysis;
  theme: ThemeMode;
  resolvedDark: boolean;
  toastMessage: string | null;
  clearToast: () => void;
  showToast: (msg: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateGeneralProfile: (updates: {
    displayName?: string;
    defaultCycleLength?: number;
    defaultPeriodLength?: number;
    theme?: ThemeMode;
    pregnancyMode?: boolean;
    contraceptionMethod?: ContraceptionMethod;
  }) => Promise<void>;
  saveDailyLog: (input: DailyLogInput) => Promise<void>;
  deleteDailyLog: (dateStr: string) => Promise<void>;
  addIntimacyLog: (input: IntimacyLogInput) => Promise<void>;
  updateIntimacyLog: (id: string, input: IntimacyLogInput) => Promise<void>;
  deleteIntimacyLog: (id: string) => Promise<void>;
  addContraceptionLog: (input: ContraceptionLogInput) => Promise<void>;
  updateContraceptionLog: (id: string, input: ContraceptionLogInput) => Promise<void>;
  deleteContraceptionLog: (id: string) => Promise<void>;
  addPregnancyTest: (input: PregnancyTestInput) => Promise<void>;
  updatePregnancyTest: (id: string, input: PregnancyTestInput) => Promise<void>;
  deletePregnancyTest: (id: string) => Promise<void>;
  addReminder: (input: ReminderInput) => Promise<void>;
  updateReminder: (id: string, input: ReminderInput) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  deleteAccountAndData: () => Promise<void>;
}

const CycleCareContext = createContext<CycleCareContextValue | null>(null);

function truncateStr(val: string, max: number): string {
  return val.slice(0, max);
}

function makeLocalId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
}

export function CycleCareProvider({ children }: { children: React.ReactNode }) {
  const initialLocal = useMemo(() => loadLocalStore(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  const [localProfile, setLocalProfile] = useState<UserProfile>(initialLocal.profile);
  const [localDailyLogs, setLocalDailyLogs] = useState<DailyLog[]>(initialLocal.dailyLogs);
  const [localIntimacyLogs, setLocalIntimacyLogs] = useState<IntimacyLog[]>(initialLocal.intimacyLogs);
  const [localContraceptionLogs, setLocalContraceptionLogs] = useState<ContraceptionLog[]>(
    initialLocal.contraceptionLogs
  );
  const [localPregnancyTests, setLocalPregnancyTests] = useState<PregnancyTest[]>(
    initialLocal.pregnancyTests
  );
  const [localReminders, setLocalReminders] = useState<Reminder[]>(initialLocal.reminders);

  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudDailyLogs, setCloudDailyLogs] = useState<DailyLog[]>([]);
  const [cloudIntimacyLogs, setCloudIntimacyLogs] = useState<IntimacyLog[]>([]);
  const [cloudContraceptionLogs, setCloudContraceptionLogs] = useState<ContraceptionLog[]>([]);
  const [cloudPregnancyTests, setCloudPregnancyTests] = useState<PregnancyTest[]>([]);
  const [cloudReminders, setCloudReminders] = useState<Reminder[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const clearToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Persist local store whenever local state changes
  useEffect(() => {
    saveLocalStore({
      profile: localProfile,
      dailyLogs: localDailyLogs,
      intimacyLogs: localIntimacyLogs,
      contraceptionLogs: localContraceptionLogs,
      pregnancyTests: localPregnancyTests,
      reminders: localReminders,
    });
  }, [
    localProfile,
    localDailyLogs,
    localIntimacyLogs,
    localContraceptionLogs,
    localPregnancyTests,
    localReminders,
  ]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Optional Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudProfile(null);
        setCloudDailyLogs([]);
        setCloudIntimacyLogs([]);
        setCloudContraceptionLogs([]);
        setCloudPregnancyTests([]);
        setCloudReminders([]);
        setLoadingData(false);
      }
    });
    return () => unsub();
  }, []);

  // Firestore listeners when signed in for cloud backup
  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingData(true);
    const uid = user.uid;
    const userRef = doc(db, 'users', uid);

    let profileBootstrapped = false;

    const unsubProfile = onSnapshot(
      userRef,
      async (snap) => {
        if (!snap.exists()) {
          if (!profileBootstrapped) {
            profileBootstrapped = true;
            const initialCloudProfile = {
              uid,
              displayName: truncateStr(user.displayName || localProfile.displayName || 'Prunelle Care', 100),
              defaultCycleLength: localProfile.defaultCycleLength,
              defaultPeriodLength: localProfile.defaultPeriodLength,
              theme: localProfile.theme,
              pregnancyMode: localProfile.pregnancyMode,
              contraceptionMethod: localProfile.contraceptionMethod,
              pinEnabled: false,
              pinHash: '',
              pinSalt: '',
              encryptionEnabled: false,
              encryptionSalt: '',
              encryptionCheck: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            try {
              await setDoc(userRef, initialCloudProfile);
              // Migrate any existing local records up to Firestore seamlessly
              const batch = writeBatch(db);
              let hasMigrated = false;
              for (const d of localDailyLogs) {
                batch.set(doc(db, 'users', uid, 'dailyLogs', d.date), {
                  userId: uid,
                  date: d.date,
                  periodStatus: d.periodStatus,
                  flowIntensity: d.flowIntensity,
                  spotting: d.spotting,
                  discharge: d.discharge,
                  periodLate: d.periodLate,
                  symptoms: d.symptoms.slice(0, 15),
                  notes: truncateStr(d.notes, 4000),
                  isEncrypted: false,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                hasMigrated = true;
              }
              for (const i of localIntimacyLogs) {
                batch.set(doc(db, 'users', uid, 'intimacyLogs', i.id), {
                  userId: uid,
                  date: i.date,
                  time: truncateStr(i.time, 5),
                  protected: i.protected,
                  condomUsed: i.condomUsed,
                  condomCorrectlyUsed: i.condomCorrectlyUsed,
                  ejaculation: i.ejaculation,
                  contraceptionUsed: truncateStr(i.contraceptionUsed, 100),
                  emergencyContraception: i.emergencyContraception,
                  emergencyDateTime: truncateStr(i.emergencyDateTime, 32),
                  notes: truncateStr(i.notes, 4000),
                  isEncrypted: false,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                hasMigrated = true;
              }
              for (const c of localContraceptionLogs) {
                batch.set(doc(db, 'users', uid, 'contraceptionLogs', c.id), {
                  userId: uid,
                  method: c.method,
                  eventType: c.eventType,
                  date: c.date,
                  time: truncateStr(c.time, 5),
                  notes: truncateStr(c.notes, 2000),
                  isEncrypted: false,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                hasMigrated = true;
              }
              for (const t of localPregnancyTests) {
                batch.set(doc(db, 'users', uid, 'pregnancyTests', t.id), {
                  userId: uid,
                  date: t.date,
                  result: t.result,
                  notes: truncateStr(t.notes, 2000),
                  isEncrypted: false,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                hasMigrated = true;
              }
              for (const r of localReminders) {
                batch.set(doc(db, 'users', uid, 'reminders', r.id), {
                  userId: uid,
                  type: r.type,
                  title: truncateStr(r.title, 120),
                  time: truncateStr(r.time, 5),
                  daysBefore: r.daysBefore,
                  targetDate: truncateStr(r.targetDate, 10),
                  frequency: r.frequency,
                  enabled: r.enabled,
                  notes: truncateStr(r.notes, 500),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                hasMigrated = true;
              }
              if (hasMigrated) {
                await batch.commit();
              }
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
            }
          }
          return;
        }
        setCloudProfile(snap.data() as UserProfile);
        setLoadingData(false);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const dailyQuery = query(collection(db, 'users', uid, 'dailyLogs'), where('userId', '==', uid));
    const unsubDaily = onSnapshot(
      dailyQuery,
      (snap) => {
        setCloudDailyLogs(snap.docs.map((d) => ({ ...(d.data() as DailyLog), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/dailyLogs`)
    );

    const intimacyQuery = query(collection(db, 'users', uid, 'intimacyLogs'), where('userId', '==', uid));
    const unsubIntimacy = onSnapshot(
      intimacyQuery,
      (snap) => {
        setCloudIntimacyLogs(snap.docs.map((d) => ({ ...(d.data() as IntimacyLog), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/intimacyLogs`)
    );

    const contraQuery = query(collection(db, 'users', uid, 'contraceptionLogs'), where('userId', '==', uid));
    const unsubContra = onSnapshot(
      contraQuery,
      (snap) => {
        setCloudContraceptionLogs(snap.docs.map((d) => ({ ...(d.data() as ContraceptionLog), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/contraceptionLogs`)
    );

    const testsQuery = query(collection(db, 'users', uid, 'pregnancyTests'), where('userId', '==', uid));
    const unsubTests = onSnapshot(
      testsQuery,
      (snap) => {
        setCloudPregnancyTests(snap.docs.map((d) => ({ ...(d.data() as PregnancyTest), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/pregnancyTests`)
    );

    const remQuery = query(collection(db, 'users', uid, 'reminders'), where('userId', '==', uid));
    const unsubRem = onSnapshot(
      remQuery,
      (snap) => {
        setCloudReminders(snap.docs.map((d) => ({ ...(d.data() as Reminder), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/reminders`)
    );

    return () => {
      unsubProfile();
      unsubDaily();
      unsubIntimacy();
      unsubContra();
      unsubTests();
      unsubRem();
    };
  }, [authReady, user]);

  // Active data source: Firestore when signed in & ready, localStorage otherwise
  const useCloud = Boolean(user && cloudProfile);
  const profile = useCloud && cloudProfile ? cloudProfile : localProfile;
  const dailyLogs = useCloud ? cloudDailyLogs : localDailyLogs;
  const intimacyLogs = useCloud ? cloudIntimacyLogs : localIntimacyLogs;
  const contraceptionLogs = useCloud ? cloudContraceptionLogs : localContraceptionLogs;
  const pregnancyTests = useCloud ? cloudPregnancyTests : localPregnancyTests;
  const reminders = useCloud ? cloudReminders : localReminders;

  const theme: ThemeMode = profile.theme ?? 'light';
  const resolvedDark = theme === 'dark' || (theme === 'system' && systemPrefersDark);

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('cc_theme', theme);
  }, [resolvedDark, theme]);

  const analysis = useMemo(
    () => analyzeCycleData(dailyLogs, pregnancyTests, profile),
    [dailyLogs, pregnancyTests, profile]
  );

  // Optional Cloud Auth
  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Sauvegarde cloud activée.');
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: string }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('Connexion annulée.');
        return;
      }
      showToast('Impossible d’ouvrir la fenêtre Google pour le moment. Vos données restent enregistrées sur cet appareil.');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      showToast('Synchronisation cloud déconnectée.');
    } catch {
      showToast('Erreur lors de la déconnexion.');
    }
  }, [showToast]);

  const updateGeneralProfile = useCallback(
    async (updates: {
      displayName?: string;
      defaultCycleLength?: number;
      defaultPeriodLength?: number;
      theme?: ThemeMode;
      pregnancyMode?: boolean;
      contraceptionMethod?: ContraceptionMethod;
    }) => {
      const merged = {
        displayName: truncateStr(updates.displayName ?? profile.displayName, 100),
        defaultCycleLength: Math.min(60, Math.max(18, updates.defaultCycleLength ?? profile.defaultCycleLength)),
        defaultPeriodLength: Math.min(15, Math.max(1, updates.defaultPeriodLength ?? profile.defaultPeriodLength)),
        theme: updates.theme ?? profile.theme,
        pregnancyMode: updates.pregnancyMode ?? profile.pregnancyMode,
        contraceptionMethod: updates.contraceptionMethod ?? profile.contraceptionMethod,
      };
      setLocalProfile((prev) => ({ ...prev, ...merged }));

      if (user && cloudProfile) {
        const path = `users/${user.uid}`;
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            ...merged,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user, cloudProfile, profile]
  );

  // DailyLog CRUD
  const saveDailyLog = useCallback(
    async (input: DailyLogInput) => {
      const dateId = input.date;
      const safeSymptoms = input.symptoms.slice(0, 15).map((s) => truncateStr(s, 64));
      const safeNotes = truncateStr(input.notes, 4000);

      if (user && cloudProfile) {
        const uid = user.uid;
        const path = `users/${uid}/dailyLogs/${dateId}`;
        const existsAlready = cloudDailyLogs.some((l) => l.id === dateId);
        try {
          if (existsAlready) {
            await updateDoc(doc(db, 'users', uid, 'dailyLogs', dateId), {
              periodStatus: input.periodStatus,
              flowIntensity: input.flowIntensity,
              spotting: input.spotting,
              discharge: input.discharge,
              periodLate: input.periodLate,
              symptoms: safeSymptoms,
              notes: safeNotes,
              isEncrypted: false,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, 'users', uid, 'dailyLogs', dateId), {
              userId: uid,
              date: dateId,
              periodStatus: input.periodStatus,
              flowIntensity: input.flowIntensity,
              spotting: input.spotting,
              discharge: input.discharge,
              periodLate: input.periodLate,
              symptoms: safeSymptoms,
              notes: safeNotes,
              isEncrypted: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          showToast('Journée enregistrée.');
        } catch (err) {
          handleFirestoreError(err, existsAlready ? OperationType.UPDATE : OperationType.CREATE, path);
        }
        return;
      }

      setLocalDailyLogs((prev) => {
        const filtered = prev.filter((l) => l.id !== dateId);
        return [
          ...filtered,
          {
            id: dateId,
            userId: 'local-user',
            date: dateId,
            periodStatus: input.periodStatus,
            flowIntensity: input.flowIntensity,
            spotting: input.spotting,
            discharge: input.discharge,
            periodLate: input.periodLate,
            symptoms: safeSymptoms,
            notes: safeNotes,
            isEncrypted: false,
          },
        ];
      });
      showToast('Journée enregistrée.');
    },
    [user, cloudProfile, cloudDailyLogs, showToast]
  );

  const deleteDailyLog = useCallback(
    async (dateStr: string) => {
      if (user && cloudProfile) {
        const path = `users/${user.uid}/dailyLogs/${dateStr}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'dailyLogs', dateStr));
          showToast('Entrée supprimée.');
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
        return;
      }
      setLocalDailyLogs((prev) => prev.filter((l) => l.id !== dateStr));
      showToast('Entrée supprimée.');
    },
    [user, cloudProfile, showToast]
  );

  // IntimacyLog CRUD
  const addIntimacyLog = useCallback(
    async (input: IntimacyLogInput) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        const newRef = doc(collection(db, 'users', uid, 'intimacyLogs'));
        try {
          await setDoc(newRef, {
            userId: uid,
            date: input.date,
            time: truncateStr(input.time, 5),
            protected: input.protected,
            condomUsed: input.condomUsed,
            condomCorrectlyUsed: input.condomCorrectlyUsed,
            ejaculation: input.ejaculation,
            contraceptionUsed: truncateStr(input.contraceptionUsed, 100),
            emergencyContraception: input.emergencyContraception,
            emergencyDateTime: truncateStr(input.emergencyDateTime, 32),
            notes: truncateStr(input.notes, 4000),
            isEncrypted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Rapport enregistré.');
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}/intimacyLogs/${newRef.id}`);
        }
        return;
      }

      const id = makeLocalId();
      setLocalIntimacyLogs((prev) => [
        ...prev,
        {
          id,
          userId: 'local-user',
          date: input.date,
          time: truncateStr(input.time, 5),
          protected: input.protected,
          condomUsed: input.condomUsed,
          condomCorrectlyUsed: input.condomCorrectlyUsed,
          ejaculation: input.ejaculation,
          contraceptionUsed: truncateStr(input.contraceptionUsed, 100),
          emergencyContraception: input.emergencyContraception,
          emergencyDateTime: truncateStr(input.emergencyDateTime, 32),
          notes: truncateStr(input.notes, 4000),
          isEncrypted: false,
        },
      ]);
      showToast('Rapport enregistré.');
    },
    [user, cloudProfile, showToast]
  );

  const updateIntimacyLog = useCallback(
    async (id: string, input: IntimacyLogInput) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        try {
          await updateDoc(doc(db, 'users', uid, 'intimacyLogs', id), {
            date: input.date,
            time: truncateStr(input.time, 5),
            protected: input.protected,
            condomUsed: input.condomUsed,
            condomCorrectlyUsed: input.condomCorrectlyUsed,
            ejaculation: input.ejaculation,
            contraceptionUsed: truncateStr(input.contraceptionUsed, 100),
            emergencyContraception: input.emergencyContraception,
            emergencyDateTime: truncateStr(input.emergencyDateTime, 32),
            notes: truncateStr(input.notes, 4000),
            isEncrypted: false,
            updatedAt: serverTimestamp(),
          });
          showToast('Rapport mis à jour.');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/intimacyLogs/${id}`);
        }
        return;
      }

      setLocalIntimacyLogs((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                date: input.date,
                time: truncateStr(input.time, 5),
                protected: input.protected,
                condomUsed: input.condomUsed,
                condomCorrectlyUsed: input.condomCorrectlyUsed,
                ejaculation: input.ejaculation,
                contraceptionUsed: truncateStr(input.contraceptionUsed, 100),
                emergencyContraception: input.emergencyContraception,
                emergencyDateTime: truncateStr(input.emergencyDateTime, 32),
                notes: truncateStr(input.notes, 4000),
              }
            : item
        )
      );
      showToast('Rapport mis à jour.');
    },
    [user, cloudProfile, showToast]
  );

  const deleteIntimacyLog = useCallback(
    async (id: string) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        try {
          await deleteDoc(doc(db, 'users', uid, 'intimacyLogs', id));
          showToast('Rapport supprimé.');
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}/intimacyLogs/${id}`);
        }
        return;
      }
      setLocalIntimacyLogs((prev) => prev.filter((item) => item.id !== id));
      showToast('Rapport supprimé.');
    },
    [user, cloudProfile, showToast]
  );

  // ContraceptionLog CRUD
  const addContraceptionLog = useCallback(
    async (input: ContraceptionLogInput) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        const newRef = doc(collection(db, 'users', uid, 'contraceptionLogs'));
        try {
          await setDoc(newRef, {
            userId: uid,
            method: input.method,
            eventType: input.eventType,
            date: input.date,
            time: truncateStr(input.time, 5),
            notes: truncateStr(input.notes, 2000),
            isEncrypted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Suivi de contraception enregistré.');
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}/contraceptionLogs/${newRef.id}`);
        }
        return;
      }

      const id = makeLocalId();
      setLocalContraceptionLogs((prev) => [
        ...prev,
        {
          id,
          userId: 'local-user',
          method: input.method,
          eventType: input.eventType,
          date: input.date,
          time: truncateStr(input.time, 5),
          notes: truncateStr(input.notes, 2000),
          isEncrypted: false,
        },
      ]);
      showToast('Suivi de contraception enregistré.');
    },
    [user, cloudProfile, showToast]
  );

  const updateContraceptionLog = useCallback(
    async (id: string, input: ContraceptionLogInput) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        try {
          await updateDoc(doc(db, 'users', uid, 'contraceptionLogs', id), {
            method: input.method,
            eventType: input.eventType,
            date: input.date,
            time: truncateStr(input.time, 5),
            notes: truncateStr(input.notes, 2000),
            isEncrypted: false,
            updatedAt: serverTimestamp(),
          });
          showToast('Entrée de contraception mise à jour.');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/contraceptionLogs/${id}`);
        }
        return;
      }

      setLocalContraceptionLogs((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                method: input.method,
                eventType: input.eventType,
                date: input.date,
                time: truncateStr(input.time, 5),
                notes: truncateStr(input.notes, 2000),
              }
            : item
        )
      );
      showToast('Entrée de contraception mise à jour.');
    },
    [user, cloudProfile, showToast]
  );

  const deleteContraceptionLog = useCallback(
    async (id: string) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        try {
          await deleteDoc(doc(db, 'users', uid, 'contraceptionLogs', id));
          showToast('Entrée de contraception supprimée.');
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}/contraceptionLogs/${id}`);
        }
        return;
      }
      setLocalContraceptionLogs((prev) => prev.filter((item) => item.id !== id));
      showToast('Entrée de contraception supprimée.');
    },
    [user, cloudProfile, showToast]
  );

  // PregnancyTest CRUD
  const addPregnancyTest = useCallback(
    async (input: PregnancyTestInput) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        const newRef = doc(collection(db, 'users', uid, 'pregnancyTests'));
        try {
          await setDoc(newRef, {
            userId: uid,
            date: input.date,
            result: input.result,
            notes: truncateStr(input.notes, 2000),
            isEncrypted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Test de grossesse enregistré.');
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}/pregnancyTests/${newRef.id}`);
        }
        return;
      }

      const id = makeLocalId();
      setLocalPregnancyTests((prev) => [
        ...prev,
        {
          id,
          userId: 'local-user',
          date: input.date,
          result: input.result,
          notes: truncateStr(input.notes, 2000),
          isEncrypted: false,
        },
      ]);
      showToast('Test de grossesse enregistré.');
    },
    [user, cloudProfile, showToast]
  );

  const updatePregnancyTest = useCallback(
    async (id: string, input: PregnancyTestInput) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        try {
          await updateDoc(doc(db, 'users', uid, 'pregnancyTests', id), {
            date: input.date,
            result: input.result,
            notes: truncateStr(input.notes, 2000),
            isEncrypted: false,
            updatedAt: serverTimestamp(),
          });
          showToast('Test de grossesse mis à jour.');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/pregnancyTests/${id}`);
        }
        return;
      }

      setLocalPregnancyTests((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                date: input.date,
                result: input.result,
                notes: truncateStr(input.notes, 2000),
              }
            : item
        )
      );
      showToast('Test de grossesse mis à jour.');
    },
    [user, cloudProfile, showToast]
  );

  const deletePregnancyTest = useCallback(
    async (id: string) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        try {
          await deleteDoc(doc(db, 'users', uid, 'pregnancyTests', id));
          showToast('Test de grossesse supprimé.');
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}/pregnancyTests/${id}`);
        }
        return;
      }
      setLocalPregnancyTests((prev) => prev.filter((item) => item.id !== id));
      showToast('Test de grossesse supprimé.');
    },
    [user, cloudProfile, showToast]
  );

  // Reminder CRUD
  const addReminder = useCallback(
    async (input: ReminderInput) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        const newRef = doc(collection(db, 'users', uid, 'reminders'));
        try {
          await setDoc(newRef, {
            userId: uid,
            type: input.type,
            title: truncateStr(input.title.trim() || 'Rappel Prunelle Care', 120),
            time: truncateStr(input.time, 5),
            daysBefore: Math.min(30, Math.max(0, input.daysBefore)),
            targetDate: truncateStr(input.targetDate, 10),
            frequency: input.frequency,
            enabled: input.enabled,
            notes: truncateStr(input.notes, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Rappel ajouté.');
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}/reminders/${newRef.id}`);
        }
        return;
      }

      const id = makeLocalId();
      setLocalReminders((prev) => [
        ...prev,
        {
          id,
          userId: 'local-user',
          type: input.type,
          title: truncateStr(input.title.trim() || 'Rappel Prunelle Care', 120),
          time: truncateStr(input.time, 5),
          daysBefore: Math.min(30, Math.max(0, input.daysBefore)),
          targetDate: truncateStr(input.targetDate, 10),
          frequency: input.frequency,
          enabled: input.enabled,
          notes: truncateStr(input.notes, 500),
        },
      ]);
      showToast('Rappel ajouté.');
    },
    [user, cloudProfile, showToast]
  );

  const updateReminder = useCallback(
    async (id: string, input: ReminderInput) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        try {
          await updateDoc(doc(db, 'users', uid, 'reminders', id), {
            type: input.type,
            title: truncateStr(input.title.trim() || 'Rappel Prunelle Care', 120),
            time: truncateStr(input.time, 5),
            daysBefore: Math.min(30, Math.max(0, input.daysBefore)),
            targetDate: truncateStr(input.targetDate, 10),
            frequency: input.frequency,
            enabled: input.enabled,
            notes: truncateStr(input.notes, 500),
            updatedAt: serverTimestamp(),
          });
          showToast('Rappel mis à jour.');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/reminders/${id}`);
        }
        return;
      }

      setLocalReminders((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                type: input.type,
                title: truncateStr(input.title.trim() || 'Rappel Prunelle Care', 120),
                time: truncateStr(input.time, 5),
                daysBefore: Math.min(30, Math.max(0, input.daysBefore)),
                targetDate: truncateStr(input.targetDate, 10),
                frequency: input.frequency,
                enabled: input.enabled,
                notes: truncateStr(input.notes, 500),
              }
            : item
        )
      );
      showToast('Rappel mis à jour.');
    },
    [user, cloudProfile, showToast]
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      if (user && cloudProfile) {
        const uid = user.uid;
        try {
          await deleteDoc(doc(db, 'users', uid, 'reminders', id));
          showToast('Rappel supprimé.');
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}/reminders/${id}`);
        }
        return;
      }
      setLocalReminders((prev) => prev.filter((item) => item.id !== id));
      showToast('Rappel supprimé.');
    },
    [user, cloudProfile, showToast]
  );

  // Clear all local & cloud data
  const deleteAccountAndData = useCallback(async () => {
    setLocalDailyLogs([]);
    setLocalIntimacyLogs([]);
    setLocalContraceptionLogs([]);
    setLocalPregnancyTests([]);
    setLocalReminders([]);
    setLocalProfile(createDefaultLocalProfile(theme));
    localStorage.removeItem(STORAGE_KEY);

    if (user) {
      const uid = user.uid;
      const subcols = [
        'dailyLogs',
        'intimacyLogs',
        'contraceptionLogs',
        'pregnancyTests',
        'reminders',
      ];
      try {
        for (const colName of subcols) {
          const snap = await getDocs(
            query(collection(db, 'users', uid, colName), where('userId', '==', uid))
          );
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          if (!snap.empty) {
            await batch.commit();
          }
        }
        await deleteDoc(doc(db, 'users', uid));
        try {
          await deleteUser(user);
        } catch {
          await reauthenticateWithPopup(user, googleProvider);
          await deleteUser(user);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
      }
    }
    showToast('Toutes les données ont été effacées.');
  }, [user, theme, showToast]);

  const value: CycleCareContextValue = {
    user,
    authReady,
    loadingData,
    profile,
    dailyLogs,
    intimacyLogs,
    contraceptionLogs,
    pregnancyTests,
    reminders,
    analysis,
    theme,
    resolvedDark,
    toastMessage,
    clearToast,
    showToast,
    signInWithGoogle,
    signOutUser,
    updateGeneralProfile,
    saveDailyLog,
    deleteDailyLog,
    addIntimacyLog,
    updateIntimacyLog,
    deleteIntimacyLog,
    addContraceptionLog,
    updateContraceptionLog,
    deleteContraceptionLog,
    addPregnancyTest,
    updatePregnancyTest,
    deletePregnancyTest,
    addReminder,
    updateReminder,
    deleteReminder,
    deleteAccountAndData,
  };

  return <CycleCareContext.Provider value={value}>{children}</CycleCareContext.Provider>;
}

export function useCycleCare(): CycleCareContextValue {
  const ctx = useContext(CycleCareContext);
  if (!ctx) {
    throw new Error('useCycleCare doit être utilisé dans CycleCareProvider');
  }
  return ctx;
}

export { toDateStr };

export type ThemeMode = 'light' | 'dark' | 'system';

export type PeriodStatus = 'none' | 'start' | 'ongoing' | 'end';
export type FlowIntensity = 'none' | 'legere' | 'moyenne' | 'abondante';
export type DischargeType =
  | 'aucune'
  | 'seche'
  | 'cremeuse'
  | 'aqueuse'
  | 'blanc_oeuf'
  | 'inhabituelle';

export type EjaculationType = 'interne' | 'externe' | 'aucune' | 'inconnue';

export type ContraceptionMethod =
  | 'aucune'
  | 'pilule'
  | 'preservatif'
  | 'implant'
  | 'injection'
  | 'diu'
  | 'autre';

export type ContraceptionLogMethod =
  | 'pilule'
  | 'preservatif'
  | 'implant'
  | 'injection'
  | 'diu'
  | 'urgence';

export type ContraceptionEventType =
  | 'prise'
  | 'oubli'
  | 'pose_changement'
  | 'urgence';

export type PregnancyTestResult = 'positif' | 'negatif' | 'invalide';

export type ReminderType =
  | 'regles'
  | 'contraception'
  | 'test_grossesse'
  | 'saisie_quotidienne'
  | 'personnalise';

export type ReminderFrequency = 'quotidien' | 'cycle' | 'ponctuel';

export interface UserProfile {
  uid: string;
  displayName: string;
  defaultCycleLength: number;
  defaultPeriodLength: number;
  theme: ThemeMode;
  pregnancyMode: boolean;
  contraceptionMethod: ContraceptionMethod;
  pinEnabled: boolean;
  pinHash: string;
  pinSalt: string;
  encryptionEnabled: boolean;
  encryptionSalt: string;
  encryptionCheck: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SymptomSelection {
  id: string;
  intensity: 1 | 2 | 3; // 1 = légère, 2 = modérée, 3 = intense
}

export interface DailyLog {
  id: string; // YYYY-MM-DD
  userId: string;
  date: string;
  periodStatus: PeriodStatus;
  flowIntensity: FlowIntensity;
  spotting: boolean;
  discharge: DischargeType;
  periodLate: boolean;
  symptoms: string[]; // encoded "symptomId:intensity"
  notes: string;
  isEncrypted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IntimacyLog {
  id: string;
  userId: string;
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
  isEncrypted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContraceptionLog {
  id: string;
  userId: string;
  method: ContraceptionLogMethod;
  eventType: ContraceptionEventType;
  date: string;
  time: string;
  notes: string;
  isEncrypted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PregnancyTest {
  id: string;
  userId: string;
  date: string;
  result: PregnancyTestResult;
  notes: string;
  isEncrypted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reminder {
  id: string;
  userId: string;
  type: ReminderType;
  title: string;
  time: string;
  daysBefore: number;
  targetDate: string;
  frequency: ReminderFrequency;
  enabled: boolean;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SymptomCatalogItem {
  id: string;
  label: string;
  category: 'physique' | 'humeur' | 'digestif' | 'intime';
}

export const SYMPTOMS_CATALOG: SymptomCatalogItem[] = [
  { id: 'douleurs_abdominales', label: 'Douleurs abdominales', category: 'physique' },
  { id: 'crampes', label: 'Crampes', category: 'physique' },
  { id: 'douleurs_seins', label: 'Douleurs aux seins', category: 'physique' },
  { id: 'douleurs_lombaires', label: 'Douleurs lombaires', category: 'physique' },
  { id: 'fatigue', label: 'Fatigue', category: 'physique' },
  { id: 'somnolence', label: 'Somnolence', category: 'physique' },
  { id: 'maux_tete', label: 'Maux de tête', category: 'physique' },
  { id: 'nausees', label: 'Nausées', category: 'digestif' },
  { id: 'ballonnements', label: 'Ballonnements', category: 'digestif' },
  { id: 'appetit_augmente', label: 'Appétit augmenté', category: 'digestif' },
  { id: 'appetit_diminue', label: 'Appétit diminué', category: 'digestif' },
  { id: 'acne', label: 'Acné', category: 'physique' },
  { id: 'sautes_humeur', label: "Sautes d'humeur", category: 'humeur' },
  { id: 'pertes_vaginales', label: 'Pertes vaginales', category: 'intime' },
];

export const FLOW_LABELS: Record<FlowIntensity, string> = {
  none: 'Aucun saignement',
  legere: 'Légère',
  moyenne: 'Moyenne',
  abondante: 'Abondante',
};

export const PERIOD_STATUS_LABELS: Record<PeriodStatus, string> = {
  none: 'Hors règles',
  start: 'Début des règles',
  ongoing: 'Règles en cours',
  end: 'Fin des règles',
};

export const DISCHARGE_LABELS: Record<DischargeType, string> = {
  aucune: 'Aucune / non renseignée',
  seche: 'Sèche',
  cremeuse: 'Crémeuse',
  aqueuse: 'Aqueuse',
  blanc_oeuf: "Blanc d'œuf (fertile)",
  inhabituelle: 'Inhabituelle',
};

export const EJACULATION_LABELS: Record<EjaculationType, string> = {
  interne: 'Interne',
  externe: 'Externe',
  aucune: 'Aucune',
  inconnue: 'Inconnue',
};

export const CONTRACEPTION_METHOD_LABELS: Record<ContraceptionMethod, string> = {
  aucune: 'Aucune contraception régulière',
  pilule: 'Pilule contraceptive',
  preservatif: 'Préservatif',
  implant: 'Implant contraceptif',
  injection: 'Injection contraceptive',
  diu: 'DIU (Stérilet)',
  autre: 'Autre méthode',
};

export const CONTRACEPTION_LOG_METHOD_LABELS: Record<ContraceptionLogMethod, string> = {
  pilule: 'Pilule contraceptive',
  preservatif: 'Préservatif',
  implant: 'Implant',
  injection: 'Injection contraceptive',
  diu: 'DIU (Stérilet)',
  urgence: "Contraception d'urgence",
};

export const CONTRACEPTION_EVENT_LABELS: Record<ContraceptionEventType, string> = {
  prise: 'Prise enregistrée',
  oubli: 'Oubli de pilule',
  pose_changement: 'Pose / Renouvellement',
  urgence: "Prise d'urgence",
};

export const PREGNANCY_RESULT_LABELS: Record<PregnancyTestResult, string> = {
  positif: 'Positif',
  negatif: 'Négatif',
  invalide: 'Invalide',
};

export const REMINDER_TYPE_LABELS: Record<ReminderType, string> = {
  regles: 'Prochaines règles estimées',
  contraception: 'Prise de contraception',
  test_grossesse: 'Test de grossesse',
  saisie_quotidienne: 'Saisie quotidienne',
  personnalise: 'Rappel personnalisé',
};

export function parseSymptomsList(symptoms: string[]): SymptomSelection[] {
  return symptoms
    .map((entry) => {
      const [id, rawInt] = entry.split(':');
      const num = Number(rawInt);
      const intensity: 1 | 2 | 3 = num === 2 ? 2 : num === 3 ? 3 : 1;
      return { id, intensity };
    })
    .filter((s) => Boolean(s.id));
}

export function serializeSymptomsList(selections: SymptomSelection[]): string[] {
  return selections.slice(0, 15).map((s) => `${s.id}:${s.intensity}`);
}

import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Calendar as CalendarIcon,
  Cloud,
  Heart,
  Home,
  Menu,
  MessageCircleHeart,
  Moon,
  Pill,
  Plus,
  Sparkles,
  Sun,
  TestTube,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CycleCareProvider, useCycleCare } from './context/CycleCareContext';
import { LandingHero } from './components/LandingHero';
import { WelcomeVideoIntro } from './components/WelcomeVideoIntro';
import { DashboardView } from './components/DashboardView';
import { CalendarView } from './components/CalendarView';
import { IntimacyView } from './components/IntimacyView';
import { SymptomsView } from './components/SymptomsView';
import { ContraceptionView } from './components/ContraceptionView';
import { PregnancyView } from './components/PregnancyView';
import { StatsHistoryView } from './components/StatsHistoryView';
import { RemindersPrivacyView } from './components/RemindersPrivacyView';
import { NayaChatView } from './components/NayaChatView';
import { DayEditorSheet } from './components/DayEditorSheet';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { EASE_OUT_EXPO, SPRING_SNAPPY, SPRING_SOFT } from './components/MotionPrimitives';
import { SiteBackground } from './components/SiteBackground';

type NavTab =
  | 'accueil'
  | 'naya'
  | 'calendrier'
  | 'rapports'
  | 'symptomes'
  | 'contraception'
  | 'grossesse'
  | 'statistiques'
  | 'parametres';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'accueil', label: 'Tableau de bord', icon: Home },
  { id: 'naya', label: 'Naya · Discussion', icon: MessageCircleHeart },
  { id: 'calendrier', label: 'Calendrier', icon: CalendarIcon },
  { id: 'rapports', label: 'Rapports sexuels', icon: Heart },
  { id: 'symptomes', label: 'Symptômes', icon: Sparkles },
  { id: 'contraception', label: 'Contraception', icon: Pill },
  { id: 'grossesse', label: 'Grossesse', icon: TestTube },
  { id: 'statistiques', label: 'Statistiques', icon: BarChart3 },
  { id: 'parametres', label: 'Rappels & paramètres', icon: Bell },
];

function PrunelleCareShell() {
  const {
    user,
    loadingData,
    analysis,
    resolvedDark,
    toastMessage,
    clearToast,
    signInWithGoogle,
    updateGeneralProfile,
  } = useCycleCare();

  const [showIntro, setShowIntro] = useState(true);
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('accueil');
  const [sheetDate, setSheetDate] = useState<string | null>(null);
  const [sheetTab, setSheetTab] = useState<'cycle' | 'symptoms' | 'intimacy' | 'extra'>('cycle');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleCompleteIntro = () => {
    setShowIntro(false);
  };

  const handleStartWorkspace = (initialTab: 'accueil' | 'naya' = 'accueil') => {
    setActiveTab(initialTab);
    setShowLanding(false);
  };

  const handleOpenDay = (
    dateStr: string,
    tab: 'cycle' | 'symptoms' | 'intimacy' | 'extra' = 'cycle'
  ) => {
    setSheetDate(dateStr);
    setSheetTab(tab);
  };

  const toggleTheme = () => {
    updateGeneralProfile({ theme: resolvedDark ? 'light' : 'dark' });
  };

  return (
    <div className="relative min-h-screen bg-[var(--cc-bg)] text-[var(--cc-text)]">
      <SiteBackground />
      <div className="relative z-10 min-h-screen">
        <AnimatePresence mode="wait">
          {showIntro ? (
            <WelcomeVideoIntro key="intro" onComplete={handleCompleteIntro} />
          ) : showLanding ? (
            <LandingHero
              key="landing"
              onStart={handleStartWorkspace}
              onReplayIntro={() => setShowIntro(true)}
            />
          ) : (
            <motion.div
              key="workspace"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="min-h-screen flex bg-[var(--cc-bg)] text-[var(--cc-text)]"
            >
              {/* Desktop Sidebar */}
              <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-[var(--cc-border)] bg-[var(--cc-surface)] px-4 py-6 justify-between">
            <div className="space-y-6">
              <div className="px-2">
                <button
                  type="button"
                  onClick={() => setShowLanding(true)}
                  className="font-display text-xl font-semibold tracking-tight text-[var(--cc-primary)] whitespace-nowrap hover:opacity-80 transition-opacity"
                >
                  PRUNELLE CARE
                </button>
              </div>

              <nav className="space-y-1" aria-label="Navigation principale">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors text-left ${
                        isActive
                          ? 'bg-[var(--cc-primary)] text-white'
                          : 'text-[var(--cc-text-muted)] hover:bg-[var(--cc-surface-alt)] hover:text-[var(--cc-text)]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-2 pt-4 border-t border-[var(--cc-border)]">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={resolvedDark ? 'Passer au mode clair' : 'Passer au mode sombre'}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-[var(--cc-surface-alt)]"
              >
                {resolvedDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {resolvedDark ? 'Mode clair' : 'Mode sombre'}
              </button>

              <PWAInstallButton variant="compact" alwaysShowGuideFallback />

              {!user ? (
                <button
                  type="button"
                  onClick={() => signInWithGoogle()}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--cc-text-muted)] hover:bg-[var(--cc-surface-alt)] hover:text-[var(--cc-text)] inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  Sauvegarde Google (option)
                </button>
              ) : (
                <p className="px-2 text-[11px] text-[var(--cc-text-muted)] truncate text-center">
                  Synchronisé · {user.email}
                </p>
              )}
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
            {/* Compact Mobile Top Header (48px) */}
            <header className="lg:hidden sticky top-0 z-30 h-12 px-4 border-b border-[var(--cc-border)] bg-[var(--cc-surface)] flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setShowLanding(true)}
                className="font-display text-lg font-semibold text-[var(--cc-primary)] whitespace-nowrap shrink-0"
              >
                PRUNELLE CARE
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Changer de thème"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--cc-text)]"
                >
                  {resolvedDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenDay(analysis.todayStr, 'cycle')}
                  aria-label="Saisir aujourd'hui"
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[var(--cc-primary)] text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Saisir
                </button>
              </div>
            </header>

            {/* Main Viewport */}
            <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 pb-24 lg:pb-12">
              {loadingData ? (
                <div className="space-y-4">
                  <div className="h-44 rounded-2xl bg-[var(--cc-surface)] border border-[var(--cc-border)] animate-pulse" />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="h-28 rounded-2xl bg-[var(--cc-surface)] border border-[var(--cc-border)] animate-pulse" />
                    <div className="h-28 rounded-2xl bg-[var(--cc-surface)] border border-[var(--cc-border)] animate-pulse" />
                    <div className="h-28 rounded-2xl bg-[var(--cc-surface)] border border-[var(--cc-border)] animate-pulse" />
                  </div>
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.14 }}
                  >
                    {activeTab === 'accueil' && (
                      <DashboardView
                        onOpenDay={handleOpenDay}
                        onNavigate={(t) => setActiveTab(t as NavTab)}
                      />
                    )}
                    {activeTab === 'naya' && <NayaChatView />}
                    {activeTab === 'calendrier' && <CalendarView onOpenDay={handleOpenDay} />}
                    {activeTab === 'rapports' && <IntimacyView />}
                    {activeTab === 'symptomes' && <SymptomsView />}
                    {activeTab === 'contraception' && (
                      <ContraceptionView onNavigateReminders={() => setActiveTab('parametres')} />
                    )}
                    {activeTab === 'grossesse' && <PregnancyView onOpenDay={handleOpenDay} />}
                    {activeTab === 'statistiques' && <StatsHistoryView onOpenDay={handleOpenDay} />}
                    {activeTab === 'parametres' && <RemindersPrivacyView />}
                  </motion.div>
                </AnimatePresence>
              )}
            </main>
          </div>

          {/* Fixed Mobile Bottom Navigation Bar (64px) */}
          <nav
            aria-label="Navigation mobile"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-[var(--cc-border)] bg-[var(--cc-surface)] grid grid-cols-5 items-center"
          >
            {[
              { id: 'accueil', label: 'Accueil', icon: Home },
              { id: 'calendrier', label: 'Calendrier', icon: CalendarIcon },
              { id: 'naya', label: 'Naya', icon: MessageCircleHeart },
              { id: 'symptomes', label: 'Symptômes', icon: Sparkles },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setActiveTab(tab.id as NavTab);
                    setMobileMenuOpen(false);
                  }}
                  className={`relative h-full flex flex-col items-center justify-center gap-1 ${
                    active ? 'text-[var(--cc-primary)]' : 'text-[var(--cc-text-muted)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-tab-indicator"
                      transition={SPRING_SNAPPY}
                      className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[var(--cc-primary)]"
                    />
                  )}
                  <motion.span animate={{ y: active ? -1 : 0 }} transition={SPRING_SNAPPY}>
                    <Icon className="h-5 w-5" />
                  </motion.span>
                  <span className="text-[10px] font-medium tracking-tight">{tab.label}</span>
                </motion.button>
              );
            })}

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`relative h-full flex flex-col items-center justify-center gap-1 ${
                mobileMenuOpen ||
                ['rapports', 'contraception', 'grossesse', 'statistiques', 'parametres'].includes(
                  activeTab
                )
                  ? 'text-[var(--cc-primary)]'
                  : 'text-[var(--cc-text-muted)]'
              }`}
            >
              {['rapports', 'contraception', 'grossesse', 'statistiques', 'parametres'].includes(
                activeTab
              ) && (
                <motion.span
                  layoutId="mobile-tab-indicator"
                  transition={SPRING_SNAPPY}
                  className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[var(--cc-primary)]"
                />
              )}
              <Menu className="h-5 w-5" />
              <span className="text-[10px] font-medium tracking-tight">Plus</span>
            </motion.button>
          </nav>

          {/* Mobile "Plus" Drawer */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setMobileMenuOpen(false);
                }}
                className="lg:hidden fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end"
              >
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={SPRING_SOFT}
                  className="w-full rounded-t-3xl bg-[var(--cc-bg)] border-t border-[var(--cc-border)] p-5 space-y-3 pb-8 shadow-2xl"
                >
                  <div className="w-10 h-1.5 bg-[var(--cc-border)] rounded-full mx-auto mb-1" />
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-display text-lg font-semibold">Toutes les sections</span>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Fermer le menu"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--cc-border)]"
                    >
                      <X className="h-5 w-5" />
                    </motion.button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: 'rapports', label: 'Rapports sexuels', icon: Heart },
                      { id: 'contraception', label: 'Suivi de la contraception', icon: Pill },
                      { id: 'grossesse', label: 'Suivi de la grossesse', icon: TestTube },
                      { id: 'statistiques', label: 'Historique et statistiques', icon: BarChart3 },
                      { id: 'parametres', label: 'Rappels, PDF & paramètres', icon: Bell },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <motion.button
                          key={item.id}
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          onClick={() => {
                            setActiveTab(item.id as NavTab);
                            setMobileMenuOpen(false);
                          }}
                          className={`min-h-[48px] px-4 py-3 rounded-xl border flex items-center gap-3 text-sm font-medium ${
                            activeTab === item.id
                              ? 'bg-[var(--cc-primary)] text-white border-[var(--cc-primary)]'
                              : 'bg-[var(--cc-surface)] border-[var(--cc-border)]'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="pt-1">
                    <PWAInstallButton variant="full" alwaysShowGuideFallback />
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Multi-event Day Editor Sheet */}
          <AnimatePresence>
            {sheetDate && (
              <DayEditorSheet
                key={sheetDate}
                dateStr={sheetDate}
                initialTab={sheetTab}
                onClose={() => setSheetDate(null)}
              />
            )}
          </AnimatePresence>

          {/* Toast Notification */}
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                role="status"
                initial={{ opacity: 0, y: 16, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.95 }}
                transition={SPRING_SNAPPY}
                className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm rounded-xl border border-[var(--cc-border)] bg-[var(--cc-text)] text-[var(--cc-bg)] px-4 py-3 text-xs font-medium shadow-lg flex items-center justify-between gap-3"
              >
                <span>{toastMessage}</span>
                <button
                  type="button"
                  onClick={clearToast}
                  aria-label="Fermer la notification"
                  className="opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
        </AnimatePresence>
      </div>
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <CycleCareProvider>
          <PrunelleCareShell />
        </CycleCareProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}

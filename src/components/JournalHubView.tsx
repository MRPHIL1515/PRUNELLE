import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Heart, Pill, Sparkles, TestTube } from 'lucide-react';
import { StatsHistoryView } from './StatsHistoryView';
import { IntimacyView } from './IntimacyView';
import { SymptomsView } from './SymptomsView';
import { ContraceptionView } from './ContraceptionView';
import { PregnancyView } from './PregnancyView';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './MotionPrimitives';

export type JournalSubTab = 'stats' | 'rapports' | 'symptomes' | 'contraception' | 'grossesse';

interface JournalHubViewProps {
  initialSubTab?: JournalSubTab;
  onOpenDay: (dateStr: string, tab?: 'cycle' | 'symptoms' | 'intimacy' | 'extra') => void;
  onNavigateSettings: () => void;
}

const SUB_TABS: {
  id: JournalSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'stats', label: 'Statistiques', icon: BarChart3 },
  { id: 'rapports', label: 'Rapports', icon: Heart },
  { id: 'symptomes', label: 'Symptômes', icon: Sparkles },
  { id: 'contraception', label: 'Contraception', icon: Pill },
  { id: 'grossesse', label: 'Grossesse', icon: TestTube },
];

export function JournalHubView({
  initialSubTab = 'stats',
  onOpenDay,
  onNavigateSettings,
}: JournalHubViewProps) {
  const [subTab, setSubTab] = useState<JournalSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[var(--cc-surface)] border border-[var(--cc-border)] backdrop-blur-md overflow-x-auto">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`relative min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'text-white'
                  : 'text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="journal-hub-tab"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl bg-[var(--cc-primary)] shadow-sm"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
        >
          {subTab === 'stats' && <StatsHistoryView onOpenDay={onOpenDay} />}
          {subTab === 'rapports' && <IntimacyView />}
          {subTab === 'symptomes' && <SymptomsView />}
          {subTab === 'contraception' && (
            <ContraceptionView onNavigateReminders={onNavigateSettings} />
          )}
          {subTab === 'grossesse' && <PregnancyView onOpenDay={onOpenDay} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Moon, Play, Sun } from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO } from './MotionPrimitives';
import nayaCartoonAvatar from '../assets/images/naya_cartoon_avatar_1796662957880.jpg';

interface LandingHeroProps {
  onStart: (initialTab?: 'accueil' | 'naya') => void;
  onReplayIntro?: () => void;
}

export function LandingHero({ onStart, onReplayIntro }: LandingHeroProps) {
  const { resolvedDark, updateGeneralProfile, analysis } = useCycleCare();
  const [imgFailed, setImgFailed] = useState(false);

  const hasExistingData = analysis.cycles.length > 0 || analysis.currentCycleDay !== null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
      className="min-h-screen flex flex-col bg-[var(--cc-bg)] text-[var(--cc-text)]"
    >
      {/* Clean Minimal Header */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4 border-b border-[var(--cc-border)]/70">
        <span className="font-display text-xl font-semibold tracking-tight text-[var(--cc-primary)] whitespace-nowrap">
          PRUNELLE CARE
        </span>

        <div className="flex items-center gap-2">
          {onReplayIntro && (
            <button
              type="button"
              onClick={onReplayIntro}
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[var(--cc-text-muted)] hover:text-[var(--cc-text)] hover:bg-[var(--cc-surface-alt)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Revoir l&apos;accueil</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => updateGeneralProfile({ theme: resolvedDark ? 'light' : 'dark' })}
            aria-label={resolvedDark ? 'Activer le mode clair' : 'Activer le mode sombre'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text)] hover:bg-[var(--cc-surface-alt)] transition-colors"
          >
            {resolvedDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Editorial Hero */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left: Calm Typography & Direct Entry */}
        <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
          <p className="text-xs font-medium tracking-wide text-[var(--cc-primary)]">
            Bien-être féminin · Suivi personnel et confidentiel
          </p>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.1] tracking-tight text-[var(--cc-text)]">
            Écoutez votre cycle en toute{' '}
            <span className="italic font-medium text-[var(--cc-primary)]">sérénité.</span>
          </h1>

          <p className="text-base sm:text-lg leading-relaxed text-[var(--cc-text-muted)] max-w-lg mx-auto lg:mx-0">
            Règles, période fertile, symptômes, contraception et discussions avec Naya réunis dans un espace simple, clair et discret.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3">
            <button
              type="button"
              onClick={() => onStart('accueil')}
              className="min-h-[48px] px-7 py-3 rounded-xl bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <span>{hasExistingData ? 'Accéder à mon suivi' : 'Commencer mon suivi'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onStart('naya')}
              className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] hover:bg-[var(--cc-surface-alt)] text-[var(--cc-text)] text-sm font-medium transition-colors inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <img
                src={nayaCartoonAvatar}
                alt=""
                referrerPolicy="no-referrer"
                className="h-6 w-6 rounded-full object-cover object-[50%_20%]"
              />
              <span>Parler à Naya</span>
            </button>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1.5 text-xs text-[var(--cc-text-muted)]">
            <span>Calendrier interactif</span>
            <span aria-hidden="true">·</span>
            <span>Rappels discrets</span>
            <span aria-hidden="true">·</span>
            <span>Statistiques &amp; PDF</span>
            <span aria-hidden="true">·</span>
            <span>Espace Naya</span>
          </div>
        </div>

        {/* Right: Clean Framed Illustration */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-sm rounded-3xl overflow-hidden border border-[var(--cc-border)] bg-[var(--cc-surface)]">
            <div className="aspect-[4/4] w-full bg-[var(--cc-surface-alt)] overflow-hidden">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/cycle_care_welcome_1796130128847.jpg"
                  alt="Illustration Prunelle Care"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <span className="font-display text-5xl font-semibold text-[var(--cc-primary)]/40">
                    P
                  </span>
                </div>
              )}
            </div>
            <div className="px-5 py-4 flex items-center justify-between gap-4 border-t border-[var(--cc-border)]">
              <div>
                <p className="text-xs text-[var(--cc-text-muted)]">Aujourd&apos;hui</p>
                <p className="text-sm font-semibold text-[var(--cc-text)] tabular-nums">
                  {analysis.currentCycleDay !== null
                    ? `Jour ${analysis.currentCycleDay} du cycle`
                    : 'Prêt à démarrer'}
                </p>
              </div>
              <span className="text-xs font-medium text-[var(--cc-primary)]">
                {analysis.currentPhaseLabel || 'Suivi local'}
              </span>
            </div>
          </div>
        </div>
      </main>
    </motion.div>
  );
}

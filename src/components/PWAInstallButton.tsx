import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
  alwaysShowGuideFallback?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  alwaysShowGuideFallback = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const shouldRenderButton = isInstallable || isIOS || alwaysShowGuideFallback;
  if (!shouldRenderButton) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'full'
            ? 'w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap'
            : 'w-full min-h-[40px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs font-medium text-[var(--cc-text)] hover:bg-[var(--cc-surface-alt)] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap'
        }
      >
        {isInstallable ? (
          <>
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Installer l&apos;application</span>
          </>
        ) : (
          <>
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>Installer sur téléphone</span>
          </>
        )}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Installer PRUNELLE CARE sur téléphone"
            className="w-full max-w-md rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-[var(--cc-text)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-semibold">
                Installer PRUNELLE CARE
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[var(--cc-border)] hover:bg-[var(--cc-surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-[var(--cc-text-muted)]">
              <div className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 space-y-1.5">
                <p className="text-sm font-semibold text-[var(--cc-text)] flex items-center gap-2">
                  <Share className="h-4 w-4 text-[var(--cc-primary)]" />
                  Sur iPhone / iPad (Safari)
                </p>
                <p>1. Ouvrez l&apos;application dans <strong>Safari</strong> sur votre iPhone.</p>
                <p>2. Touchez le bouton <strong>Partager</strong> (carré avec flèche vers le haut) en bas de l&apos;écran.</p>
                <p>3. Choisissez <strong>Sur l&apos;écran d&apos;accueil</strong> puis <strong>Ajouter</strong>.</p>
              </div>

              <div className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4 space-y-1.5">
                <p className="text-sm font-semibold text-[var(--cc-text)] flex items-center gap-2">
                  <Download className="h-4 w-4 text-[var(--cc-primary)]" />
                  Sur Android (Chrome)
                </p>
                <p>1. Ouvrez l&apos;application dans <strong>Chrome</strong>.</p>
                <p>2. Touchez le menu <strong>⋮</strong> en haut à droite.</p>
                <p>3. Sélectionnez <strong>Installer l&apos;application</strong> ou <strong>Ajouter à l&apos;écran d&apos;accueil</strong>.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[var(--cc-primary)] text-white text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition-colors"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-6 left-4 sm:left-6 z-50 flex items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/90 px-3.5 py-2 text-xs font-medium text-amber-900 dark:text-amber-100 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Mode hors ligne — vos données locales restent actives.</span>
    </div>
  );
};

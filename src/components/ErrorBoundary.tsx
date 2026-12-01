import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Erreur inattendue' };
  }

  override componentDidCatch(error: Error) {
    console.error('Cycle Care ErrorBoundary:', error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--cc-bg)] text-[var(--cc-text)] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="font-display text-xl font-semibold mb-2">
              Une erreur est survenue
            </h2>
            <p className="text-sm text-[var(--cc-text-muted)] mb-6">
              Vos données restent protégées. Vous pouvez recharger l&apos;application pour reprendre votre suivi en toute sécurité.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--cc-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--cc-primary-hover)] transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              Recharger Prunelle Care
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

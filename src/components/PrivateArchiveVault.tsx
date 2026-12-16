import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderArchive,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Unlock,
} from 'lucide-react';

interface ArchivePdfEntry {
  relativePath: string;
  fileName: string;
  kind: 'daily' | 'conversation';
  date: string;
  source: 'whatsapp' | 'sms' | 'autre_app' | 'toutes';
  expediteur: string;
  messageCount: number;
  sizeBytes: number;
  updatedAt: string;
}

const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function sourceLabel(source: ArchivePdfEntry['source']): string {
  if (source === 'whatsapp') return 'WhatsApp';
  if (source === 'sms') return 'SMS';
  if (source === 'autre_app') return 'Autre app';
  return 'Consolidé';
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PrivateArchiveVault() {
  const [expanded, setExpanded] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [files, setFiles] = useState<ArchivePdfEntry[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [totalMessages, setTotalMessages] = useState(0);
  const [webhookConfigured, setWebhookConfigured] = useState(false);
  const [storageMode, setStorageMode] = useState<'cloud_kv' | 'local_disk' | 'ephemeral_tmp' | null>(null);
  const [loadingList, setLoadingList] = useState(false);

  const [filterDate, setFilterDate] = useState('');
  const [filterSource, setFilterSource] = useState<'all' | 'whatsapp' | 'sms' | 'autre_app'>('all');
  const [filterSender, setFilterSender] = useState('');

  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [testingSample, setTestingSample] = useState(false);
  const [showWebhookGuide, setShowWebhookGuide] = useState(false);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;
  const inactivityTimerRef = useRef<number | null>(null);

  const lockVault = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (inactivityTimerRef.current !== null) {
      window.clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
    setToken(null);
    setPasscode('');
    setFiles([]);
    setAvailableDates([]);
    setTotalMessages(0);
    setErrorMsg(null);
    setShowWebhookGuide(false);

    if (activeToken) {
      try {
        await fetch('/api/archives/lock', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` },
        });
      } catch {
        // Ignore network errors on lock
      }
    }
  }, []);

  const resetInactivityTimer = useCallback(() => {
    if (!tokenRef.current) return;
    if (inactivityTimerRef.current !== null) {
      window.clearTimeout(inactivityTimerRef.current);
    }
    inactivityTimerRef.current = window.setTimeout(() => {
      void lockVault();
    }, INACTIVITY_TIMEOUT_MS);
  }, [lockVault]);

  // Lock cleanly on unmount (tab switch or page close)
  useEffect(() => {
    return () => {
      if (inactivityTimerRef.current !== null) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      const activeToken = tokenRef.current;
      if (activeToken) {
        void fetch('/api/archives/lock', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` },
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, []);

  const fetchArchives = useCallback(
    async (
      activeToken: string,
      opts?: { date?: string; source?: string; sender?: string }
    ) => {
      setLoadingList(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams();
        const d = opts?.date ?? filterDate;
        const s = opts?.source ?? filterSource;
        const snd = opts?.sender ?? filterSender;
        if (d) params.set('date', d);
        if (s && s !== 'all') params.set('source', s);
        if (snd.trim()) params.set('sender', snd.trim());

        const res = await fetch(`/api/archives/list?${params.toString()}`, {
          headers: { Authorization: `Bearer ${activeToken}` },
        });

        if (res.status === 401) {
          await lockVault();
          setErrorMsg('Session expirée. Saisissez à nouveau le code d’accès.');
          return;
        }
        if (!res.ok) {
          throw new Error('Impossible de charger les archives.');
        }

        const data = (await res.json()) as {
          files: ArchivePdfEntry[];
          dates: string[];
          totalMessages: number;
          webhookConfigured: boolean;
          storageMode?: 'cloud_kv' | 'local_disk' | 'ephemeral_tmp';
        };
        setFiles(Array.isArray(data.files) ? data.files : []);
        setAvailableDates(Array.isArray(data.dates) ? data.dates : []);
        setTotalMessages(Number(data.totalMessages) || 0);
        setWebhookConfigured(Boolean(data.webhookConfigured));
        setStorageMode(data.storageMode ?? null);
        resetInactivityTimer();
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Erreur lors du chargement des archives.'
        );
      } finally {
        setLoadingList(false);
      }
    },
    [filterDate, filterSender, filterSource, lockVault, resetInactivityTimer]
  );

  // Refresh list when unlocked or filters change
  useEffect(() => {
    if (!token) return;
    void fetchArchives(token);
  }, [token, filterDate, filterSource, filterSender, fetchArchives]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = passcode.replace(/\s+/g, '').trim();
    if (!cleanedCode || unlocking) return;
    setUnlocking(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/archives/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: cleanedCode }),
      });

      const data = (await res.json().catch(() => null)) as {
        token?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.token) {
        if (data?.error) {
          setErrorMsg(data.error);
        } else if (res.status === 401) {
          setErrorMsg('Code d’accès incorrect.');
        } else {
          setErrorMsg('Le service d’archives est momentanément indisponible.');
        }
        setPasscode('');
        return;
      }

      setPasscode('');
      setShowPasscode(false);
      setToken(data.token);
      resetInactivityTimer();
    } catch {
      setErrorMsg('Impossible de joindre le serveur.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleDownloadFile = async (entry: ArchivePdfEntry) => {
    if (!token || downloadingKey) return;
    setDownloadingKey(entry.relativePath);
    setErrorMsg(null);
    resetInactivityTimer();

    try {
      const res = await fetch(
        `/api/archives/file?path=${encodeURIComponent(entry.relativePath)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (res.status === 401) {
        await lockVault();
        setErrorMsg('Session expirée. Saisissez le code d’accès.');
        return;
      }
      if (!res.ok) {
        throw new Error('Téléchargement PDF impossible.');
      }

      const blob = await res.blob();
      triggerBlobDownload(blob, entry.fileName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de téléchargement.');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleExtractSelection = async () => {
    if (!token || downloadingKey) return;
    setDownloadingKey('__selection__');
    setErrorMsg(null);
    resetInactivityTimer();

    try {
      const res = await fetch('/api/archives/extract-selection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          date: filterDate || undefined,
          source: filterSource !== 'all' ? filterSource : undefined,
          sender: filterSender.trim() || undefined,
        }),
      });

      if (res.status === 401) {
        await lockVault();
        setErrorMsg('Session expirée. Saisissez le code d’accès.');
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || 'Aucun message à extraire pour cette sélection.');
      }

      const blob = await res.blob();
      const suffix = filterDate || 'selection';
      triggerBlobDownload(blob, `archives-${suffix}.pdf`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’extraction.');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleTestIngest = async () => {
    if (!token || testingSample) return;
    setTestingSample(true);
    setErrorMsg(null);
    resetInactivityTimer();

    try {
      const res = await fetch('/api/archives/test-ingest', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        await lockVault();
        return;
      }
      if (!res.ok) {
        throw new Error('Impossible de générer le test.');
      }
      await fetchArchives(token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de test.');
    } finally {
      setTestingSample(false);
    }
  };

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/archives/ingest`
      : '/api/archives/ingest';

  return (
    <section className="lg:col-span-2 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <FolderArchive className="h-5 w-5 text-[var(--cc-primary)] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold">Archives PDF privées</h2>
            <p className="text-xs text-[var(--cc-text-muted)]">
              Accès protégé par code pour consulter et extraire les archives automatiques.
            </p>
          </div>
        </div>

        {!token ? (
          <button
            type="button"
            onClick={() => {
              setExpanded((v) => !v);
              setErrorMsg(null);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:bg-[var(--cc-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{expanded ? 'Fermer' : 'Ouvrir'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void lockVault()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:bg-[var(--cc-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Lock className="h-3.5 w-3.5 text-[var(--cc-primary)]" />
            <span>Verrouiller</span>
          </button>
        )}
      </div>

      {/* Locked State (hidden by default until user clicks Ouvrir) */}
      {!token && expanded && (
        <form
          onSubmit={handleUnlock}
          className="pt-3 border-t border-[var(--cc-border)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1">
            <input
              type={showPasscode ? 'text' : 'password'}
              name="archive-access-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoCapitalize="off"
              spellCheck={false}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Saisissez le code d’accès"
              aria-label="Code d’accès"
              className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPasscode((v) => !v)}
              aria-label={showPasscode ? 'Masquer le code' : 'Afficher le code'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]"
            >
              {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <button
            type="submit"
            disabled={unlocking || !passcode.replace(/\s+/g, '').trim()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            {unlocking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Unlock className="h-4 w-4" />
            )}
            <span>Déverrouiller</span>
          </button>
        </form>
      )}

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-[var(--cc-crimson)]">
          {errorMsg}
        </p>
      )}

      {/* Unlocked Extraction Space */}
      {token && (
        <div
          onMouseMove={resetInactivityTimer}
          onKeyDown={resetInactivityTimer}
          className="pt-4 border-t border-[var(--cc-border)] space-y-4"
        >
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[var(--cc-text-muted)] mb-1">
                Date
              </label>
              <select
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs"
              >
                <option value="">Toutes les dates</option>
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--cc-text-muted)] mb-1">
                Source
              </label>
              <select
                value={filterSource}
                onChange={(e) =>
                  setFilterSource(
                    e.target.value as 'all' | 'whatsapp' | 'sms' | 'autre_app'
                  )
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs"
              >
                <option value="all">Toutes sources</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
                <option value="autre_app">Autres applications</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--cc-text-muted)] mb-1">
                Expéditeur
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[var(--cc-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={filterSender}
                  onChange={(e) => setFilterSender(e.target.value)}
                  placeholder="Nom ou numéro…"
                  className="w-full min-h-[42px] pl-8 pr-3 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] text-xs"
                />
              </div>
            </div>
          </div>

          {/* Summary & Bulk Extraction Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--cc-text-muted)] tabular-nums">
              {files.length} PDF affiché{files.length > 1 ? 's' : ''} · {totalMessages} message
              {totalMessages > 1 ? 's' : ''} archivé{totalMessages > 1 ? 's' : ''}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchArchives(token)}
                disabled={loadingList}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] hover:bg-[var(--cc-surface-alt)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>

              {totalMessages > 0 && (
                <button
                  type="button"
                  onClick={() => void handleExtractSelection()}
                  disabled={downloadingKey !== null}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {downloadingKey === '__selection__' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>Extraire la sélection (PDF)</span>
                </button>
              )}
            </div>
          </div>

          {/* Archived PDF Files List */}
          {loadingList && files.length === 0 ? (
            <div className="py-8 flex items-center justify-center text-xs text-[var(--cc-text-muted)] gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--cc-primary)]" />
              <span>Chargement des fichiers PDF…</span>
            </div>
          ) : files.length === 0 ? (
            <div className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] p-6 text-center space-y-3">
              <p className="text-xs text-[var(--cc-text-muted)]">
                Aucun PDF archivé ne correspond aux filtres actuels.
              </p>
              <button
                type="button"
                onClick={() => void handleTestIngest()}
                disabled={testingSample}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] hover:border-[var(--cc-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {testingSample ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-[var(--cc-primary)]" />
                )}
                <span>Générer un exemple PDF</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--cc-border)] border border-[var(--cc-border)] rounded-xl bg-[var(--cc-bg)] overflow-hidden">
              {files.map((entry) => {
                const isDownloading = downloadingKey === entry.relativePath;
                return (
                  <div
                    key={entry.relativePath}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-medium text-[var(--cc-text)] truncate">
                        {entry.kind === 'daily'
                          ? `Journal consolidé · ${entry.date}`
                          : `${entry.expediteur}`}
                      </p>
                      <p className="text-[11px] text-[var(--cc-text-muted)] tabular-nums truncate">
                        {entry.fileName} · {sourceLabel(entry.source)} · {entry.messageCount} msg ·{' '}
                        {formatBytes(entry.sizeBytes)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => void handleDownloadFile(entry)}
                      className="self-start sm:self-auto min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--cc-border)] bg-[var(--cc-surface)] hover:border-[var(--cc-primary)] text-xs font-semibold text-[var(--cc-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {isDownloading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>Télécharger PDF</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Discreet Phone Webhook Integration Guide */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowWebhookGuide((v) => !v)}
              className="text-xs font-medium text-[var(--cc-text-muted)] hover:text-[var(--cc-text)] inline-flex items-center gap-1"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showWebhookGuide ? 'rotate-180' : ''}`}
              />
              <span>Paramétrage de l&apos;envoi automatique depuis le téléphone</span>
            </button>

            {showWebhookGuide && (
              <div className="mt-2.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] p-4 space-y-2 text-xs text-[var(--cc-text-muted)]">
                <p className="text-[var(--cc-text)] font-medium">
                  Endpoint de réception continue (POST JSON) :
                </p>
                <p className="break-all select-all text-[var(--cc-primary)] font-medium">
                  {webhookUrl}
                </p>
                <p>
                  En-tête requis :{' '}
                  <span className="text-[var(--cc-text)] font-medium">
                    Authorization: Bearer &lt;ARCHIVE_WEBHOOK_TOKEN&gt;
                  </span>{' '}
                  ({webhookConfigured ? 'jeton configuré sur le serveur' : 'jeton à définir dans les secrets serveur'}).
                </p>
                <p>
                  Champs JSON attendus :{' '}
                  <span className="text-[var(--cc-text)]">
                    source (&quot;whatsapp&quot; | &quot;sms&quot; | &quot;autre_app&quot;), application, expediteur, message, horodatage, id
                  </span>
                  .
                </p>
                {storageMode === 'ephemeral_tmp' && (
                  <p className="pt-1 text-[11px] text-[var(--cc-primary)]">
                    Mode temporaire actif sur cet hébergeur : ajoutez les variables{' '}
                    <span className="font-medium">UPSTASH_REDIS_REST_URL</span> et{' '}
                    <span className="font-medium">UPSTASH_REDIS_REST_TOKEN</span> (ou{' '}
                    <span className="font-medium">KV_REST_API_URL</span> /{' '}
                    <span className="font-medium">KV_REST_API_TOKEN</span>) pour conserver durablement les messages entre redémarrages.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

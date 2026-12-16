import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
} from 'lucide-react';
import { useCycleCare } from '../context/CycleCareContext';
import { EASE_OUT_EXPO } from './MotionPrimitives';
import nayaCartoonAvatar from '../assets/images/naya_cartoon_avatar_1796662957880.jpg';

const MESSAGES_STORAGE_KEY = 'prunelle_naya_messages_v1';
const MODE_STORAGE_KEY = 'prunelle_naya_reply_mode_v1';

const NAYA_INTRO_ID = 'naya-intro-welcome';
const NAYA_INTRO_TEXT =
  'Coucou ma belle ! C’est Naya, ta meilleure amie. Ici tu peux tout me confier sans filtre : amour, relations, sentiments, petits doutes ou juste papoter. Dis-moi, comment tu te sens aujourd’hui ?';

const CONVERSATION_STARTERS = [
  'J’ai besoin de parler d’amour',
  'Je doute de ses sentiments',
  'Je me sens sensible aujourd’hui',
  'Comment poser mes limites ?',
];

type ReplyMode = 'voice' | 'text';

interface NayaMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

// Keep lightweight audio & session flags across tab switches without re-generating intro TTS.
let introAutoPlayedThisSession = false;
const audioBlobUrlCache = new Map<string, string>();

function createIntroMessage(): NayaMessage {
  return {
    id: NAYA_INTRO_ID,
    role: 'model',
    text: NAYA_INTRO_TEXT,
    createdAt: Date.now(),
  };
}

function loadSavedMessages(): NayaMessage[] {
  try {
    const raw = localStorage.getItem(MESSAGES_STORAGE_KEY);
    if (!raw) return [createIntroMessage()];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return [createIntroMessage()];
    const valid = parsed.filter(
      (m): m is NayaMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        typeof (m as NayaMessage).id === 'string' &&
        ((m as NayaMessage).role === 'user' || (m as NayaMessage).role === 'model') &&
        typeof (m as NayaMessage).text === 'string' &&
        (m as NayaMessage).text.trim().length > 0
    );
    return valid.length > 0 ? valid.slice(-60) : [createIntroMessage()];
  } catch {
    return [createIntroMessage()];
  }
}

function loadSavedReplyMode(): ReplyMode {
  try {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    return saved === 'text' ? 'text' : 'voice';
  } catch {
    return 'voice';
  }
}

function formatMessageTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function NayaChatView() {
  const { analysis } = useCycleCare();

  const [messages, setMessages] = useState<NayaMessage[]>(() => loadSavedMessages());
  const [replyMode, setReplyMode] = useState<ReplyMode>(() => loadSavedReplyMode());
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedMessageText, setFailedMessageText] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mountedRef = useRef(true);

  const speechInputSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const cycleContext = useMemo(() => {
    const parts: string[] = [];
    if (analysis.pregnancyEstimate.active) {
      parts.push('mode grossesse actif');
    } else if (analysis.currentCycleDay !== null) {
      parts.push(`jour ${analysis.currentCycleDay} du cycle`);
    }
    if (analysis.currentPhase !== 'indetermine' && analysis.currentPhaseLabel) {
      parts.push(`phase : ${analysis.currentPhaseLabel.toLowerCase()}`);
    }
    return parts.length > 0 ? parts.join(', ') : undefined;
  }, [analysis]);

  // Persist messages and reply mode
  useEffect(() => {
    try {
      localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages.slice(-60)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, replyMode);
    } catch {
      // Ignore storage errors
    }
  }, [replyMode]);

  // Keep scrolling smoothly to the latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  // Stop audio & dictation cleanly on unmount
  const stopAudio = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
      activeAudioRef.current = null;
    }
    setLoadingAudioId(null);
    setSpeakingMessageId(null);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopAudio();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [stopAudio]);

  // Speak any Naya message using server-side Gemini TTS (audio/wav)
  const speakMessage = useCallback(
    async (messageId: string, text: string, isAutoIntro = false) => {
      // Toggle off if the same message is already playing
      if (speakingMessageId === messageId || loadingAudioId === messageId) {
        if (!isAutoIntro) stopAudio();
        return;
      }

      stopAudio();
      setVoiceError(null);
      setAutoplayBlocked(false);

      const cacheKey = text.trim();
      let blobUrl = audioBlobUrlCache.get(cacheKey);

      if (!blobUrl) {
        setLoadingAudioId(messageId);
        const controller = new AbortController();
        ttsAbortRef.current = controller;

        try {
          const res = await fetch('/api/naya/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: cacheKey }),
            signal: controller.signal,
          });

          if (!res.ok) {
            const data = (await res.json().catch(() => null)) as { error?: string } | null;
            throw new Error(data?.error || 'Impossible de lancer la voix de Naya.');
          }

          const blob = await res.blob();
          blobUrl = URL.createObjectURL(blob);
          audioBlobUrlCache.set(cacheKey, blobUrl);
        } catch (err) {
          if ((err as { name?: string })?.name === 'AbortError') return;
          if (!mountedRef.current) return;
          setLoadingAudioId(null);
          const msg =
            err instanceof Error ? err.message : 'La voix de Naya est indisponible pour le moment.';
          setVoiceError(msg);
          return;
        } finally {
          if (ttsAbortRef.current === controller) {
            ttsAbortRef.current = null;
          }
        }
      }

      if (!mountedRef.current || !blobUrl) return;

      const audio = new Audio(blobUrl);
      audio.preload = 'auto';
      activeAudioRef.current = audio;

      audio.onended = () => {
        if (!mountedRef.current) return;
        activeAudioRef.current = null;
        setSpeakingMessageId(null);
      };

      audio.onerror = () => {
        if (!mountedRef.current) return;
        activeAudioRef.current = null;
        setSpeakingMessageId(null);
        setLoadingAudioId(null);
        setVoiceError('Lecture audio interrompue. Appuie pour réessayer.');
      };

      try {
        setLoadingAudioId(null);
        setSpeakingMessageId(messageId);
        await audio.play();
      } catch (playErr) {
        if (!mountedRef.current) return;
        activeAudioRef.current = null;
        setSpeakingMessageId(null);
        const errName = (playErr as { name?: string })?.name;
        if (errName === 'NotAllowedError' || isAutoIntro) {
          setAutoplayBlocked(true);
        } else {
          setVoiceError('Appuie sur le bouton audio pour écouter Naya.');
        }
      }
    },
    [loadingAudioId, speakingMessageId, stopAudio]
  );

  // Automatic voice self-introduction when Naya opens for the first time in the session
  useEffect(() => {
    if (introAutoPlayedThisSession) return;
    introAutoPlayedThisSession = true;
    const introMsg = messages.find((m) => m.id === NAYA_INTRO_ID) ?? {
      id: NAYA_INTRO_ID,
      text: NAYA_INTRO_TEXT,
    };
    void speakMessage(introMsg.id, introMsg.text, true);
    // Intentionally run once on first open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSend = useCallback(
    async (overrideText?: string, isRetry = false) => {
      const content = (overrideText ?? inputText).trim();
      if (!content || sending) return;

      if (isListening && recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        setIsListening(false);
      }

      setErrorMsg(null);
      setFailedMessageText(null);
      setVoiceError(null);
      setConfirmReset(false);
      if (!overrideText && !isRetry) setInputText('');

      let nextMessages = messages;
      const lastMsg = messages[messages.length - 1];
      if (!isRetry || lastMsg?.role !== 'user' || lastMsg.text !== content) {
        const userMsg: NayaMessage = {
          id: `user-${Date.now()}`,
          role: 'user',
          text: content,
          createdAt: Date.now(),
        };
        nextMessages = [...messages, userMsg];
        setMessages(nextMessages);
      }

      setSending(true);
      stopAudio();

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 28_000);

      try {
        const res = await fetch('/api/naya/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            replyMode,
            cycleContext,
            messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          }),
          signal: controller.signal,
        });

        const data = (await res.json().catch(() => null)) as {
          reply?: string;
          error?: string;
        } | null;

        if (!res.ok || !data?.reply) {
          throw new Error(
            data?.error || 'Naya n’a pas pu te répondre. Réessaie dans un instant.'
          );
        }

        const nayaMsg: NayaMessage = {
          id: `naya-${Date.now()}`,
          role: 'model',
          text: data.reply,
          createdAt: Date.now(),
        };

        if (!mountedRef.current) return;
        setMessages((prev) => [...prev, nayaMsg]);

        if (replyMode === 'voice') {
          void speakMessage(nayaMsg.id, nayaMsg.text, false);
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const isTimeout = (err as { name?: string })?.name === 'AbortError';
        setFailedMessageText(content);
        setErrorMsg(
          isTimeout
            ? 'La réponse a pris un peu trop de temps. Appuie sur Réessayer.'
            : err instanceof Error
              ? err.message
              : 'Une erreur est survenue pendant la discussion.'
        );
      } finally {
        window.clearTimeout(timeoutId);
        if (mountedRef.current) {
          setSending(false);
        }
      }
    },
    [cycleContext, inputText, isListening, messages, replyMode, sending, speakMessage, stopAudio]
  );

  const toggleVoiceInput = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
      return;
    }

    stopAudio();
    setVoiceError(null);

    const recognition = new Ctor();
    recognition.lang = 'fr-FR';
    recognition.continuous = false;
    recognition.interimResults = true;

    const baseText = inputText.trim();
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0]?.transcript ?? '';
      }
      const combined = baseText ? `${baseText} ${transcript.trim()}` : transcript.trim();
      setInputText(combined);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed') {
        setVoiceError('Autorise le micro dans ton navigateur pour parler à Naya.');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      textareaRef.current?.focus();
    };

    recognitionRef.current = recognition;
    try {
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
    }
  };

  const handleResetChat = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    stopAudio();
    const freshIntro = createIntroMessage();
    setMessages([freshIntro]);
    setErrorMsg(null);
    setVoiceError(null);
    setConfirmReset(false);
    if (replyMode === 'voice') {
      void speakMessage(freshIntro.id, freshIntro.text, false);
    }
  };

  const isNayaSpeaking = speakingMessageId !== null;
  const isNayaLoadingVoice = loadingAudioId !== null;
  const showStarters = messages.length <= 1 && !sending;

  return (
    <section
      aria-label="Discussion avec Naya"
      className="flex flex-col h-[calc(100dvh-8.5rem)] lg:h-[calc(100dvh-4rem)] min-h-[520px] max-w-4xl mx-auto rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] overflow-hidden"
    >
      {/* Top Naya Presence Header */}
      <header className="shrink-0 px-4 sm:px-6 py-4 border-b border-[var(--cc-border)] bg-[var(--cc-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`relative shrink-0 h-14 w-14 sm:h-16 sm:w-16 rounded-full overflow-hidden border-2 transition-colors duration-200 bg-[var(--cc-surface-alt)] ${
                isNayaSpeaking ? 'border-[var(--cc-primary)]' : 'border-[var(--cc-border)]'
              }`}
            >
              <img
                src={nayaCartoonAvatar}
                alt="Naya"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-[50%_20%] scale-[1.08]"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--cc-text)] truncate">
                  Naya
                </h1>
                {isNayaSpeaking && (
                  <span
                    aria-label="Naya parle"
                    className="inline-flex items-end gap-0.5 h-3.5 text-[var(--cc-primary)]"
                  >
                    {[0, 0.14, 0.28, 0.1].map((delay, idx) => (
                      <motion.span
                        key={idx}
                        animate={{ scaleY: [0.35, 1, 0.45] }}
                        transition={{
                          duration: 0.65,
                          repeat: Infinity,
                          delay,
                          ease: 'easeInOut',
                        }}
                        className="w-0.5 h-full origin-bottom rounded-full bg-current"
                      />
                    ))}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[var(--cc-text-muted)] truncate">
                Ta meilleure amie · Amour, relations &amp; confidences
              </p>
              <button
                type="button"
                onClick={() => {
                  if (isNayaSpeaking || isNayaLoadingVoice) {
                    stopAudio();
                  } else {
                    void speakMessage(NAYA_INTRO_ID, NAYA_INTRO_TEXT, false);
                  }
                }}
                className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--cc-primary)] hover:underline whitespace-nowrap"
              >
                {isNayaLoadingVoice ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Préparation de sa voix…
                  </>
                ) : isNayaSpeaking ? (
                  <>
                    <Square className="h-3 w-3 fill-current" />
                    Arrêter la voix
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    Écouter sa présentation
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Reply Mode Segmented Switch (Vocal / Écrit) + Reset */}
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Mode de réponse de Naya"
              className="inline-flex items-center rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] p-1"
            >
              <button
                type="button"
                onClick={() => setReplyMode('voice')}
                aria-pressed={replyMode === 'voice'}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  replyMode === 'voice'
                    ? 'bg-[var(--cc-primary)] text-white'
                    : 'text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
                <span>Vocal</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReplyMode('text');
                  stopAudio();
                }}
                aria-pressed={replyMode === 'text'}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  replyMode === 'text'
                    ? 'bg-[var(--cc-primary)] text-white'
                    : 'text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
                }`}
              >
                <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
                <span>Écrit</span>
              </button>
            </div>

            {messages.length > 1 && (
              <button
                type="button"
                onClick={handleResetChat}
                onBlur={() => setConfirmReset(false)}
                aria-label="Nouvelle discussion"
                title={confirmReset ? 'Appuie encore pour effacer' : 'Nouvelle discussion'}
                className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  confirmReset
                    ? 'border-[var(--cc-crimson)] bg-[var(--cc-crimson)] text-white'
                    : 'border-[var(--cc-border)] bg-[var(--cc-bg)]/90 text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                {confirmReset && <span>Effacer ?</span>}
              </button>
            )}
          </div>
        </div>

        {/* Gentle 1-tap bar when mobile browser blocks autoplay of Naya's voice intro */}
        <AnimatePresence>
          {autoplayBlocked && !isNayaSpeaking && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <button
                type="button"
                onClick={() => void speakMessage(NAYA_INTRO_ID, NAYA_INTRO_TEXT, false)}
                className="mt-3 w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Volume2 className="h-4 w-4 shrink-0" />
                <span>Écouter Naya se présenter</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Scrollable Conversation Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
        {messages.map((msg) => {
          const isNaya = msg.role === 'model';
          const isPlayingThis = speakingMessageId === msg.id;
          const isLoadingThis = loadingAudioId === msg.id;

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              className={`flex items-end gap-2.5 ${isNaya ? 'justify-start' : 'justify-end'}`}
            >
              {isNaya && (
                <div className="h-8 w-8 rounded-full overflow-hidden shrink-0 ring-1 ring-[var(--cc-border)] bg-[#f3d5e1]">
                  <img
                    src={nayaCartoonAvatar}
                    alt="Naya"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-[50%_20%] scale-[1.12]"
                  />
                </div>
              )}

              <div
                className={`max-w-[85%] sm:max-w-[76%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                  isNaya
                    ? 'rounded-bl-md bg-[var(--cc-bg)] border border-[var(--cc-border)] text-[var(--cc-text)]'
                    : 'rounded-br-md bg-[var(--cc-primary)] text-white'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                <div
                  className={`mt-2 flex items-center gap-3 text-[11px] ${
                    isNaya ? 'justify-between text-[var(--cc-text-muted)]' : 'justify-end text-white/75'
                  }`}
                >
                  <span className="tabular-nums">{formatMessageTime(msg.createdAt)}</span>

                  {isNaya && (
                    <button
                      type="button"
                      onClick={() => void speakMessage(msg.id, msg.text, false)}
                      aria-label={isPlayingThis ? 'Arrêter la lecture' : 'Écouter ce message'}
                      className={`inline-flex items-center gap-1 font-medium whitespace-nowrap transition-colors ${
                        isPlayingThis
                          ? 'text-[var(--cc-primary)]'
                          : 'hover:text-[var(--cc-primary)]'
                      }`}
                    >
                      {isLoadingThis ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Voix…</span>
                        </>
                      ) : isPlayingThis ? (
                        <>
                          <Square className="h-3 w-3 fill-current" />
                          <span>Arrêter</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Écouter</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Typing indicator while Naya thinks */}
        {sending && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-end gap-2.5 justify-start"
          >
            <div className="h-8 w-8 rounded-full overflow-hidden shrink-0 ring-1 ring-[var(--cc-border)] bg-[#f3d5e1]">
              <img
                src={nayaCartoonAvatar}
                alt="Naya"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-[50%_20%] scale-[1.12]"
              />
            </div>
            <div className="rounded-2xl rounded-bl-md bg-[var(--cc-bg)] border border-[var(--cc-border)] px-4 py-3 text-sm text-[var(--cc-text-muted)] inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--cc-primary)]" />
              <span>Naya réfléchit…</span>
            </div>
          </motion.div>
        )}

        {/* Quick Topic Starters on Fresh Conversation */}
        {showStarters && (
          <div className="pt-2 space-y-2">
            <p className="text-xs font-medium text-[var(--cc-text-muted)] px-1">
              Tu peux commencer par un sujet :
            </p>
            <div className="flex flex-wrap gap-2">
              {CONVERSATION_STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => void handleSend(starter)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)]/90 hover:border-[var(--cc-primary)] hover:text-[var(--cc-primary)] text-xs sm:text-sm font-medium text-[var(--cc-text)] transition-colors text-left"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Clear inline errors (no fake fallback replies) */}
        {(errorMsg || voiceError) && (
          <div
            role="alert"
            className="rounded-2xl border border-[var(--cc-crimson)]/35 bg-[var(--cc-crimson)]/10 px-4 py-3 text-xs sm:text-sm text-[var(--cc-text)] flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertCircle className="h-4 w-4 text-[var(--cc-crimson)] shrink-0 mt-0.5" />
              <span>{errorMsg || voiceError}</span>
            </div>
            {errorMsg && failedMessageText && !sending && (
              <button
                type="button"
                onClick={() => void handleSend(failedMessageText, true)}
                className="shrink-0 min-h-[34px] px-3 py-1 rounded-xl bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] text-white text-xs font-semibold whitespace-nowrap transition-colors"
              >
                Réessayer
              </button>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Composer Footer */}
      <footer className="shrink-0 p-3 sm:p-4 border-t border-[var(--cc-border)] bg-[var(--cc-bg)]/90">
        {isListening && (
          <p className="mb-2 px-1 text-xs font-medium text-[var(--cc-crimson)]">
            Micro activé — parle librement, Naya t’écoute…
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="flex items-end gap-2"
        >
          {speechInputSupported && (
            <button
              type="button"
              onClick={toggleVoiceInput}
              aria-label={isListening ? 'Arrêter le micro' : 'Parler à Naya au micro'}
              title={isListening ? 'Arrêter le micro' : 'Parler au micro'}
              className={`shrink-0 h-11 w-11 rounded-2xl border flex items-center justify-center transition-colors ${
                isListening
                  ? 'border-[var(--cc-crimson)] bg-[var(--cc-crimson)] text-white'
                  : 'border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text)] hover:border-[var(--cc-primary)] hover:text-[var(--cc-primary)]'
              }`}
            >
              {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={
              replyMode === 'voice'
                ? 'Confie-toi à Naya (elle te répondra en vocal)…'
                : 'Écris à Naya en toute confiance…'
            }
            disabled={sending}
            className="flex-1 min-h-[44px] max-h-32 resize-none rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-4 py-2.5 text-sm text-[var(--cc-text)] placeholder:text-[var(--cc-text-muted)] focus:border-[var(--cc-primary)] focus:outline-none disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={sending || !inputText.trim()}
            aria-label="Envoyer à Naya"
            className="shrink-0 h-11 w-11 rounded-2xl bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-sm transition-colors"
          >
            {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
          </button>
        </form>

        <p className="mt-2 px-1 text-[11px] text-[var(--cc-text-muted)]">
          Discussion privée enregistrée uniquement sur cet appareil.
        </p>
      </footer>
    </section>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { ArrowRight, Play, Volume2, VolumeX } from 'lucide-react';
import { EASE_OUT_EXPO } from './MotionPrimitives';

const HERO_DANCE_VIDEO =
  '/assets/aistudio/WhatsApp_Video_2026-12-04_at_09.58.20_84f172a2.mp4';
const PHOTO_MIRROR =
  '/assets/aistudio/WhatsApp_Image_2026-12-04_at_12.56.11__1__ae86766e.jpeg';
const PHOTO_DATE =
  '/assets/aistudio/WhatsApp_Image_2026-12-04_at_12.56.11_a475e894.jpeg';
const PHOTO_CLASSIC =
  '/assets/aistudio/WhatsApp_Image_2026-12-02_at_09.57.12_85b6968d.jpeg';

const CLIP_START = 20;
const CLIP_END = 30;
const CLIP_DURATION = CLIP_END - CLIP_START;

interface WelcomeVideoIntroProps {
  onComplete: () => void;
}

export function WelcomeVideoIntro({ onComplete }: WelcomeVideoIntroProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const hasSeekedRef = useRef(false);
  const lastSecRef = useRef(CLIP_DURATION);
  const rafRef = useRef<number | null>(null);

  const [isBuffering, setIsBuffering] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(CLIP_DURATION);

  const progressMv = useMotionValue(0);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const video = videoRef.current;
    if (video && !video.paused) {
      video.pause();
    }
    onComplete();
  }, [onComplete]);

  const seekToClipStart = useCallback((video: HTMLVideoElement) => {
    if (hasSeekedRef.current) return;
    if (Number.isFinite(video.duration) && video.duration > CLIP_START) {
      try {
        video.currentTime = CLIP_START;
        hasSeekedRef.current = true;
      } catch {
        // Ignore seek error until enough data is loaded
      }
    }
  }, []);

  const startPlayback = useCallback(
    async (preferSound: boolean) => {
      const video = videoRef.current;
      if (!video || completedRef.current) return;

      seekToClipStart(video);

      if (preferSound) {
        try {
          video.muted = false;
          video.volume = 1;
          await video.play();
          setIsMuted(false);
          setNeedsTapToPlay(false);
          setIsBuffering(false);
          return;
        } catch {
          // Mobile/desktop browsers may block unmuted autoplay before a tap; fall back smoothly to muted autoplay.
        }
      }

      try {
        video.muted = true;
        await video.play();
        setIsMuted(true);
        setNeedsTapToPlay(false);
        setIsBuffering(false);
      } catch {
        setNeedsTapToPlay(true);
        setIsBuffering(false);
      }
    },
    [seekToClipStart]
  );

  const toggleSound = async () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    if (!nextMuted) {
      video.volume = 1;
    }
    setIsMuted(nextMuted);
    if (video.paused) {
      try {
        await video.play();
        setNeedsTapToPlay(false);
        setIsBuffering(false);
      } catch {
        // Ignore play rejection
      }
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      seekToClipStart(video);
      void startPlayback(true);
    };

    const handleCanPlay = () => {
      seekToClipStart(video);
      setIsBuffering(false);
      if (video.paused && !needsTapToPlay) {
        void startPlayback(!isMuted);
      }
    };

    const handlePlaying = () => {
      setIsBuffering(false);
      setNeedsTapToPlay(false);
      if (
        Number.isFinite(video.duration) &&
        video.duration > CLIP_START &&
        video.currentTime < CLIP_START - 0.8
      ) {
        video.currentTime = CLIP_START;
      }
    };

    const handleWaiting = () => setIsBuffering(true);

    const handleTimeUpdate = () => {
      if (completedRef.current) return;
      if (video.currentTime >= CLIP_START - 0.5) {
        setIsBuffering(false);
      }
      if (video.currentTime >= CLIP_END - 0.05) {
        progressMv.set(1);
        setRemainingSeconds(0);
        finishIntro();
      }
    };

    const handleEnded = () => finishIntro();
    const handleError = () => {
      setVideoFailed(true);
      setIsBuffering(false);
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('playing', handlePlaying);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    if (video.readyState >= 1) {
      handleLoadedMetadata();
    }

    // Smooth GPU progress bar sync with video time (zero per-frame React state updates)
    const tick = () => {
      if (completedRef.current) return;
      if (video && !video.paused && Number.isFinite(video.currentTime)) {
        const elapsed = Math.max(0, Math.min(CLIP_DURATION, video.currentTime - CLIP_START));
        progressMv.set(elapsed / CLIP_DURATION);
        const rem = Math.max(0, Math.ceil(CLIP_DURATION - elapsed));
        if (rem !== lastSecRef.current) {
          lastSecRef.current = rem;
          setRemainingSeconds(rem);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishIntro, seekToClipStart, startPlayback]);

  // Safety fallback if video completely fails to load
  useEffect(() => {
    if (!videoFailed) return;
    const timer = window.setTimeout(finishIntro, 3500);
    return () => window.clearTimeout(timer);
  }, [finishIntro, videoFailed]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#1B131C] text-white overflow-hidden"
    >
      {/* Top Bar */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 flex items-center justify-between gap-3">
        <span className="font-display text-lg sm:text-xl font-semibold tracking-tight text-white whitespace-nowrap">
          PRUNELLE CARE
        </span>

        <div className="flex items-center gap-2">
          {!videoFailed && (
            <button
              type="button"
              onClick={() => void toggleSound()}
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
              className="min-h-[42px] px-3.5 rounded-xl border border-white/25 bg-black/35 hover:bg-black/55 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{isMuted ? 'Activer le son' : 'Son actif'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={finishIntro}
            className="min-h-[42px] px-4 rounded-xl bg-white text-[#1B131C] hover:bg-white/90 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>Passer</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Center Stage: Dancing Girl Video Prominently Framed + Clean Side Memories */}
      <div className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-center gap-6 lg:gap-10 min-h-0">
        {/* Left Framed Photo (Desktop) */}
        <div className="hidden md:flex flex-col gap-4 w-44 lg:w-52 shrink-0">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-white/20 bg-white/5 -rotate-2 shadow-lg">
            <img
              src={PHOTO_CLASSIC}
              alt="Souvenir Prunelle"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[58%_40%]"
            />
          </div>
          <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-white/20 bg-white/5 rotate-2 shadow-lg">
            <img
              src={PHOTO_DATE}
              alt="Souvenir Prunelle"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[52%_48%]"
            />
          </div>
        </div>

        {/* Center Main Dancing Girl Video (20s -> 30s with sound) */}
        <div className="relative h-full max-h-[68dvh] sm:max-h-[72dvh] aspect-[9/16] rounded-3xl overflow-hidden border-2 border-white/30 bg-[#271B29] shadow-2xl shrink-0">
          {!videoFailed ? (
            <>
              <video
                ref={videoRef}
                src={HERO_DANCE_VIDEO}
                muted={isMuted}
                autoPlay
                playsInline
                preload="auto"
                className="w-full h-full object-cover object-[50%_20%]"
              />

              {/* Subtle bottom gradient strictly for legible welcome caption */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

              <div className="pointer-events-none absolute inset-x-4 bottom-4 text-center">
                <p className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white">
                  Bienvenue
                </p>
                <p className="text-xs text-white/80 mt-0.5">
                  Votre espace Prunelle Care
                </p>
              </div>

              {isBuffering && !needsTapToPlay && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <div className="h-9 w-9 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                </div>
              )}

              {needsTapToPlay && (
                <button
                  type="button"
                  onClick={() => void startPlayback(true)}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 text-white"
                >
                  <span className="h-14 w-14 rounded-full bg-white text-[#1B131C] flex items-center justify-center shadow-lg">
                    <Play className="h-6 w-6 fill-current ml-0.5" />
                  </span>
                  <span className="text-sm font-semibold">Lancer la vidéo avec son</span>
                </button>
              )}
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2">
              <span className="font-display text-3xl font-semibold text-white">Bienvenue</span>
              <p className="text-xs text-white/75">Votre espace Prunelle Care</p>
            </div>
          )}
        </div>

        {/* Right Framed Photo (Desktop) */}
        <div className="hidden md:flex flex-col gap-4 w-44 lg:w-52 shrink-0">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-white/20 bg-white/5 rotate-2 shadow-lg">
            <img
              src={PHOTO_MIRROR}
              alt="Souvenir Prunelle"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[68%_46%]"
            />
          </div>
        </div>
      </div>

      {/* Bottom Progress Bar & Mobile Compact Photo Strip */}
      <footer className="relative z-20 w-full max-w-md mx-auto px-5 pb-5 pt-2 space-y-3">
        {/* Clean 3-photo strip on mobile so all faces stay crisp and readable */}
        <div className="md:hidden grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
          <div className="aspect-square rounded-xl overflow-hidden border border-white/25 bg-white/10">
            <img
              src={PHOTO_CLASSIC}
              alt="Souvenir"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[58%_38%]"
            />
          </div>
          <div className="aspect-square rounded-xl overflow-hidden border border-white/25 bg-white/10">
            <img
              src={PHOTO_MIRROR}
              alt="Souvenir"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[68%_44%]"
            />
          </div>
          <div className="aspect-square rounded-xl overflow-hidden border border-white/25 bg-white/10">
            <img
              src={PHOTO_DATE}
              alt="Souvenir"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[52%_45%]"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-1 rounded-full bg-white/20 overflow-hidden">
            <motion.div
              style={{ scaleX: progressMv }}
              className="h-full w-full origin-left bg-white"
            />
          </div>
          <span className="text-xs font-medium tabular-nums text-white/80 whitespace-nowrap">
            {remainingSeconds} s
          </span>
        </div>
      </footer>
    </motion.div>
  );
}

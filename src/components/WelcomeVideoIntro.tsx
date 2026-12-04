import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { ArrowRight, Play, Volume2, VolumeX } from 'lucide-react';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './MotionPrimitives';

const HERO_DANCE_VIDEO =
  '/assets/aistudio/WhatsApp_Video_2026-12-04_at_09.58.20_84f172a2.mp4';
const SIDE_VIDEO_BRAIDS =
  '/assets/aistudio/WhatsApp_Video_2026-12-04_at_12.56.12_86441dd3.mp4';
const SIDE_VIDEO_NEON =
  '/assets/aistudio/WhatsApp_Video_2026-12-04_at_12.56.12__1__c508d0fd.mp4';
const SIDE_PHOTO_MIRROR =
  '/assets/aistudio/WhatsApp_Image_2026-12-04_at_12.56.11__1__ae86766e.jpeg';
const SIDE_PHOTO_DATE =
  '/assets/aistudio/WhatsApp_Image_2026-12-04_at_12.56.11_a475e894.jpeg';
const SIDE_PHOTO_CLASSIC =
  '/assets/aistudio/WhatsApp_Image_2026-12-02_at_09.57.12_85b6968d.jpeg';

const CLIP_START = 20;
const CLIP_END = 30;
const CLIP_DURATION = CLIP_END - CLIP_START;

const SPARK_PARTICLES = [
  { id: 'p1', left: '8%', top: '82%', size: 'h-1.5 w-1.5', duration: 6.4, delay: 0.1, drift: 18 },
  { id: 'p2', left: '19%', top: '64%', size: 'h-2 w-2', duration: 7.8, delay: 0.9, drift: -14 },
  { id: 'p3', left: '34%', top: '28%', size: 'h-1.5 w-1.5', duration: 8.2, delay: 0.4, drift: -16 },
  { id: 'p4', left: '56%', top: '18%', size: 'h-2 w-2', duration: 7.5, delay: 0.7, drift: -18 },
  { id: 'p5', left: '74%', top: '42%', size: 'h-1 w-1', duration: 8.6, delay: 0.2, drift: -12 },
  { id: 'p6', left: '84%', top: '76%', size: 'h-2 w-2', duration: 6.9, delay: 1.4, drift: 16 },
  { id: 'p7', left: '12%', top: '24%', size: 'h-1 w-1', duration: 9.0, delay: 1.8, drift: 12 },
  { id: 'p8', left: '90%', top: '26%', size: 'h-1.5 w-1.5', duration: 7.4, delay: 1.1, drift: -14 },
];

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

interface WelcomeVideoIntroProps {
  onComplete: () => void;
}

export function WelcomeVideoIntro({ onComplete }: WelcomeVideoIntroProps) {
  const isDesktop = useIsDesktop();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const hasSeekedRef = useRef(false);
  const lastSecRef = useRef(CLIP_DURATION);
  const rafRef = useRef<number | null>(null);

  const [isBuffering, setIsBuffering] = useState(true);
  const [sideVideosActive, setSideVideosActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(CLIP_DURATION);

  // GPU-only MotionValue for progress bar -> ZERO React re-renders per frame!
  const progressMv = useMotionValue(0);

  // Subtle depth parallax (desktop pointer only)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 75, damping: 22 });
  const smoothY = useSpring(pointerY, { stiffness: 75, damping: 22 });

  const leftWingX = useTransform(smoothX, [-1, 1], [-16, 16]);
  const leftWingY = useTransform(smoothY, [-1, 1], [-12, 12]);
  const rightWingX = useTransform(smoothX, [-1, 1], [16, -16]);
  const rightWingY = useTransform(smoothY, [-1, 1], [12, -12]);
  const centerX = useTransform(smoothX, [-1, 1], [-6, 6]);
  const centerY = useTransform(smoothY, [-1, 1], [-6, 6]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDesktop) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerX.set(((e.clientX - rect.left) / rect.width) * 2 - 1);
    pointerY.set(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  const handlePointerLeave = () => {
    if (!isDesktop) return;
    pointerX.set(0);
    pointerY.set(0);
  };

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    const video = heroVideoRef.current;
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
        // Ignore seek error until readyState advances
      }
    }
  }, []);

  const startHeroPlayback = useCallback(
    async (preferSound: boolean) => {
      const video = heroVideoRef.current;
      if (!video || completedRef.current) return;

      seekToClipStart(video);

      if (preferSound) {
        try {
          video.muted = false;
          video.volume = 1;
          await video.play();
          setIsMuted(false);
          setNeedsTapToPlay(false);
          return;
        } catch {
          // Mobile browsers block unmuted autoplay before a user tap; fall back smoothly to muted autoplay.
        }
      }

      try {
        video.muted = true;
        await video.play();
        setIsMuted(true);
        setNeedsTapToPlay(false);
      } catch {
        setNeedsTapToPlay(true);
        setIsBuffering(false);
      }
    },
    [seekToClipStart]
  );

  const toggleSound = async () => {
    const video = heroVideoRef.current;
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
      } catch {
        // Ignore play rejection
      }
    }
  };

  // Let the main dancing video load & grab the first mobile hardware decoder before mounting side videos
  useEffect(() => {
    const timer = window.setTimeout(() => setSideVideosActive(true), isDesktop ? 50 : 450);
    return () => window.clearTimeout(timer);
  }, [isDesktop]);

  const isMutedRef = useRef(isMuted);
  const needsTapRef = useRef(needsTapToPlay);
  isMutedRef.current = isMuted;
  needsTapRef.current = needsTapToPlay;

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      seekToClipStart(video);
      void startHeroPlayback(true);
    };

    const handleCanPlay = () => {
      seekToClipStart(video);
      setIsBuffering(false);
      setSideVideosActive(true);
      if (video.paused && !needsTapRef.current) {
        void startHeroPlayback(!isMutedRef.current);
      }
    };

    const handlePlaying = () => {
      setIsBuffering(false);
      setNeedsTapToPlay(false);
      setSideVideosActive(true);
      if (
        Number.isFinite(video.duration) &&
        video.duration > CLIP_START &&
        video.currentTime < CLIP_START - 1
      ) {
        video.currentTime = CLIP_START;
      }
    };

    const handleWaiting = () => {
      setIsBuffering(true);
    };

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

    const handleEnded = () => {
      finishIntro();
    };

    const handleError = () => {
      setVideoFailed(true);
      setIsBuffering(false);
      setSideVideosActive(true);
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
    } else {
      video.load();
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
    };
  }, [finishIntro, progressMv, seekToClipStart, startHeroPlayback]);

  // 60fps progress tracking via MotionValue (NO per-frame React re-renders!)
  useEffect(() => {
    const tick = () => {
      const video = heroVideoRef.current;
      if (video && !video.paused && !completedRef.current) {
        const elapsed = Math.max(0, Math.min(CLIP_DURATION, video.currentTime - CLIP_START));
        progressMv.set(elapsed / CLIP_DURATION);

        const nextSec = Math.max(0, Math.ceil(CLIP_DURATION - elapsed));
        if (nextSec !== lastSecRef.current) {
          lastSecRef.current = nextSec;
          setRemainingSeconds(nextSec);
        }

        if (video.currentTime >= CLIP_END - 0.05) {
          finishIntro();
          return;
        }
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [finishIntro, progressMv]);

  // Fallback timer only if the center video fails to load
  useEffect(() => {
    if (!videoFailed) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsedSec = (performance.now() - start) / 1000;
      progressMv.set(Math.min(1, elapsedSec / CLIP_DURATION));
      const nextSec = Math.max(0, Math.ceil(CLIP_DURATION - elapsedSec));
      if (nextSec !== lastSecRef.current) {
        lastSecRef.current = nextSec;
        setRemainingSeconds(nextSec);
      }
      if (elapsedSec >= CLIP_DURATION) {
        window.clearInterval(timer);
        finishIntro();
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [videoFailed, finishIntro, progressMv]);

  return (
    <motion.div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
      className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-[#120818] text-white select-none"
    >
      {/* Soft ambient full-screen couple backdrop on mobile (zero blur cost, pure GPU scale) */}
      {!isDesktop && (
        <motion.img
          src={SIDE_PHOTO_CLASSIC}
          alt=""
          aria-hidden="true"
          animate={{ scale: [1.05, 1.12, 1.05] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[58%_40%] opacity-22 will-change-transform"
        />
      )}

      {/* Lightweight CSS gradient backdrop (fast on mobile GPU, rich aura on desktop) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(168,85,180,0.44),transparent_52%),radial-gradient(circle_at_85%_20%,rgba(225,112,138,0.36),transparent_52%),radial-gradient(circle_at_20%_82%,rgba(124,77,139,0.44),transparent_52%),radial-gradient(circle_at_82%_84%,rgba(79,118,242,0.36),transparent_52%)]"
      />

      {/* DESKTOP ONLY: Full-screen kinetic 3-column wings (never mounted on mobile to save GPU decoders!) */}
      {isDesktop && (
        <div className="absolute inset-0 overflow-hidden [perspective:1400px]">
          <div className="relative h-full w-full grid grid-cols-12 gap-3 lg:gap-4 p-3 lg:p-5">
            {/* LEFT WING */}
            <motion.div
              style={{ x: leftWingX, y: leftWingY }}
              className="col-span-4 h-full grid grid-cols-2 grid-rows-12 gap-3 lg:gap-4"
            >
              {/* Tall Outer Left Video: Burgundy Twists (muted) */}
              <motion.div
                initial={{ opacity: 0, x: -70, rotate: -5, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, rotate: [-1.5, 1.2, -1.5], y: [0, -10, 0], scale: 1 }}
                transition={{
                  opacity: { duration: 0.85, ease: EASE_OUT_EXPO },
                  x: { duration: 0.95, ease: EASE_OUT_EXPO },
                  scale: { duration: 0.95, ease: EASE_OUT_EXPO },
                  rotate: { duration: 7.5, repeat: Infinity, ease: 'easeInOut' },
                  y: { duration: 6.0, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="col-span-1 row-span-7 relative overflow-hidden rounded-3xl ring-1 ring-white/35 shadow-2xl bg-black"
              >
                {sideVideosActive && (
                  <video
                    src={SIDE_VIDEO_BRAIDS}
                    muted
                    autoPlay
                    loop
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover object-top"
                  />
                )}
              </motion.div>

              {/* Top-Inner Left Featured Photo: Classic Uploaded Photo */}
              <motion.div
                initial={{ opacity: 0, y: -60, rotate: 5, scale: 0.88 }}
                animate={{ opacity: 1, y: [12, -10, 12], rotate: [1.8, -1.4, 1.8], scale: 1 }}
                transition={{
                  opacity: { duration: 0.9, delay: 0.1, ease: EASE_OUT_EXPO },
                  scale: { duration: 0.9, delay: 0.1, ease: EASE_OUT_EXPO },
                  y: { duration: 6.4, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 8.0, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="col-span-1 row-span-6 relative overflow-hidden rounded-3xl ring-2 ring-[#F5C6D8]/50 shadow-2xl"
              >
                <motion.img
                  src={SIDE_PHOTO_CLASSIC}
                  alt="Portrait souvenir Prunelle Care"
                  animate={{ scale: [1.02, 1.12, 1.02] }}
                  transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-full object-cover object-[58%_40%]"
                />
              </motion.div>

              {/* Bottom-Outer Left Photo: Mirror Portrait */}
              <motion.div
                initial={{ opacity: 0, y: 65, scale: 0.9 }}
                animate={{ opacity: 1, y: [0, -10, 0], rotate: [1.2, -1.4, 1.2], scale: 1 }}
                transition={{
                  opacity: { duration: 0.95, delay: 0.16, ease: EASE_OUT_EXPO },
                  scale: { duration: 0.95, delay: 0.16, ease: EASE_OUT_EXPO },
                  y: { duration: 6.2, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 8.2, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="col-span-1 row-span-5 relative overflow-hidden rounded-3xl ring-1 ring-white/35 shadow-2xl"
              >
                <motion.img
                  src={SIDE_PHOTO_MIRROR}
                  alt="Portrait dans le miroir"
                  animate={{ scale: [1.03, 1.13, 1.03] }}
                  transition={{ duration: 9.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-full object-cover object-[68%_46%]"
                />
              </motion.div>

              {/* Bottom-Inner Left Split Stack */}
              <div className="col-span-1 row-span-6 grid grid-rows-2 gap-3">
                <motion.div
                  initial={{ opacity: 0, scale: 0.88, y: 40 }}
                  animate={{ opacity: 1, y: [4, -7, 4], rotate: [-1.2, 1.2, -1.2], scale: 1 }}
                  transition={{
                    opacity: { duration: 0.95, delay: 0.22, ease: EASE_OUT_EXPO },
                    scale: { duration: 0.95, delay: 0.22, ease: EASE_OUT_EXPO },
                    y: { duration: 6.0, repeat: Infinity, ease: 'easeInOut' },
                    rotate: { duration: 7.4, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  className="relative overflow-hidden rounded-2xl ring-1 ring-white/35 shadow-xl bg-black"
                >
                  {sideVideosActive && (
                    <video
                      src={SIDE_VIDEO_NEON}
                      muted
                      autoPlay
                      loop
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover object-[50%_38%]"
                    />
                  )}
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.88, y: 50 }}
                  animate={{ opacity: 1, y: [-4, 7, -4], rotate: [1.1, -1.1, 1.1], scale: 1 }}
                  transition={{
                    opacity: { duration: 1.0, delay: 0.28, ease: EASE_OUT_EXPO },
                    scale: { duration: 1.0, delay: 0.28, ease: EASE_OUT_EXPO },
                    y: { duration: 6.6, repeat: Infinity, ease: 'easeInOut' },
                    rotate: { duration: 8.1, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  className="relative overflow-hidden rounded-2xl ring-1 ring-white/30 shadow-xl"
                >
                  <motion.img
                    src={SIDE_PHOTO_DATE}
                    alt="Moment complice"
                    animate={{ scale: [1.1, 1.02, 1.1] }}
                    transition={{ duration: 8.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="h-full w-full object-cover object-[52%_48%]"
                  />
                </motion.div>
              </div>
            </motion.div>

            {/* CENTER COLUMN SPACE */}
            <div className="col-span-4 h-full" />

            {/* RIGHT WING */}
            <motion.div
              style={{ x: rightWingX, y: rightWingY }}
              className="col-span-4 h-full grid grid-cols-2 grid-rows-12 gap-3 lg:gap-4"
            >
              {/* Top-Inner Right Photo: Restaurant Date */}
              <motion.div
                initial={{ opacity: 0, y: -60, rotate: -5, scale: 0.88 }}
                animate={{ opacity: 1, y: [12, -10, 12], rotate: [-1.8, 1.4, -1.8], scale: 1 }}
                transition={{
                  opacity: { duration: 0.9, delay: 0.12, ease: EASE_OUT_EXPO },
                  scale: { duration: 0.9, delay: 0.12, ease: EASE_OUT_EXPO },
                  y: { duration: 6.8, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 7.9, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="col-span-1 row-span-6 relative overflow-hidden rounded-3xl ring-2 ring-white/35 shadow-2xl"
              >
                <motion.img
                  src={SIDE_PHOTO_DATE}
                  alt="Sortie au restaurant"
                  animate={{ scale: [1.02, 1.12, 1.02] }}
                  transition={{ duration: 9.0, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-full object-cover object-[52%_48%]"
                />
              </motion.div>

              {/* Top-Outer Right Tall Video: Neon Couple (muted) */}
              <motion.div
                initial={{ opacity: 0, x: 70, rotate: 5, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, rotate: [1.5, -1.2, 1.5], y: [0, -10, 0], scale: 1 }}
                transition={{
                  opacity: { duration: 0.85, delay: 0.06, ease: EASE_OUT_EXPO },
                  x: { duration: 0.95, delay: 0.06, ease: EASE_OUT_EXPO },
                  scale: { duration: 0.95, delay: 0.06, ease: EASE_OUT_EXPO },
                  rotate: { duration: 7.5, repeat: Infinity, ease: 'easeInOut' },
                  y: { duration: 5.9, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="col-span-1 row-span-7 relative overflow-hidden rounded-3xl ring-1 ring-white/35 shadow-2xl bg-black"
              >
                {sideVideosActive && (
                  <video
                    src={SIDE_VIDEO_NEON}
                    muted
                    autoPlay
                    loop
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover object-[50%_38%]"
                  />
                )}
              </motion.div>

              {/* Bottom-Inner Right Split Stack */}
              <div className="col-span-1 row-span-6 grid grid-rows-2 gap-3">
                <motion.div
                  initial={{ opacity: 0, scale: 0.88, y: 40 }}
                  animate={{ opacity: 1, y: [-4, 7, -4], rotate: [1.2, -1.2, 1.2], scale: 1 }}
                  transition={{
                    opacity: { duration: 0.95, delay: 0.22, ease: EASE_OUT_EXPO },
                    scale: { duration: 0.95, delay: 0.22, ease: EASE_OUT_EXPO },
                    y: { duration: 6.4, repeat: Infinity, ease: 'easeInOut' },
                    rotate: { duration: 7.6, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  className="relative overflow-hidden rounded-2xl ring-1 ring-white/30 shadow-xl"
                >
                  <motion.img
                    src={SIDE_PHOTO_MIRROR}
                    alt="Reflet miroir"
                    animate={{ scale: [1.1, 1.02, 1.1] }}
                    transition={{ duration: 8.9, repeat: Infinity, ease: 'easeInOut' }}
                    className="h-full w-full object-cover object-[68%_46%]"
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.88, y: 50 }}
                  animate={{ opacity: 1, y: [4, -7, 4], rotate: [-1.1, 1.1, -1.1], scale: 1 }}
                  transition={{
                    opacity: { duration: 1.0, delay: 0.28, ease: EASE_OUT_EXPO },
                    scale: { duration: 1.0, delay: 0.28, ease: EASE_OUT_EXPO },
                    y: { duration: 6.1, repeat: Infinity, ease: 'easeInOut' },
                    rotate: { duration: 8.0, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  className="relative overflow-hidden rounded-2xl ring-1 ring-white/35 shadow-xl bg-black"
                >
                  {sideVideosActive && (
                    <video
                      src={SIDE_VIDEO_BRAIDS}
                      muted
                      autoPlay
                      loop
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover object-top"
                    />
                  )}
                </motion.div>
              </div>

              {/* Bottom-Outer Right Photo: Classic Uploaded Photo */}
              <motion.div
                initial={{ opacity: 0, y: 65, scale: 0.9 }}
                animate={{ opacity: 1, y: [0, -10, 0], rotate: [-1.2, 1.4, -1.2], scale: 1 }}
                transition={{
                  opacity: { duration: 0.95, delay: 0.26, ease: EASE_OUT_EXPO },
                  scale: { duration: 0.95, delay: 0.26, ease: EASE_OUT_EXPO },
                  y: { duration: 6.5, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 8.4, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="col-span-1 row-span-5 relative overflow-hidden rounded-3xl ring-2 ring-[#E8A5C0]/45 shadow-2xl"
              >
                <motion.img
                  src={SIDE_PHOTO_CLASSIC}
                  alt="Souvenir Prunelle Care"
                  animate={{ scale: [1.12, 1.02, 1.12] }}
                  transition={{ duration: 9.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-full object-cover object-[58%_40%]"
                />
              </motion.div>
            </motion.div>
          </div>
        </div>
      )}

      {/* Lightweight GPU Silk Ribbons & Stardust (desktop full, mobile minimal for 60fps fluidity) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        <svg
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full opacity-45"
        >
          <defs>
            <linearGradient id="intro-silk-a" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E8A5C0" stopOpacity="0" />
              <stop offset="35%" stopColor="#F5C6D8" stopOpacity="0.75" />
              <stop offset="65%" stopColor="#C9A0DC" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#93C5FD" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="intro-silk-b" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0" />
              <stop offset="50%" stopColor="#F5D6E3" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#7C4D8B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <motion.path
            d="M-80 260 C 260 95, 560 490, 920 250 C 1180 85, 1340 340, 1540 190"
            stroke="url(#intro-silk-a)"
            strokeWidth="2.4"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.5, ease: EASE_OUT_EXPO }}
          />
          <motion.path
            d="M-80 650 C 310 790, 620 420, 980 620 C 1220 755, 1380 530, 1540 605"
            stroke="url(#intro-silk-b)"
            strokeWidth="2"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.8, delay: 0.2, ease: EASE_OUT_EXPO }}
          />
        </svg>

        {isDesktop &&
          SPARK_PARTICLES.map((p) => (
            <motion.span
              key={p.id}
              style={{ left: p.left, top: p.top }}
              initial={{ opacity: 0, y: 0 }}
              animate={{
                opacity: [0, 0.85, 0.3, 0.85, 0],
                y: [0, -120],
                x: [0, p.drift],
              }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className={`absolute rounded-full bg-white ${p.size}`}
            />
          ))}
      </div>

      {/* MAIN RESPONSIVE STAGE */}
      <div className="relative z-20 h-full w-full flex flex-col md:items-center md:justify-center pt-[58px] pb-3.5 px-3 gap-2.5 md:p-10">
        {/* MOBILE TOP GALLERY: 2 generous tilted pearl-framed editorial cards */}
        {!isDesktop && (
          <div className="flex items-center justify-between gap-2.5 h-[19dvh] min-h-[118px] max-h-[168px] shrink-0 px-0.5">
            {/* B&W Couple Photo (centered right on both smiling faces!) */}
            <motion.div
              initial={{ opacity: 0, x: -28, y: -14, rotate: -7 }}
              animate={{ opacity: 1, x: 0, y: [0, -4, 0], rotate: [-3.2, -1.6, -3.2] }}
              transition={{
                opacity: { duration: 0.65, ease: EASE_OUT_EXPO },
                x: { duration: 0.75, ease: EASE_OUT_EXPO },
                y: { duration: 5.8, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.2, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="w-[49%] h-full p-1 rounded-[20px] bg-white/90 shadow-[0_14px_30px_rgba(0,0,0,0.5)] will-change-transform"
            >
              <div className="h-full w-full overflow-hidden rounded-[16px] bg-[#160B1D]">
                <img
                  src={SIDE_PHOTO_CLASSIC}
                  alt="Photo souvenir couple"
                  className="h-full w-full object-cover object-[58%_40%] scale-[1.06]"
                />
              </div>
            </motion.div>

            {/* Burgundy Twists Live Video (muted) */}
            <motion.div
              initial={{ opacity: 0, x: 28, y: -10, rotate: 7 }}
              animate={{ opacity: 1, x: 0, y: [5, 0, 5], rotate: [3.2, 1.6, 3.2] }}
              transition={{
                opacity: { duration: 0.7, delay: 0.08, ease: EASE_OUT_EXPO },
                x: { duration: 0.8, delay: 0.08, ease: EASE_OUT_EXPO },
                y: { duration: 6.2, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.6, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="w-[49%] h-full p-1 rounded-[20px] bg-white/90 shadow-[0_14px_30px_rgba(0,0,0,0.5)] will-change-transform"
            >
              <div className="h-full w-full overflow-hidden rounded-[16px] bg-[#160B1D]">
                {sideVideosActive ? (
                  <video
                    src={SIDE_VIDEO_BRAIDS}
                    muted
                    autoPlay
                    loop
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover object-[50%_20%]"
                  />
                ) : (
                  <img
                    src={SIDE_PHOTO_MIRROR}
                    alt="Portrait dans le miroir"
                    className="h-full w-full object-cover object-[68%_46%]"
                  />
                )}
              </div>
            </motion.div>
          </div>
        )}

        {/* CENTERPIECE DANCING VIDEO (20s -> 30s, WITH SOUND, ALWAYS VISIBLE) */}
        <div className="flex-1 min-h-0 flex items-center justify-center md:flex-none">
          <motion.div
            style={isDesktop ? { x: centerX, y: centerY } : undefined}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
            className="relative flex items-center justify-center h-full md:h-[88dvh] md:max-h-[820px] aspect-[9/16] max-w-[92vw]"
          >
            {/* Orbital halo rings (desktop full, subtle crisp ring on mobile) */}
            {isDesktop && (
              <>
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 26, repeat: Infinity, ease: 'linear' }}
                  className="pointer-events-none absolute -inset-10 rounded-[44px] border border-dashed border-[#E8A5C0]/45"
                />
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: -360 }}
                  transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
                  className="pointer-events-none absolute -inset-16 rounded-full border border-white/15"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-4 rounded-[36px] bg-gradient-to-tr from-[#7C4D8B]/55 via-[#E8A5C0]/45 to-[#C83E59]/50 blur-2xl opacity-75"
                />
              </>
            )}

            {/* Main Framed Dancing Video */}
            <div className="relative h-full w-full rounded-[24px] md:rounded-[32px] overflow-hidden ring-2 ring-white/55 shadow-[0_18px_55px_rgba(0,0,0,0.65)] bg-[#1A0D22]">
              {!videoFailed ? (
                <video
                  ref={heroVideoRef}
                  src={HERO_DANCE_VIDEO}
                  muted
                  autoPlay
                  playsInline
                  preload="auto"
                  controls={false}
                  disablePictureInPicture
                  onClick={() => {
                    if (isMuted) void toggleSound();
                  }}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-b from-[#2F163B] via-[#1C0E24] to-[#120A16]" />
              )}

              {/* Subtle bottom scrim for sharp white text */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent via-50% to-black/85"
              />

              {/* Subtle loading spinner only while the 8.9MB clip buffers to 20s */}
              {isBuffering && !needsTapToPlay && !videoFailed && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                  <div className="h-9 w-9 rounded-full border-2 border-white/25 border-t-white animate-spin" />
                </div>
              )}

              {/* Tap-to-play safeguard if iOS Low Power Mode blocks autoplay */}
              {needsTapToPlay && !videoFailed && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => void startHeroPlayback(true)}
                    className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-white text-[#1B0E22] text-sm font-semibold shadow-xl inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Lancer
                  </motion.button>
                </div>
              )}

              {/* Bottom Welcome Editorial Overlay */}
              <div className="absolute bottom-0 inset-x-0 z-20 px-3.5 sm:px-6 pb-3 sm:pb-6 space-y-2 md:space-y-3.5 text-center">
                <div className="space-y-0.5 md:space-y-1">
                  <p className="hidden md:block text-xs font-medium text-white/85">
                    Votre espace personnel
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white drop-shadow-md">
                    Bienvenue
                  </h1>
                  <p className="text-[11px] sm:text-xs md:text-sm text-white/90">
                    PRUNELLE CARE
                  </p>
                </div>

                {/* Zero-rerender GPU scaleX progress bar */}
                <div
                  className="h-1 w-full rounded-full bg-white/25 overflow-hidden"
                  role="progressbar"
                  aria-label="Progression de la séquence de bienvenue"
                  aria-valuemin={0}
                  aria-valuemax={10}
                  aria-valuenow={CLIP_DURATION - remainingSeconds}
                >
                  <motion.div
                    style={{ scaleX: progressMv }}
                    className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#F5C6D8] via-white to-[#D2B0E8] will-change-transform"
                  />
                </div>

                <div className="flex justify-center pt-0.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    onClick={finishIntro}
                    className="min-h-[40px] md:min-h-[44px] px-5 md:px-6 py-1.5 md:py-2.5 rounded-xl md:rounded-2xl bg-white/95 hover:bg-white text-[#23102B] text-xs md:text-sm font-semibold shadow-lg inline-flex items-center justify-center gap-1.5 md:gap-2 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <span>Entrer</span>
                    <ArrowRight className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0" />
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* MOBILE BOTTOM GALLERY: 2 generous tilted pearl-framed editorial cards */}
        {!isDesktop && (
          <div className="flex items-center justify-between gap-2.5 h-[19dvh] min-h-[118px] max-h-[168px] shrink-0 px-0.5">
            {/* Restaurant Date Photo */}
            <motion.div
              initial={{ opacity: 0, x: -28, y: 14, rotate: 6 }}
              animate={{ opacity: 1, x: 0, y: [-3, 3, -3], rotate: [2.8, 1.3, 2.8] }}
              transition={{
                opacity: { duration: 0.7, delay: 0.14, ease: EASE_OUT_EXPO },
                x: { duration: 0.8, delay: 0.14, ease: EASE_OUT_EXPO },
                y: { duration: 6.0, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.4, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="w-[49%] h-full p-1 rounded-[20px] bg-white/90 shadow-[0_14px_30px_rgba(0,0,0,0.5)] will-change-transform"
            >
              <div className="h-full w-full overflow-hidden rounded-[16px] bg-[#160B1D]">
                <img
                  src={SIDE_PHOTO_DATE}
                  alt="Sortie au restaurant"
                  className="h-full w-full object-cover object-[52%_48%] scale-[1.04]"
                />
              </div>
            </motion.div>

            {/* Mirror Portrait Photo -> smoothly reveals Neon Couple video mid-way so ALL 5 memories shine */}
            <motion.div
              initial={{ opacity: 0, x: 28, y: 18, rotate: -6 }}
              animate={{ opacity: 1, x: 0, y: [3, -3, 3], rotate: [-2.8, -1.3, -2.8] }}
              transition={{
                opacity: { duration: 0.75, delay: 0.2, ease: EASE_OUT_EXPO },
                x: { duration: 0.85, delay: 0.2, ease: EASE_OUT_EXPO },
                y: { duration: 5.6, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.0, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="w-[49%] h-full p-1 rounded-[20px] bg-white/90 shadow-[0_14px_30px_rgba(0,0,0,0.5)] will-change-transform"
            >
              <div className="relative h-full w-full overflow-hidden rounded-[16px] bg-[#160B1D]">
                <img
                  src={SIDE_PHOTO_MIRROR}
                  alt="Portrait dans le miroir"
                  className={`h-full w-full object-cover object-[68%_46%] scale-[1.08] transition-opacity duration-700 ${
                    sideVideosActive && remainingSeconds <= 5 ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                {sideVideosActive && (
                  <video
                    src={SIDE_VIDEO_NEON}
                    muted
                    autoPlay
                    loop
                    playsInline
                    preload="metadata"
                    className={`absolute inset-0 h-full w-full object-cover object-[50%_40%] transition-opacity duration-700 ${
                      remainingSeconds <= 5 ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}
              </div>
            </motion.div>
          </div>
        )}
      </div>

      {/* CLEAN FLOATING TOP BAR */}
      <div className="fixed top-0 inset-x-0 z-30 flex items-center justify-between gap-3 px-3.5 sm:px-6 pt-2.5 sm:pt-5 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2 text-xs text-white/95 drop-shadow min-w-0">
          <span className="font-display text-sm sm:text-lg font-semibold tracking-tight whitespace-nowrap">
            PRUNELLE CARE
          </span>
          <span aria-hidden="true" className="text-white/55">
            ·
          </span>
          <span className="font-mono-num tabular-nums text-white/85 whitespace-nowrap">
            {remainingSeconds} s
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!videoFailed && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() => void toggleSound()}
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
              className="min-h-[40px] sm:min-h-[44px] px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-black/55 hover:bg-black/75 border border-white/25 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-white"
            >
              {isMuted ? (
                <>
                  <VolumeX className="h-4 w-4 shrink-0" />
                  <span>Son</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">Son</span>
                </>
              )}
            </motion.button>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={finishIntro}
            className="min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-black/55 hover:bg-black/75 border border-white/25 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-white"
          >
            Passer
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}

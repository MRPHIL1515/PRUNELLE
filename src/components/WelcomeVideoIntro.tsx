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

const BOKEH_ORBS = [
  { id: 'b1', pos: 'left-[6%] top-[16%] h-28 w-28 bg-[#E8A5C0]/25', dx: 24, dy: -22, duration: 7.5 },
  { id: 'b2', pos: 'right-[8%] top-[18%] h-32 w-32 bg-[#C9A0DC]/25', dx: -26, dy: 18, duration: 8.4 },
  { id: 'b3', pos: 'left-[14%] bottom-[12%] h-36 w-36 bg-[#7C4D8B]/30', dx: 20, dy: 24, duration: 9.2 },
  { id: 'b4', pos: 'right-[12%] bottom-[14%] h-28 w-28 bg-[#93C5FD]/25', dx: -22, dy: -20, duration: 7.8 },
  { id: 'b5', pos: 'left-[28%] top-[52%] h-24 w-24 bg-[#FDE68A]/20', dx: 18, dy: -26, duration: 6.9 },
  { id: 'b6', pos: 'right-[28%] top-[46%] h-24 w-24 bg-[#F5C6D8]/22', dx: -18, dy: 24, duration: 7.2 },
];

const CLIP_START = 20;
const CLIP_END = 30;
const CLIP_DURATION = CLIP_END - CLIP_START;

const SPARK_PARTICLES = [
  { id: 'p1', left: '8%', top: '82%', size: 'h-1.5 w-1.5', duration: 6.4, delay: 0.1, drift: 22 },
  { id: 'p2', left: '17%', top: '64%', size: 'h-2 w-2', duration: 7.8, delay: 0.9, drift: -18 },
  { id: 'p3', left: '26%', top: '90%', size: 'h-1 w-1', duration: 5.6, delay: 1.4, drift: 14 },
  { id: 'p4', left: '34%', top: '28%', size: 'h-1.5 w-1.5', duration: 8.2, delay: 0.4, drift: -16 },
  { id: 'p5', left: '44%', top: '86%', size: 'h-1 w-1', duration: 6.8, delay: 1.8, drift: 20 },
  { id: 'p6', left: '56%', top: '18%', size: 'h-2 w-2', duration: 7.5, delay: 0.7, drift: -22 },
  { id: 'p7', left: '66%', top: '84%', size: 'h-1.5 w-1.5', duration: 6.1, delay: 1.1, drift: 18 },
  { id: 'p8', left: '74%', top: '42%', size: 'h-1 w-1', duration: 8.6, delay: 0.2, drift: -14 },
  { id: 'p9', left: '84%', top: '76%', size: 'h-2 w-2', duration: 6.9, delay: 1.6, drift: 16 },
  { id: 'p10', left: '92%', top: '58%', size: 'h-1.5 w-1.5', duration: 7.2, delay: 0.5, drift: -20 },
  { id: 'p11', left: '12%', top: '24%', size: 'h-1 w-1', duration: 9.0, delay: 2.0, drift: 12 },
  { id: 'p12', left: '88%', top: '22%', size: 'h-1.5 w-1.5', duration: 7.9, delay: 1.3, drift: -16 },
];

interface WelcomeVideoIntroProps {
  onComplete: () => void;
}

export function WelcomeVideoIntro({ onComplete }: WelcomeVideoIntroProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(CLIP_DURATION);

  // Subtle depth parallax across the full-screen montage
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 75, damping: 22 });
  const smoothY = useSpring(pointerY, { stiffness: 75, damping: 22 });

  const leftWingX = useTransform(smoothX, [-1, 1], [-18, 18]);
  const leftWingY = useTransform(smoothY, [-1, 1], [-14, 14]);
  const rightWingX = useTransform(smoothX, [-1, 1], [18, -18]);
  const rightWingY = useTransform(smoothY, [-1, 1], [14, -14]);
  const centerX = useTransform(smoothX, [-1, 1], [-7, 7]);
  const centerY = useTransform(smoothY, [-1, 1], [-7, 7]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerX.set(((e.clientX - rect.left) / rect.width) * 2 - 1);
    pointerY.set(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  const handlePointerLeave = () => {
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

  const startHeroPlayback = useCallback(async (preferSound: boolean) => {
    const video = heroVideoRef.current;
    if (!video || completedRef.current) return;

    if (video.currentTime < CLIP_START || video.currentTime >= CLIP_END) {
      const safeStart =
        Number.isFinite(video.duration) && video.duration > CLIP_START ? CLIP_START : 0;
      video.currentTime = safeStart;
    }

    if (preferSound) {
      try {
        video.muted = false;
        video.volume = 1;
        await video.play();
        setIsMuted(false);
        setNeedsTapToPlay(false);
        return;
      } catch {
        // Browser blocked unmuted autoplay; fall back to muted autoplay.
      }
    }

    try {
      video.muted = true;
      await video.play();
      setIsMuted(true);
      setNeedsTapToPlay(false);
    } catch {
      setNeedsTapToPlay(true);
    }
  }, []);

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

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      const safeStart =
        Number.isFinite(video.duration) && video.duration > CLIP_START ? CLIP_START : 0;
      video.currentTime = safeStart;
      setIsReady(true);
      void startHeroPlayback(true);
    };

    const handleTimeUpdate = () => {
      if (completedRef.current) return;
      if (video.currentTime < CLIP_START - 0.5 && video.duration > CLIP_START) {
        video.currentTime = CLIP_START;
        return;
      }
      if (video.currentTime >= CLIP_END - 0.05) {
        setProgress(1);
        setRemainingSeconds(0);
        finishIntro();
      }
    };

    const handleEnded = () => {
      finishIntro();
    };

    const handleError = () => {
      setVideoFailed(true);
      setIsReady(true);
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    if (video.readyState >= 1) {
      handleLoadedMetadata();
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
    };
  }, [finishIntro, startHeroPlayback]);

  // Smooth 60fps progress & countdown between 20s and 30s
  useEffect(() => {
    const tick = () => {
      const video = heroVideoRef.current;
      if (video && !video.paused && !completedRef.current) {
        const elapsed = Math.max(0, Math.min(CLIP_DURATION, video.currentTime - CLIP_START));
        setProgress(elapsed / CLIP_DURATION);
        setRemainingSeconds(Math.max(0, Math.ceil(CLIP_DURATION - elapsed)));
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
  }, [finishIntro]);

  // Fallback timer if the center video fails to load
  useEffect(() => {
    if (!videoFailed) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsedSec = (performance.now() - start) / 1000;
      setProgress(Math.min(1, elapsedSec / CLIP_DURATION));
      setRemainingSeconds(Math.max(0, Math.ceil(CLIP_DURATION - elapsedSec)));
      if (elapsedSec >= CLIP_DURATION) {
        window.clearInterval(timer);
        finishIntro();
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [videoFailed, finishIntro]);

  return (
    <motion.div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
      className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-[#0E0713] text-white select-none"
    >
      {/* LAYER 0: Full-Screen Edge-to-Edge Animated Ambient Mosaic (Mobile 2x3 with ALL photos & videos) */}
      <div className="absolute inset-0 grid grid-cols-2 grid-rows-3 gap-1.5 sm:gap-2 p-1.5 sm:p-2 md:hidden">
        {/* Mobile Row 1 Left: Braids Video (muted) */}
        <motion.div
          initial={{ opacity: 0, scale: 1.24, x: -30, y: -20, rotate: -4 }}
          animate={{ opacity: 0.94, scale: [1.04, 1.14, 1.04], x: 0, y: 0, rotate: [-0.8, 0.8, -0.8] }}
          transition={{
            opacity: { duration: 0.85, ease: EASE_OUT_EXPO },
            x: { duration: 0.95, ease: EASE_OUT_EXPO },
            y: { duration: 0.95, ease: EASE_OUT_EXPO },
            scale: { duration: 8.5, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 7, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative overflow-hidden rounded-2xl ring-1 ring-white/25 shadow-lg"
        >
          <video
            src={SIDE_VIDEO_BRAIDS}
            muted
            autoPlay
            loop
            playsInline
            preload="auto"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#2B1238]/30 via-transparent to-[#0E0713]/50" />
          <motion.div
            aria-hidden="true"
            animate={{ x: ['-150%', '240%'] }}
            transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 2.2, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
        </motion.div>

        {/* Mobile Row 1 Right: Classic Uploaded Photo */}
        <motion.div
          initial={{ opacity: 0, scale: 1.26, x: 30, y: -20, rotate: 4 }}
          animate={{
            opacity: 0.94,
            scale: [1.06, 1.2, 1.06],
            x: [0, -7, 0],
            y: [0, 6, 0],
            rotate: [0.8, -0.8, 0.8],
          }}
          transition={{
            opacity: { duration: 0.9, delay: 0.08, ease: EASE_OUT_EXPO },
            scale: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
            x: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
            y: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 7.5, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative overflow-hidden rounded-2xl ring-1 ring-white/25 shadow-lg"
        >
          <img
            src={SIDE_PHOTO_CLASSIC}
            alt="Photo Prunelle Care"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-bl from-[#E8A5C0]/20 via-transparent to-[#0E0713]/50" />
          <motion.div
            aria-hidden="true"
            animate={{ x: ['-150%', '240%'] }}
            transition={{ duration: 3.8, repeat: Infinity, repeatDelay: 2.5, delay: 0.8, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
        </motion.div>

        {/* Mobile Row 2 Left: Restaurant Date Photo */}
        <motion.div
          initial={{ opacity: 0, scale: 1.24, x: -32 }}
          animate={{
            opacity: 0.92,
            scale: [1.14, 1.03, 1.14],
            x: [0, 7, 0],
            y: [0, -5, 0],
          }}
          transition={{
            opacity: { duration: 0.95, delay: 0.14, ease: EASE_OUT_EXPO },
            scale: { duration: 8.8, repeat: Infinity, ease: 'easeInOut' },
            x: { duration: 8.8, repeat: Infinity, ease: 'easeInOut' },
            y: { duration: 8.8, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative overflow-hidden rounded-2xl ring-1 ring-white/20 shadow-lg"
        >
          <img
            src={SIDE_PHOTO_DATE}
            alt="Souvenir au restaurant"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#C83E59]/25 via-transparent to-[#0E0713]/55" />
        </motion.div>

        {/* Mobile Row 2 Right: Mirror Portrait Photo */}
        <motion.div
          initial={{ opacity: 0, scale: 1.24, x: 32 }}
          animate={{
            opacity: 0.92,
            scale: [1.04, 1.18, 1.04],
            x: [0, -6, 0],
            y: [0, 6, 0],
          }}
          transition={{
            opacity: { duration: 0.95, delay: 0.2, ease: EASE_OUT_EXPO },
            scale: { duration: 9.2, repeat: Infinity, ease: 'easeInOut' },
            x: { duration: 9.2, repeat: Infinity, ease: 'easeInOut' },
            y: { duration: 9.2, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative overflow-hidden rounded-2xl ring-1 ring-white/20 shadow-lg"
        >
          <img
            src={SIDE_PHOTO_MIRROR}
            alt="Portrait dans le miroir"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-[#7C4D8B]/28 via-transparent to-[#0E0713]/55" />
        </motion.div>

        {/* Mobile Row 3 Left: Classic Photo Echo (close zoom) */}
        <motion.div
          initial={{ opacity: 0, scale: 1.22, x: -24, y: 24 }}
          animate={{
            opacity: 0.92,
            scale: [1.18, 1.05, 1.18],
            y: [0, -6, 0],
            rotate: [-0.7, 0.7, -0.7],
          }}
          transition={{
            opacity: { duration: 1, delay: 0.24, ease: EASE_OUT_EXPO },
            scale: { duration: 9.6, repeat: Infinity, ease: 'easeInOut' },
            y: { duration: 9.6, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative overflow-hidden rounded-2xl ring-1 ring-white/25 shadow-lg"
        >
          <img
            src={SIDE_PHOTO_CLASSIC}
            alt="Souvenir Prunelle Care"
            className="h-full w-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-tr from-[#0E0713]/60 via-transparent to-[#E8A5C0]/25" />
        </motion.div>

        {/* Mobile Row 3 Right: Neon Couple Video (muted) */}
        <motion.div
          initial={{ opacity: 0, scale: 1.22, x: 24, y: 24 }}
          animate={{ opacity: 0.95, scale: [1.05, 1.15, 1.05], x: 0, y: 0, rotate: [0.7, -0.7, 0.7] }}
          transition={{
            opacity: { duration: 1, delay: 0.28, ease: EASE_OUT_EXPO },
            scale: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 7.4, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative overflow-hidden rounded-2xl ring-1 ring-white/25 shadow-lg"
        >
          <video
            src={SIDE_VIDEO_NEON}
            muted
            autoPlay
            loop
            playsInline
            preload="auto"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-tl from-[#1B1040]/40 via-transparent to-[#0E0713]/50" />
          <motion.div
            aria-hidden="true"
            animate={{ x: ['-150%', '240%'] }}
            transition={{ duration: 3.6, repeat: Infinity, repeatDelay: 2.6, delay: 1.4, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
        </motion.div>

        {/* Mobile soft center focus vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(14,7,19,0.18)_0%,rgba(14,7,19,0.52)_100%)]"
        />
      </div>

      {/* DESKTOP / TABLET FULL-SCREEN KINETIC MOTION-DESIGN WALL (ALL 3 PHOTOS + 2 MUTED VIDEOS) */}
      <div className="hidden md:block absolute inset-0 overflow-hidden [perspective:1400px]">
        {/* Atmospheric full-bleed drifting backdrop built from the classic photo */}
        <motion.img
          src={SIDE_PHOTO_CLASSIC}
          alt=""
          aria-hidden="true"
          animate={{ scale: [1.14, 1.24, 1.14], x: [-18, 18, -18], y: [-12, 12, -12] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 blur-2xl"
        />

        {/* Soft blurred ambient color base filling 100% of ultra-wide edges */}
        <motion.div
          animate={{
            scale: [1, 1.16, 1.05, 1],
            rotate: [0, 3, -3, 0],
          }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -inset-24 bg-[radial-gradient(circle_at_15%_22%,rgba(192,108,204,0.48),transparent_46%),radial-gradient(circle_at_85%_20%,rgba(235,122,152,0.42),transparent_46%),radial-gradient(circle_at_20%_82%,rgba(124,77,139,0.46),transparent_46%),radial-gradient(circle_at_82%_82%,rgba(79,118,242,0.4),transparent_46%)] blur-3xl"
        />

        {/* Rotating cinematic aurora light beams */}
        <motion.div
          aria-hidden="true"
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[140vmax] w-[140vmax] bg-[conic-gradient(from_0deg,transparent_0deg,rgba(245,198,216,0.12)_28deg,transparent_64deg,transparent_170deg,rgba(201,160,220,0.12)_205deg,transparent_245deg,transparent_360deg)]"
        />

        {/* Full-screen edge-to-edge 3-column layout: Left animated wing | Center Hero space | Right animated wing */}
        <div className="relative h-full w-full grid grid-cols-12 gap-3 lg:gap-4 p-3 lg:p-5">
          {/* LEFT WING (4 cols) */}
          <motion.div
            style={{ x: leftWingX, y: leftWingY }}
            className="col-span-4 h-full grid grid-cols-2 grid-rows-12 gap-3 lg:gap-4"
          >
            {/* Tall Outer Left Video Card: Burgundy Twists (muted) */}
            <motion.div
              initial={{ opacity: 0, x: -90, rotate: -8, rotateY: 16, scale: 0.85 }}
              animate={{
                opacity: 1,
                x: 0,
                rotate: [-1.8, 1.4, -1.8],
                rotateY: [4, -4, 4],
                y: [0, -14, 0],
                scale: [1, 1.025, 1],
              }}
              transition={{
                opacity: { duration: 0.9, ease: EASE_OUT_EXPO },
                x: { duration: 1.0, ease: EASE_OUT_EXPO },
                scale: { duration: 6.5, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.2, repeat: Infinity, ease: 'easeInOut' },
                rotateY: { duration: 8.5, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 5.8, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="col-span-1 row-span-7 relative overflow-hidden rounded-3xl ring-1 ring-white/30 shadow-2xl shadow-purple-950/65"
            >
              <video
                src={SIDE_VIDEO_BRAIDS}
                muted
                autoPlay
                loop
                playsInline
                preload="auto"
                className="h-full w-full object-cover scale-[1.05]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14081B]/55 via-transparent to-white/15" />
              <motion.div
                aria-hidden="true"
                animate={{ x: ['-140%', '230%'] }}
                transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 2.0, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />
            </motion.div>

            {/* Top-Inner Left Featured Photo Card: Classic Uploaded Photo */}
            <motion.div
              initial={{ opacity: 0, y: -80, rotate: 7, rotateY: -14, scale: 0.84 }}
              animate={{
                opacity: 1,
                y: [16, -12, 16],
                rotate: [2.2, -1.6, 2.2],
                rotateY: [-5, 5, -5],
                scale: [1, 1.03, 1],
              }}
              transition={{
                opacity: { duration: 0.95, delay: 0.1, ease: EASE_OUT_EXPO },
                scale: { duration: 7.2, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 6.4, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.8, repeat: Infinity, ease: 'easeInOut' },
                rotateY: { duration: 9, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="col-span-1 row-span-6 relative overflow-hidden rounded-3xl ring-2 ring-[#F5C6D8]/45 shadow-2xl shadow-rose-950/55"
            >
              <motion.img
                src={SIDE_PHOTO_CLASSIC}
                alt="Portrait souvenir Prunelle Care"
                animate={{ scale: [1.03, 1.18, 1.03], x: [0, -10, 0], y: [0, -6, 0] }}
                transition={{ duration: 8.8, repeat: Infinity, ease: 'easeInOut' }}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#14081B]/45 via-transparent to-[#F5C6D8]/20" />
              <motion.div
                aria-hidden="true"
                animate={{ x: ['-140%', '230%'] }}
                transition={{ duration: 3.6, repeat: Infinity, repeatDelay: 2.4, delay: 0.9, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />
            </motion.div>

            {/* Bottom-Outer Left Photo Card: Mirror Portrait */}
            <motion.div
              initial={{ opacity: 0, y: 80, x: -30, rotate: -6, scale: 0.86 }}
              animate={{
                opacity: 0.96,
                x: 0,
                y: [0, -12, 0],
                rotate: [1.4, -1.6, 1.4],
                scale: [1, 1.025, 1],
              }}
              transition={{
                opacity: { duration: 1.05, delay: 0.18, ease: EASE_OUT_EXPO },
                x: { duration: 1.05, delay: 0.18, ease: EASE_OUT_EXPO },
                scale: { duration: 7.4, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 6.2, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 8.2, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="col-span-1 row-span-5 relative overflow-hidden rounded-3xl ring-1 ring-white/30 shadow-2xl shadow-black/60"
            >
              <motion.img
                src={SIDE_PHOTO_MIRROR}
                alt="Portrait dans le miroir"
                animate={{ scale: [1.04, 1.18, 1.04], x: [0, 8, 0] }}
                transition={{ duration: 9.2, repeat: Infinity, ease: 'easeInOut' }}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0713]/60 via-transparent to-[#7C4D8B]/20" />
              <motion.div
                aria-hidden="true"
                animate={{ x: ['-140%', '230%'] }}
                transition={{ duration: 4.0, repeat: Infinity, repeatDelay: 2.8, delay: 1.6, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
              />
            </motion.div>

            {/* Bottom-Inner Left Split Stack: Neon Couple Video + Restaurant Date Photo */}
            <div className="col-span-1 row-span-6 grid grid-rows-2 gap-3">
              <motion.div
                initial={{ opacity: 0, scale: 0.84, y: 40 }}
                animate={{
                  opacity: 0.96,
                  y: [4, -9, 4],
                  rotate: [-1.4, 1.4, -1.4],
                  scale: 1,
                }}
                transition={{
                  opacity: { duration: 1.0, delay: 0.24, ease: EASE_OUT_EXPO },
                  scale: { duration: 1.0, delay: 0.24, ease: EASE_OUT_EXPO },
                  y: { duration: 6.0, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 7.4, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="relative overflow-hidden rounded-2xl ring-1 ring-white/30 shadow-xl shadow-blue-950/55"
              >
                <video
                  src={SIDE_VIDEO_NEON}
                  muted
                  autoPlay
                  loop
                  playsInline
                  preload="auto"
                  className="h-full w-full object-cover scale-[1.06]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tl from-[#0E0713]/50 via-transparent to-indigo-400/20" />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.84, y: 60 }}
                animate={{
                  opacity: 0.95,
                  y: [-4, 8, -4],
                  rotate: [1.3, -1.3, 1.3],
                  scale: 1,
                }}
                transition={{
                  opacity: { duration: 1.05, delay: 0.3, ease: EASE_OUT_EXPO },
                  scale: { duration: 1.05, delay: 0.3, ease: EASE_OUT_EXPO },
                  y: { duration: 6.6, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 8.1, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="relative overflow-hidden rounded-2xl ring-1 ring-white/25 shadow-xl"
              >
                <motion.img
                  src={SIDE_PHOTO_DATE}
                  alt="Moment complice"
                  animate={{ scale: [1.16, 1.04, 1.16], y: [5, -6, 5] }}
                  transition={{ duration: 8.6, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0713]/60 via-transparent to-amber-300/15" />
              </motion.div>
            </div>
          </motion.div>

          {/* CENTER COLUMN BACKDROP (4 cols - clean breathing space behind the dancing girl) */}
          <div className="col-span-4 h-full relative" />

          {/* RIGHT WING (4 cols) */}
          <motion.div
            style={{ x: rightWingX, y: rightWingY }}
            className="col-span-4 h-full grid grid-cols-2 grid-rows-12 gap-3 lg:gap-4"
          >
            {/* Top-Inner Right Photo Card: Restaurant Date */}
            <motion.div
              initial={{ opacity: 0, y: -80, rotate: -7, rotateY: 14, scale: 0.84 }}
              animate={{
                opacity: 1,
                y: [14, -12, 14],
                rotate: [-2.0, 1.6, -2.0],
                rotateY: [5, -5, 5],
                scale: [1, 1.03, 1],
              }}
              transition={{
                opacity: { duration: 0.95, delay: 0.12, ease: EASE_OUT_EXPO },
                scale: { duration: 7.4, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 6.8, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.9, repeat: Infinity, ease: 'easeInOut' },
                rotateY: { duration: 8.8, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="col-span-1 row-span-6 relative overflow-hidden rounded-3xl ring-2 ring-white/30 shadow-2xl shadow-black/60"
            >
              <motion.img
                src={SIDE_PHOTO_DATE}
                alt="Sortie au restaurant"
                animate={{ scale: [1.04, 1.18, 1.04], x: [0, 10, 0] }}
                transition={{ duration: 9.0, repeat: Infinity, ease: 'easeInOut' }}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-tl from-[#14081B]/50 via-transparent to-amber-300/15" />
              <motion.div
                aria-hidden="true"
                animate={{ x: ['-140%', '230%'] }}
                transition={{ duration: 3.7, repeat: Infinity, repeatDelay: 2.3, delay: 1.1, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />
            </motion.div>

            {/* Top-Outer Right Tall Video Card: Neon Couple (muted) */}
            <motion.div
              initial={{ opacity: 0, x: 90, rotate: 8, rotateY: -16, scale: 0.85 }}
              animate={{
                opacity: 1,
                x: 0,
                rotate: [1.8, -1.4, 1.8],
                rotateY: [-4, 4, -4],
                y: [0, -14, 0],
                scale: [1, 1.025, 1],
              }}
              transition={{
                opacity: { duration: 0.9, delay: 0.06, ease: EASE_OUT_EXPO },
                x: { duration: 1.0, delay: 0.06, ease: EASE_OUT_EXPO },
                scale: { duration: 6.8, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.5, repeat: Infinity, ease: 'easeInOut' },
                rotateY: { duration: 8.6, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 5.9, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="col-span-1 row-span-7 relative overflow-hidden rounded-3xl ring-1 ring-white/30 shadow-2xl shadow-indigo-950/65"
            >
              <video
                src={SIDE_VIDEO_NEON}
                muted
                autoPlay
                loop
                playsInline
                preload="auto"
                className="h-full w-full object-cover scale-[1.05]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0713]/55 via-transparent to-blue-400/20" />
              <motion.div
                aria-hidden="true"
                animate={{ x: ['-140%', '230%'] }}
                transition={{ duration: 3.5, repeat: Infinity, repeatDelay: 2.6, delay: 0.5, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
              />
            </motion.div>

            {/* Bottom-Inner Right Split Stack: Mirror Photo + Burgundy Twists Video */}
            <div className="col-span-1 row-span-6 grid grid-rows-2 gap-3">
              <motion.div
                initial={{ opacity: 0, scale: 0.84, y: 40 }}
                animate={{
                  opacity: 0.95,
                  y: [-4, 8, -4],
                  rotate: [1.4, -1.4, 1.4],
                  scale: 1,
                }}
                transition={{
                  opacity: { duration: 1.0, delay: 0.22, ease: EASE_OUT_EXPO },
                  scale: { duration: 1.0, delay: 0.22, ease: EASE_OUT_EXPO },
                  y: { duration: 6.4, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 7.6, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="relative overflow-hidden rounded-2xl ring-1 ring-white/25 shadow-xl"
              >
                <motion.img
                  src={SIDE_PHOTO_MIRROR}
                  alt="Reflet miroir"
                  animate={{ scale: [1.16, 1.04, 1.16], y: [-5, 6, -5] }}
                  transition={{ duration: 8.9, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0713]/60 via-transparent to-[#7C4D8B]/20" />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.84, y: 60 }}
                animate={{
                  opacity: 0.96,
                  y: [5, -9, 5],
                  rotate: [-1.2, 1.2, -1.2],
                  scale: 1,
                }}
                transition={{
                  opacity: { duration: 1.05, delay: 0.28, ease: EASE_OUT_EXPO },
                  scale: { duration: 1.05, delay: 0.28, ease: EASE_OUT_EXPO },
                  y: { duration: 6.1, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 8.0, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="relative overflow-hidden rounded-2xl ring-1 ring-white/30 shadow-xl shadow-purple-950/55"
              >
                <video
                  src={SIDE_VIDEO_BRAIDS}
                  muted
                  autoPlay
                  loop
                  playsInline
                  preload="auto"
                  className="h-full w-full object-cover object-top scale-[1.08]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#0E0713]/50 via-transparent to-[#E8A5C0]/20" />
              </motion.div>
            </div>

            {/* Bottom-Outer Right Photo Card: Classic Uploaded Photo Echo */}
            <motion.div
              initial={{ opacity: 0, y: 80, x: 30, rotate: 6, scale: 0.86 }}
              animate={{
                opacity: 0.96,
                x: 0,
                y: [0, -12, 0],
                rotate: [-1.4, 1.6, -1.4],
                scale: [1, 1.025, 1],
              }}
              transition={{
                opacity: { duration: 1.05, delay: 0.26, ease: EASE_OUT_EXPO },
                x: { duration: 1.05, delay: 0.26, ease: EASE_OUT_EXPO },
                scale: { duration: 7.0, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 6.5, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 8.4, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="col-span-1 row-span-5 relative overflow-hidden rounded-3xl ring-2 ring-[#E8A5C0]/40 shadow-2xl shadow-purple-950/60"
            >
              <motion.img
                src={SIDE_PHOTO_CLASSIC}
                alt="Souvenir Prunelle Care"
                animate={{ scale: [1.18, 1.04, 1.18], y: [-6, 6, -6] }}
                transition={{ duration: 9.4, repeat: Infinity, ease: 'easeInOut' }}
                className="h-full w-full object-cover object-top"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0713]/60 via-transparent to-[#E8A5C0]/20" />
              <motion.div
                aria-hidden="true"
                animate={{ x: ['-140%', '230%'] }}
                transition={{ duration: 3.8, repeat: Infinity, repeatDelay: 2.5, delay: 1.9, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />
            </motion.div>
          </motion.div>
        </div>

        {/* Soft radial vignette guiding eyes to the center dancing video */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(14,7,19,0.22)_24%,rgba(14,7,19,0.58)_100%)]"
        />
      </div>

      {/* LAYER 1: Floating Bokeh Orbs, 3 Flowing Silk Ribbons & Drifting Luminous Stardust */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {BOKEH_ORBS.map((orb) => (
          <motion.div
            key={orb.id}
            animate={{
              x: [0, orb.dx, -orb.dx * 0.6, 0],
              y: [0, orb.dy, -orb.dy * 0.6, 0],
              scale: [1, 1.28, 0.92, 1],
              opacity: [0.45, 0.85, 0.45],
            }}
            transition={{ duration: orb.duration, repeat: Infinity, ease: 'easeInOut' }}
            className={`absolute rounded-full blur-2xl ${orb.pos}`}
          />
        ))}

        <motion.svg
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="none"
          animate={{ y: [0, -20, 0], x: [0, 16, 0] }}
          transition={{ duration: 8.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-0 h-full w-full opacity-65"
        >
          <defs>
            <linearGradient id="intro-silk-a" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E8A5C0" stopOpacity="0" />
              <stop offset="30%" stopColor="#F5C6D8" stopOpacity="0.8" />
              <stop offset="65%" stopColor="#C9A0DC" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#93C5FD" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="intro-silk-b" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0" />
              <stop offset="50%" stopColor="#F5D6E3" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#7C4D8B" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="intro-silk-c" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#93C5FD" stopOpacity="0" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#E8A5C0" stopOpacity="0" />
            </linearGradient>
          </defs>
          <motion.path
            d="M-80 260 C 260 95, 560 490, 920 250 C 1180 85, 1340 340, 1540 190"
            stroke="url(#intro-silk-a)"
            strokeWidth="2.6"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.6, ease: EASE_OUT_EXPO }}
          />
          <motion.path
            d="M-80 650 C 310 790, 620 420, 980 620 C 1220 755, 1380 530, 1540 605"
            stroke="url(#intro-silk-b)"
            strokeWidth="2.2"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.9, delay: 0.2, ease: EASE_OUT_EXPO }}
          />
          <motion.path
            d="M-60 470 C 320 340, 660 610, 1020 430 C 1260 310, 1400 490, 1540 410"
            stroke="url(#intro-silk-c)"
            strokeWidth="1.6"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 2.2, delay: 0.35, ease: EASE_OUT_EXPO }}
          />
        </motion.svg>

        {SPARK_PARTICLES.map((p) => (
          <motion.span
            key={p.id}
            style={{ left: p.left, top: p.top }}
            initial={{ opacity: 0, y: 0, scale: 0.4 }}
            animate={{
              opacity: [0, 0.85, 0.3, 0.9, 0],
              y: [0, -140],
              x: [0, p.drift, -p.drift * 0.5],
              scale: [0.4, 1.25, 0.7],
            }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className={`absolute rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)] ${p.size}`}
          />
        ))}
      </div>

      {/* LAYER 2: Centerpiece Dancing Welcome Video (20s -> 30s, Strictly Muted) */}
      <div className="relative z-20 h-full w-full flex items-center justify-center px-5 py-16 sm:py-10">
        <motion.div
          style={{ x: centerX, y: centerY }}
          initial={{ opacity: 0, scale: 0.84, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
          className="relative flex items-center justify-center h-[76dvh] sm:h-[84dvh] md:h-[88dvh] max-h-[820px] aspect-[9/16] max-w-[90vw]"
        >
          {/* Rotating Luminous Orbital Halos behind the center dancing frame */}
          <motion.div
            aria-hidden="true"
            animate={{ rotate: 360 }}
            transition={{ duration: 26, repeat: Infinity, ease: 'linear' }}
            className="pointer-events-none absolute -inset-7 sm:-inset-10 rounded-[44px] border border-dashed border-[#E8A5C0]/40"
          />
          <motion.div
            aria-hidden="true"
            animate={{ rotate: -360 }}
            transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
            className="pointer-events-none absolute -inset-12 sm:-inset-16 rounded-full border border-white/15"
          />
          <motion.div
            aria-hidden="true"
            animate={{ scale: [1, 1.07, 1], opacity: [0.55, 0.85, 0.55] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -inset-4 rounded-[36px] bg-gradient-to-tr from-[#7C4D8B]/55 via-[#E8A5C0]/45 to-[#C83E59]/50 blur-2xl"
          />

          {/* Main Framed Dancing Video */}
          <div className="relative h-full w-full rounded-[28px] sm:rounded-[32px] overflow-hidden ring-2 ring-white/40 shadow-[0_30px_90px_rgba(0,0,0,0.75)] bg-[#140A19]">
            {!videoFailed ? (
              <video
                ref={heroVideoRef}
                src={`${HERO_DANCE_VIDEO}#t=${CLIP_START},${CLIP_END}`}
                autoPlay
                playsInline
                preload="auto"
                controls={false}
                disablePictureInPicture
                onClick={() => {
                  if (isMuted) void toggleSound();
                }}
                className={`h-full w-full object-cover transition-opacity duration-500 ${
                  isReady ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-b from-[#2F163B] via-[#1C0E24] to-[#120A16]" />
            )}

            {/* Shimmer light sweep across centerpiece */}
            <motion.div
              aria-hidden="true"
              animate={{ x: ['-150%', '240%'] }}
              transition={{ duration: 3.6, repeat: Infinity, repeatDelay: 3.2, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
            />

            {/* Top & bottom scrim gradients for sharp white typography */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-transparent via-45% to-black/85"
            />

            {/* Tap-to-play safeguard only if device power-saver blocks muted autoplay */}
            {needsTapToPlay && !videoFailed && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 backdrop-blur-xs">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => void startHeroPlayback(true)}
                  className="min-h-[50px] px-6 py-3 rounded-2xl bg-white text-[#1B0E22] text-sm font-semibold shadow-xl inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Lancer la bienvenue
                </motion.button>
              </div>
            )}

            {/* Bottom Welcome Editorial Overlay */}
            <div className="absolute bottom-0 inset-x-0 z-20 px-5 sm:px-6 pb-5 sm:pb-6 space-y-3.5 text-center">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2, ease: EASE_OUT_EXPO }}
                className="space-y-1"
              >
                <p className="text-[11px] sm:text-xs font-medium text-white/85">
                  Votre espace personnel
                </p>
                <div className="overflow-hidden">
                  <motion.h1
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.75, delay: 0.28, ease: EASE_OUT_EXPO }}
                    className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white drop-shadow-md"
                  >
                    Bienvenue
                  </motion.h1>
                </div>
                <p className="text-xs sm:text-sm text-white/85">
                  PRUNELLE CARE
                </p>
              </motion.div>

              {/* Smooth 10-second GPU-accelerated progress bar */}
              <div
                className="h-1 w-full rounded-full bg-white/25 overflow-hidden"
                role="progressbar"
                aria-label="Progression de la séquence de bienvenue"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress * 100)}
              >
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: Math.min(1, Math.max(0, progress)) }}
                  transition={{ duration: 0.08, ease: 'linear' }}
                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#F5C6D8] via-white to-[#D2B0E8]"
                />
              </div>

              <div className="flex justify-center pt-0.5">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={finishIntro}
                  className="min-h-[44px] px-6 py-2.5 rounded-2xl bg-white/95 hover:bg-white text-[#23102B] text-sm font-semibold shadow-lg inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span>Entrer</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* LAYER 3: Clean Floating Top Bar */}
      <div className="fixed top-0 inset-x-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 pt-4 sm:pt-5 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2 text-xs text-white/95 drop-shadow">
          <span className="font-display text-base sm:text-lg font-semibold tracking-tight whitespace-nowrap">
            PRUNELLE CARE
          </span>
          <span aria-hidden="true" className="text-white/55">
            ·
          </span>
          <span className="font-mono-num tabular-nums text-white/85 whitespace-nowrap">
            {remainingSeconds} s
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {!videoFailed && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() => void toggleSound()}
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-black/45 hover:bg-black/65 border border-white/25 backdrop-blur-md text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-white"
            >
              {isMuted ? (
                <>
                  <VolumeX className="h-4 w-4 shrink-0" />
                  <span>Activer le son</span>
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
            className="min-h-[44px] px-4 py-2 rounded-xl bg-black/45 hover:bg-black/65 border border-white/25 backdrop-blur-md text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-white"
          >
            Passer
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}

import React, { useState } from 'react';
import { motion } from 'motion/react';

export function SiteBackground() {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[var(--cc-bg)]"
    >
      {!imgError && (
        <motion.img
          src="/assets/aistudio/WhatsApp_Image_2026-12-02_at_09.57.12_85b6968d.jpeg"
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          initial={{ scale: 1.06, opacity: 0 }}
          animate={{ scale: [1.02, 1.07, 1.02], opacity: 1 }}
          transition={{
            opacity: { duration: 0.9, ease: [0.16, 1, 0.3, 1] },
            scale: { duration: 24, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="w-full h-full object-cover object-[50%_26%]"
        />
      )}

      {/* Theme-aware atmospheric scrim preserving both photo visibility and WCAG AA text contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#FFFDFD]/62 via-[#FDF5F8]/70 to-[#FFFDFD]/80 dark:from-[#140F15]/65 dark:via-[#1F1722]/74 dark:to-[#140F15]/84" />

      {/* Subtle rose & plum ambient tint blending the photo with Prunelle Care palette */}
      <div
        className="absolute inset-0 opacity-55 dark:opacity-45"
        style={{
          background:
            'radial-gradient(circle at 80% 18%, rgba(217, 143, 168, 0.22), transparent 52%), radial-gradient(circle at 18% 82%, rgba(124, 77, 139, 0.20), transparent 55%)',
        }}
      />
    </div>
  );
}

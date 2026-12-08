import React, { useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';

interface LandscapeGuardProps {
  onBlockedChange?: (blocked: boolean) => void;
}

function isMobilePortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isPortrait = h > w;
  if (!isPortrait) return false;

  const isCoarsePointer =
    window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  return isCoarsePointer || w <= 600;
}

export const LandscapeGuard: React.FC<LandscapeGuardProps> = ({ onBlockedChange }) => {
  const [blocked, setBlocked] = useState<boolean>(() => isMobilePortraitViewport());

  useEffect(() => {
    const syncOrientation = () => {
      const next = isMobilePortraitViewport();
      setBlocked(next);
      onBlockedChange?.(next);
    };

    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    screen.orientation?.addEventListener?.('change', syncOrientation);

    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      screen.orientation?.removeEventListener?.('change', syncOrientation);
    };
  }, [onBlockedChange]);

  if (!blocked) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="landscape-required-title"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0d1216] p-6 text-center text-[#d7d0c3]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(226,164,76,0.08)_0%,rgba(8,11,14,0.96)_72%)]" />
      <div className="relative z-10 flex max-w-xs flex-col items-center border border-[#323d46] bg-[#141a1f]/95 p-6 shadow-2xl">
        <img
          src="./lighthouse-logo.png"
          alt="The Lighthouse"
          className="h-20 w-20 border border-[#3a454e] object-cover"
        />

        <div className="mt-4 flex items-center justify-center gap-2 text-[#e8c682]">
          <div className="flex h-8 w-12 items-center justify-center border-2 border-[#e8c682] bg-[#1c2329]">
            <RotateCw className="h-4 w-4 animate-spin" style={{ animationDuration: '3.5s' }} />
          </div>
        </div>

        <h2
          id="landscape-required-title"
          className="mt-4 font-pixel text-sm tracking-wide text-[#e8c682]"
        >
          Landscape Mode Required
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#a8b2b8]">
          Rotate your phone sideways to play. The ocean watch, desk controls, and Morse lever require
          landscape view.
        </p>
      </div>
    </div>
  );
};

import React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';

interface FullscreenButtonProps {
  compact?: boolean;
  className?: string;
}

export const FullscreenButton: React.FC<FullscreenButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  return (
    <button
      type="button"
      onClick={() => void toggleFullscreen()}
      aria-pressed={isFullscreen}
      className={`inline-flex items-center justify-center gap-1.5 border border-[#b58d46] bg-[#2a2318] text-[#e8c682] hover:bg-[#3a3020] active:scale-[0.98] transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
      } ${className}`}
    >
      {isFullscreen ? (
        <Minimize2 className="w-4 h-4 shrink-0" />
      ) : (
        <Maximize2 className="w-4 h-4 shrink-0" />
      )}
      <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
    </button>
  );
};

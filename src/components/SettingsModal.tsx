import React from 'react';
import { Volume2, VolumeX, X, Home } from 'lucide-react';
import { AccessibilitySettings, AudioSettings } from '../types/game';
import { FullscreenButton } from './FullscreenButton';

interface SettingsModalProps {
  audio: AudioSettings;
  accessibility: AccessibilitySettings;
  inGame: boolean;
  onUpdateAudio: (next: AudioSettings) => void;
  onUpdateAccessibility: (next: AccessibilitySettings) => void;
  onReturnToTitle?: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  audio,
  accessibility,
  inGame,
  onUpdateAudio,
  onUpdateAccessibility,
  onReturnToTitle,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col border-2 border-[#4f5961] bg-[#161b20] text-[#d7d0c3] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2e3840] bg-[#111519] px-4 py-2.5">
          <h2 className="font-pixel text-xs sm:text-sm text-[#e8c682]">Station Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#3e4a54] bg-[#20272e] text-[#c8d0d6] hover:bg-[#2c3640]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="scroll-panel overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Audio Settings */}
          <div className="space-y-3 border-b border-[#2a333b] pb-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#909ca3]">
                Audio
              </span>
              <button
                type="button"
                onClick={() => onUpdateAudio({ ...audio, muted: !audio.muted })}
                className={`inline-flex items-center gap-2 min-h-[44px] px-3 py-1.5 text-xs border ${
                  audio.muted
                    ? 'border-[#a84e3c] bg-[#361c17] text-[#f2c4ba]'
                    : 'border-[#3d4c54] bg-[#1d252b] text-[#d7d0c3]'
                }`}
              >
                {audio.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{audio.muted ? 'Muted' : 'Sound Enabled'}</span>
              </button>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[#b7c0c7]">
                <span>Master Volume</span>
                <span className="font-mono-tabular">{Math.round(audio.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.masterVolume * 100)}
                onChange={(e) =>
                  onUpdateAudio({ ...audio, masterVolume: Number(e.target.value) / 100 })
                }
                className="w-full accent-[#e2a44c] h-8 cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[#b7c0c7]">
                <span>Ocean &amp; Weather Ambience</span>
                <span className="font-mono-tabular">
                  {Math.round(audio.ambienceVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.ambienceVolume * 100)}
                onChange={(e) =>
                  onUpdateAudio({ ...audio, ambienceVolume: Number(e.target.value) / 100 })
                }
                className="w-full accent-[#e2a44c] h-8 cursor-pointer"
              />
            </label>
          </div>

          {/* Accessibility & Display */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#909ca3]">
              Display &amp; Accessibility
            </span>

            <label className="flex items-center justify-between min-h-[44px] border border-[#2c353d] bg-[#12171b] px-3 py-2 cursor-pointer">
              <span className="text-xs sm:text-sm">Large Document Text</span>
              <input
                type="checkbox"
                checked={accessibility.largeText}
                onChange={(e) =>
                  onUpdateAccessibility({ ...accessibility, largeText: e.target.checked })
                }
                className="h-5 w-5 accent-[#e2a44c]"
              />
            </label>

            <label className="flex items-center justify-between min-h-[44px] border border-[#2c353d] bg-[#12171b] px-3 py-2 cursor-pointer">
              <span className="text-xs sm:text-sm">High Contrast Mode</span>
              <input
                type="checkbox"
                checked={accessibility.highContrast}
                onChange={(e) =>
                  onUpdateAccessibility({ ...accessibility, highContrast: e.target.checked })
                }
                className="h-5 w-5 accent-[#e2a44c]"
              />
            </label>

            <label className="flex items-center justify-between min-h-[44px] border border-[#2c353d] bg-[#12171b] px-3 py-2 cursor-pointer">
              <span className="text-xs sm:text-sm">Reduced Motion &amp; Weather Shake</span>
              <input
                type="checkbox"
                checked={accessibility.reducedMotion}
                onChange={(e) =>
                  onUpdateAccessibility({ ...accessibility, reducedMotion: e.target.checked })
                }
                className="h-5 w-5 accent-[#e2a44c]"
              />
            </label>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#2a333b]">
            <FullscreenButton compact />
            {inGame && onReturnToTitle && (
              <button
                type="button"
                onClick={onReturnToTitle}
                className="inline-flex items-center gap-2 min-h-[44px] border border-[#4a555e] bg-[#1e262c] px-4 py-2 text-xs text-[#d7d0c3] hover:bg-[#28323a]"
              >
                <Home className="w-4 h-4" />
                <span>Title Screen</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

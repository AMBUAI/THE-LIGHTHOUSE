import React, { useState } from 'react';
import { Play, RotateCcw, Settings, AlertTriangle, HelpCircle } from 'lucide-react';
import { CampaignSaveData } from '../types/game';
import { FullscreenButton } from './FullscreenButton';

interface TitleScreenProps {
  existingSave: CampaignSaveData | null;
  corruptedSaveFound: boolean;
  storageAvailable: boolean;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenSettings: () => void;
  onOpenManual: () => void;
}

function tryLockLandscape(): void {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (orientation: string) => Promise<void>;
  };
  orientation?.lock?.('landscape').catch(() => {});
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  existingSave,
  corruptedSaveFound,
  storageAvailable,
  onContinue,
  onNewGame,
  onOpenSettings,
  onOpenManual,
}) => {
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const handleStartNewClick = () => {
    tryLockLandscape();
    if (existingSave) {
      setConfirmOverwrite(true);
    } else {
      onNewGame();
    }
  };

  const handleContinueClick = () => {
    tryLockLandscape();
    onContinue();
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-[#11161a] text-[#d7d0c3] p-3 sm:p-6 overflow-y-auto scroll-panel">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_center,rgba(226,164,76,0.07)_0%,rgba(10,13,16,0.92)_75%)]" />

      <div className="relative z-10 my-auto flex w-full max-w-3xl flex-col border border-[#2f3941] bg-[#161c21]/95 p-4 sm:p-6 shadow-2xl">
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          {/* Lighthouse Station Logo Frame */}
          <div className="w-28 h-28 sm:w-36 sm:h-36 md:w-44 md:h-44 lg:w-52 lg:h-52 shrink-0 border border-[#3a454e] bg-[#0f1317] overflow-hidden">
            <img
              src="./lighthouse-logo.png"
              alt="The Lighthouse station overlooking rough coastal waters"
              className="h-full w-full object-cover"
            />
          </div>

          {/* Right Column: Title & Symmetrical Dashboard Controls */}
          <div className="flex w-full flex-1 flex-col items-center sm:items-start text-center sm:text-left min-w-0">
            <p className="text-[11px] sm:text-xs tracking-widest text-[#8e9ba3]">
              COASTAL SIGNAL STATION · 40-DAY WATCH
            </p>
            <h1 className="mt-1 font-pixel text-xl sm:text-3xl lg:text-4xl tracking-tight text-[#e8c682]">
              THE LIGHTHOUSE
            </h1>
            <p className="mt-1.5 sm:mt-2 max-w-lg text-xs sm:text-sm leading-relaxed text-[#a8b0b5]">
              Read the daily maritime fax, watch vessels crossing the reefs, and guide ships safely
              using the physical Morse signalling lever.
            </p>

            {!storageAvailable && (
              <div className="mt-2.5 flex w-full items-center gap-2 border border-[#7c4f2b] bg-[#241911] px-3 py-1.5 text-xs text-[#e8b882] text-left">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Browser storage is unavailable. Progress cannot be saved between launches.</span>
              </div>
            )}

            {corruptedSaveFound && (
              <div className="mt-2.5 flex w-full items-center gap-2 border border-[#7c4f2b] bg-[#241911] px-3 py-1.5 text-xs text-[#e8b882] text-left">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Previous save data could not be read. Start a new watch below.</span>
              </div>
            )}

            {/* Aligned Dashboard Action Grid */}
            <div className="mt-4 w-full space-y-2.5">
              {/* Row 1: Primary Campaign Actions */}
              <div className="grid grid-cols-2 gap-2.5 w-full">
                {existingSave ? (
                  <>
                    <button
                      type="button"
                      onClick={handleContinueClick}
                      className="inline-flex w-full items-center justify-center gap-2 border border-[#c79546] bg-[#362814] px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-[#f2d699] hover:bg-[#49361c] active:scale-[0.98] transition-colors min-h-[44px] whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {existingSave.campaignComplete
                          ? 'Epilogue (Day 40)'
                          : `Continue · Day ${existingSave.currentDay}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleStartNewClick}
                      className="inline-flex w-full items-center justify-center gap-2 border border-[#4a555e] bg-[#1e262c] px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-[#d7d0c3] hover:bg-[#28323a] active:scale-[0.98] transition-colors min-h-[44px] whitespace-nowrap"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span>New Game</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartNewClick}
                    className="col-span-2 inline-flex w-full items-center justify-center gap-2 border border-[#c79546] bg-[#362814] px-5 py-2.5 text-sm font-medium text-[#f2d699] hover:bg-[#49361c] active:scale-[0.98] transition-colors min-h-[44px] whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 shrink-0" />
                    <span>Start Shift</span>
                  </button>
                )}
              </div>

              {/* Row 2: Utility & Fullscreen Actions (uniform aligned row) */}
              <div className="grid grid-cols-3 gap-2.5 w-full">
                <button
                  type="button"
                  onClick={onOpenManual}
                  className="inline-flex w-full items-center justify-center gap-1.5 border border-[#4a555e] bg-[#1e262c] px-2 sm:px-3 py-2 text-[11px] sm:text-xs md:text-sm text-[#e8c682] hover:bg-[#28323a] active:scale-[0.98] transition-colors min-h-[44px] whitespace-nowrap"
                >
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>How to Play</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex w-full items-center justify-center gap-1.5 border border-[#4a555e] bg-[#1e262c] px-2 sm:px-3 py-2 text-[11px] sm:text-xs md:text-sm text-[#c8d0d6] hover:bg-[#28323a] active:scale-[0.98] transition-colors min-h-[44px] whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>Settings</span>
                </button>

                <FullscreenButton className="w-full px-2 sm:px-3 py-2 text-[11px] sm:text-xs md:text-sm" />
              </div>
            </div>
          </div>
        </div>

        {/* Studio Attribution Footer */}
        <div className="mt-3.5 sm:mt-4 flex items-center justify-between border-t border-[#263038] pt-2.5 text-[11px] text-[#85929a]">
          <span>Web Edition</span>
          <span>
            Developed by{' '}
            <span className="font-semibold tracking-wider text-[#d8ba80]">PRAKALP STUDIOS</span>
          </span>
        </div>
      </div>

      {confirmOverwrite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm border border-[#6e5233] bg-[#171c20] p-5">
            <h2 className="font-pixel text-sm text-[#e8c682]">Overwrite Current Campaign?</h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b9c1c7]">
              Starting a new watch will erase your progress on Day {existingSave?.currentDay} and
              clear previous logbook records.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOverwrite(false)}
                className="min-h-[44px] border border-[#4a555e] bg-[#1e262c] px-4 py-2 text-xs text-[#d7d0c3] hover:bg-[#28323a]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOverwrite(false);
                  onNewGame();
                }}
                className="min-h-[44px] border border-[#a84e3c] bg-[#452019] px-4 py-2 text-xs text-[#f2c4ba] hover:bg-[#5c2b21]"
              >
                Erase &amp; Start Day 1
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

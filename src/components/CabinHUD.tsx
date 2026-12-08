import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Eraser,
  HelpCircle,
  RotateCw,
  Send,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { decodeMorseLetter, parseRecognizedCommand } from '../data/morse';
import { ShipRuntime } from '../types/game';

interface CabinHUDProps {
  day: number;
  dayTitle: string;
  shiftStatus: string;
  guidanceHint: string;
  targetShip: ShipRuntime | null;
  incomingMorsePattern: string;
  currentPattern: string;
  committedWord: string;
  leverHoldState: { pressed: boolean; ms: number; isDash: boolean };
  statusFeedback: string;
  muted: boolean;
  faxUnread: boolean;
  allVesselsResolved: boolean;
  onClearPattern: () => void;
  onCommitLetter: () => void;
  onSendWord: () => void;
  onReplaySignal: () => void;
  onOpenBooks: () => void;
  onOpenChart: () => void;
  onOpenFax: () => void;
  onOpenLogbook: () => void;
  onOpenManual: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

export const CabinHUD: React.FC<CabinHUDProps> = ({
  day,
  dayTitle,
  shiftStatus,
  guidanceHint,
  targetShip,
  incomingMorsePattern,
  currentPattern,
  committedWord,
  leverHoldState,
  statusFeedback,
  muted,
  faxUnread,
  allVesselsResolved,
  onClearPattern,
  onCommitLetter,
  onSendWord,
  onReplaySignal,
  onOpenBooks,
  onOpenChart,
  onOpenFax,
  onOpenLogbook,
  onOpenManual,
  onToggleMute,
  onOpenSettings,
}) => {
  const previewChar = currentPattern ? decodeMorseLetter(currentPattern) ?? '?' : '';
  const validCommand = parseRecognizedCommand(committedWord);
  const headingRight = targetShip
    ? Math.cos((targetShip.headingDeg * Math.PI) / 180) >= 0
    : true;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-1 px-2 pt-[max(0.3rem,env(safe-area-inset-top))] sm:px-3">
      {/* Compact Single-Row Top Bar */}
      <div className="pointer-events-auto flex items-center justify-between gap-2 border border-[#343f47] bg-[#12171beb] px-2.5 py-1 text-xs shadow-lg backdrop-blur-xs">
        {/* Left: Day & Shift Status */}
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-pixel text-[11px] sm:text-xs text-[#e8c682] whitespace-nowrap">
            DAY {day}/40
          </span>
          <span className="hidden lg:inline text-[#6e7b82]">·</span>
          <span className="hidden lg:inline truncate text-[#b8c1c7] max-w-[130px]">
            {dayTitle}
          </span>
          <span className="text-[#6e7b82]">·</span>
          <span
            className={`truncate text-[11px] font-medium ${
              allVesselsResolved ? 'text-[#9cc2b3]' : 'text-[#c2ccd1]'
            }`}
          >
            {shiftStatus}
          </span>
        </div>

        {/* Center: Live Morse Buffer & Hold Gauge */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <div className="flex items-center gap-1.5 border border-[#2f3941] bg-[#0e1317] px-2 py-0.5 font-mono-tabular">
            <span className="text-[10px] uppercase text-[#7f8c94]">TX</span>
            <span className="text-xs font-bold tracking-widest text-[#f2d699] min-w-[30px]">
              {committedWord || '—'}
            </span>
            {currentPattern && (
              <span className="text-xs text-[#9cc2b3]">
                [{currentPattern}
                {previewChar ? `=${previewChar}` : ''}]
              </span>
            )}
            {leverHoldState.pressed && (
              <span
                className={`ml-1 px-1.5 py-0.5 text-[10px] font-bold ${
                  leverHoldState.isDash
                    ? 'bg-[#4d3716] text-[#f6d58c]'
                    : 'bg-[#1c3330] text-[#9cc2b3]'
                }`}
              >
                {leverHoldState.isDash ? 'DASH (-)' : 'DOT (.)'}
              </span>
            )}
          </div>

          {(currentPattern || committedWord) && (
            <>
              {currentPattern && (
                <button
                  type="button"
                  onClick={onCommitLetter}
                  className="min-h-[34px] border border-[#44525c] bg-[#1d252b] px-2 py-1 text-[11px] text-[#cfd6db] hover:bg-[#28333b] whitespace-nowrap"
                >
                  End Ltr
                </button>
              )}
              {validCommand && (
                <button
                  type="button"
                  onClick={onSendWord}
                  className="inline-flex items-center gap-1 min-h-[34px] border border-[#b58d46] bg-[#362814] px-2.5 py-1 text-[11px] font-medium text-[#f2d699] hover:bg-[#49361c] whitespace-nowrap"
                >
                  <Send className="w-3 h-3" />
                  <span>Send {validCommand}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClearPattern}
                aria-label="Clear Morse buffer"
                title="Clear unsent Morse"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center border border-[#5c3a34] bg-[#291916] text-[#eab4a9] hover:bg-[#3b231f]"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Right: Desk Shortcuts & Help */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenFax}
            className={`min-h-[34px] border px-2 py-1 text-[11px] whitespace-nowrap ${
              faxUnread
                ? 'border-[#c79546] bg-[#362814] text-[#f2d699]'
                : 'border-[#39454e] bg-[#1a2127] text-[#c2cbd1] hover:bg-[#232d35]'
            }`}
          >
            Fax{faxUnread ? ' !' : ''}
          </button>

          <button
            type="button"
            onClick={onOpenChart}
            className="inline-flex items-center min-h-[34px] border border-[#39454e] bg-[#1a2127] px-2 py-1 text-[11px] text-[#c2cbd1] hover:bg-[#232d35] whitespace-nowrap"
          >
            Chart
          </button>

          <button
            type="button"
            onClick={onOpenBooks}
            className="inline-flex items-center gap-1 min-h-[34px] border border-[#39454e] bg-[#1a2127] px-2 py-1 text-[11px] text-[#c2cbd1] hover:bg-[#232d35] whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Books</span>
          </button>

          <button
            type="button"
            onClick={onOpenLogbook}
            className={`min-h-[34px] border px-2 py-1 text-[11px] whitespace-nowrap ${
              allVesselsResolved
                ? 'border-[#6ca38e] bg-[#182923] text-[#bfe3d5]'
                : 'border-[#39454e] bg-[#1a2127] text-[#c2cbd1] hover:bg-[#232d35]'
            }`}
          >
            Log
          </button>

          <button
            type="button"
            onClick={onOpenManual}
            aria-label="Field Manual"
            title="How to Play"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center border border-[#39454e] bg-[#1a2127] text-[#e8c682] hover:bg-[#232d35]"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center border border-[#39454e] bg-[#1a2127] text-[#c2cbd1] hover:bg-[#232d35]"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#d47561]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center border border-[#39454e] bg-[#1a2127] text-[#c2cbd1] hover:bg-[#232d35]"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Contextual Ship & Watch Guidance Strip */}
      <div className="flex items-center justify-between gap-1.5 px-0.5 text-[11px]">
        {targetShip ? (
          <div className="pointer-events-auto flex items-center gap-2 overflow-x-auto border border-[#2f3941] bg-[#11161ae8] px-2.5 py-0.5 text-[#c8d0d6] whitespace-nowrap">
            <span className="text-[#e8c682] font-semibold">
              {targetShip.name} {headingRight ? '→' : '←'}
            </span>
            <span className="text-[#8e9ba3] capitalize">{targetShip.category}</span>
            {targetShip.isDistress || targetShip.outcome === 'damaged' ? (
              <span className="border border-[#7a332a] bg-[#2e1613] px-1.5 py-0 text-[10px] text-[#eb8c75]">
                DISTRESS
              </span>
            ) : targetShip.commState === 'acknowledged' ? (
              <span className="border border-[#36594c] bg-[#152620] px-1.5 py-0 text-[10px] text-[#9cc2b3]">
                Cleared
              </span>
            ) : (
              <span className="border border-[#5c4828] bg-[#241c11] px-1.5 py-0 text-[10px] text-[#e8c682]">
                Awaiting Cmd
              </span>
            )}
            {targetShip.approachingHazardLabel && (
              <span className="inline-flex items-center gap-1 text-[#eb8c75]">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>Near {targetShip.approachingHazardLabel}</span>
              </span>
            )}
            {incomingMorsePattern && (
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[#f0cf88]">
                <span>
                  Signal: {targetShip.incomingMorseText} ({incomingMorsePattern})
                </span>
                <button
                  type="button"
                  onClick={onReplaySignal}
                  title="Replay ship lamp signal"
                  className="inline-flex items-center gap-0.5 border border-[#455159] bg-[#1b2228] px-1.5 py-0.5 text-[10px] text-[#cfd6db] hover:bg-[#273138]"
                >
                  <RotateCw className="w-2.5 h-2.5" />
                  <span>Replay</span>
                </button>
              </span>
            )}
          </div>
        ) : (
          <div className="truncate border border-[#2b343b] bg-[#11161ad9] px-2.5 py-0.5 text-[#b5bec4]">
            {guidanceHint}
          </div>
        )}

        {statusFeedback && (
          <div className="hidden sm:block truncate max-w-[40%] border border-[#38434c] bg-[#11161ae8] px-2.5 py-0.5 text-[#dfd8ca]">
            {statusFeedback}
          </div>
        )}
      </div>

      {statusFeedback && (
        <div className="sm:hidden fixed bottom-2 left-2 right-2 z-20 truncate border border-[#38434c] bg-[#11161aeb] px-2.5 py-1 text-[11px] text-[#dfd8ca]">
          {statusFeedback}
        </div>
      )}
    </div>
  );
};

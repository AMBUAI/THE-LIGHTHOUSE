import React from 'react';
import { HelpCircle, X } from 'lucide-react';

interface FieldManualModalProps {
  onClose: () => void;
}

export const FieldManualModal: React.FC<FieldManualModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col border-2 border-[#4f5961] bg-[#161b20] text-[#d7d0c3] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2e3840] bg-[#111519] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#e8c682]" />
            <h2 className="font-pixel text-xs sm:text-sm text-[#e8c682]">
              Keeper&apos;s Field Manual
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#3e4a54] bg-[#20272e] text-[#c8d0d6] hover:bg-[#2c3640]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="scroll-panel overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs sm:text-sm leading-relaxed">
          <div className="border border-[#2f3941] bg-[#12171b] p-3">
            <p className="font-pixel text-xs text-[#e8c682]">1. Read the Morning Fax</p>
            <p className="mt-1 text-[#c2c8cc]">
              Tap the glowing <strong>FAX</strong> machine on the left desk at the start of every
              day. It tells you today&apos;s weather, expected ships, and special orders.
            </p>
          </div>

          <div className="border border-[#2f3941] bg-[#12171b] p-3">
            <p className="font-pixel text-xs text-[#e8c682]">2. Watch the Window &amp; Reefs</p>
            <p className="mt-1 text-[#c2c8cc]">
              Ships cross the ocean window and flash Morse signals from their mast lamp. Tap any
              ship in the window to select it, or use <strong>Replay</strong> in the top bar to see
              its signal again. Keep vessels clear of marked <strong>REEF</strong>,{' '}
              <strong>ROCKS</strong>, and <strong>SHOAL</strong> hazards.
            </p>
          </div>

          <div className="border border-[#2f3941] bg-[#12171b] p-3">
            <p className="font-pixel text-xs text-[#e8c682]">
              3. Send Commands with the Signal Lever
            </p>
            <p className="mt-1 text-[#c2c8cc]">
              Check the desk <strong>CHART</strong> for station commands (<code>GO</code>,{' '}
              <code>STP</code>, <code>LFT</code>, <code>RGT</code>, <code>TRN</code>,{' '}
              <code>SLW</code>, <code>SOS</code>) and <strong>Books</strong> for the full Morse
              alphabet.
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-[#b2bcc2]">
              <li>
                <strong>Quick Tap (&le; 0.2s)</strong> on the lever (or <code>Space</code> key) ={' '}
                <strong>DOT (.)</strong>
              </li>
              <li>
                <strong>Press &amp; Hold (&gt; 0.2s)</strong> until the gauge turns amber ={' '}
                <strong>DASH (-)</strong>
              </li>
              <li>
                Pause briefly (~0.9s) after a letter&apos;s dots/dashes to commit that letter (or
                tap <strong>End Ltr</strong>). Spell the full command, then tap{' '}
                <strong>Send</strong> or pause 1.5s to transmit.
              </li>
            </ul>
          </div>

          <div className="border border-[#2f3941] bg-[#12171b] p-3">
            <p className="font-pixel text-xs text-[#e8c682]">4. Log &amp; Close the Shift</p>
            <p className="mt-1 text-[#c2c8cc]">
              Once all vessels clear the channel, tap the <strong>LOGBOOK</strong> on the right
              desk to review outcomes and advance to the next day.
            </p>
          </div>
        </div>

        <div className="border-t border-[#2e3840] bg-[#111519] px-4 py-2.5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] border border-[#b58d46] bg-[#362814] px-5 py-2 text-xs font-medium text-[#f2d699] hover:bg-[#49361c]"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Day40Choice } from '../types/game';

interface Day40ChoiceModalProps {
  remainingVesselsCount: number;
  onChoose: (choice: Exclude<Day40Choice, 'none'>) => void;
}

export const Day40ChoiceModal: React.FC<Day40ChoiceModalProps> = ({
  remainingVesselsCount,
  onChoose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-lg border-2 border-[#8c4b32] bg-[#15181c] p-5 sm:p-6 text-[#ded6c6] shadow-2xl">
        <div className="flex items-center gap-2 text-[#e2a44c]">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <h2 className="font-pixel text-sm sm:text-base">Day 40 · Rising Floodwater</h2>
        </div>

        <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#c6c0b4]">
          Cold seawater is pouring across the cabin floorboards. The lamp housing beneath the roof
          is taking on surge water. Leaving the desk to seal the lower mechanism means abandoning
          the signalling lever while{' '}
          <strong>
            {remainingVesselsCount > 0
              ? `${remainingVesselsCount} vessel${remainingVesselsCount > 1 ? 's' : ''} remain`
              : 'vessels remain'}
          </strong>{' '}
          in the outer reefs.
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onChoose('save_mechanism')}
            className="flex flex-col items-start text-left min-h-[76px] border border-[#5c6870] bg-[#1d2329] p-3.5 hover:bg-[#273038] transition-colors"
          >
            <span className="font-pixel text-xs text-[#d7d0c3]">
              1. Save the Lighthouse Mechanism
            </span>
            <span className="mt-1 text-[11px] leading-snug text-[#9da7ad]">
              Leave the lever now to seal the lower housing. Remaining ships lose station guidance.
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChoose('stay_at_controls')}
            className="flex flex-col items-start text-left min-h-[76px] border border-[#c79546] bg-[#2e2314] p-3.5 hover:bg-[#3f301b] transition-colors"
          >
            <span className="font-pixel text-xs text-[#f2d699]">
              2. Remain at Controls for Ships
            </span>
            <span className="mt-1 text-[11px] leading-snug text-[#d1be9a]">
              Stay at the desk lever as water rises and guide every remaining vessel clear.
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

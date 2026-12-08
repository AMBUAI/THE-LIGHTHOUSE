import React from 'react';
import { X } from 'lucide-react';
import { STATION_COMMANDS } from '../data/morse';

interface InstructionChartModalProps {
  largeText: boolean;
  onClose: () => void;
}

export const InstructionChartModal: React.FC<InstructionChartModalProps> = ({
  largeText,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col border-2 border-[#4f5961] bg-[#1a2025] text-[#d7d0c3] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#323c45] bg-[#151a1e] px-4 py-2.5">
          <div>
            <h2 className="font-pixel text-xs sm:text-sm text-[#e8c682]">
              Desk Signal Instruction Chart
            </h2>
            <p className="text-[11px] text-[#909ca3]">
              Station abbreviations · Transmit letter-by-letter via the desk lever
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chart"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#3e4a54] bg-[#212930] text-[#c8d0d6] hover:bg-[#2c3640]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="scroll-panel overflow-y-auto p-4 space-y-2.5">
          {STATION_COMMANDS.map((item) => (
            <div
              key={item.command}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-[#2d363e] bg-[#14191d] px-3.5 py-2.5"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-pixel text-sm sm:text-base text-[#e8c682]">
                    {item.command}
                  </span>
                  <span className={largeText ? 'text-sm text-[#cfd6db]' : 'text-xs text-[#b8c1c7]'}>
                    — {item.meaning}
                  </span>
                </div>
                {item.note && (
                  <p className="mt-0.5 text-[11px] text-[#8d9ba3]">{item.note}</p>
                )}
              </div>

              <div className="flex items-center gap-2 font-mono-tabular text-xs">
                {item.letters.map((l, idx) => (
                  <span
                    key={`${item.command}_${idx}`}
                    className="border border-[#37424b] bg-[#1b2228] px-2 py-1 text-[#d7d0c3]"
                  >
                    <span className="text-[#8e9ba3] mr-1">{l.char}</span>
                    <span className="font-bold tracking-widest text-[#f0cf88]">{l.morse}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}

          <p className="pt-1 text-[11px] text-[#8d9ba3]">
            Note: GO, STP, LFT, RGT, TRN, and SLW are station abbreviations. SOS is the standard
            international distress call. Operate the physical lever to transmit.
          </p>
        </div>
      </div>
    </div>
  );
};

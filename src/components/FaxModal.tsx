import React from 'react';
import { X, Printer } from 'lucide-react';
import { FaxOrder } from '../types/game';

interface FaxModalProps {
  fax: FaxOrder;
  largeText: boolean;
  onClose: () => void;
}

export const FaxModal: React.FC<FaxModalProps> = ({ fax, largeText, onClose }) => {
  const bodySize = largeText ? 'text-sm sm:text-base' : 'text-xs sm:text-sm';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col border-2 border-[#4e575e] bg-[#dad3c4] text-[#1e1d1a] shadow-2xl">
        {/* Paper Header */}
        <div className="flex items-center justify-between border-b border-[#b3aa98] bg-[#cbc3b2] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-[#3b372f]" />
            <span className="font-mono-tabular text-xs font-semibold tracking-wider uppercase text-[#2d2a24]">
              Government Maritime Fax · Day {fax.day}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fax"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#9d9483] bg-[#dad3c4] text-[#22201b] hover:bg-[#e8e2d5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Paper Body */}
        <div className="scroll-panel overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="border-b border-dashed border-[#8f8776] pb-3">
            <h2 className="font-mono-tabular text-sm sm:text-base font-bold tracking-wide text-[#171614]">
              {fax.heading}
            </h2>
          </div>

          <div className={`space-y-3 leading-relaxed ${bodySize}`}>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#575247]">
                Weather Conditions
              </p>
              <p className="mt-0.5 font-serif-paper text-[#1e1d1a]">{fax.weatherSummary}</p>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#575247]">
                Vessel Traffic Notes
              </p>
              <p className="mt-0.5 font-serif-paper text-[#1e1d1a]">{fax.trafficNotes}</p>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#575247]">
                Required Duties
              </p>
              <p className="mt-0.5 font-serif-paper text-[#1e1d1a]">{fax.duties}</p>
            </div>

            {fax.warning && (
              <div className="border border-[#8c3d2d] bg-[#e6d5cd] p-3 text-[#5e1f14]">
                <p className="text-xs font-bold uppercase tracking-wider">Authority Notice</p>
                <p className="mt-1 font-serif-paper">{fax.warning}</p>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#b3aa98] bg-[#cbc3b2] px-4 py-2.5">
          <span className="text-[11px] text-[#4d4940]">Station Copy · Retained on Desk</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] border border-[#595347] bg-[#2a2824] px-5 py-2 text-xs font-medium text-[#eae4d7] hover:bg-[#3d3a34]"
          >
            Return to Cabin
          </button>
        </div>
      </div>
    </div>
  );
};

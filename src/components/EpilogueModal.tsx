import React from 'react';
import { Home, RotateCcw } from 'lucide-react';
import { CampaignSaveData } from '../types/game';

interface EpilogueModalProps {
  save: CampaignSaveData;
  onReturnToTitle: () => void;
  onStartNewCampaign: () => void;
}

export const EpilogueModal: React.FC<EpilogueModalProps> = ({
  save,
  onReturnToTitle,
  onStartNewCampaign,
}) => {
  const safeCount = save.logbook.filter((e) => e.outcome === 'safe').length;
  const delayedCount = save.logbook.filter((e) => e.outcome === 'delayed').length;
  const damagedOrAbandoned = save.logbook.filter(
    (e) => e.outcome === 'damaged' || e.outcome === 'abandoned',
  ).length;

  const day40Entries = save.logbook.filter((e) => e.day === 40);
  const allDay40Safe =
    day40Entries.length > 0 && day40Entries.every((e) => e.outcome === 'safe');

  const sacrificed = save.day40Choice === 'stay_at_controls';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c0f]/95 p-4">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col border border-[#4a4337] bg-[#14171a] text-[#dcd5c7] shadow-2xl">
        <div className="border-b border-[#2c3136] px-5 py-3.5">
          <p className="text-[11px] uppercase tracking-widest text-[#8e9ba3]">
            Harbour Authority Memorial Ledger · After Day 40
          </p>
          <h2 className="mt-1 font-pixel text-base sm:text-lg text-[#e8c682]">
            {sacrificed ? 'Station Lost in the Surge' : 'Station Evacuated After Surge'}
          </h2>
        </div>

        <div className="scroll-panel overflow-y-auto p-5 space-y-4 text-xs sm:text-sm leading-relaxed">
          {sacrificed ? (
            <p className="font-serif-paper text-base text-[#dfd8ca]">
              When the coastal surge breached the lower stone room, the keeper remained at the desk
              signalling lever until the final lamp housing failed. Vessels offshore followed the
              last shuttered flashes clear of the outer reefs.
            </p>
          ) : (
            <p className="font-serif-paper text-base text-[#dfd8ca]">
              The keeper left the signalling desk to seal the lower mechanism as water rose. The
              lantern housing was spared, though vessels still offshore navigated the final squall
              without station guidance.
            </p>
          )}

          {/* Genuine 40-day campaign record */}
          <div className="grid grid-cols-3 gap-2 border border-[#2d3338] bg-[#101316] p-3 font-mono-tabular text-xs">
            <div>
              <p className="text-[#889299]">Safe Passages</p>
              <p className="mt-0.5 text-base font-bold text-[#9cc2b3]">{safeCount}</p>
            </div>
            <div>
              <p className="text-[#889299]">Delayed</p>
              <p className="mt-0.5 text-base font-bold text-[#e2a44c]">{delayedCount}</p>
            </div>
            <div>
              <p className="text-[#889299]">Incidents</p>
              <p className="mt-0.5 text-base font-bold text-[#d47561]">{damagedOrAbandoned}</p>
            </div>
          </div>

          {/* Recurring vessels summary */}
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-[#8e9ba3]">
              Harbour Arrivals Confirmed
            </p>
            {Object.values(save.recurringHistories).map((v) => (
              <div
                key={v.shipId}
                className="flex items-center justify-between border-b border-[#23282d] py-1 text-xs"
              >
                <span className="text-[#e8c682]">{v.name}</span>
                <span className="text-[#9fa9b0]">
                  {v.encountersCount > 0
                    ? `Seen ${v.encountersCount}x · Last: ${v.lastOutcome}`
                    : 'Not encountered'}
                </span>
              </div>
            ))}
          </div>

          <p className="border-t border-[#2c3136] pt-3 font-serif-paper italic text-base text-[#e8c682]">
            {sacrificed && allDay40Safe
              ? '“The light is gone. But every ship made it home.”'
              : sacrificed
                ? '“The light held until the sea took the tower.”'
                : '“The mechanism survived the storm. The sea keeps its own ledger.”'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#2c3136] bg-[#101316] px-5 py-3">
          <button
            type="button"
            onClick={onReturnToTitle}
            className="inline-flex items-center gap-2 min-h-[44px] border border-[#4a555e] bg-[#1b2228] px-4 py-2 text-xs text-[#d7d0c3] hover:bg-[#252e36]"
          >
            <Home className="w-4 h-4" />
            <span>Return to Title</span>
          </button>
          <button
            type="button"
            onClick={onStartNewCampaign}
            className="inline-flex items-center gap-2 min-h-[44px] border border-[#b58d46] bg-[#362814] px-4 py-2 text-xs text-[#f2d699] hover:bg-[#49361c]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Start New 40-Day Watch</span>
          </button>
        </div>
      </div>
    </div>
  );
};

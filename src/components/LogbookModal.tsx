import React, { useState } from 'react';
import { BookText, CheckCircle2, X } from 'lucide-react';
import { LogbookEntry, WeatherState } from '../types/game';

interface LogbookModalProps {
  day: number;
  weather: WeatherState;
  entries: LogbookEntry[];
  allVesselsResolved: boolean;
  isQuietDay?: boolean;
  faxRead: boolean;
  largeText: boolean;
  onAddNote: (note: string) => void;
  onCloseShift: () => void;
  onCloseModal: () => void;
}

export const LogbookModal: React.FC<LogbookModalProps> = ({
  day,
  weather,
  entries,
  allVesselsResolved,
  isQuietDay,
  faxRead,
  largeText,
  onAddNote,
  onCloseShift,
  onCloseModal,
}) => {
  const [keeperNote, setKeeperNote] = useState('');
  const dayEntries = entries.filter((e) => e.day === day);
  const canCloseShift = faxRead && (allVesselsResolved || !!isQuietDay);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keeperNote.trim()) return;
    onAddNote(keeperNote.trim());
    setKeeperNote('');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col border-2 border-[#594b39] bg-[#211d17] text-[#ded6c6] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#40372a] bg-[#191611] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <BookText className="w-4 h-4 text-[#e2a44c]" />
            <span className="font-pixel text-xs sm:text-sm text-[#e8c682]">
              Station Logbook · Day {day} of 40
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseModal}
            aria-label="Close logbook"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#4f4334] bg-[#2a241c] text-[#ded6c6] hover:bg-[#383026]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="scroll-panel overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Weather Header */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border border-[#3d3427] bg-[#181510] px-3.5 py-2 text-xs text-[#bdb5a4]">
            <span>
              Weather: <strong className="text-[#e8c682]">{weather.condition}</strong>
            </span>
            <span>·</span>
            <span>Wind: {weather.wind}</span>
            <span>·</span>
            <span>Sea: {weather.sea}</span>
          </div>

          {/* Shift Entries */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#9c9281] mb-2">
              Shift Records — Day {day}
            </h3>
            {dayEntries.length === 0 ? (
              <p className="border border-dashed border-[#3d3427] p-3 text-xs text-[#9c9281]">
                No vessel outcomes or keeper entries recorded yet for Day {day}.
              </p>
            ) : (
              <div className="space-y-2">
                {dayEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="border border-[#383024] bg-[#181511] px-3 py-2 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#9c9281]">
                      <span className="font-semibold text-[#e8c682]">{entry.vesselName}</span>
                      <span className="font-mono-tabular uppercase">
                        {entry.outcome} · {entry.timestamp}
                      </span>
                    </div>
                    <p className={largeText ? 'text-sm text-[#e0d8c8]' : 'text-xs text-[#d1c9b8]'}>
                      {entry.summary}
                    </p>
                    {entry.transmittedText && (
                      <p className="font-mono-tabular text-[11px] text-[#a7b3a9]">
                        Transmitted: {entry.transmittedText}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Keeper Observation Note */}
          <form onSubmit={handleSaveNote} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={keeperNote}
              onChange={(e) => setKeeperNote(e.target.value)}
              maxLength={140}
              placeholder="Record keeper note or incident observation..."
              className="flex-1 min-h-[44px] border border-[#4a3e2e] bg-[#15120e] px-3 py-2 text-xs sm:text-sm text-[#ded6c6] placeholder-[#756c5e] focus:outline-none focus:border-[#c79546]"
            />
            <button
              type="submit"
              className="min-h-[44px] border border-[#5a4c39] bg-[#2c251c] px-4 py-2 text-xs font-medium text-[#e8c682] hover:bg-[#3b3226] whitespace-nowrap"
            >
              Record Entry
            </button>
          </form>
        </div>

        {/* Close Shift Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-[#40372a] bg-[#191611] px-4 py-3">
          <span className="text-[11px] text-[#9e9483]">
            {!faxRead
              ? 'Read today’s government fax before closing shift.'
              : canCloseShift
                ? 'All scheduled vessels accounted for. Ready to close shift.'
                : 'Vessels still active in channel — finish guiding traffic before closing.'}
          </span>

          <button
            type="button"
            disabled={!canCloseShift}
            onClick={onCloseShift}
            className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-xs font-medium border whitespace-nowrap transition-colors ${
              canCloseShift
                ? 'border-[#b58d46] bg-[#362814] text-[#f2d699] hover:bg-[#49361c]'
                : 'border-[#332d24] bg-[#1d1a15] text-[#6d665b] cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{day < 40 ? 'Close Report & Next Day' : 'Complete Final Log'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

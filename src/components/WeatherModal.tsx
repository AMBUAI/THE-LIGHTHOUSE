import React from 'react';
import { X, Compass } from 'lucide-react';
import { WeatherState } from '../types/game';

interface WeatherModalProps {
  day: number;
  weather: WeatherState;
  largeText: boolean;
  onClose: () => void;
}

export const WeatherModal: React.FC<WeatherModalProps> = ({
  day,
  weather,
  largeText,
  onClose,
}) => {
  const valSize = largeText ? 'text-base sm:text-lg' : 'text-sm sm:text-base';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="w-full max-w-md border-2 border-[#6e5939] bg-[#1a1814] text-[#d7d0c3] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#3a3327] bg-[#14120f] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#e2a44c]" />
            <span className="font-pixel text-xs text-[#e8c682]">
              Station Weather Instrument · Day {day}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close weather display"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#4a4132] bg-[#221e18] text-[#d7d0c3] hover:bg-[#2e2921]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-2 gap-3">
          <div className="border border-[#383126] bg-[#121514] p-3">
            <p className="text-[11px] uppercase tracking-wider text-[#8c8577]">Condition</p>
            <p className={`mt-1 font-pixel text-[#9cc2b3] ${valSize}`}>{weather.condition}</p>
          </div>
          <div className="border border-[#383126] bg-[#121514] p-3">
            <p className="text-[11px] uppercase tracking-wider text-[#8c8577]">Wind</p>
            <p className={`mt-1 font-mono-tabular text-[#d7d0c3] ${valSize}`}>{weather.wind}</p>
          </div>
          <div className="border border-[#383126] bg-[#121514] p-3">
            <p className="text-[11px] uppercase tracking-wider text-[#8c8577]">Visibility</p>
            <p className={`mt-1 font-mono-tabular text-[#d7d0c3] ${valSize}`}>
              {weather.visibility}
            </p>
          </div>
          <div className="border border-[#383126] bg-[#121514] p-3">
            <p className="text-[11px] uppercase tracking-wider text-[#8c8577]">Sea State</p>
            <p className={`mt-1 font-mono-tabular text-[#d7d0c3] ${valSize}`}>{weather.sea}</p>
          </div>
        </div>

        <div className="border-t border-[#3a3327] bg-[#14120f] px-4 py-2.5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] border border-[#4a4132] bg-[#221e18] px-5 py-2 text-xs text-[#d7d0c3] hover:bg-[#2e2921]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

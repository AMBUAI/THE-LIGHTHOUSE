import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Ship, X } from 'lucide-react';
import { MORSE_ALPHABET_LIST, MORSE_DIGITS_LIST } from '../data/morse';
import { SHIP_IDENTIFICATION_GUIDE } from '../data/ships';
import { getShipThumbnailCanvas } from '../game/shipSprites';
import { VesselCategory } from '../types/game';

interface InventoryModalProps {
  largeText: boolean;
  initialBook?: 'morse' | 'ships';
  onClose: () => void;
}

const ShipSpriteThumb: React.FC<{ category: VesselCategory }> = ({ category }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    getShipThumbnailCanvas(category)
      .then((extracted) => {
        if (!active || !extracted || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const maxW = 88;
        const maxH = 40;
        const scale = Math.min(maxW / extracted.width, maxH / extracted.height);
        const drawW = Math.max(1, Math.round(extracted.width * scale));
        const drawH = Math.max(1, Math.round(extracted.height * scale));
        canvas.width = maxW;
        canvas.height = maxH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, maxW, maxH);
        const dx = Math.round((maxW - drawW) / 2);
        const dy = Math.round((maxH - drawH) / 2);
        ctx.drawImage(extracted.canvas, dx, dy, drawW, drawH);
      })
      .catch(() => {
        // Ignore preview load failures silently
      });
    return () => {
      active = false;
    };
  }, [category]);

  return (
    <div
      className="w-24 h-12 shrink-0 border border-[#323d46] bg-gradient-to-b from-[#17314a] via-[#1c4666] to-[#0e263d] flex items-center justify-center p-1"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="w-[88px] h-[40px] object-contain" />
    </div>
  );
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  largeText,
  initialBook = 'morse',
  onClose,
}) => {
  const [activeBook, setActiveBook] = useState<'morse' | 'ships'>(initialBook);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col border-2 border-[#4f5961] bg-[#161b20] text-[#d7d0c3] shadow-2xl">
        {/* Book Switcher Header — Strictly 2 Reference Books */}
        <div className="flex items-center justify-between gap-2 border-b border-[#2e3840] bg-[#111519] px-3 sm:px-4 py-2">
          <div className="flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveBook('morse')}
              className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium min-h-[44px] whitespace-nowrap border transition-colors ${
                activeBook === 'morse'
                  ? 'border-[#c79546] bg-[#2e2416] text-[#f2d699]'
                  : 'border-[#333e47] bg-[#1a2127] text-[#9aa6ad] hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Morse Code Handbook</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveBook('ships')}
              className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium min-h-[44px] whitespace-nowrap border transition-colors ${
                activeBook === 'ships'
                  ? 'border-[#c79546] bg-[#2e2416] text-[#f2d699]'
                  : 'border-[#333e47] bg-[#1a2127] text-[#9aa6ad] hover:text-white'
              }`}
            >
              <Ship className="w-4 h-4 shrink-0" />
              <span>Ship Identification Guide</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close reference books"
            className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center border border-[#3e4a54] bg-[#20272e] text-[#c8d0d6] hover:bg-[#2c3640]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Book Content */}
        <div className="scroll-panel overflow-y-auto p-4 sm:p-5 space-y-4">
          {activeBook === 'morse' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#3a3022] bg-[#1e1a14] px-3.5 py-2.5">
                <div>
                  <p className="font-pixel text-xs text-[#e8c682]">Distress Call: SOS</p>
                  <p className="text-[11px] text-[#b4ab9d]">
                    Standard international maritime emergency signal
                  </p>
                </div>
                <span className="font-mono-tabular text-sm sm:text-base font-bold tracking-widest text-[#f6d58c]">
                  ... --- ...
                </span>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8e9ba3] mb-2">
                  International Morse Alphabet (A–Z)
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {MORSE_ALPHABET_LIST.map((item) => (
                    <div
                      key={item.char}
                      className="flex items-center justify-between border border-[#2c353d] bg-[#12171b] px-2.5 py-1.5"
                    >
                      <span className="font-pixel text-xs sm:text-sm text-[#e8c682]">
                        {item.char}
                      </span>
                      <span
                        className={`font-mono-tabular font-semibold tracking-wider text-[#d7d0c3] ${
                          largeText ? 'text-sm' : 'text-xs'
                        }`}
                      >
                        {item.code}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8e9ba3] mb-2">
                  Numerals (0–9)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {MORSE_DIGITS_LIST.map((item) => (
                    <div
                      key={item.char}
                      className="flex items-center justify-between border border-[#2c353d] bg-[#12171b] px-2.5 py-1.5"
                    >
                      <span className="font-pixel text-xs sm:text-sm text-[#e8c682]">
                        {item.char}
                      </span>
                      <span
                        className={`font-mono-tabular font-semibold tracking-wider text-[#d7d0c3] ${
                          largeText ? 'text-sm' : 'text-xs'
                        }`}
                      >
                        {item.code}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {SHIP_IDENTIFICATION_GUIDE.map((entry) => (
                <div
                  key={entry.category}
                  className="border border-[#2c353d] bg-[#12171b] p-3.5 space-y-2"
                >
                  <div className="flex items-start gap-3">
                    <ShipSpriteThumb category={entry.category} />
                    <div>
                      <h3 className="font-pixel text-xs sm:text-sm text-[#e8c682]">
                        {entry.title}
                      </h3>
                      <p
                        className={`mt-1 text-[#c2c8cc] ${
                          largeText ? 'text-sm' : 'text-xs'
                        }`}
                      >
                        {entry.profileNote}
                      </p>
                    </div>
                  </div>
                  <ul
                    className={`list-disc pl-5 space-y-0.5 text-[#a1acb3] ${
                      largeText ? 'text-xs sm:text-sm' : 'text-[11px] sm:text-xs'
                    }`}
                  >
                    {entry.features.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                  <p className="border-t border-[#242c33] pt-2 text-[11px] text-[#d6b376]">
                    {entry.guidanceNote}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

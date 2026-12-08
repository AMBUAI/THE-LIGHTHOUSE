import { VesselCategory } from '../types/game';

export interface ShipSliceSpec {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  displayHeight: number;
  mastOffsetX: number; // normalized offset from center (when facing right, -0.5..0.5 of width)
  mastOffsetY: number; // normalized offset from top (0..1 of height)
}

export const SHIP_SLICE_SPECS: Record<VesselCategory, ShipSliceSpec> = {
  fishing: {
    x0: 20,
    x1: 360,
    y0: 200,
    y1: 505,
    displayHeight: 24,
    mastOffsetX: 0.08,
    mastOffsetY: 0.08,
  },
  cargo: {
    x0: 365,
    x1: 900,
    y0: 200,
    y1: 505,
    displayHeight: 28,
    mastOffsetX: -0.34,
    mastOffsetY: 0.14,
  },
  naval: {
    x0: 905,
    x1: 1304,
    y0: 200,
    y1: 505,
    displayHeight: 24,
    mastOffsetX: -0.02,
    mastOffsetY: 0.1,
  },
  submarine: {
    x0: 1308,
    x1: 1770,
    y0: 200,
    y1: 505,
    displayHeight: 15,
    mastOffsetX: 0.03,
    mastOffsetY: 0.12,
  },
  rescue: {
    x0: 1775,
    x1: 2156,
    y0: 200,
    y1: 505,
    displayHeight: 25,
    mastOffsetX: 0.06,
    mastOffsetY: 0.1,
  },
};

export interface ExtractedShipSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

const isCheckerboardPixel = (r: number, g: number, b: number): boolean => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min >= 184 && max - min <= 14;
};

/**
 * Extracts a single vessel from the sprite sheet image, removes its baked
 * neutral-grey/white checkerboard via outer-edge BFS flood fill (preserving
 * interior bright cabin/radar highlights), softens 1px edge halos, and
 * trims tightly to non-transparent bounds.
 */
export function extractTrimmedShipCanvas(
  srcImg: HTMLImageElement | HTMLCanvasElement,
  category: VesselCategory,
  targetHeightPx?: number,
): ExtractedShipSprite | null {
  const spec = SHIP_SLICE_SPECS[category];
  const sliceW = spec.x1 - spec.x0;
  const sliceH = spec.y1 - spec.y0;
  if (sliceW <= 0 || sliceH <= 0) return null;

  const work = document.createElement('canvas');
  work.width = sliceW;
  work.height = sliceH;
  const wCtx = work.getContext('2d', { willReadFrequently: true });
  if (!wCtx) return null;

  wCtx.clearRect(0, 0, sliceW, sliceH);
  wCtx.drawImage(srcImg, spec.x0, spec.y0, sliceW, sliceH, 0, 0, sliceW, sliceH);

  const imgData = wCtx.getImageData(0, 0, sliceW, sliceH);
  const data = imgData.data;
  const total = sliceW * sliceH;
  const visited = new Uint8Array(total);
  const cleared = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    const p = idx * 4;
    if (data[p + 3] === 0 || isCheckerboardPixel(data[p], data[p + 1], data[p + 2])) {
      cleared[idx] = 1;
      data[p + 3] = 0;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < sliceW; x++) {
    tryEnqueue(x);
    tryEnqueue((sliceH - 1) * sliceW + x);
  }
  for (let y = 1; y < sliceH - 1; y++) {
    tryEnqueue(y * sliceW);
    tryEnqueue(y * sliceW + (sliceW - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % sliceW;
    const y = (idx - x) / sliceW;
    if (x > 0) tryEnqueue(idx - 1);
    if (x < sliceW - 1) tryEnqueue(idx + 1);
    if (y > 0) tryEnqueue(idx - sliceW);
    if (y < sliceH - 1) tryEnqueue(idx + sliceW);
  }

  // Soften 1px checkerboard halo adjacent to cleared perimeter while
  // keeping bounding trim accurate.
  let minX = sliceW;
  let minY = sliceH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < sliceH; y++) {
    for (let x = 0; x < sliceW; x++) {
      const idx = y * sliceW + x;
      if (cleared[idx]) continue;
      const p = idx * 4;
      if (data[p + 3] === 0) continue;

      if (x > 0 && x < sliceW - 1 && y > 0 && y < sliceH - 1) {
        if (
          cleared[idx - 1] ||
          cleared[idx + 1] ||
          cleared[idx - sliceW] ||
          cleared[idx + sliceW]
        ) {
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          if (minC >= 150 && maxC - minC <= 18) {
            data[p + 3] = Math.min(data[p + 3], 70);
          }
        }
      }

      if (data[p + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;

  wCtx.putImageData(imgData, 0, 0);

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;
  const outH = targetHeightPx ?? trimH;
  const outW = Math.max(1, Math.round((trimW / trimH) * outH));

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const oCtx = out.getContext('2d');
  if (!oCtx) return null;

  oCtx.imageSmoothingEnabled = true;
  oCtx.imageSmoothingQuality = 'high';
  oCtx.clearRect(0, 0, outW, outH);
  oCtx.drawImage(work, minX, minY, trimW, trimH, 0, 0, outW, outH);

  return { canvas: out, width: outW, height: outH };
}

let cachedSheetPromise: Promise<HTMLImageElement> | null = null;
const cachedThumbCanvases = new Map<VesselCategory, ExtractedShipSprite>();

export function loadShipsSpriteSheet(): Promise<HTMLImageElement> {
  if (!cachedSheetPromise) {
    cachedSheetPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (err) => {
        cachedSheetPromise = null;
        reject(err);
      };
      img.src = './assets/aistudio/image_3bb68fe8.png';
    });
  }
  return cachedSheetPromise;
}

export async function getShipThumbnailCanvas(
  category: VesselCategory,
): Promise<ExtractedShipSprite | null> {
  const existing = cachedThumbCanvases.get(category);
  if (existing) return existing;

  const sheet = await loadShipsSpriteSheet();
  const extracted = extractTrimmedShipCanvas(sheet, category, 64);
  if (extracted) {
    cachedThumbCanvases.set(category, extracted);
  }
  return extracted;
}

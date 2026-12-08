import Phaser from 'phaser';
import { soundEngine } from '../audio/SoundEngine';
import { MORSE_TIMING } from '../data/morse';
import { DayConfig, ShipRuntime, VesselCategory, WeatherState } from '../types/game';
import { ShipSimulation } from './ShipSimulation';
import { extractTrimmedShipCanvas, SHIP_SLICE_SPECS } from './shipSprites';

export const VIRTUAL_WIDTH = 640;
export const VIRTUAL_HEIGHT = 360;

const WINDOW_RECT = { x: 64, y: 24, w: 512, h: 132 };
const HORIZON_Y = 76;
const SEA_TOP = HORIZON_Y;
const SEA_BOTTOM = WINDOW_RECT.y + WINDOW_RECT.h;
const DESK_RECT = { x: 50, y: 102, w: 540, h: 270 };

export interface SceneBridge {
  onInteractDeskObject: (obj: 'fax' | 'chart' | 'weather' | 'logbook' | 'inventory') => void;
  onLeverSignal: (symbol: '.' | '-') => void;
  onLeverPressStateChange: (pressed: boolean) => void;
  onLeverHoldProgress: (ms: number, isDash: boolean) => void;
  onShipSelected: (ship: ShipRuntime) => void;
  onShipIncomingMorse: (ship: ShipRuntime, morsePattern: string) => void;
  onShipOutcome: (ship: ShipRuntime) => void;
  onTargetShipUpdate: (ship: ShipRuntime | null) => void;
  onAllVesselsResolved: () => void;
}

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
}

export class LighthouseScene extends Phaser.Scene {
  private bridge!: SceneBridge;
  private dayConfig!: DayConfig;
  private weather!: WeatherState;
  private sim!: ShipSimulation;

  private oceanGfx!: Phaser.GameObjects.Graphics;
  private beamGfx!: Phaser.GameObjects.Graphics;
  private shipsGfx!: Phaser.GameObjects.Graphics;
  private weatherGfx!: Phaser.GameObjects.Graphics;
  private cabinGfx!: Phaser.GameObjects.Graphics;
  private propsDynGfx!: Phaser.GameObjects.Graphics;
  private leverGfx!: Phaser.GameObjects.Graphics;
  private floodGfx!: Phaser.GameObjects.Graphics;
  private leverArmSprite?: Phaser.GameObjects.Image;
  private shipSprites = new Map<string, Phaser.GameObjects.Image>();
  private shipTextureSizes = new Map<VesselCategory, { w: number; h: number }>();
  private hazardLabelsGroup: Phaser.GameObjects.Text[] = [];
  private shipLabelText!: Phaser.GameObjects.Text;

  private faxPaperOut = 0;
  private faxUnread = true;
  private allVesselsResolvedFlag = false;
  private hoveredObject:
    | 'none'
    | 'fax'
    | 'chart'
    | 'board'
    | 'weather'
    | 'logbook'
    | 'globe'
    | 'lever' = 'none';

  private leverPressed = false;
  private leverPressStartMs = 0;
  private leverFlickHoldUntil = 0;
  private leverAngle = 0;
  private activePointerId: number | null = null;
  private keyboardHeld = false;

  private beamAngle = 0;
  private floodLevel = 0;
  private beaconFailed = false;
  private reducedMotion = false;
  private isPaused = false;
  private waveTime = 0;

  private rainPool: RainDrop[] = [];
  private fogOffset = 0;

  constructor() {
    super({ key: 'LighthouseScene' });
  }

  public configure(bridge: SceneBridge, dayConfig: DayConfig, reducedMotion: boolean): void {
    this.bridge = bridge;
    this.dayConfig = dayConfig;
    this.weather = { ...dayConfig.weather };
    this.reducedMotion = reducedMotion;
  }

  public preload(): void {
    if (!this.textures.exists('desk_raw')) {
      this.load.image('desk_raw', './assets/aistudio/image_9ee7510c.png');
    }
    if (!this.textures.exists('ships_raw')) {
      this.load.image('ships_raw', './assets/aistudio/image_3bb68fe8.png');
    }
  }

  public create(): void {
    this.rainPool = Array.from({ length: 88 }, () => ({
      x: WINDOW_RECT.x + Math.random() * WINDOW_RECT.w,
      y: WINDOW_RECT.y + Math.random() * WINDOW_RECT.h,
      speed: 140 + Math.random() * 100,
      len: 5 + Math.random() * 6,
    }));

    this.buildDeskCutoutTexture();
    this.buildShipTextures();

    this.oceanGfx = this.add.graphics().setDepth(1);
    this.beamGfx = this.add.graphics().setDepth(2);
    this.shipsGfx = this.add.graphics().setDepth(3);
    this.weatherGfx = this.add.graphics().setDepth(4);
    this.cabinGfx = this.add.graphics().setDepth(5);
    if (this.textures.exists('desk_cutout')) {
      this.add
        .image(DESK_RECT.x, DESK_RECT.y, 'desk_cutout')
        .setOrigin(0, 0)
        .setDisplaySize(DESK_RECT.w, DESK_RECT.h)
        .setDepth(10);
    }
    if (this.textures.exists('lever_arm')) {
      this.leverArmSprite = this.add
        .image(527, 227, 'lever_arm')
        .setOrigin(60 / 74, 96 / 100)
        .setDisplaySize(37, 50)
        .setDepth(11);
    }
    this.propsDynGfx = this.add.graphics().setDepth(12);
    this.leverGfx = this.add.graphics().setDepth(13);
    this.floodGfx = this.add.graphics().setDepth(20);

    this.drawStaticCabin();

    this.shipLabelText = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#f2d699',
        backgroundColor: '#0e1317e0',
        padding: { x: 3, y: 1 },
      })
      .setResolution(2)
      .setDepth(6)
      .setVisible(false);

    this.setupInteractiveZones();
    this.initDaySimulation(this.dayConfig);

    // Safe global release listeners
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.activePointerId !== null && pointer.id === this.activePointerId) {
        this.releaseLever();
      }
    });
    this.input.on('pointercancel', (pointer: Phaser.Input.Pointer) => {
      if (this.activePointerId !== null && pointer.id === this.activePointerId) {
        this.cancelLeverWithoutSignal();
      }
    });
    this.game.events.on(Phaser.Core.Events.BLUR, () => {
      if (this.leverPressed) {
        this.cancelLeverWithoutSignal();
      }
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.clearShipSprites();
    });
  }

  public initDaySimulation(dayConfig: DayConfig): void {
    if (this.sim) {
      this.sim.destroy();
    }
    this.clearShipSprites();
    this.dayConfig = dayConfig;
    this.weather = { ...dayConfig.weather };
    this.floodLevel = 0;
    this.beaconFailed = false;
    this.faxUnread = true;
    this.allVesselsResolvedFlag = false;
    this.faxPaperOut = 0;

    this.tweens.add({
      targets: this,
      faxPaperOut: 1,
      duration: 950,
      ease: 'Stepped',
    });

    this.rebuildHazardLabels();

    this.sim = new ShipSimulation(dayConfig, {
      onShipIncomingMorse: (ship, morsePattern) => {
        this.bridge.onShipIncomingMorse(ship, morsePattern);
      },
      onShipSignalBlink: (_shipId, isDash, active) => {
        if (active) {
          soundEngine.playShipSignalBeep(isDash);
        }
      },
      onShipOutcome: (ship) => {
        this.bridge.onShipOutcome(ship);
      },
      onTargetShipUpdate: (ship) => {
        this.bridge.onTargetShipUpdate(ship);
      },
      onShiftAllVesselsResolved: () => {
        this.allVesselsResolvedFlag = true;
        this.bridge.onAllVesselsResolved();
      },
    });
  }

  private rebuildHazardLabels(): void {
    this.hazardLabelsGroup.forEach((t) => t.destroy());
    this.hazardLabelsGroup = [];

    for (const hz of this.dayConfig.hazards) {
      const hx = Math.round(WINDOW_RECT.x + hz.x * WINDOW_RECT.w);
      const hy = Math.round(SEA_TOP + hz.y * (SEA_BOTTOM - SEA_TOP));
      const shortTag =
        hz.kind === 'reef' ? 'REEF' : hz.kind === 'rocks' ? 'ROCKS' : 'SHOAL';

      const txt = this.add
        .text(hx, hy + 7, shortTag, {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: '#d8c29e',
          backgroundColor: '#10181de0',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5, 0)
        .setResolution(2)
        .setDepth(6)
        .setAlpha(0.9);
      this.hazardLabelsGroup.push(txt);
    }
  }

  public setWeather(next: WeatherState): void {
    this.weather = { ...next };
    soundEngine.setWeatherAmbience(this.weather);
  }

  public setFloodLevel(level: number): void {
    this.floodLevel = Phaser.Math.Clamp(level, 0, 1);
  }

  public setBeaconFailed(failed: boolean): void {
    this.beaconFailed = failed;
  }

  public setFaxRead(): void {
    this.faxUnread = false;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused && this.leverPressed) {
      this.cancelLeverWithoutSignal();
    }
  }

  public setReducedMotion(val: boolean): void {
    this.reducedMotion = val;
  }

  public getSimulation(): ShipSimulation {
    return this.sim;
  }

  public triggerKeyboardLever(pressed: boolean): void {
    if (this.isPaused || this.beaconFailed) return;
    if (pressed && !this.keyboardHeld && !this.leverPressed) {
      this.keyboardHeld = true;
      this.startLeverPress(null);
    } else if (!pressed && this.keyboardHeld) {
      this.keyboardHeld = false;
      this.releaseLever();
    }
  }

  private startLeverPress(pointerId: number | null): void {
    this.activePointerId = pointerId;
    this.leverPressed = true;
    this.leverPressStartMs = performance.now();
    this.leverFlickHoldUntil = this.leverPressStartMs + 135;
    this.bridge.onLeverPressStateChange(true);
    this.bridge.onLeverHoldProgress(0, false);
    soundEngine.playLeverClick(true);
    soundEngine.startLeverTone();
  }

  private releaseLever(): void {
    if (!this.leverPressed) return;
    const now = performance.now();
    const heldMs = now - this.leverPressStartMs;
    this.leverPressed = false;
    this.activePointerId = null;
    this.keyboardHeld = false;
    this.bridge.onLeverPressStateChange(false);
    this.bridge.onLeverHoldProgress(0, false);
    soundEngine.stopLeverTone();
    soundEngine.playLeverClick(false);

    if (heldMs < MORSE_TIMING.DEAD_ZONE_MS) {
      return;
    }
    this.leverFlickHoldUntil = Math.max(this.leverFlickHoldUntil, now + 95);
    const symbol: '.' | '-' = heldMs <= MORSE_TIMING.DOT_MAX_MS ? '.' : '-';
    this.bridge.onLeverSignal(symbol);
  }

  private cancelLeverWithoutSignal(): void {
    this.leverPressed = false;
    this.activePointerId = null;
    this.keyboardHeld = false;
    this.bridge.onLeverPressStateChange(false);
    this.bridge.onLeverHoldProgress(0, false);
    soundEngine.stopLeverTone();
  }

  private buildDeskCutoutTexture(): void {
    if (this.textures.exists('desk_cutout') || !this.textures.exists('desk_raw')) return;
    const srcImg = this.textures.get('desk_raw').getSourceImage() as HTMLImageElement;
    if (!srcImg || !srcImg.width) return;

    const w = 1080;
    const h = 540;
    const ct = this.textures.createCanvas('desk_cutout', w, h);
    if (!ct) return;

    const ctx = ct.getContext();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(srcImg, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const total = w * h;
    const visited = new Uint8Array(total);
    const cleared = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isBackdrop = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      return r <= 28 && g <= 32 && b <= 36 && max - min <= 14;
    };

    const enqueue = (idx: number) => {
      if (visited[idx]) return;
      visited[idx] = 1;
      if (isBackdrop(idx)) {
        cleared[idx] = 1;
        data[idx * 4 + 3] = 0;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      enqueue(x);
      enqueue((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      enqueue(y * w);
      enqueue(y * w + (w - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) enqueue(idx - 1);
      if (x < w - 1) enqueue(idx + 1);
      if (y > 0) enqueue(idx - w);
      if (y < h - 1) enqueue(idx + w);
    }

    // Soften 1px dark rim around cut silhouette
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (cleared[idx]) continue;
        if (
          cleared[idx - 1] ||
          cleared[idx + 1] ||
          cleared[idx - w] ||
          cleared[idx + w]
        ) {
          const p = idx * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          if (r <= 40 && g <= 44 && b <= 48 && Math.max(r, g, b) - Math.min(r, g, b) <= 14) {
            data[p + 3] = Math.min(data[p + 3], 105);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Extract lever arm + T-handle into a separate rotatable canvas texture,
    // and cleanly restore the desk wood behind the lower shaft in desk_cutout.
    if (!this.textures.exists('lever_arm')) {
      const lx0 = 894;
      const ly0 = 154;
      const lw = 74;
      const lh = 100;
      const armCt = this.textures.createCanvas('lever_arm', lw, lh);
      if (armCt) {
        const armCtx = armCt.getContext();
        const armImg = armCtx.createImageData(lw, lh);
        const ad = armImg.data;

        for (let ly = 0; ly < lh; ly++) {
          const gy = ly0 + ly;
          for (let lx = 0; lx < lw; lx++) {
            const gx = lx0 + lx;
            const srcIdx = (gy * w + gx) * 4;
            const a = data[srcIdx + 3];
            if (a === 0) continue;

            const r = data[srcIdx];
            const g = data[srcIdx + 1];
            const b = data[srcIdx + 2];

            // Above desk horizon (gy < 222) everything here is lever/handle.
            // Over wood overlap (gy >= 222), keep bright brass & dark 1px rim on shaft strip.
            const inWoodBand = gy >= 222;
            const inShaftStrip = gx >= 926 && gx <= 964;
            const isBrassOrRim =
              g > 55 || r > 94 || (r < 42 && g < 32 && gx >= 930 && gx <= 962);

            if (!inWoodBand || (inShaftStrip && isBrassOrRim)) {
              const dstIdx = (ly * lw + lx) * 4;
              ad[dstIdx] = r;
              ad[dstIdx + 1] = g;
              ad[dstIdx + 2] = b;
              ad[dstIdx + 3] = a;

              if (!inWoodBand) {
                data[srcIdx + 3] = 0;
              } else {
                const sampleIdx = (gy * w + (gx - 38)) * 4;
                data[srcIdx] = data[sampleIdx];
                data[srcIdx + 1] = data[sampleIdx + 1];
                data[srcIdx + 2] = data[sampleIdx + 2];
                data[srcIdx + 3] = data[sampleIdx + 3];
              }
            }
          }
        }

        armCtx.putImageData(armImg, 0, 0);
        armCt.refresh();
        armCt.setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
    }

    ctx.putImageData(imgData, 0, 0);
    ct.refresh();
    ct.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }

  private clearShipSprites(): void {
    for (const sprite of this.shipSprites.values()) {
      sprite.destroy();
    }
    this.shipSprites.clear();
  }

  private buildShipTextures(): void {
    if (!this.textures.exists('ships_raw')) return;
    const srcImg = this.textures.get('ships_raw').getSourceImage() as HTMLImageElement;
    if (!srcImg || !srcImg.width) return;

    const categories: VesselCategory[] = ['fishing', 'cargo', 'naval', 'submarine', 'rescue'];
    for (const cat of categories) {
      const spec = SHIP_SLICE_SPECS[cat];
      const texKey = `ship_${cat}`;
      const extracted = extractTrimmedShipCanvas(srcImg, cat, spec.displayHeight * 2);
      if (!extracted) continue;

      const displayH = spec.displayHeight;
      const displayW = Math.max(12, Math.round((extracted.width / extracted.height) * displayH));
      this.shipTextureSizes.set(cat, { w: displayW, h: displayH });

      if (!this.textures.exists(texKey)) {
        const ct = this.textures.createCanvas(texKey, extracted.width, extracted.height);
        if (ct) {
          const ctx = ct.getContext();
          ctx.clearRect(0, 0, extracted.width, extracted.height);
          ctx.drawImage(extracted.canvas, 0, 0);
          ct.refresh();
          ct.setFilter(Phaser.Textures.FilterMode.LINEAR);
        }
      }
    }
  }

  private setupInteractiveZones(): void {
    // 1. Ocean window click to select ship
    const windowZone = this.add
      .zone(
        WINDOW_RECT.x + WINDOW_RECT.w / 2,
        SEA_TOP + (SEA_BOTTOM - SEA_TOP) / 2,
        WINDOW_RECT.w,
        SEA_BOTTOM - SEA_TOP,
      )
      .setInteractive({ useHandCursor: true });

    windowZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isPaused) return;
      const normX = (pointer.x - WINDOW_RECT.x) / WINDOW_RECT.w;
      const normY = (pointer.y - SEA_TOP) / (SEA_BOTTOM - SEA_TOP);
      const picked = this.sim.selectShipAt(normX, normY);
      if (picked) {
        this.bridge.onShipSelected(picked);
      }
    });

    const addDeskZone = (
      x: number,
      y: number,
      w: number,
      h: number,
      hoverKey: 'fax' | 'chart' | 'board' | 'weather' | 'logbook' | 'globe',
      actionKey: 'fax' | 'chart' | 'weather' | 'logbook' | 'inventory',
    ) => {
      const z = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => {
        this.hoveredObject = hoverKey;
      });
      z.on('pointerout', () => {
        if (this.hoveredObject === hoverKey) this.hoveredObject = 'none';
      });
      z.on('pointerdown', () => {
        if (this.isPaused) return;
        if (actionKey === 'fax') this.faxUnread = false;
        this.bridge.onInteractDeskObject(actionKey);
      });
    };

    addDeskZone(192, 183, 96, 68, 'fax', 'fax');
    addDeskZone(286, 183, 56, 54, 'weather', 'weather');
    addDeskZone(357, 180, 76, 62, 'board', 'chart');
    addDeskZone(434, 173, 66, 72, 'globe', 'inventory');
    addDeskZone(249, 260, 196, 60, 'chart', 'chart');
    addDeskZone(424, 266, 140, 50, 'logbook', 'logbook');

    // Physical Signalling Lever
    const leverZone = this.add.zone(526, 218, 96, 94).setInteractive({ useHandCursor: true });
    leverZone.on('pointerover', () => {
      this.hoveredObject = 'lever';
    });
    leverZone.on('pointerout', () => {
      if (this.hoveredObject === 'lever') this.hoveredObject = 'none';
    });
    leverZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isPaused || this.beaconFailed || this.leverPressed) return;
      this.startLeverPress(pointer.id);
    });
    leverZone.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.leverPressed || pointer.id !== this.activePointerId) return;
      const dragDelta = Math.max(0, Math.min(1, (pointer.y - 188) / 52));
      this.leverAngle = Math.max(0.75, dragDelta);
    });
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.1);
    this.waveTime += dt;

    if (!this.isPaused) {
      this.sim.update(dt, false);
    }

    if (this.leverPressed) {
      const heldMs = performance.now() - this.leverPressStartMs;
      this.bridge.onLeverHoldProgress(heldMs, heldMs > MORSE_TIMING.DOT_MAX_MS);
    }

    const targetAngle =
      this.leverPressed || performance.now() < this.leverFlickHoldUntil ? 1 : 0;
    this.leverAngle += (targetAngle - this.leverAngle) * Math.min(1, dt * 28);
    if (this.leverArmSprite) {
      this.leverArmSprite.setRotation(this.leverAngle * 0.54);
    }

    if (!this.beaconFailed) {
      this.beamAngle = (this.beamAngle + dt * (this.reducedMotion ? 0.12 : 0.34)) % (Math.PI * 2);
    }

    this.drawOceanAndSky();
    this.drawBeamAndShutter();
    this.drawHazardsAndShips();
    this.drawWeatherOverlay(dt);
    this.drawDynamicDeskProps();
    this.drawLever();
    this.drawFloodwater();
  }

  private drawOceanAndSky(): void {
    const g = this.oceanGfx;
    g.clear();

    const { x, y, w } = WINDOW_RECT;
    const isNight = !!this.weather.isNight;
    const isStorm = this.weather.condition === 'STORM';
    const isClear = this.weather.condition === 'CLEAR' && !isNight;

    // 1. Multi-band atmospheric sky gradient blending toward sea horizon
    const skyBands = isNight
      ? [0x08101a, 0x0b1623, 0x0f1c2c, 0x132336, 0x182b40, 0x1d344c, 0x223d58]
      : isStorm
        ? [0x0d1722, 0x121f2d, 0x172738, 0x1c3043, 0x22394e, 0x284259, 0x2f4d66]
        : isClear
          ? [0x17314a, 0x1d3c59, 0x244868, 0x2c5678, 0x356488, 0x407498, 0x4c84a8]
          : [0x142533, 0x192e3f, 0x1f384c, 0x264258, 0x2d4d65, 0x355872, 0x3d647f];

    const skyH = HORIZON_Y - y;
    const skyStep = skyH / skyBands.length;
    for (let i = 0; i < skyBands.length; i++) {
      const by = Math.floor(y + i * skyStep);
      const bh = Math.ceil(skyStep) + 1;
      g.fillStyle(skyBands[i], 1);
      g.fillRect(x, by, w, bh);
      // Painterly pixel dither along sky band edge
      if (i < skyBands.length - 1) {
        g.fillStyle(skyBands[i + 1], 0.45);
        for (let dx = (i % 2) * 2; dx < w; dx += 4) {
          g.fillRect(x + dx, by + bh - 2, 2, 1);
        }
      }
    }

    // Moon & stars on night shifts
    if (isNight) {
      g.fillStyle(0xdbe8f2, 0.78);
      g.fillCircle(x + w - 76, y + 18, 6);
      g.fillStyle(skyBands[2], 1);
      g.fillCircle(x + w - 73, y + 16, 5);
      g.fillStyle(0xb7d1e6, 0.55);
      g.fillRect(x + 80, y + 12, 1, 1);
      g.fillRect(x + 175, y + 24, 1, 1);
      g.fillRect(x + 265, y + 10, 1, 1);
      g.fillRect(x + 370, y + 20, 1, 1);
      g.fillRect(x + 472, y + 14, 1, 1);
    }

    // Layered drifting clouds
    const cloudShift = this.reducedMotion ? 0 : Math.floor((this.waveTime * 2.2) % (w + 140));
    for (let i = -1; i <= 5; i++) {
      const cx = x + ((i * 112 + cloudShift) % (w + 120)) - 70;
      const cy = y + 16 + (i % 2) * 8;
      const cw = 72;
      const clampedX = Math.max(x, cx);
      const clampedW = Math.min(x + w, cx + cw) - clampedX;
      if (clampedW > 0) {
        g.fillStyle(isNight ? 0x0c1622 : 0x20374a, 0.65);
        g.fillRect(clampedX, cy, clampedW, 7);
        g.fillStyle(isNight ? 0x152436 : 0x2d4c63, 0.5);
        g.fillRect(clampedX + 4, cy - 3, Math.max(0, clampedW - 12), 4);
      }
    }

    // Distant rocky coastal headlands
    g.fillStyle(isNight ? 0x0d1720 : 0x15222b, 0.96);
    g.fillRect(x, HORIZON_Y - 7, 52, 7);
    g.fillRect(x, HORIZON_Y - 12, 26, 5);
    g.fillRect(x + w - 58, HORIZON_Y - 6, 58, 6);
    g.fillRect(x + w - 28, HORIZON_Y - 11, 28, 5);
    g.fillStyle(isNight ? 0x182b3b : 0x243b4a, 0.7);
    g.fillRect(x + 2, HORIZON_Y - 11, 16, 2);
    g.fillRect(x + w - 24, HORIZON_Y - 10, 18, 2);

    // Horizon atmospheric mist ribbon
    g.fillStyle(isNight ? 0x2e5370 : isStorm ? 0x3b6582 : 0x6ea8c9, 0.55);
    g.fillRect(x, HORIZON_Y - 1, w, 2);

    // 2. Painterly Multi-Shade Blue Ocean Strata (14 blended bands with pixel dither)
    const seaH = SEA_BOTTOM - SEA_TOP + 2;
    const seaStrata = isNight
      ? [
          0x1e4766, 0x1b415e, 0x183b57, 0x163650, 0x143149, 0x122c42, 0x10273b,
          0x0e2234, 0x0c1e2e, 0x0b1a28, 0x091623, 0x08131e, 0x071019, 0x060d15,
        ]
      : isStorm
        ? [
            0x275775, 0x23506d, 0x204a65, 0x1d435d, 0x1a3d55, 0x17374e, 0x143147,
            0x122b40, 0x102639, 0x0e2132, 0x0c1c2c, 0x0a1826, 0x091420, 0x08111b,
          ]
        : [
            0x3b80a6, 0x34759b, 0x2e6b91, 0x286287, 0x23597d, 0x1f5073, 0x1b4869,
            0x174060, 0x143856, 0x11314d, 0x0e2a44, 0x0c243b, 0x0a1e33, 0x08192b,
          ];

    const stratumH = seaH / seaStrata.length;
    for (let i = 0; i < seaStrata.length; i++) {
      const sy = Math.floor(SEA_TOP + i * stratumH);
      const sh = Math.ceil(stratumH) + 1;
      g.fillStyle(seaStrata[i], 1);
      g.fillRect(x, sy, w, sh);
      // Staggered painterly dither along the blend boundary
      if (i < seaStrata.length - 1) {
        g.fillStyle(seaStrata[i + 1], 0.52);
        const phase = i % 2;
        for (let dx = phase * 2; dx < w; dx += 4) {
          g.fillRect(x + dx, sy + sh - 2, 2, 1);
        }
        g.fillStyle(seaStrata[i + 1], 0.3);
        for (let dx = (1 - phase) * 2; dx < w; dx += 4) {
          g.fillRect(x + dx, sy + sh - 3, 2, 1);
        }
      }
    }

    // 3. Animated Shoreline Tidal Surge & Horizon Shallows
    const tideNorm = this.reducedMotion ? 0 : Math.sin(this.waveTime * 0.55);
    const tideReach = Math.round((tideNorm + 1) * 4);
    const surfAlpha = 0.34 + (tideNorm + 1) * 0.16;
    const foamColor = isNight ? 0x5c8fb0 : 0xa5d8eb;
    const shallowColor = isNight ? 0x25597a : 0x4d99bd;

    // Left headland tidal wash
    g.fillStyle(shallowColor, surfAlpha * 0.65);
    g.fillRect(x, HORIZON_Y, 54 + tideReach, 3);
    g.fillStyle(foamColor, surfAlpha);
    g.fillRect(x, HORIZON_Y, 50 + tideReach, 1);
    g.fillRect(x + 4, HORIZON_Y + 2, 34 + Math.floor(tideReach * 0.6), 1);

    // Right headland tidal wash
    g.fillStyle(shallowColor, surfAlpha * 0.65);
    g.fillRect(x + w - (60 + tideReach), HORIZON_Y, 60 + tideReach, 3);
    g.fillStyle(foamColor, surfAlpha);
    g.fillRect(x + w - (56 + tideReach), HORIZON_Y, 56 + tideReach, 1);
    g.fillRect(
      x + w - (40 + Math.floor(tideReach * 0.6)),
      HORIZON_Y + 2,
      36 + Math.floor(tideReach * 0.6),
      1,
    );

    // 4. Rolling Multi-Layer Ocean Waves, Swell Shadows & Breaking Whitecaps
    const rough = this.weather.roughness;
    const waveSpeed = 1.15 + rough * 1.45;
    const troughCol = isNight ? 0x06101c : 0x071829;
    const swellColFar = isNight ? 0x214e6e : 0x33779e;
    const swellColMid = isNight ? 0x295e82 : 0x428eb5;
    const swellColNear = isNight ? 0x316c94 : 0x52a3c9;
    const crestCol = isNight ? 0x629bbf : 0x8ad0e8;
    const whitecapCol = isNight ? 0xa3cfe3 : 0xdff5fc;

    const waveLayers = [
      { frac: 0.11, amp: 0.9 + rough * 1.2, k1: 0.058, k2: 0.11, dir: 1, body: swellColFar, thickness: 2 },
      { frac: 0.27, amp: 1.2 + rough * 1.6, k1: 0.046, k2: 0.088, dir: -1, body: swellColFar, thickness: 2 },
      { frac: 0.46, amp: 1.6 + rough * 2.1, k1: 0.038, k2: 0.072, dir: 1, body: swellColMid, thickness: 3 },
      { frac: 0.67, amp: 2.0 + rough * 2.7, k1: 0.031, k2: 0.06, dir: -1, body: swellColMid, thickness: 3 },
      { frac: 0.87, amp: 2.4 + rough * 3.1, k1: 0.025, k2: 0.049, dir: 1, body: swellColNear, thickness: 4 },
    ];

    const colStep = 4;
    for (let li = 0; li < waveLayers.length; li++) {
      const layer = waveLayers[li];
      const baseY = SEA_TOP + Math.round(seaH * layer.frac);
      const t = this.reducedMotion ? li * 1.4 : this.waveTime * waveSpeed * layer.dir + li * 1.7;

      for (let wx = x; wx < x + w; wx += colStep) {
        const segW = Math.min(colStep, x + w - wx);
        const h1 = Math.sin(wx * layer.k1 + t);
        const h2 = Math.cos(wx * layer.k2 - t * 0.72) * 0.5;
        const swell = (h1 + h2) / 1.5;
        const wy = Math.round(baseY + swell * layer.amp);

        // Dark blue underside trough
        g.fillStyle(troughCol, 0.56);
        g.fillRect(wx, wy + layer.thickness - 1, segW, 2);

        // Blended mid-tone blue wave swell body
        g.fillStyle(layer.body, 0.66);
        g.fillRect(wx, wy, segW, layer.thickness);

        // Luminous cerulean crest along rising wave peaks
        if (swell > 0.18) {
          g.fillStyle(crestCol, 0.42 + swell * 0.35);
          g.fillRect(wx, wy, segW, 1);
        }

        // Crisp seafoam whitecaps on tallest crests (stronger in rough seas)
        const foamThresh = 0.78 - rough * 0.34;
        if (swell > foamThresh) {
          g.fillStyle(whitecapCol, 0.55 + rough * 0.3);
          g.fillRect(wx, wy - 1, Math.max(2, segW - 1), 1);
        }
      }
    }

    // 5. Foreground Breathing Tidal Swell Wash along bottom window sill
    const fgTideY = SEA_BOTTOM - 4 - Math.round((tideNorm + 1) * 1.6);
    const tideSlide = this.reducedMotion ? 0 : Math.floor((this.waveTime * 9) % 28);
    g.fillStyle(swellColNear, 0.35 + (tideNorm + 1) * 0.12);
    g.fillRect(x, fgTideY, w, SEA_BOTTOM - fgTideY + 1);
    g.fillStyle(crestCol, 0.38);
    for (let sx = x - 28 + tideSlide; sx < x + w; sx += 28) {
      const drawX = Math.max(x, sx);
      const drawW = Math.min(x + w, sx + 14) - drawX;
      if (drawW > 0) {
        g.fillRect(drawX, fgTideY, drawW, 1);
      }
    }

    // 6. Subtle water glints (moonlight shimmer at night / crisp ocean sparkles by day)
    const glintCount = isNight ? 18 : 14;
    for (let gi = 0; gi < glintCount; gi++) {
      const seed = (gi * 97 + 31) % 500;
      const gx = isNight
        ? x + w - 96 + Math.round(Math.sin(gi * 2.1 + this.waveTime * 0.9) * 28)
        : x + 16 + ((seed * 3) % (w - 32));
      const gy = SEA_TOP + 6 + ((gi * 13 + 5) % (seaH - 12));
      const pulse = this.reducedMotion ? 0.5 : Math.sin(this.waveTime * 2.4 + gi * 1.9);
      if (pulse > 0.25 && gx >= x && gx < x + w - 4) {
        g.fillStyle(isNight ? 0xe6e1c5 : 0xbce8f7, 0.35 + pulse * 0.35);
        g.fillRect(gx, gy, 3 + (gi % 3), 1);
      }
    }
  }

  private drawBeamAndShutter(): void {
    const g = this.beamGfx;
    g.clear();
    if (this.beaconFailed) return;

    const originX = WINDOW_RECT.x + WINDOW_RECT.w / 2;
    const originY = 20;

    if (this.leverPressed) {
      // Mechanical shutter snapped shut + bright amber signal flash at housing
      g.fillStyle(0xe2a44c, 0.16);
      g.fillRect(WINDOW_RECT.x, WINDOW_RECT.y, WINDOW_RECT.w, 4);
      g.fillStyle(0xfbe294, 0.92);
      g.fillRect(originX - 9, 13, 18, 4);
      return;
    }

    // Active Fresnel lamp core glow at housing
    g.fillStyle(0xf6d58c, 0.78);
    g.fillRect(originX - 5, 13, 10, 4);

    const sweep = Math.sin(this.beamAngle);
    const targetX = originX + sweep * 238;
    const targetY = SEA_TOP + 22 + Math.abs(Math.cos(this.beamAngle)) * 34;

    g.fillStyle(0xe8b968, 0.13);
    g.beginPath();
    g.moveTo(originX - 4, originY);
    g.lineTo(targetX - 42, targetY);
    g.lineTo(targetX + 42, targetY);
    g.lineTo(originX + 4, originY);
    g.closePath();
    g.fillPath();

    g.fillStyle(0xf6d58c, 0.12);
    g.beginPath();
    g.moveTo(originX - 2, originY);
    g.lineTo(targetX - 15, targetY);
    g.lineTo(targetX + 15, targetY);
    g.lineTo(originX + 2, originY);
    g.closePath();
    g.fillPath();

    // Subtle shimmer on water where beam hits
    g.fillStyle(0xf6d58c, 0.15);
    g.fillRect(Math.round(targetX - 20), Math.round(targetY - 2), 40, 2);
  }

  private drawHazardsAndShips(): void {
    const g = this.shipsGfx;
    g.clear();

    const vis = this.weather.visibilityFactor;

    // 1. Hazards with rocky shading, animated foam, and blinking red/amber channel buoy
    for (let idx = 0; idx < this.dayConfig.hazards.length; idx++) {
      const hz = this.dayConfig.hazards[idx];
      const hx = Math.round(WINDOW_RECT.x + hz.x * WINDOW_RECT.w);
      const hy = Math.round(SEA_TOP + hz.y * (SEA_BOTTOM - SEA_TOP));
      const alpha = Math.max(0.4, vis);

      const foamExpand = this.reducedMotion ? 0 : Math.round(Math.sin(this.waveTime * 2.5 + idx) * 2);
      g.fillStyle(0x9bd3e6, 0.48 * alpha);
      g.fillRect(hx - 14 - foamExpand, hy + 2, 28 + foamExpand * 2, 2);

      // Multi-tone rock silhouette
      g.fillStyle(0x1f1e1b, alpha);
      g.fillRect(hx - 11, hy - 3, 22, 5);
      g.fillRect(hx - 8, hy - 7, 9, 4);
      g.fillRect(hx + 2, hy - 6, 7, 3);
      g.fillStyle(0x453f36, alpha);
      g.fillRect(hx - 7, hy - 6, 4, 2);
      g.fillRect(hx + 3, hy - 5, 3, 2);

      // Channel warning buoy marker
      const blink = Math.sin(this.waveTime * 3.5 + idx) > 0;
      g.fillStyle(blink ? 0xd95f43 : 0x5c2f23, alpha);
      g.fillRect(hx - 1, hy - 10, 3, 3);

      if (this.hazardLabelsGroup[idx]) {
        this.hazardLabelsGroup[idx].setAlpha(alpha * 0.9);
      }
    }

    // 2. Active Vessels (rendered with extracted sprite art)
    const selectedId = this.sim.selectedShipId;
    const activeVisibleIds = new Set<string>();
    let labelTarget: ShipRuntime | null = null;
    let labelX = 0;
    let labelY = 0;

    for (const ship of this.sim.ships) {
      if (ship.navState === 'cleared') continue;

      const sx = Math.round(WINDOW_RECT.x + ship.x * WINDOW_RECT.w);
      const sy = Math.round(SEA_TOP + ship.y * (SEA_BOTTOM - SEA_TOP));
      if (sx < WINDOW_RECT.x - 42 || sx > WINDOW_RECT.x + WINDOW_RECT.w + 42) continue;

      activeVisibleIds.add(ship.id);
      const facingRight = Math.cos((ship.headingDeg * Math.PI) / 180) >= 0;
      const dir = facingRight ? 1 : -1;
      const bobY = this.reducedMotion
        ? 0
        : Math.round(Math.sin(this.waveTime * 2.2 + sx * 0.05) * (0.7 + this.weather.roughness * 1.1));
      const pitchRad = this.reducedMotion
        ? 0
        : Math.cos(this.waveTime * 1.9 + sx * 0.04) * (0.015 + this.weather.roughness * 0.03);

      const shipAlpha = Math.max(0.38, vis);
      const dims = this.shipTextureSizes.get(ship.category) ?? { w: 36, h: 24 };
      const halfW = Math.round(dims.w / 2);
      const hullTopOffset = Math.round(dims.h * 0.88);
      const spec = SHIP_SLICE_SPECS[ship.category];
      const texKey = `ship_${ship.category}`;

      // Animated waterline reflection & V-wake behind vessel
      const wakeDir = -dir;
      const wakeJitter = this.reducedMotion ? 0 : Math.round(Math.sin(this.waveTime * 4 + sx * 0.1));
      g.fillStyle(0x9bd6eb, 0.45 * shipAlpha);
      g.fillRect(sx - halfW + wakeDir * 4, sy + 1 + bobY, dims.w - 4, 1);
      g.fillStyle(0xc5ebf7, 0.36 * shipAlpha);
      g.fillRect(sx + wakeDir * (halfW - 2), sy + 2 + bobY + wakeJitter * 0.4, 12, 1);
      g.fillRect(sx + wakeDir * (halfW + 6), sy + 4 + bobY, 8, 1);
      // Bow water spray
      g.fillStyle(0xdcf5fc, 0.48 * shipAlpha);
      g.fillRect(sx + dir * (halfW - 2), sy + bobY, 3, 2);

      // Render crisp extracted pixel-art boat sprite
      if (this.textures.exists(texKey)) {
        let sprite = this.shipSprites.get(ship.id);
        if (!sprite) {
          sprite = this.add.image(sx, sy + bobY, texKey).setDepth(3.5);
          this.shipSprites.set(ship.id, sprite);
        } else if (sprite.texture.key !== texKey) {
          sprite.setTexture(texKey);
        }
        sprite
          .setOrigin(0.5, 0.88)
          .setDisplaySize(dims.w, dims.h)
          .setFlipX(!facingRight)
          .setPosition(sx, sy + bobY)
          .setRotation(pitchRad)
          .setAlpha(shipAlpha)
          .setVisible(true);
      }

      // Subtle drifting smoke puff for cargo vessels
      if (ship.category === 'cargo' && !this.reducedMotion) {
        const puffPhase = Math.floor(this.waveTime * 5) % 8;
        const puffX = sx + Math.round(spec.mastOffsetX * dims.w * dir) - dir * (puffPhase + 2);
        const puffY = sy + bobY - hullTopOffset - 2 - Math.floor(puffPhase * 0.4);
        g.fillStyle(0x889ca6, shipAlpha * 0.42);
        g.fillRect(puffX, puffY, 3, 2);
      }

      // Hazard proximity warning indicator
      if (ship.approachingHazardLabel) {
        const warnPulse = Math.sin(this.waveTime * 5) > 0;
        g.fillStyle(warnPulse ? 0xd95f43 : 0x8c3a27, 0.8);
        g.fillRect(sx - halfW, sy + 5 + bobY, dims.w, 1);
      }

      // Selection bracket & floating compact name tag
      if (ship.id === selectedId) {
        const bx0 = sx - halfW - 3;
        const bx1 = sx + halfW + 3;
        const by0 = sy + bobY - hullTopOffset - 3;
        g.fillStyle(0xe8b968, 0.95);
        g.fillRect(bx0, by0, 5, 1);
        g.fillRect(bx0, by0, 1, 5);
        g.fillRect(bx1 - 5, by0, 5, 1);
        g.fillRect(bx1 - 1, by0, 1, 5);
        labelTarget = ship;
        labelX = Phaser.Math.Clamp(sx, WINDOW_RECT.x + 38, WINDOW_RECT.x + WINDOW_RECT.w - 38);
        labelY = Math.max(WINDOW_RECT.y + 4, by0 - 11);
      }

      // Masthead signal lamp / Morse flash positioned at each boat's masthead
      const lampX = Math.round(sx + spec.mastOffsetX * dims.w * dir);
      const lampY = Math.round(sy + bobY - hullTopOffset + spec.mastOffsetY * dims.h);
      if (ship.signalBlinkActive) {
        g.fillStyle(0xfbe294, 0.42);
        g.fillCircle(lampX, lampY, 6);
        g.fillStyle(0xfff1ba, 1);
        g.fillRect(lampX - 1, lampY - 1, 3, 3);
      } else if (ship.isDistress || ship.outcome === 'damaged') {
        const pulse = Math.sin(this.waveTime * 6) > 0;
        g.fillStyle(pulse ? 0xe05545 : 0x732c2a, 0.95);
        g.fillRect(lampX - 1, lampY - 1, 3, 3);
      } else if (ship.commState === 'awaiting_reply') {
        const bobDot = Math.sin(this.waveTime * 3.5) > 0 ? 1 : 0.45;
        g.fillStyle(0xe2a44c, bobDot);
        g.fillRect(lampX - 1, lampY - 1, 2, 2);
      }
    }

    // Destroy sprites for vessels that cleared or moved offscreen
    for (const [id, sprite] of this.shipSprites.entries()) {
      if (!activeVisibleIds.has(id)) {
        sprite.destroy();
        this.shipSprites.delete(id);
      }
    }

    if (labelTarget) {
      const dirArrow = Math.cos((labelTarget.headingDeg * Math.PI) / 180) >= 0 ? '→' : '←';
      this.shipLabelText
        .setText(`${labelTarget.name} ${dirArrow}`)
        .setPosition(labelX, labelY)
        .setOrigin(0.5, 0)
        .setVisible(true);
    } else {
      this.shipLabelText.setVisible(false);
    }
  }

  private drawWeatherOverlay(dt: number): void {
    const g = this.weatherGfx;
    g.clear();

    const { x, y, w, h } = WINDOW_RECT;

    if (this.weather.condition === 'FOG' || this.weather.visibilityFactor < 0.7) {
      this.fogOffset = (this.fogOffset + dt * 8) % 60;
      const fogAlpha = this.weather.condition === 'FOG' ? 0.34 : 0.14;
      g.fillStyle(0x7c8f96, fogAlpha);
      g.fillRect(x, y + 26, w, h - 26);
      g.fillStyle(0x95a8af, fogAlpha * 0.55);
      g.fillRect(x, SEA_TOP + 8, w, 22);
    }

    if (this.weather.condition === 'RAIN' || this.weather.condition === 'STORM') {
      const count = this.weather.condition === 'STORM' ? 74 : 40;
      g.lineStyle(1, 0x87a9b8, this.weather.condition === 'STORM' ? 0.48 : 0.3);
      for (let i = 0; i < count; i++) {
        const drop = this.rainPool[i];
        if (!this.isPaused && !this.reducedMotion) {
          drop.y += drop.speed * dt;
          drop.x -= drop.speed * 0.28 * dt;
          if (drop.y > y + h) {
            drop.y = y;
            drop.x = x + Math.random() * (w + 30);
          }
          if (drop.x < x) drop.x = x + w;
        }
        g.lineBetween(drop.x, drop.y, drop.x - 2, drop.y + drop.len);
      }
    }

    if (this.weather.isNight) {
      g.fillStyle(0x070b0f, 0.28);
      g.fillRect(x, y, w, h);
    }
  }

  private drawStaticCabin(): void {
    const g = this.cabinGfx;
    g.clear();

    // Paint ONLY the cabin walls & lower wainscoting AROUND WINDOW_RECT
    // so the ocean window remains completely unobstructed!
    g.fillStyle(0x14191c, 1);
    g.fillRect(0, 0, VIRTUAL_WIDTH, WINDOW_RECT.y);
    g.fillRect(0, WINDOW_RECT.y, WINDOW_RECT.x, VIRTUAL_HEIGHT - WINDOW_RECT.y);
    g.fillRect(
      WINDOW_RECT.x + WINDOW_RECT.w,
      WINDOW_RECT.y,
      VIRTUAL_WIDTH - (WINDOW_RECT.x + WINDOW_RECT.w),
      VIRTUAL_HEIGHT - WINDOW_RECT.y,
    );

    // Lower cabin wall below the window sill (matches desk backdrop #0e1314)
    g.fillStyle(0x0e1314, 1);
    g.fillRect(
      WINDOW_RECT.x,
      WINDOW_RECT.y + WINDOW_RECT.h,
      WINDOW_RECT.w,
      VIRTUAL_HEIGHT - (WINDOW_RECT.y + WINDOW_RECT.h),
    );
    g.fillRect(0, WINDOW_RECT.y + WINDOW_RECT.h + 18, WINDOW_RECT.x, VIRTUAL_HEIGHT);
    g.fillRect(
      WINDOW_RECT.x + WINDOW_RECT.w,
      WINDOW_RECT.y + WINDOW_RECT.h + 18,
      VIRTUAL_WIDTH - (WINDOW_RECT.x + WINDOW_RECT.w),
      VIRTUAL_HEIGHT,
    );

    // Subtle stone masonry courses on side piers
    for (let row = 0; row < 168; row += 16) {
      g.fillStyle(0x1b2126, 1);
      g.fillRect(2, row + 2, 56, 12);
      g.fillRect(VIRTUAL_WIDTH - 58, row + 2, 56, 12);
      g.fillStyle(0x252d34, 0.65);
      g.fillRect(2, row + 2, 56, 1);
      g.fillRect(VIRTUAL_WIDTH - 58, row + 2, 56, 1);
    }

    // Timber window casing & mullions
    g.fillStyle(0x2f2015, 1);
    g.fillRect(WINDOW_RECT.x - 5, WINDOW_RECT.y - 5, WINDOW_RECT.w + 10, 5);
    g.fillRect(WINDOW_RECT.x - 5, WINDOW_RECT.y, 5, WINDOW_RECT.h);
    g.fillRect(WINDOW_RECT.x + WINDOW_RECT.w, WINDOW_RECT.y, 5, WINDOW_RECT.h);
    g.fillStyle(0x47301f, 1);
    g.fillRect(WINDOW_RECT.x - 7, WINDOW_RECT.y + WINDOW_RECT.h, WINDOW_RECT.w + 14, 6);

    // Thin vertical window panes & subtle glass corner glints
    g.fillStyle(0x241911, 0.88);
    g.fillRect(WINDOW_RECT.x + Math.floor(WINDOW_RECT.w / 3), WINDOW_RECT.y, 2, WINDOW_RECT.h);
    g.fillRect(
      WINDOW_RECT.x + Math.floor((WINDOW_RECT.w * 2) / 3),
      WINDOW_RECT.y,
      2,
      WINDOW_RECT.h,
    );
    g.fillStyle(0x88aab5, 0.12);
    g.fillRect(WINDOW_RECT.x + 6, WINDOW_RECT.y + 6, 8, 1);
    g.fillRect(WINDOW_RECT.x + 6, WINDOW_RECT.y + 7, 4, 1);
    g.fillRect(WINDOW_RECT.x + WINDOW_RECT.w - 16, WINDOW_RECT.y + 8, 9, 1);

    // Overhead Beacon Shutter Housing (source of sweeping light beam)
    const cx = WINDOW_RECT.x + WINDOW_RECT.w / 2;
    g.fillStyle(0x21272c, 1);
    g.fillRect(cx - 18, 9, 36, 11);
    g.fillStyle(0x7c653e, 1);
    g.fillRect(cx - 16, 11, 32, 8);
    g.fillStyle(0x161a1d, 1);
    g.fillRect(cx - 9, 12, 18, 6);

    // Subtle dark floor plinth shadow beneath the desk legs
    g.fillStyle(0x090c0d, 0.85);
    g.fillRect(58, 353, 524, 7);
  }

  private drawDynamicDeskProps(): void {
    const g = this.propsDynGfx;
    g.clear();

    // Subtle warm spill under desk lamp shade
    g.fillStyle(0xf2ba5c, 0.05);
    g.fillCircle(126, 178, 38);

    // Blinking Fax status LED right on the machine panel when unread orders await
    const faxBlink = this.faxUnread && Math.sin(this.waveTime * 5) > 0;
    g.fillStyle(faxBlink ? 0xf6c968 : 0x3b4a42, 1);
    g.fillRect(228, 193, 4, 4);

    // Subtle rising steam/smoke wisps over coffee cup & cigarette
    if (!this.reducedMotion) {
      const sOff = Math.floor((this.waveTime * 7) % 7);
      g.fillStyle(0xcfd8dc, 0.28);
      g.fillRect(429, 194 - sOff, 2, 3);
      g.fillRect(433, 191 - ((sOff + 3) % 7), 2, 2);
      g.fillRect(114, 244 - sOff, 1, 3);
    }

    // Clean corner-bracket highlights ONLY when hovered or attention-required
    const drawCornerBrackets = (
      x: number,
      y: number,
      w: number,
      h: number,
      color: number,
      alpha: number,
    ) => {
      const len = 7;
      g.fillStyle(color, alpha);
      // Top-left
      g.fillRect(x, y, len, 1);
      g.fillRect(x, y, 1, len);
      // Top-right
      g.fillRect(x + w - len, y, len, 1);
      g.fillRect(x + w - 1, y, 1, len);
      // Bottom-left
      g.fillRect(x, y + h - 1, len, 1);
      g.fillRect(x, y + h - len, 1, len);
      // Bottom-right
      g.fillRect(x + w - len, y + h - 1, len, 1);
      g.fillRect(x + w - 1, y + h - len, 1, len);
    };

    const pulseAlpha = 0.55 + 0.35 * Math.sin(this.waveTime * 4);
    if (this.faxUnread || this.hoveredObject === 'fax') {
      drawCornerBrackets(144, 150, 96, 66, 0xe8b968, this.hoveredObject === 'fax' ? 0.95 : pulseAlpha);
    }
    if (this.hoveredObject === 'weather') {
      drawCornerBrackets(258, 156, 56, 54, 0xe8b968, 0.95);
    }
    if (this.hoveredObject === 'board') {
      drawCornerBrackets(319, 149, 76, 61, 0xe8b968, 0.95);
    }
    if (this.hoveredObject === 'globe') {
      drawCornerBrackets(401, 137, 66, 72, 0xe8b968, 0.95);
    }
    if (this.hoveredObject === 'chart') {
      drawCornerBrackets(151, 230, 196, 60, 0xe8b968, 0.95);
    }
    if (this.allVesselsResolvedFlag || this.hoveredObject === 'logbook') {
      drawCornerBrackets(
        354,
        241,
        140,
        50,
        0x9cc2b3,
        this.hoveredObject === 'logbook' ? 0.95 : pulseAlpha,
      );
    }
  }

  private drawLever(): void {
    const g = this.leverGfx;
    g.clear();

    const baseX = 526;
    const baseY = 236;
    const isFlicked = this.leverAngle > 0.12;

    // Subtle hover highlight on lever plinth
    if (this.hoveredObject === 'lever' && !this.leverPressed) {
      g.fillStyle(0xe8b968, 0.85);
      g.fillRect(487, 176, 8, 1);
      g.fillRect(487, 176, 1, 8);
      g.fillRect(556, 176, 8, 1);
      g.fillRect(563, 176, 1, 8);
      g.fillRect(487, 256, 8, 1);
      g.fillRect(487, 249, 1, 8);
      g.fillRect(556, 256, 8, 1);
      g.fillRect(563, 249, 1, 8);
    }

    // Active press tactile amber glow on lever contact & handle
    if (this.leverPressed || isFlicked) {
      const rad = this.leverAngle * 0.54;
      const tipX = Math.round(527 - 19 * Math.cos(rad) + 39 * Math.sin(rad));
      const tipY = Math.round(227 - 19 * Math.sin(rad) - 39 * Math.cos(rad));
      g.fillStyle(0xfbe294, 0.25);
      g.fillCircle(tipX, tipY, 13);
      g.fillStyle(0xf6d58c, 0.95);
      g.fillRect(534, 232, 6, 4);
    }

    if (this.leverPressed) {
      // Real-time visual DOT -> DASH hold gauge beside lever
      const heldMs = performance.now() - this.leverPressStartMs;
      const ratio = Math.min(1, heldMs / (MORSE_TIMING.DOT_MAX_MS * 1.8));
      const isDash = heldMs > MORSE_TIMING.DOT_MAX_MS;
      const gaugeX = baseX - 50;
      const gaugeY = baseY - 46;
      const gaugeH = 44;
      g.fillStyle(0x0f1316, 0.94);
      g.fillRect(gaugeX, gaugeY, 7, gaugeH);
      const fillH = Math.round(ratio * (gaugeH - 2));
      g.fillStyle(isDash ? 0xe8b968 : 0x9cc2b3, 1);
      g.fillRect(gaugeX + 1, gaugeY + gaugeH - 1 - fillH, 5, fillH);
      // Dot/Dash threshold tick line + pixel . and - icons
      const threshY = gaugeY + Math.round(gaugeH * (1 - 1 / 1.8));
      g.fillStyle(0xffffff, 0.85);
      g.fillRect(gaugeX - 1, threshY, 9, 1);
      g.fillStyle(isDash ? 0xf6d58c : 0x6f7b82, 1);
      g.fillRect(gaugeX - 8, gaugeY + 3, 5, 2);
      g.fillStyle(!isDash ? 0x9cc2b3 : 0x6f7b82, 1);
      g.fillRect(gaugeX - 6, gaugeY + gaugeH - 5, 2, 2);
    }
  }

  private drawFloodwater(): void {
    const g = this.floodGfx;
    g.clear();
    if (this.floodLevel <= 0.01) return;

    const waterH = Math.round(this.floodLevel * 168);
    const waterTop = VIRTUAL_HEIGHT - waterH;

    g.fillStyle(0x162d33, 0.72);
    g.fillRect(0, waterTop, VIRTUAL_WIDTH, waterH);

    g.fillStyle(0x4b747d, 0.78);
    for (let x = 0; x < VIRTUAL_WIDTH; x += 12) {
      const ripple = this.reducedMotion ? 0 : Math.round(Math.sin(this.waveTime * 3.5 + x * 0.08) * 1.5);
      g.fillRect(x, waterTop + ripple, 8, 2);
    }

    if (this.beaconFailed) {
      g.fillStyle(0x06080a, 0.8);
      g.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    }
  }
}

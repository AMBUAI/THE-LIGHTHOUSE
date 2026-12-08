import { encodeTextToMorse } from '../data/morse';
import { DayConfig, EncounterDef, HazardDef, MorseCommand, ShipRuntime } from '../types/game';

export interface SimCallbacks {
  onShipIncomingMorse: (ship: ShipRuntime, morsePattern: string) => void;
  onShipSignalBlink: (shipId: string, isDash: boolean, active: boolean) => void;
  onShipOutcome: (ship: ShipRuntime) => void;
  onTargetShipUpdate: (ship: ShipRuntime | null) => void;
  onShiftAllVesselsResolved: () => void;
}

export class ShipSimulation {
  private dayConfig: DayConfig;
  private elapsedSec = 0;
  private spawnedIds = new Set<string>();
  public ships: ShipRuntime[] = [];
  public selectedShipId: string | null = null;
  private activeSignalShipId: string | null = null;
  private signalTimers: number[] = [];
  private callbacks: SimCallbacks;
  private allResolvedNotified = false;

  constructor(dayConfig: DayConfig, callbacks: SimCallbacks) {
    this.dayConfig = dayConfig;
    this.callbacks = callbacks;
  }

  public destroy(): void {
    this.signalTimers.forEach((id) => window.clearTimeout(id));
    this.signalTimers = [];
  }

  public update(dtSec: number, paused: boolean): void {
    if (paused) return;
    this.elapsedSec += dtSec;

    // Spawn scheduled encounters
    for (const enc of this.dayConfig.encounters) {
      if (!this.spawnedIds.has(enc.id) && this.elapsedSec >= enc.spawnDelaySec) {
        this.spawnedIds.add(enc.id);
        this.spawnShip(enc);
      }
    }

    let targetNeedsSync = false;

    // Update ship kinematics & hazards
    for (const ship of this.ships) {
      if (ship.navState === 'cleared') continue;

      const speedDiff = ship.targetSpeed - ship.speed;
      ship.speed += speedDiff * Math.min(1, dtSec * 1.4);

      const angleDiff = this.normalizeAngle(ship.targetHeadingDeg - ship.headingDeg);
      ship.headingDeg += angleDiff * Math.min(1, dtSec * 1.6);

      const rad = (ship.headingDeg * Math.PI) / 180;
      const weatherDrag = 1 - this.dayConfig.weather.roughness * 0.14;
      ship.x += Math.cos(rad) * ship.speed * weatherDrag * dtSec;
      ship.y += Math.sin(rad) * ship.speed * weatherDrag * dtSec * 0.72;
      ship.y = Math.max(0.22, Math.min(0.84, ship.y));

      // Trigger incoming Morse once inside visible sea lane
      if (
        ship.commState === 'silent' &&
        ship.x >= 0.08 &&
        ship.x <= 0.92 &&
        !this.activeSignalShipId
      ) {
        this.beginIncomingTransmission(ship);
      }

      if (ship.commState === 'awaiting_reply') {
        ship.waitTimer += dtSec;
      }

      // Evaluate hazard proximity
      const prevHazardLabel = ship.approachingHazardLabel;
      let nearLabel: string | undefined;
      for (const hz of this.dayConfig.hazards) {
        const dx = ship.x - hz.x;
        const dy = (ship.y - hz.y) * 1.15;
        const dist = Math.hypot(dx, dy);

        if (dist < hz.radius * 2.1 && ship.outcome === 'pending') {
          nearLabel = hz.label;
        }

        if (dist < hz.radius * 1.65 && !ship.hazardWarningTriggered && ship.outcome === 'pending') {
          ship.hazardWarningTriggered = true;
          if (ship.navState === 'approaching') {
            ship.navState = 'passing_hazard';
          }
        }

        if (dist < hz.radius * 0.85 && ship.outcome === 'pending' && ship.speed > 0.004) {
          ship.outcome = 'damaged';
          ship.navState = 'damaged';
          ship.targetSpeed = 0.004;
          ship.outcomeNote = `Grazed ${hz.label} in ${this.dayConfig.weather.condition.toLowerCase()} seas.`;
          if (ship.commState !== 'transmitting') {
            ship.incomingMorseText = 'SOS';
            ship.isDistress = true;
            this.beginIncomingTransmission(ship);
          }
        }
      }
      ship.approachingHazardLabel = nearLabel;
      if (prevHazardLabel !== nearLabel && ship.id === this.selectedShipId) {
        targetNeedsSync = true;
      }

      // Vessel-to-vessel crossing proximity
      for (const other of this.ships) {
        if (other.id === ship.id || other.navState === 'cleared') continue;
        const dist = Math.hypot(ship.x - other.x, (ship.y - other.y) * 1.3);
        if (dist < 0.075 && ship.speed > 0.006 && other.speed > 0.006) {
          ship.targetSpeed = Math.min(ship.targetSpeed, 0.008);
          ship.waitTimer += dtSec * 2;
        }
      }

      // Exit off horizon
      if (ship.x < -0.08 || ship.x > 1.08) {
        ship.navState = 'cleared';
        if (ship.outcome === 'pending') {
          if (ship.receivedCommands.length === 0) {
            ship.outcome = 'delayed';
            ship.outcomeNote = 'Departed channel without station clearance.';
          } else if (ship.waitTimer > 38) {
            ship.outcome = 'delayed';
            ship.outcomeNote = 'Cleared channel after noticeable delay.';
          } else {
            ship.outcome = 'safe';
            ship.outcomeNote = `Navigated safely (${ship.receivedCommands.join(', ')}).`;
          }
        }
        this.callbacks.onShipOutcome(ship);
        if (this.selectedShipId === ship.id) {
          const next = this.ships.find((s) => s.navState !== 'cleared') ?? null;
          this.selectedShipId = next ? next.id : null;
          targetNeedsSync = true;
        }
      }
    }

    if (targetNeedsSync) {
      this.callbacks.onTargetShipUpdate(this.getTargetShip());
    }

    if (
      !this.allResolvedNotified &&
      this.spawnedIds.size === this.dayConfig.encounters.length &&
      this.ships.every((s) => s.navState === 'cleared')
    ) {
      this.allResolvedNotified = true;
      this.callbacks.onShiftAllVesselsResolved();
    }
  }

  private spawnShip(enc: EncounterDef): void {
    const ship: ShipRuntime = {
      id: `${enc.id}_${Date.now()}`,
      encounterId: enc.id,
      shipId: enc.shipId,
      name: enc.name,
      category: enc.category,
      isRecurring: enc.isRecurring,
      x: enc.startX,
      y: enc.startY,
      headingDeg: enc.headingDeg,
      targetHeadingDeg: enc.headingDeg,
      speed: enc.speed,
      targetSpeed: enc.speed,
      navState: enc.isDistress ? 'distress' : 'approaching',
      commState: 'silent',
      incomingMorseText: enc.incomingMorseText,
      expectedCommands: enc.expectedCommands,
      receivedCommands: [],
      objective: enc.objective,
      ackSuccessText: enc.ackSuccessText,
      ackReturningText: enc.ackReturningText,
      isDistress: !!enc.isDistress,
      signalBlinkActive: false,
      signalMessageQueue: encodeTextToMorse(enc.incomingMorseText),
      waitTimer: 0,
      hazardWarningTriggered: false,
      outcome: 'pending',
      outcomeNote: '',
    };
    this.ships.push(ship);
    if (!this.selectedShipId) {
      this.selectedShipId = ship.id;
      this.callbacks.onTargetShipUpdate(ship);
    }
  }

  public replayIncomingSignal(shipId?: string): ShipRuntime | null {
    const target = shipId
      ? this.ships.find((s) => s.id === shipId && s.navState !== 'cleared')
      : this.getTargetShip();
    if (!target || this.activeSignalShipId) return null;
    this.beginIncomingTransmission(target);
    return target;
  }

  private beginIncomingTransmission(ship: ShipRuntime): void {
    this.activeSignalShipId = ship.id;
    ship.commState = 'transmitting';
    const morse = encodeTextToMorse(ship.incomingMorseText);
    ship.signalMessageQueue = morse;
    this.callbacks.onShipIncomingMorse(ship, morse);

    const unitMs = 155;
    let offset = 120;
    const letters = morse.split(' ');

    letters.forEach((letter, idx) => {
      for (let i = 0; i < letter.length; i++) {
        const isDash = letter[i] === '-';
        const dur = isDash ? unitMs * 3 : unitMs;
        const onT = window.setTimeout(() => {
          ship.signalBlinkActive = true;
          this.callbacks.onShipSignalBlink(ship.id, isDash, true);
        }, offset);
        const offT = window.setTimeout(() => {
          ship.signalBlinkActive = false;
          this.callbacks.onShipSignalBlink(ship.id, isDash, false);
        }, offset + dur);
        this.signalTimers.push(onT, offT);
        offset += dur + unitMs;
      }
      if (idx < letters.length - 1) {
        offset += unitMs * 2;
      }
    });

    const doneT = window.setTimeout(() => {
      ship.signalBlinkActive = false;
      ship.commState = 'awaiting_reply';
      if (this.activeSignalShipId === ship.id) {
        this.activeSignalShipId = null;
      }
      if (this.selectedShipId === ship.id) {
        this.callbacks.onTargetShipUpdate(ship);
      }
    }, offset + 150);
    this.signalTimers.push(doneT);
  }

  public getTargetShip(): ShipRuntime | null {
    const active = this.ships.filter((s) => s.navState !== 'cleared');
    if (active.length === 0) return null;
    if (this.selectedShipId) {
      const sel = active.find((s) => s.id === this.selectedShipId);
      if (sel) return sel;
    }
    return active.find((s) => s.commState === 'awaiting_reply') ?? active[0];
  }

  public selectShipAt(normX: number, normY: number): ShipRuntime | null {
    let best: ShipRuntime | null = null;
    let bestDist = 0.14;
    for (const s of this.ships) {
      if (s.navState === 'cleared') continue;
      const d = Math.hypot(s.x - normX, s.y - normY);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (best) {
      this.selectedShipId = best.id;
    }
    return best;
  }

  public applyCommand(command: MorseCommand): {
    accepted: boolean;
    ship: ShipRuntime | null;
    feedback: string;
  } {
    const ship = this.getTargetShip();
    if (!ship) {
      return { accepted: false, ship: null, feedback: 'No vessel in visible channel.' };
    }

    ship.receivedCommands.push(command);
    const isExpected = ship.expectedCommands.includes(command);

    switch (command) {
      case 'GO': {
        ship.targetSpeed = Math.max(ship.speed, 0.024);
        ship.navState = 'departing';
        break;
      }
      case 'STP': {
        ship.targetSpeed = 0;
        ship.navState = 'waiting';
        break;
      }
      case 'SLW': {
        ship.targetSpeed = Math.max(0.009, ship.speed * 0.55);
        ship.navState = 'manoeuvring';
        break;
      }
      case 'LFT': {
        const delta = Math.abs(this.normalizeAngle(ship.headingDeg)) < 90 ? -26 : 26;
        ship.targetHeadingDeg = ship.headingDeg + delta;
        ship.targetSpeed = Math.max(ship.targetSpeed, 0.019);
        ship.navState = 'manoeuvring';
        break;
      }
      case 'RGT': {
        const delta = Math.abs(this.normalizeAngle(ship.headingDeg)) < 90 ? 26 : -26;
        ship.targetHeadingDeg = ship.headingDeg + delta;
        ship.targetSpeed = Math.max(ship.targetSpeed, 0.019);
        ship.navState = 'manoeuvring';
        break;
      }
      case 'TRN': {
        const nearest = this.findNearestHazard(ship);
        const goingEast = Math.cos((ship.headingDeg * Math.PI) / 180) >= 0;
        const baseExit = goingEast ? 0 : 180;
        if (nearest) {
          const steerUp = ship.y <= nearest.y;
          ship.targetHeadingDeg = goingEast
            ? steerUp
              ? -24
              : 24
            : steerUp
              ? 204
              : 156;
        } else {
          ship.targetHeadingDeg = baseExit;
        }
        ship.targetSpeed = Math.max(ship.targetSpeed, 0.02);
        ship.navState = 'manoeuvring';
        break;
      }
      case 'SOS': {
        if (ship.isDistress || ship.outcome === 'damaged') {
          ship.outcome = 'safe';
          ship.outcomeNote = 'Distress acknowledged; emergency response coordinated.';
          ship.targetSpeed = 0.016;
          ship.navState = 'departing';
        } else {
          ship.commState = 'clarifying';
          ship.targetSpeed = 0.011;
        }
        break;
      }
    }

    if (isExpected) {
      ship.commState = 'acknowledged';
      const reply = ship.isRecurring && ship.ackReturningText ? ship.ackReturningText : ship.ackSuccessText;
      return {
        accepted: true,
        ship,
        feedback: `${ship.name} acknowledged ${command} ("${reply}").`,
      };
    } else {
      ship.commState = 'clarifying';
      return {
        accepted: true,
        ship,
        feedback: `${ship.name} received ${command} (course adjusted).`,
      };
    }
  }

  public abandonRemainingShips(): ShipRuntime[] {
    const affected: ShipRuntime[] = [];
    for (const s of this.ships) {
      if (s.navState !== 'cleared' && s.outcome === 'pending') {
        s.outcome = 'abandoned';
        s.navState = 'damaged';
        s.outcomeNote = 'Left unguided when station beacon was abandoned during flood.';
        affected.push(s);
      }
    }
    return affected;
  }

  private findNearestHazard(ship: ShipRuntime): HazardDef | null {
    let best: HazardDef | null = null;
    let bestDist = Infinity;
    for (const hz of this.dayConfig.hazards) {
      const d = Math.hypot(ship.x - hz.x, ship.y - hz.y);
      if (d < bestDist) {
        bestDist = d;
        best = hz;
      }
    }
    return best;
  }

  private normalizeAngle(deg: number): number {
    return ((deg + 180) % 360 + 360) % 360 - 180;
  }
}

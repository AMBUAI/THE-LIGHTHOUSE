export type WeatherCondition = 'CLEAR' | 'CLOUDY' | 'RAIN' | 'FOG' | 'STORM' | 'NIGHT';

export interface WeatherState {
  condition: WeatherCondition;
  wind: string;
  visibility: string;
  sea: string;
  visibilityFactor: number; // 0.35 (dense fog) to 1.0 (clear)
  roughness: number; // 0 to 1
  isNight?: boolean;
}

export type VesselCategory = 'fishing' | 'cargo' | 'naval' | 'submarine' | 'rescue';

export type NavState =
  | 'approaching'
  | 'waiting'
  | 'manoeuvring'
  | 'passing_hazard'
  | 'distress'
  | 'departing'
  | 'cleared'
  | 'damaged';

export type CommState = 'silent' | 'transmitting' | 'awaiting_reply' | 'acknowledged' | 'clarifying';

export type MorseCommand = 'GO' | 'STP' | 'LFT' | 'RGT' | 'TRN' | 'SLW' | 'SOS';

export interface HazardDef {
  id: string;
  label: string;
  x: number; // normalized 0..1 across sea window
  y: number; // normalized 0..1 across water depth
  radius: number; // normalized collision radius
  kind: 'reef' | 'rocks' | 'shoal';
}

export interface EncounterDef {
  id: string;
  shipId: string;
  name: string;
  category: VesselCategory;
  isRecurring: boolean;
  spawnDelaySec: number;
  startX: number; // normalized 0..1 (e.g. -0.05 or 1.05)
  startY: number; // normalized 0..1 in sea band
  headingDeg: number; // 0 = right (east), 180 = left (west)
  speed: number; // normalized units per sec
  incomingMorseText: string; // e.g. "REQ" or "SOS" or "HDG"
  expectedCommands: MorseCommand[];
  objective: string;
  ackSuccessText: string;
  ackReturningText?: string;
  hazardNear?: boolean;
  isDistress?: boolean;
}

export interface ShipRuntime {
  id: string;
  encounterId: string;
  shipId: string;
  name: string;
  category: VesselCategory;
  isRecurring: boolean;
  x: number;
  y: number;
  headingDeg: number;
  targetHeadingDeg: number;
  speed: number;
  targetSpeed: number;
  navState: NavState;
  commState: CommState;
  incomingMorseText: string;
  expectedCommands: MorseCommand[];
  receivedCommands: string[];
  objective: string;
  ackSuccessText: string;
  ackReturningText?: string;
  isDistress: boolean;
  signalBlinkActive: boolean;
  signalMessageQueue: string;
  waitTimer: number;
  hazardWarningTriggered: boolean;
  approachingHazardLabel?: string;
  outcome: 'pending' | 'safe' | 'delayed' | 'damaged' | 'abandoned';
  outcomeNote: string;
}

export interface FaxOrder {
  day: number;
  heading: string;
  weatherSummary: string;
  trafficNotes: string;
  duties: string;
  warning?: string;
}

export interface DayConfig {
  day: number;
  act: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  weather: WeatherState;
  fax: FaxOrder;
  hazards: HazardDef[];
  encounters: EncounterDef[];
  isQuietDay?: boolean;
  hasHiddenGrowl: boolean;
  weatherShiftMidShift?: Partial<WeatherState>;
}

export interface LogbookEntry {
  id: string;
  day: number;
  timestamp: string;
  vesselName: string;
  transmittedText: string;
  incidentType: 'routine' | 'command' | 'delay' | 'mistake' | 'distress' | 'report';
  summary: string;
  outcome: 'safe' | 'delayed' | 'damaged' | 'abandoned' | 'recorded';
}

export interface RecurringShipHistory {
  shipId: string;
  name: string;
  encountersCount: number;
  lastOutcome: 'safe' | 'delayed' | 'damaged' | 'abandoned' | 'none';
  lastDaySeen: number;
  notes: string[];
}

export type Day40Stage = 'A_ORDERS' | 'B_STORM' | 'C_FLOODING' | 'D_DECISION' | 'E_FINAL' | 'F_EPILOGUE';

export type Day40Choice = 'none' | 'save_mechanism' | 'stay_at_controls';

export interface AudioSettings {
  masterVolume: number;
  ambienceVolume: number;
  muted: boolean;
}

export interface AccessibilitySettings {
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
}

export interface CampaignSaveData {
  version: number;
  currentDay: number;
  campaignComplete: boolean;
  shiftStarted: boolean;
  faxReadForCurrentDay: boolean;
  growlPlayedForDays: number[];
  recurringHistories: Record<string, RecurringShipHistory>;
  logbook: LogbookEntry[];
  completedDays: number[];
  day40Choice: Day40Choice;
  day40FloodLevel: number;
  audio: AudioSettings;
  accessibility: AccessibilitySettings;
  lastSavedAt: string;
}

export type ActiveOverlay =
  | 'none'
  | 'fax'
  | 'chart'
  | 'weather'
  | 'inventory'
  | 'logbook'
  | 'settings';

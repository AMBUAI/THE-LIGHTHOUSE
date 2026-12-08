import { INITIAL_RECURRING_HISTORIES } from '../data/ships';
import { AccessibilitySettings, AudioSettings, CampaignSaveData } from '../types/game';

const STORAGE_KEY = 'the_lighthouse_save_v1';
const SETTINGS_KEY = 'the_lighthouse_settings_v1';
const SAVE_VERSION = 1;

export const DEFAULT_AUDIO: AudioSettings = {
  masterVolume: 0.75,
  ambienceVolume: 0.6,
  muted: false,
};

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  largeText: false,
  highContrast: false,
  reducedMotion: false,
};

export function createNewCampaignSave(
  audio: AudioSettings = DEFAULT_AUDIO,
  accessibility: AccessibilitySettings = DEFAULT_ACCESSIBILITY,
): CampaignSaveData {
  return {
    version: SAVE_VERSION,
    currentDay: 1,
    campaignComplete: false,
    shiftStarted: false,
    faxReadForCurrentDay: false,
    growlPlayedForDays: [],
    recurringHistories: JSON.parse(JSON.stringify(INITIAL_RECURRING_HISTORIES)),
    logbook: [],
    completedDays: [],
    day40Choice: 'none',
    day40FloodLevel: 0,
    audio: { ...audio },
    accessibility: { ...accessibility },
    lastSavedAt: new Date().toISOString(),
  };
}

export function isStorageAvailable(): boolean {
  try {
    const testKey = '__lighthouse_storage_check__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function loadCampaignSave(): {
  save: CampaignSaveData | null;
  corrupted: boolean;
  storageAvailable: boolean;
} {
  const storageAvailable = isStorageAvailable();
  if (!storageAvailable) {
    return { save: null, corrupted: false, storageAvailable: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { save: null, corrupted: false, storageAvailable: true };
    }
    const parsed = JSON.parse(raw) as Partial<CampaignSaveData>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof parsed.currentDay !== 'number' ||
      parsed.currentDay < 1 ||
      parsed.currentDay > 40
    ) {
      return { save: null, corrupted: true, storageAvailable: true };
    }
    const base = createNewCampaignSave();
    const merged: CampaignSaveData = {
      ...base,
      ...parsed,
      version: SAVE_VERSION,
      recurringHistories: {
        ...base.recurringHistories,
        ...(parsed.recurringHistories ?? {}),
      },
      logbook: Array.isArray(parsed.logbook) ? parsed.logbook : [],
      completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays : [],
      growlPlayedForDays: Array.isArray(parsed.growlPlayedForDays) ? parsed.growlPlayedForDays : [],
      audio: { ...DEFAULT_AUDIO, ...(parsed.audio ?? {}) },
      accessibility: { ...DEFAULT_ACCESSIBILITY, ...(parsed.accessibility ?? {}) },
    };
    return { save: merged, corrupted: false, storageAvailable: true };
  } catch {
    return { save: null, corrupted: true, storageAvailable: true };
  }
}

export function persistCampaignSave(data: CampaignSaveData): boolean {
  if (!isStorageAvailable()) return false;
  try {
    const payload: CampaignSaveData = {
      ...data,
      version: SAVE_VERSION,
      lastSavedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ audio: data.audio, accessibility: data.accessibility }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearCampaignSave(): boolean {
  if (!isStorageAvailable()) return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function loadStandaloneSettings(): {
  audio: AudioSettings;
  accessibility: AccessibilitySettings;
} {
  if (!isStorageAvailable()) {
    return { audio: { ...DEFAULT_AUDIO }, accessibility: { ...DEFAULT_ACCESSIBILITY } };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return { audio: { ...DEFAULT_AUDIO }, accessibility: { ...DEFAULT_ACCESSIBILITY } };
    }
    const parsed = JSON.parse(raw);
    return {
      audio: { ...DEFAULT_AUDIO, ...(parsed?.audio ?? {}) },
      accessibility: { ...DEFAULT_ACCESSIBILITY, ...(parsed?.accessibility ?? {}) },
    };
  } catch {
    return { audio: { ...DEFAULT_AUDIO }, accessibility: { ...DEFAULT_ACCESSIBILITY } };
  }
}

export function persistStandaloneSettings(
  audio: AudioSettings,
  accessibility: AccessibilitySettings,
): boolean {
  if (!isStorageAvailable()) return false;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ audio, accessibility }));
    return true;
  } catch {
    return false;
  }
}

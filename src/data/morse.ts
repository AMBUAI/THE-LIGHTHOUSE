import { MorseCommand } from '../types/game';

export const MORSE_TIMING = {
  // Touch/pointer timing thresholds (configurable)
  DEAD_ZONE_MS: 18, // Ignore sub-18ms jitter taps
  DOT_MAX_MS: 215, // <= 215ms tap = DOT
  DASH_MIN_MS: 215, // > 215ms hold = DASH (no dead gap!)
  LETTER_COMMIT_PAUSE_MS: 900, // Pause after release to auto-commit letter
  WORD_GAP_MS: 2300, // Long pause adds a word separator space
  MAX_SIGNAL_DURATION_MS: 1600,
} as const;

export const MORSE_TO_CHAR: Record<string, string> = {
  '.-': 'A',
  '-...': 'B',
  '-.-.': 'C',
  '-..': 'D',
  '.': 'E',
  '..-.': 'F',
  '--.': 'G',
  '....': 'H',
  '..': 'I',
  '.---': 'J',
  '-.-': 'K',
  '.-..': 'L',
  '--': 'M',
  '-.': 'N',
  '---': 'O',
  '.--.': 'P',
  '--.-': 'Q',
  '.-.': 'R',
  '...': 'S',
  '-': 'T',
  '..-': 'U',
  '...-': 'V',
  '.--': 'W',
  '-..-': 'X',
  '-.--': 'Y',
  '--..': 'Z',
  '-----': '0',
  '.----': '1',
  '..---': '2',
  '...--': '3',
  '....-': '4',
  '.....': '5',
  '-....': '6',
  '--...': '7',
  '---..': '8',
  '----.': '9',
};

export const CHAR_TO_MORSE: Record<string, string> = Object.entries(MORSE_TO_CHAR).reduce(
  (acc, [pattern, char]) => {
    acc[char] = pattern;
    return acc;
  },
  {} as Record<string, string>,
);

export const MORSE_ALPHABET_LIST = Object.entries(CHAR_TO_MORSE)
  .filter(([ch]) => /^[A-Z]$/.test(ch))
  .map(([char, code]) => ({ char, code }));

export const MORSE_DIGITS_LIST = Object.entries(CHAR_TO_MORSE)
  .filter(([ch]) => /^[0-9]$/.test(ch))
  .map(([char, code]) => ({ char, code }));

export interface CommandEntry {
  command: MorseCommand;
  meaning: string;
  letters: { char: string; morse: string }[];
  fullMorse: string;
  note?: string;
}

function buildLetters(word: string) {
  return word.split('').map((char) => ({
    char,
    morse: CHAR_TO_MORSE[char] ?? '?',
  }));
}

export const STATION_COMMANDS: CommandEntry[] = [
  {
    command: 'GO',
    meaning: 'Proceed along safe route',
    letters: buildLetters('GO'),
    fullMorse: buildLetters('GO').map((l) => l.morse).join(' '),
  },
  {
    command: 'STP',
    meaning: 'Stop / hold position',
    letters: buildLetters('STP'),
    fullMorse: buildLetters('STP').map((l) => l.morse).join(' '),
  },
  {
    command: 'LFT',
    meaning: 'Turn port (vessel left)',
    letters: buildLetters('LFT'),
    fullMorse: buildLetters('LFT').map((l) => l.morse).join(' '),
  },
  {
    command: 'RGT',
    meaning: 'Turn starboard (vessel right)',
    letters: buildLetters('RGT'),
    fullMorse: buildLetters('RGT').map((l) => l.morse).join(' '),
  },
  {
    command: 'TRN',
    meaning: 'Execute charted course turn',
    letters: buildLetters('TRN'),
    fullMorse: buildLetters('TRN').map((l) => l.morse).join(' '),
  },
  {
    command: 'SLW',
    meaning: 'Reduce speed',
    letters: buildLetters('SLW'),
    fullMorse: buildLetters('SLW').map((l) => l.morse).join(' '),
  },
  {
    command: 'SOS',
    meaning: 'International distress signal',
    letters: buildLetters('SOS'),
    fullMorse: '... --- ...',
    note: 'Standard international maritime distress call',
  },
];

export const VALID_COMMANDS: MorseCommand[] = ['GO', 'STP', 'LFT', 'RGT', 'TRN', 'SLW', 'SOS'];

export function decodeMorseLetter(pattern: string): string | null {
  if (!pattern) return null;
  return MORSE_TO_CHAR[pattern] ?? null;
}

export function encodeTextToMorse(text: string): string {
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      if (ch === ' ') return '/';
      return CHAR_TO_MORSE[ch] ?? '';
    })
    .filter(Boolean)
    .join(' ');
}

export function parseRecognizedCommand(message: string): MorseCommand | null {
  const cleaned = message.trim().toUpperCase();
  if ((VALID_COMMANDS as string[]).includes(cleaned)) {
    return cleaned as MorseCommand;
  }
  return null;
}

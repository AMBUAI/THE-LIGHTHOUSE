import Phaser from 'phaser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { CabinHUD } from './components/CabinHUD';
import { Day40ChoiceModal } from './components/Day40ChoiceModal';
import { EpilogueModal } from './components/EpilogueModal';
import { FaxModal } from './components/FaxModal';
import { FieldManualModal } from './components/FieldManualModal';
import { InstructionChartModal } from './components/InstructionChartModal';
import { InventoryModal } from './components/InventoryModal';
import { LandscapeGuard } from './components/LandscapeGuard';
import { LogbookModal } from './components/LogbookModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { WeatherModal } from './components/WeatherModal';
import { getDayConfig } from './data/campaign';
import {
  decodeMorseLetter,
  MORSE_TIMING,
  parseRecognizedCommand,
} from './data/morse';
import {
  LighthouseScene,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
} from './game/LighthouseScene';
import {
  clearCampaignSave,
  createNewCampaignSave,
  loadCampaignSave,
  loadStandaloneSettings,
  persistCampaignSave,
  persistStandaloneSettings,
} from './storage/saveSystem';
import {
  AccessibilitySettings,
  ActiveOverlay,
  AudioSettings,
  CampaignSaveData,
  Day40Choice,
  Day40Stage,
  LogbookEntry,
  ShipRuntime,
} from './types/game';

export default function App() {
  const initialLoad = useRef(loadCampaignSave());
  const standaloneSettings = useRef(loadStandaloneSettings());

  const [screen, setScreen] = useState<'title' | 'cabin'>('title');
  const [saveData, setSaveData] = useState<CampaignSaveData | null>(
    initialLoad.current.save,
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(
    initialLoad.current.save?.audio ?? standaloneSettings.current.audio,
  );
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(
    initialLoad.current.save?.accessibility ?? standaloneSettings.current.accessibility,
  );

  const [activeOverlay, setActiveOverlay] = useState<ActiveOverlay>('none');
  const [showTitleSettings, setShowTitleSettings] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [portraitBlocked, setPortraitBlocked] = useState(false);
  const [dayBanner, setDayBanner] = useState<string | null>(null);

  // Live Morse signal state
  const [currentPattern, setCurrentPattern] = useState('');
  const [committedWord, setCommittedWord] = useState('');
  const [leverHoldState, setLeverHoldState] = useState({
    pressed: false,
    ms: 0,
    isDash: false,
  });
  const [statusFeedback, setStatusFeedback] = useState('');
  const [targetShip, setTargetShip] = useState<ShipRuntime | null>(null);
  const [incomingMorsePattern, setIncomingMorsePattern] = useState('');
  const [allVesselsResolved, setAllVesselsResolved] = useState(false);

  // Day 40 Multi-stage Flood Finale State
  const [day40Stage, setDay40Stage] = useState<Day40Stage>('A_ORDERS');
  const [showDay40Choice, setShowDay40Choice] = useState(false);
  const [showEpilogue, setShowEpilogue] = useState(false);

  // Refs for Phaser bridge closures
  const gameContainerRef = useRef<HTMLDivElement | null>(null);
  const phaserGameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<LighthouseScene | null>(null);
  const saveRef = useRef<CampaignSaveData | null>(saveData);
  const currentPatternRef = useRef('');
  const committedWordRef = useRef('');
  const letterTimerRef = useRef<number | null>(null);
  const wordTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  saveRef.current = saveData;
  currentPatternRef.current = currentPattern;
  committedWordRef.current = committedWord;

  const updateSave = useCallback((updater: (prev: CampaignSaveData) => CampaignSaveData) => {
    setSaveData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      persistCampaignSave(next);
      return next;
    });
  }, []);

  const clearMorseTimers = useCallback(() => {
    if (letterTimerRef.current !== null) {
      window.clearTimeout(letterTimerRef.current);
      letterTimerRef.current = null;
    }
    if (wordTimerRef.current !== null) {
      window.clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
    }
  }, []);

  const clearMorseBuffer = useCallback(() => {
    clearMorseTimers();
    currentPatternRef.current = '';
    committedWordRef.current = '';
    setCurrentPattern('');
    setCommittedWord('');
  }, [clearMorseTimers]);

  const transmitCommittedWord = useCallback(
    (wordToSend: string) => {
      const cmd = parseRecognizedCommand(wordToSend);
      if (!cmd) {
        soundEngine.playCommitChime(false);
        setStatusFeedback(`Unknown code "${wordToSend}" — tap Clear and check CHART.`);
        return;
      }

      const scene = sceneRef.current;
      if (!scene) return;

      const result = scene.getSimulation().applyCommand(cmd);
      soundEngine.playCommitChime(result.accepted);
      setStatusFeedback(result.feedback);
      if (result.ship) {
        setTargetShip({ ...result.ship });
      }

      const activeSave = saveRef.current;
      if (activeSave) {
        const entry: LogbookEntry = {
          id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          day: activeSave.currentDay,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          vesselName: result.ship?.name ?? 'Station',
          transmittedText: cmd,
          incidentType: cmd === 'SOS' ? 'distress' : 'command',
          summary: result.feedback,
          outcome: 'recorded',
        };
        updateSave((prev) => ({
          ...prev,
          logbook: [...prev.logbook, entry],
        }));
      }

      clearMorseBuffer();
    },
    [clearMorseBuffer, updateSave],
  );

  const commitCurrentLetter = useCallback(() => {
    const pattern = currentPatternRef.current;
    if (!pattern) return;
    const decoded = decodeMorseLetter(pattern);
    currentPatternRef.current = '';
    setCurrentPattern('');

    if (!decoded) {
      soundEngine.playCommitChime(false);
      setStatusFeedback(`Unrecognised Morse "${pattern}" — check Books.`);
      return;
    }

    soundEngine.playCommitChime(true);
    const nextWord = committedWordRef.current + decoded;
    committedWordRef.current = nextWord;
    setCommittedWord(nextWord);

    if (wordTimerRef.current !== null) {
      window.clearTimeout(wordTimerRef.current);
    }
    const recognized = parseRecognizedCommand(nextWord);
    if (recognized) {
      wordTimerRef.current = window.setTimeout(() => {
        if (committedWordRef.current === nextWord) {
          transmitCommittedWord(nextWord);
        }
      }, 1500);
    }
  }, [transmitCommittedWord]);

  const handleLeverSignal = useCallback(
    (symbol: '.' | '-') => {
      clearMorseTimers();
      const nextPattern = currentPatternRef.current + symbol;
      currentPatternRef.current = nextPattern;
      setCurrentPattern(nextPattern);

      letterTimerRef.current = window.setTimeout(() => {
        commitCurrentLetter();
      }, MORSE_TIMING.LETTER_COMMIT_PAUSE_MS);
    },
    [clearMorseTimers, commitCurrentLetter],
  );

  useEffect(() => {
    soundEngine.updateSettings(audioSettings);
    persistStandaloneSettings(audioSettings, accessibility);
    if (sceneRef.current) {
      sceneRef.current.setReducedMotion(accessibility.reducedMotion);
    }
  }, [audioSettings, accessibility]);

  const handleCloseShiftAndAdvance = useCallback(() => {
    const current = saveRef.current;
    if (!current) return;
    if (current.currentDay >= 40) {
      setActiveOverlay('none');
      if (!current.campaignComplete && day40Stage !== 'E_FINAL') {
        setShowDay40Choice(true);
      } else {
        setShowEpilogue(true);
      }
      return;
    }

    const nextDay = current.currentDay + 1;
    const nextCfg = getDayConfig(nextDay);
    saveRef.current = {
      ...current,
      currentDay: nextDay,
      faxReadForCurrentDay: false,
      completedDays: current.completedDays.includes(current.currentDay)
        ? current.completedDays
        : [...current.completedDays, current.currentDay],
    };

    updateSave((prev) => ({
      ...prev,
      currentDay: nextDay,
      faxReadForCurrentDay: false,
      completedDays: prev.completedDays.includes(prev.currentDay)
        ? prev.completedDays
        : [...prev.completedDays, prev.currentDay],
    }));

    setActiveOverlay('none');
    setAllVesselsResolved(false);
    setTargetShip(null);
    setIncomingMorsePattern('');
    setStatusFeedback('');
    clearMorseBuffer();

    sceneRef.current?.initDaySimulation(nextCfg);
    soundEngine.setWeatherAmbience(nextCfg.weather);
    soundEngine.playFaxPrint();
    setDayBanner(`DAY ${nextCfg.day} · ${nextCfg.title.toUpperCase()}`);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setDayBanner(null);
      bannerTimerRef.current = null;
    }, 2200);
  }, [clearMorseBuffer, day40Stage, updateSave]);

  // Desktop Spacebar support for operating the physical lever
  useEffect(() => {
    if (screen !== 'cabin') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (portraitBlocked) return;

      if (
        (e.key === 'l' || e.key === 'L') &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isEditingText
      ) {
        e.preventDefault();
        handleCloseShiftAndAdvance();
        return;
      }

      if (e.code === 'Space' && !e.repeat && activeOverlay === 'none' && !showManual) {
        e.preventDefault();
        sceneRef.current?.triggerKeyboardLever(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        sceneRef.current?.triggerKeyboardLever(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen, activeOverlay, showManual, portraitBlocked, handleCloseShiftAndAdvance]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        soundEngine.suspendOnHide();
        sceneRef.current?.setPaused(true);
      } else {
        soundEngine.resumeOnVisible();
        if (
          activeOverlay === 'none' &&
          !showManual &&
          !showDay40Choice &&
          !showEpilogue &&
          !portraitBlocked
        ) {
          sceneRef.current?.setPaused(false);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [activeOverlay, showManual, showDay40Choice, showEpilogue, portraitBlocked]);

  useEffect(() => {
    const paused =
      screen !== 'cabin' ||
      activeOverlay !== 'none' ||
      showManual ||
      showDay40Choice ||
      showEpilogue ||
      portraitBlocked;
    sceneRef.current?.setPaused(paused);
  }, [screen, activeOverlay, showManual, showDay40Choice, showEpilogue, portraitBlocked]);

  useEffect(() => {
    if (screen !== 'cabin' || !gameContainerRef.current || !saveRef.current) {
      return;
    }

    const currentDayCfg = getDayConfig(saveRef.current.currentDay);
    const scene = new LighthouseScene();
    sceneRef.current = scene;

    scene.configure(
      {
        onInteractDeskObject: (obj) => {
          if (obj === 'fax') {
            updateSave((prev) => ({ ...prev, faxReadForCurrentDay: true }));
          }
          setActiveOverlay(obj);
        },
        onLeverSignal: (symbol) => {
          handleLeverSignal(symbol);
        },
        onLeverPressStateChange: (pressed) => {
          if (pressed) {
            clearMorseTimers();
          }
          setLeverHoldState((prev) => ({ ...prev, pressed }));
        },
        onLeverHoldProgress: (ms, isDash) => {
          setLeverHoldState((prev) => ({ ...prev, ms, isDash }));
        },
        onShipSelected: (ship) => {
          setTargetShip({ ...ship });
          setIncomingMorsePattern(ship.signalMessageQueue);
          setStatusFeedback(`Selected: ${ship.name}`);
        },
        onShipIncomingMorse: (ship, morsePattern) => {
          setTargetShip({ ...ship });
          setIncomingMorsePattern(morsePattern);
        },
        onShipOutcome: (ship) => {
          const current = saveRef.current;
          if (!current) return;
          const entry: LogbookEntry = {
            id: `out_${ship.id}`,
            day: current.currentDay,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            vesselName: ship.name,
            transmittedText: ship.receivedCommands.join(', '),
            incidentType: ship.outcome === 'damaged' ? 'mistake' : 'routine',
            summary: ship.outcomeNote || `Passage completed (${ship.outcome}).`,
            outcome: ship.outcome === 'pending' ? 'safe' : ship.outcome,
          };

          updateSave((prev) => {
            const nextHistories = { ...prev.recurringHistories };
            if (ship.isRecurring && nextHistories[ship.shipId]) {
              const old = nextHistories[ship.shipId];
              nextHistories[ship.shipId] = {
                ...old,
                encountersCount: old.encountersCount + 1,
                lastOutcome: ship.outcome === 'pending' ? 'safe' : ship.outcome,
                lastDaySeen: prev.currentDay,
                notes: [...old.notes.slice(-4), `Day ${prev.currentDay}: ${ship.outcome}`],
              };
            }
            return {
              ...prev,
              recurringHistories: nextHistories,
              logbook: [...prev.logbook, entry],
            };
          });
          setStatusFeedback(`${ship.name}: ${ship.outcomeNote}`);
        },
        onTargetShipUpdate: (ship) => {
          if (ship) {
            setTargetShip({ ...ship });
            setIncomingMorsePattern(ship.signalMessageQueue);
          } else {
            setTargetShip(null);
            setIncomingMorsePattern('');
          }
        },
        onAllVesselsResolved: () => {
          setAllVesselsResolved(true);
          setTargetShip(null);
          setIncomingMorsePattern('');
          setStatusFeedback('All ships cleared. Tap LOGBOOK to close shift.');
        },
      },
      currentDayCfg,
      accessibility.reducedMotion,
    );

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: gameContainerRef.current,
      width: VIRTUAL_WIDTH,
      height: VIRTUAL_HEIGHT,
      backgroundColor: '#0e1314',
      pixelArt: true,
      roundPixels: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [scene],
    });
    phaserGameRef.current = game;

    soundEngine.startAmbience(currentDayCfg.weather);
    soundEngine.playFaxPrint();
    setDayBanner(`DAY ${currentDayCfg.day} · ${currentDayCfg.title.toUpperCase()}`);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setDayBanner(null);
      bannerTimerRef.current = null;
    }, 2200);

    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }
      clearMorseTimers();
      soundEngine.cancelHiddenGrowl();
      game.destroy(true);
      phaserGameRef.current = null;
      sceneRef.current = null;
    };
  }, [screen]);

  const currentDayNum = saveData?.currentDay ?? 1;
  useEffect(() => {
    if (screen !== 'cabin' || !saveData) return;
    const cfg = getDayConfig(saveData.currentDay);
    const timers: number[] = [];

    if (cfg.hasHiddenGrowl && !saveData.growlPlayedForDays.includes(cfg.day)) {
      const growlTimer = window.setTimeout(() => {
        soundEngine.playHiddenLeaveGrowl();
        updateSave((prev) =>
          prev.growlPlayedForDays.includes(cfg.day)
            ? prev
            : { ...prev, growlPlayedForDays: [...prev.growlPlayedForDays, cfg.day] },
        );
      }, 13500);
      timers.push(growlTimer);
    }

    if (cfg.day === 40 && !saveData.campaignComplete) {
      setDay40Stage('A_ORDERS');

      const tStageB = window.setTimeout(() => {
        setDay40Stage('B_STORM');
        if (cfg.weatherShiftMidShift) {
          sceneRef.current?.setWeather({
            ...cfg.weather,
            ...cfg.weatherShiftMidShift,
          });
          setStatusFeedback('Storm intensifying outside the window.');
        }
      }, 14000);

      const tStageC = window.setTimeout(() => {
        setDay40Stage('C_FLOODING');
        soundEngine.playFloodCreak();
        sceneRef.current?.setFloodLevel(0.28);
        setStatusFeedback('Floodwater seeping across the cabin floor.');
      }, 24000);

      const tStageD = window.setTimeout(() => {
        sceneRef.current?.setFloodLevel(0.45);
        setDay40Stage('D_DECISION');
        setShowDay40Choice(true);
      }, 34000);

      timers.push(tStageB, tStageC, tStageD);
    }

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [screen, currentDayNum]);

  useEffect(() => {
    if (
      screen === 'cabin' &&
      currentDayNum === 40 &&
      day40Stage === 'E_FINAL' &&
      allVesselsResolved &&
      !showEpilogue
    ) {
      sceneRef.current?.setFloodLevel(0.88);
      soundEngine.playFloodCreak();
      const tFade = window.setTimeout(() => {
        sceneRef.current?.setBeaconFailed(true);
        soundEngine.stopLeverTone();
      }, 1400);
      const tEpilogue = window.setTimeout(() => {
        updateSave((prev) => ({
          ...prev,
          campaignComplete: true,
          completedDays: prev.completedDays.includes(40)
            ? prev.completedDays
            : [...prev.completedDays, 40],
        }));
        setDay40Stage('F_EPILOGUE');
        setShowEpilogue(true);
      }, 3400);
      return () => {
        window.clearTimeout(tFade);
        window.clearTimeout(tEpilogue);
      };
    }
  }, [screen, currentDayNum, day40Stage, allVesselsResolved, showEpilogue, updateSave]);

  const handleStartNewGame = () => {
    clearCampaignSave();
    const fresh = createNewCampaignSave(audioSettings, accessibility);
    persistCampaignSave(fresh);
    setSaveData(fresh);
    setShowDay40Choice(false);
    setShowEpilogue(false);
    setAllVesselsResolved(false);
    setTargetShip(null);
    setIncomingMorsePattern('');
    setStatusFeedback('');
    clearMorseBuffer();
    setScreen('cabin');
  };

  const handleContinueGame = () => {
    if (!saveData) return;
    if (saveData.campaignComplete) {
      setShowEpilogue(true);
    }
    setAllVesselsResolved(false);
    setTargetShip(null);
    setIncomingMorsePattern('');
    setStatusFeedback('');
    clearMorseBuffer();
    setScreen('cabin');
  };

  const handleDay40Choice = (choice: Exclude<Day40Choice, 'none'>) => {
    setShowDay40Choice(false);
    updateSave((prev) => ({ ...prev, day40Choice: choice }));

    if (choice === 'save_mechanism') {
      const affected = sceneRef.current?.getSimulation().abandonRemainingShips() ?? [];
      if (affected.length > 0) {
        const abandonedLogs: LogbookEntry[] = affected.map((s) => ({
          id: `abn_${s.id}`,
          day: 40,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          vesselName: s.name,
          transmittedText: s.receivedCommands.join(', '),
          incidentType: 'distress',
          summary: s.outcomeNote,
          outcome: 'abandoned',
        }));
        updateSave((prev) => ({
          ...prev,
          campaignComplete: true,
          completedDays: [...new Set([...prev.completedDays, 40])],
          logbook: [...prev.logbook, ...abandonedLogs],
        }));
      } else {
        updateSave((prev) => ({
          ...prev,
          campaignComplete: true,
          completedDays: [...new Set([...prev.completedDays, 40])],
        }));
      }
      setDay40Stage('F_EPILOGUE');
      setShowEpilogue(true);
    } else {
      setDay40Stage('E_FINAL');
      sceneRef.current?.setFloodLevel(0.66);
      setStatusFeedback('Remain at the lever — guide the final ships clear.');
    }
  };

  const activeDayCfg = getDayConfig(saveData?.currentDay ?? 1);
  const effectiveWeather =
    activeDayCfg.day === 40 &&
    day40Stage !== 'A_ORDERS' &&
    activeDayCfg.weatherShiftMidShift
      ? { ...activeDayCfg.weather, ...activeDayCfg.weatherShiftMidShift }
      : activeDayCfg.weather;

  const guidanceHint = !saveData?.faxReadForCurrentDay
    ? 'Step 1: Tap FAX on the left desk to read today’s orders.'
    : allVesselsResolved
      ? 'Step 3: Channel clear — tap LOGBOOK on the desk to close your shift.'
      : 'Step 2: Watch the window & tap/hold the LEVER (or Space) to send Morse.';

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#11161a] ${
        accessibility.highContrast ? 'high-contrast-mode' : ''
      }`}
    >
      {screen === 'title' ? (
        <TitleScreen
          existingSave={saveData}
          corruptedSaveFound={initialLoad.current.corrupted}
          storageAvailable={initialLoad.current.storageAvailable}
          onContinue={handleContinueGame}
          onNewGame={handleStartNewGame}
          onOpenSettings={() => setShowTitleSettings(true)}
          onOpenManual={() => setShowManual(true)}
        />
      ) : (
        <>
          <div
            ref={gameContainerRef}
            className="h-full w-full flex items-center justify-center bg-[#0e1314]"
          />

          <CabinHUD
            day={activeDayCfg.day}
            dayTitle={activeDayCfg.title}
            shiftStatus={allVesselsResolved ? 'Channel Clear' : 'Watch Active'}
            guidanceHint={guidanceHint}
            targetShip={targetShip}
            incomingMorsePattern={incomingMorsePattern}
            currentPattern={currentPattern}
            committedWord={committedWord}
            leverHoldState={leverHoldState}
            statusFeedback={statusFeedback}
            muted={audioSettings.muted}
            faxUnread={!saveData?.faxReadForCurrentDay}
            allVesselsResolved={allVesselsResolved}
            onClearPattern={clearMorseBuffer}
            onCommitLetter={commitCurrentLetter}
            onSendWord={() => transmitCommittedWord(committedWord)}
            onReplaySignal={() => {
              const s = sceneRef.current?.getSimulation().replayIncomingSignal(targetShip?.id);
              if (s) setStatusFeedback(`Replaying signal from ${s.name}`);
            }}
            onOpenBooks={() => setActiveOverlay('inventory')}
            onOpenChart={() => setActiveOverlay('chart')}
            onOpenFax={() => {
              updateSave((prev) => ({ ...prev, faxReadForCurrentDay: true }));
              sceneRef.current?.setFaxRead();
              setActiveOverlay('fax');
            }}
            onOpenLogbook={() => setActiveOverlay('logbook')}
            onOpenManual={() => setShowManual(true)}
            onToggleMute={() =>
              setAudioSettings((prev) => ({ ...prev, muted: !prev.muted }))
            }
            onOpenSettings={() => setActiveOverlay('settings')}
          />

          {dayBanner && (
            <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center">
              <div className="border border-[#5c4a32] bg-[#14171be6] px-4 py-1.5 font-pixel text-xs sm:text-sm text-[#e8c682] shadow-lg">
                {dayBanner}
              </div>
            </div>
          )}

          {activeOverlay === 'fax' && (
            <FaxModal
              fax={activeDayCfg.fax}
              largeText={accessibility.largeText}
              onClose={() => setActiveOverlay('none')}
            />
          )}

          {activeOverlay === 'chart' && (
            <InstructionChartModal
              largeText={accessibility.largeText}
              onClose={() => setActiveOverlay('none')}
            />
          )}

          {activeOverlay === 'weather' && (
            <WeatherModal
              day={activeDayCfg.day}
              weather={effectiveWeather}
              largeText={accessibility.largeText}
              onClose={() => setActiveOverlay('none')}
            />
          )}

          {activeOverlay === 'inventory' && (
            <InventoryModal
              largeText={accessibility.largeText}
              onClose={() => setActiveOverlay('none')}
            />
          )}

          {activeOverlay === 'logbook' && saveData && (
            <LogbookModal
              day={activeDayCfg.day}
              weather={effectiveWeather}
              entries={saveData.logbook}
              allVesselsResolved={allVesselsResolved}
              isQuietDay={activeDayCfg.isQuietDay}
              faxRead={saveData.faxReadForCurrentDay}
              largeText={accessibility.largeText}
              onAddNote={(note) => {
                const entry: LogbookEntry = {
                  id: `note_${Date.now()}`,
                  day: activeDayCfg.day,
                  timestamp: new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  vesselName: 'Keeper Note',
                  transmittedText: '',
                  incidentType: 'report',
                  summary: note,
                  outcome: 'recorded',
                };
                updateSave((prev) => ({ ...prev, logbook: [...prev.logbook, entry] }));
              }}
              onCloseShift={handleCloseShiftAndAdvance}
              onCloseModal={() => setActiveOverlay('none')}
            />
          )}

          {activeOverlay === 'settings' && (
            <SettingsModal
              audio={audioSettings}
              accessibility={accessibility}
              inGame
              onUpdateAudio={(next) => {
                setAudioSettings(next);
                updateSave((prev) => ({ ...prev, audio: next }));
              }}
              onUpdateAccessibility={(next) => {
                setAccessibility(next);
                updateSave((prev) => ({ ...prev, accessibility: next }));
              }}
              onReturnToTitle={() => {
                setActiveOverlay('none');
                setScreen('title');
              }}
              onClose={() => setActiveOverlay('none')}
            />
          )}

          {showDay40Choice && (
            <Day40ChoiceModal
              remainingVesselsCount={
                sceneRef.current
                  ?.getSimulation()
                  .ships.filter((s) => s.navState !== 'cleared').length ?? 0
              }
              onChoose={handleDay40Choice}
            />
          )}

          {showEpilogue && saveData && (
            <EpilogueModal
              save={saveData}
              onReturnToTitle={() => {
                setShowEpilogue(false);
                setScreen('title');
              }}
              onStartNewCampaign={handleStartNewGame}
            />
          )}
        </>
      )}

      {screen === 'title' && showTitleSettings && (
        <SettingsModal
          audio={audioSettings}
          accessibility={accessibility}
          inGame={false}
          onUpdateAudio={setAudioSettings}
          onUpdateAccessibility={setAccessibility}
          onClose={() => setShowTitleSettings(false)}
        />
      )}

      {showManual && <FieldManualModal onClose={() => setShowManual(false)} />}

      <LandscapeGuard onBlockedChange={setPortraitBlocked} />
    </div>
  );
}

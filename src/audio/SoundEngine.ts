import { encodeTextToMorse } from '../data/morse';
import { AudioSettings, WeatherState } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private oceanSource: AudioBufferSourceNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private signalOsc: OscillatorNode | null = null;
  private signalGain: GainNode | null = null;

  private settings: AudioSettings = {
    masterVolume: 0.75,
    ambienceVolume: 0.6,
    muted: false,
  };

  private ambienceRunning = false;
  private growlTimers: number[] = [];

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.ambienceGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.ambienceGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.applyVolumes();
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.ambienceGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambienceVolume * 0.42, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(0.75, now, 0.04);
  }

  public startAmbience(weather: WeatherState): void {
    this.init();
    if (!this.ctx || !this.ambienceGain) return;

    if (!this.ambienceRunning) {
      this.ambienceRunning = true;
      const sampleRate = this.ctx.sampleRate;
      const bufferSize = sampleRate * 3;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.8;
      }

      // Ocean surf loop
      this.oceanSource = this.ctx.createBufferSource();
      this.oceanSource.buffer = noiseBuffer;
      this.oceanSource.loop = true;

      this.oceanFilter = this.ctx.createBiquadFilter();
      this.oceanFilter.type = 'lowpass';
      this.oceanFilter.frequency.value = 340;

      // Subtle slow wave swell LFO
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 130;
      lfo.connect(lfoGain);
      lfoGain.connect(this.oceanFilter.frequency);
      lfo.start();

      const oceanLocalGain = this.ctx.createGain();
      oceanLocalGain.gain.value = 0.45;
      this.oceanSource.connect(this.oceanFilter);
      this.oceanFilter.connect(oceanLocalGain);
      oceanLocalGain.connect(this.ambienceGain);
      this.oceanSource.start();

      // Rain / wind filtered noise
      const rainBuffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const rainData = rainBuffer.getChannelData(0);
      for (let i = 0; i < rainData.length; i++) {
        rainData[i] = Math.random() * 2 - 1;
      }

      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = rainBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1400;
      rainFilter.Q.value = 0.7;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.ambienceGain);
      rainSrc.start();

      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = noiseBuffer;
      windSrc.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 260;
      windFilter.Q.value = 2.2;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.05;
      windSrc.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.ambienceGain);
      windSrc.start();
    }

    this.setWeatherAmbience(weather);
  }

  public setWeatherAmbience(weather: WeatherState): void {
    if (!this.ctx || !this.rainGain || !this.windGain) return;
    const now = this.ctx.currentTime;
    const rainTarget =
      weather.condition === 'STORM' ? 0.24 : weather.condition === 'RAIN' ? 0.16 : 0.0;
    const windTarget = 0.05 + weather.roughness * 0.24;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.5);
    this.windGain.gain.setTargetAtTime(windTarget, now, 0.5);
  }

  public playLeverClick(down: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(down ? 170 : 230, now);
    osc.frequency.exponentialRampToValueAtTime(down ? 72 : 110, now + 0.045);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public startLeverTone(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    this.stopLeverTone();
    const now = this.ctx.currentTime;
    this.signalOsc = this.ctx.createOscillator();
    this.signalGain = this.ctx.createGain();
    this.signalOsc.type = 'sine';
    this.signalOsc.frequency.setValueAtTime(510, now);
    this.signalGain.gain.setValueAtTime(0.001, now);
    this.signalGain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    this.signalOsc.connect(this.signalGain);
    this.signalGain.connect(this.sfxGain);
    this.signalOsc.start(now);
  }

  public stopLeverTone(): void {
    if (!this.ctx) return;
    if (this.signalGain && this.signalOsc) {
      const now = this.ctx.currentTime;
      const g = this.signalGain;
      const o = this.signalOsc;
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0.0001, now, 0.012);
      setTimeout(() => {
        try {
          o.stop();
          o.disconnect();
          g.disconnect();
        } catch {
          // ignore already stopped
        }
      }, 60);
      this.signalOsc = null;
      this.signalGain = null;
    }
  }

  public playShipSignalBeep(isDash: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = isDash ? 0.16 : 0.065;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playFaxPrint(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 8; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i % 2 === 0 ? 310 : 265, t);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  public playCommitChime(valid: boolean): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(valid ? 420 : 165, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playFloodCreak(): void {
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.65);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  /**
   * Part 5.1: Optional subtle underwater low growl encoding International Morse "LEAVE"
   * (".-.. . .- ...- ."). Never labelled, never shown in UI, blends into ocean ambience.
   */
  public playHiddenLeaveGrowl(): void {
    this.init();
    if (!this.ctx || !this.ambienceGain) return;
    this.cancelHiddenGrowl();

    const pattern = encodeTextToMorse('LEAVE'); // ".-.. . .- ...- ."
    const unitMs = 210; // ~0.21s dot, ~0.63s dash, 1u intra, 3u inter-letter
    let offsetMs = 400;

    const tokens = pattern.split(' ');
    tokens.forEach((letter, letterIdx) => {
      for (let i = 0; i < letter.length; i++) {
        const sym = letter[i];
        const durMs = sym === '-' ? unitMs * 3 : unitMs;
        const tId = window.setTimeout(() => {
          this.triggerGrowlPulse(durMs / 1000);
        }, offsetMs);
        this.growlTimers.push(tId);
        offsetMs += durMs + unitMs; // 1 unit intra-letter gap
      }
      if (letterIdx < tokens.length - 1) {
        offsetMs += unitMs * 2; // +1 already added = 3 units inter-letter gap
      }
    });
  }

  private triggerGrowlPulse(durationSec: number): void {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(52, now);
    osc2.frequency.setValueAtTime(38, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(115, now);

    // Subtle level blended beneath ocean waves
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.045);
    gain.gain.setValueAtTime(0.095, now + Math.max(0.05, durationSec - 0.04));
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambienceGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.03);
    osc2.stop(now + durationSec + 0.03);
  }

  public cancelHiddenGrowl(): void {
    this.growlTimers.forEach((id) => window.clearTimeout(id));
    this.growlTimers = [];
  }

  public suspendOnHide(): void {
    this.stopLeverTone();
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public resumeOnVisible(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }
}

export const soundEngine = new SoundEngine();

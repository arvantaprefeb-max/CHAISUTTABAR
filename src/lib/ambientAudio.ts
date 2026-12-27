/**
 * Warm, clearly audible Web Audio API lo-fi café electric-piano synthesizer.
 * Designed to avoid iOS/Android gesture race conditions by reusing a single
 * AudioContext and never thrashing close()/create() during simultaneous events.
 */

interface AmbientPreset {
  bpm: number;
  chords: number[][];
  filterHz: number;
  melody: number[];
}

const PRESETS: Record<string, AmbientPreset> = {
  'synth://rainy-chai': {
    bpm: 72,
    filterHz: 1350,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ],
    melody: [523.25, 493.88, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63],
  },
  'synth://evening-acoustic': {
    bpm: 76,
    filterHz: 1450,
    chords: [
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [196.0, 246.94, 349.23, 440.0],  // G9
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 277.18, 329.63, 392.0],  // A7
    ],
    melody: [587.33, 523.25, 440.0, 392.0, 493.88, 440.0, 392.0, 349.23],
  },
  'synth://sunday-lofi': {
    bpm: 64,
    filterHz: 1180,
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [246.94, 293.66, 392.0, 493.88], // G/B
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [196.0, 246.94, 293.66, 329.63], // Em7/G
    ],
    melody: [440.0, 392.0, 329.63, 293.66, 329.63, 392.0, 440.0, 392.0],
  },
};

export class AmbientCafeSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private chordIndex = 0;
  private stepIndex = 0;
  private isPlaying = false;
  private muted = false;
  private currentPresetUrl = 'synth://rainy-chai';
  private readonly targetGain = 0.42;

  private ensureContext(): AudioContext | null {
    if (this.ctx && this.ctx.state !== 'closed') {
      return this.ctx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.targetGain;
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    return ctx;
  }

  private playBeat(preset: AmbientPreset): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const beatSec = 60 / preset.bpm;
    const step = this.stepIndex;
    this.stepIndex += 1;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = preset.filterHz;
    filter.connect(master);

    // Play warm chord pad on every 4-beat bar
    if (step % 4 === 0) {
      const notes = preset.chords[this.chordIndex % preset.chords.length];
      this.chordIndex += 1;
      const dur = beatSec * 4.2;

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const noteGain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = idx % 2 === 0 ? -3 : 3;

        overtone.type = 'sine';
        overtone.frequency.value = freq * 2;
        const overGain = ctx.createGain();
        overGain.gain.value = 0.14;

        const stagger = idx * 0.06;
        noteGain.gain.setValueAtTime(0.0001, now + stagger);
        noteGain.gain.linearRampToValueAtTime(0.22 / notes.length, now + stagger + 0.18);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(noteGain);
        overtone.connect(overGain);
        overGain.connect(noteGain);
        noteGain.connect(filter);

        osc.start(now + stagger);
        overtone.start(now + stagger);
        osc.stop(now + dur + 0.05);
        overtone.stop(now + dur + 0.05);
      });
    }

    // Play gentle lo-fi Rhodes melody note on beats 0 and 2
    if (step % 2 === 0) {
      const mFreq = preset.melody[(step / 2) % preset.melody.length];
      const mOsc = ctx.createOscillator();
      const mGain = ctx.createGain();
      mOsc.type = 'sine';
      mOsc.frequency.value = mFreq;
      mGain.gain.setValueAtTime(0.0001, now + 0.05);
      mGain.gain.linearRampToValueAtTime(0.11, now + 0.09);
      mGain.gain.exponentialRampToValueAtTime(0.0001, now + beatSec * 1.9);
      mOsc.connect(mGain);
      mGain.connect(filter);
      mOsc.start(now + 0.05);
      mOsc.stop(now + beatSec * 2.0);
    }
  }

  /**
   * Starts playback synchronously inside a user gesture when possible.
   * Returns true if the AudioContext is actively running.
   */
  start(presetUrl: string): boolean {
    this.currentPresetUrl = presetUrl;
    const preset = PRESETS[presetUrl] || PRESETS['synth://rainy-chai'];
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }

    this.isPlaying = true;
    this.setMuted(this.muted);

    if (ctx.state === 'running') {
      this.playBeat(preset);
      const beatMs = (60 / preset.bpm) * 1000;
      this.timerId = window.setInterval(() => {
        if (!this.isPlaying) return;
        this.playBeat(PRESETS[this.currentPresetUrl] || PRESETS['synth://rainy-chai']);
      }, beatMs);
      return true;
    }

    // If still suspended right now, attach one-time state listener to begin once resumed
    const onState = () => {
      if (ctx.state === 'running' && this.isPlaying && this.timerId === null) {
        this.playBeat(PRESETS[this.currentPresetUrl] || PRESETS['synth://rainy-chai']);
        const beatMs = (60 / (PRESETS[this.currentPresetUrl] || PRESETS['synth://rainy-chai']).bpm) * 1000;
        this.timerId = window.setInterval(() => {
          if (!this.isPlaying) return;
          this.playBeat(PRESETS[this.currentPresetUrl] || PRESETS['synth://rainy-chai']);
        }, beatMs);
      }
    };
    ctx.onstatechange = onState;
    return false;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.targetGain,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  isRunning(): boolean {
    return this.isPlaying && this.ctx !== null && this.ctx.state === 'running';
  }

  pause(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  stop(): void {
    this.pause();
    this.chordIndex = 0;
    this.stepIndex = 0;
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
  }
}

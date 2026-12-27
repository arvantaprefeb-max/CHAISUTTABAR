/**
 * Gentle Web Audio API ambient lo-fi café synthesizer used for built-in
 * royalty-free café soundscapes until the admin uploads custom audio files.
 */

interface AmbientPreset {
  bpm: number;
  chords: number[][];
  filterHz: number;
  wave: OscillatorType;
}

const PRESETS: Record<string, AmbientPreset> = {
  'synth://rainy-chai': {
    bpm: 56,
    filterHz: 620,
    wave: 'triangle',
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ],
  },
  'synth://evening-acoustic': {
    bpm: 64,
    filterHz: 760,
    wave: 'sine',
    chords: [
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [196.0, 246.94, 349.23, 440.0],  // G9
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 277.18, 329.63, 392.0],  // A7
    ],
  },
  'synth://sunday-lofi': {
    bpm: 50,
    filterHz: 520,
    wave: 'sine',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [246.94, 293.66, 392.0, 493.88], // G/B
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [196.0, 246.94, 293.66, 329.63], // Em7/G
    ],
  },
};

export class AmbientCafeSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private chordIndex = 0;
  private isPlaying = false;
  private muted = false;

  start(presetUrl: string): void {
    this.stop();
    const preset = PRESETS[presetUrl] || PRESETS['synth://rainy-chai'];

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.14;
    this.masterGain.connect(this.ctx.destination);

    this.chordIndex = 0;
    this.isPlaying = true;

    const beatMs = (60 / preset.bpm) * 4 * 1000;
    const playChord = () => {
      if (!this.isPlaying || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const duration = beatMs / 1000;
      const notes = preset.chords[this.chordIndex % preset.chords.length];
      this.chordIndex += 1;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = preset.filterHz;
      filter.connect(this.masterGain);

      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        osc.type = preset.wave;
        osc.frequency.value = freq;
        osc.detune.value = (idx % 2 === 0 ? -4 : 4);

        const stagger = idx * 0.09;
        noteGain.gain.setValueAtTime(0.0001, now + stagger);
        noteGain.gain.exponentialRampToValueAtTime(0.18 / notes.length, now + stagger + 0.6);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.8);

        osc.connect(noteGain);
        noteGain.connect(filter);
        osc.start(now + stagger);
        osc.stop(now + duration + 1.0);
      });
    };

    playChord();
    this.timerId = window.setInterval(playChord, beatMs);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.14, this.ctx.currentTime, 0.08);
    }
  }

  stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

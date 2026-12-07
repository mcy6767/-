// Environmental foley and the live mix for the chamber score.
(() => {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.windGain = null;
      this.windFilter = null;
      this.muted = false;
      this.chamber = null;
    }

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return true;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        const ctx = new AC();
        const master = ctx.createGain();
        master.gain.value = this.muted ? 0 : 0.72;
        master.connect(ctx.destination);
        this.chamber = new window.TracesChamberMusic(ctx, master);

        const length = Math.floor(ctx.sampleRate * 1.8);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
        }

        const windSrc = ctx.createBufferSource();
        windSrc.buffer = buffer;
        windSrc.loop = true;
        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 320;
        windFilter.Q.value = 0.85;
        const windGain = ctx.createGain();
        windGain.gain.value = 0.0001;
        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(master);
        windSrc.start();

        this.ctx = ctx;
        this.master = master;
        this.noiseBuffer = buffer;
        this.windFilter = windFilter;
        this.windGain = windGain;
        return true;
      } catch {
        return false;
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted && this.chamber) {
        this.chamber.select(null);
        this.chamber.clearCues();
      }
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
      }
      return this.muted;
    }

    resetScore() { this.chamber?.reset(); }

    playCue(key, duck = true) {
      if (!this.muted) this.chamber?.cue(key, duck);
    }

    setAmbient(haze, active, zone, night, performMode = false) {
      if (!this.ctx || !this.windGain || !this.windFilter) return;
      const now = this.ctx.currentTime;
      const section = zone === 'road' && night ? 'nightRoad' : zone;
      if (performMode) {
        this.chamber.select(null, 1.6);
      } else {
        const resumeFade = this._wasPerform ? 1.4 : .18;
        this.chamber.select(active && !this.muted ? section : null, active && !this.muted ? resumeFade : .09);
      }
      this._wasPerform = performMode;
      const level = active ? ((0.009 + Math.min(1, haze) * 0.095) * (performMode ? 0.35 : 1)) : 0.0001;
      const freq = 225 + Math.min(1, haze) * 270;
      this.windGain.gain.setTargetAtTime(level, now, performMode ? 0.45 : 0.14);
      this.windFilter.frequency.setTargetAtTime(freq, now, 0.16);
    }

    burstNoise(duration, filterType, freqStart, freqEnd, q, peakGain, delay = 0) {
      if (!this.ensure() || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(freqStart, t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peakGain, t + Math.min(0.018, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t, Math.random() * 0.8, duration + 0.03);
    }

    step(surface, sprint) {
      const vol = sprint ? 0.20 : 0.15;
      const jitter = 0.92 + Math.random() * 0.16;
      if (surface === 'snow') {
        this.burstNoise(0.11, 'bandpass', 1850 * jitter, 980 * jitter, 1.5, vol);
        this.burstNoise(.056, 'lowpass', 330, 220, .7, vol * .65);
      } else if (surface === 'sand') {
        this.burstNoise(0.14, 'bandpass', 1100 * jitter, 520 * jitter, 1.1, vol * 0.9);
        this.burstNoise(.064, 'lowpass', 290, 195, .7, vol * .60);
      } else if (surface === 'stone') {
        this.burstNoise(0.06, 'highpass', 1500 * jitter, 1050, .85, vol * 1.22);
        this.burstNoise(.045, 'bandpass', 700, 570, .85, vol * .92);
      } else {
        this.burstNoise(0.08, 'bandpass', 1450 * jitter, 760 * jitter, 1.4, vol * 0.9);
        this.burstNoise(.050, 'lowpass', 410, 255, .75, vol * .78);
      }
    }

    jump() {
      this.burstNoise(0.16, 'bandpass', 520, 1380, 1.2, 0.13);
      this.burstNoise(.065, 'lowpass', 360, 215, .7, .082);
    }

    land(impact, surface) {
      const power = Math.max(0.35, Math.min(1.25, impact / 8));
      this.burstNoise(.13, 'lowpass', 360, 140, .75, .26 * power);
      this.burstNoise(0.15, 'bandpass', surface === 'snow' ? 1600 : 950, 420, 1.2, 0.11 * power);
    }

    scan() {
      this.playCue('scan');
      this.burstNoise(.29, 'bandpass', 900, 2300, 1.1, .030);
    }

    reveal() { this.playCue('reveal'); }

    calm() {
      this.playCue('calm');
      this.burstNoise(.48, 'lowpass', 1250, 180, .9, .075);
    }

    relic(stage) { this.playCue(stage === 1 ? 'lens' : 'stone'); }

    stele() { this.playCue('stele', false); }

    heartbeat(strength) {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx;
      // Two short, fixed-pitch knocks. The higher partial also carries on small speakers.
      for (const [delay, pitch, level] of [[0, 82, 1], [.22, 108, .64]]) {
        const t = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = pitch;
        gain.gain.setValueAtTime(.0001, t);
        gain.gain.exponentialRampToValueAtTime((.115 + .15 * strength) * level, t + .014);
        gain.gain.exponentialRampToValueAtTime(.0001, t + .15);
        osc.connect(gain);gain.connect(this.master);
        osc.onended = () => { osc.disconnect();gain.disconnect(); };
        osc.start(t);osc.stop(t + .16);
      }
    }

    spring() {
      if (!this.muted) this.chamber?.finish();
      this.burstNoise(1.2, 'bandpass', 650, 1250, 1.3, .065, .12);
    }

    rustle(snow) {
      if (!this.ctx || this.muted) return;
      const f = snow ? 2800 : 1850;
      this.burstNoise(0.11, 'bandpass', f, f * 0.68, 1.6, 0.074, 0);
    }

    timeShift(night) {
      this.playCue(night ? 'night' : 'dusk', false);
      this.burstNoise(.36, 'lowpass', 620, 260, .8, .025, .04);
    }

    chime() { this.playCue('chime', false); }

    // Tactile parchment notebook sound: 'open' | 'flip' | 'close'
    pageTurn(kind = 'flip') {
      if (!this.ensure() || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime;
      if (kind === 'open') {
        this.burstNoise(0.22, 'bandpass', 1500, 3400, 1.4, 0.11, 0.01);
        this.burstNoise(0.11, 'lowpass', 360, 140, 0.8, 0.08, 0);
      } else if (kind === 'close') {
        this.burstNoise(0.14, 'bandpass', 2500, 1050, 1.5, 0.095, 0);
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(128, t + 0.05);
        osc.frequency.exponentialRampToValueAtTime(54, t + 0.14);
        g.gain.setValueAtTime(0.0001, t + 0.05);
        g.gain.linearRampToValueAtTime(0.085, t + 0.065);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        osc.connect(g); g.connect(this.master);
        osc.onended = () => { osc.disconnect(); g.disconnect(); };
        osc.start(t + 0.05); osc.stop(t + 0.16);
      } else {
        // Crisp two-stage paper flip swoosh
        this.burstNoise(0.12, 'bandpass', 2200, 3800, 1.6, 0.105, 0);
        this.burstNoise(0.08, 'bandpass', 1700, 950, 1.8, 0.065, 0.065);
      }
    }

    // Desert Musical Stone Circle: 7 notes (0..6 = Do..Si) x 3 registers (0=Low C3..B3, 1=Mid C4..B4, 2=High C5..B5)
    playStoneNote(noteIndex, registerIndex = 1) {
      if (!this.ensure() || this.muted) return;
      const idx = Math.max(0, Math.min(6, noteIndex | 0));
      const reg = Math.max(0, Math.min(2, registerIndex | 0));
      const baseFreqs = [130.81, 146.83, 164.81, 174.61, 196.00, 220.00, 246.94];
      const freq = baseFreqs[idx] * (2 ** reg);
      const ctx = this.ctx, t = ctx.currentTime;
      const dur = 2.25 - reg * 0.35;
      const vol = reg === 0 ? 0.34 : reg === 1 ? 0.30 : 0.25;

      const out = ctx.createGain();
      out.gain.value = 1;
      if (ctx.createStereoPanner) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = ((idx / 6) - 0.5) * 1.1;
        out.connect(pan);
        pan.connect(this.master);
      } else {
        out.connect(this.master);
      }

      const partials = [
        { type: 'sine', mult: 1.0, amp: 1.0, decay: dur },
        { type: 'triangle', mult: 1.0, amp: 0.24, decay: dur * 0.65 },
        { type: 'sine', mult: 2.0, amp: reg === 0 ? 0.28 : 0.18, decay: dur * 0.42 },
        { type: 'sine', mult: 3.0, amp: 0.08, decay: 0.42 }
      ];
      for (const p of partials) {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(freq * p.mult, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * p.amp, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
        osc.connect(g); g.connect(out);
        osc.onended = () => { osc.disconnect(); g.disconnect(); };
        osc.start(t); osc.stop(t + p.decay + 0.03);
      }
      // Subtle stone mallet strike transient
      this.burstNoise(0.028, 'bandpass', Math.min(4800, freq * 2.4), Math.min(2600, freq * 1.2), 1.8, 0.055);
    }

    splash() {
      if (!this.ctx || this.muted) return;
      this.burstNoise(0.22, 'bandpass', 950, 2200, 1.4, 0.135);
      this.burstNoise(.12, 'lowpass', 550, 190, .8, .095, .03);
    }

    // Ancient bronze sluice gate opening: gear rumble + rushing water + ascending harmonic chime (1..3 gates)
    sluiceOpen(openedCount = 1) {
      if (!this.ensure() || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime;
      // Heavy bronze gear turn rumble
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(92, t);
      osc.frequency.exponentialRampToValueAtTime(142, t + 0.58);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      osc.connect(g); g.connect(this.master);
      osc.onended = () => { osc.disconnect(); g.disconnect(); };
      osc.start(t); osc.stop(t + 0.75);
      // Rushing spillway water release
      this.burstNoise(1.05, 'bandpass', 420, 1550, 1.15, 0.14, 0.18);
      this.burstNoise(0.75, 'lowpass', 580, 220, 0.8, 0.11, 0.22);
      // Ascending aqueduct rune harmonic chime (scales with 1, 2, or 3 opened sluices)
      const chord = openedCount >= 3 ? [293.66, 440, 587.33, 739.99, 880]
        : openedCount === 2 ? [293.66, 440, 587.33]
        : [293.66, 440];
      chord.forEach((freq, i) => {
        const dt = 0.26 + i * 0.11;
        const s = ctx.createOscillator(), sg = ctx.createGain();
        s.type = 'sine';
        s.frequency.setValueAtTime(freq, t + dt);
        sg.gain.setValueAtTime(0.0001, t + dt);
        sg.gain.linearRampToValueAtTime(0.18, t + dt + 0.015);
        sg.gain.exponentialRampToValueAtTime(0.0001, t + dt + 1.55);
        s.connect(sg); sg.connect(this.master);
        s.onended = () => { s.disconnect(); sg.disconnect(); };
        s.start(t + dt); s.stop(t + dt + 1.6);
      });
    }

    // Staggered D-major finale aqueduct jet harmonic chime (tier 0: D5, 1: A5, 2: F#5)
    finaleJetChime(tier = 0) {
      if (!this.ensure() || this.muted) return;
      const freqs = [587.33, 880.00, 739.99];
      const freq = freqs[Math.max(0, Math.min(2, tier | 0))];
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.65);
      osc.connect(g); g.connect(this.master);
      osc.onended = () => { osc.disconnect(); g.disconnect(); };
      osc.start(t); osc.stop(t + 1.7);
      this.burstNoise(0.32, 'bandpass', 900, 1950, 1.3, 0.085);
    }

    // 120-degree bronze wind-wheel spin & lock chime
    wheelSpin(locked = false, lockedCount = 0) {
      if (!this.ensure() || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.exponentialRampToValueAtTime(locked ? 196 : 152, t + 0.32);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.20, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      osc.connect(g); g.connect(this.master);
      osc.onended = () => { osc.disconnect(); g.disconnect(); };
      osc.start(t); osc.stop(t + 0.42);
      this.burstNoise(0.28, 'bandpass', 520, 1320, 1.2, 0.09);
      if (locked) {
        const chord = lockedCount >= 3 ? [329.63, 440, 587.33, 880] : [329.63, 493.88];
        chord.forEach((f, i) => {
          const dt = 0.14 + i * 0.08;
          const s = ctx.createOscillator(), sg = ctx.createGain();
          s.type = 'sine';
          s.frequency.setValueAtTime(f, t + dt);
          sg.gain.setValueAtTime(0.0001, t + dt);
          sg.gain.linearRampToValueAtTime(0.16, t + dt + 0.014);
          sg.gain.exponentialRampToValueAtTime(0.0001, t + dt + 1.25);
          s.connect(sg); sg.connect(this.master);
          s.onended = () => { s.disconnect(); sg.disconnect(); };
          s.start(t + dt); s.stop(t + dt + 1.3);
        });
      }
    }

    stopCustomTrack() {
      if (this._customNodes) {
        for (const n of this._customNodes) { try { n.stop?.(); n.disconnect?.(); } catch {} }
        this._customNodes = [];
      }
    }

    _regCustom(node) {
      if (!this._customNodes) this._customNodes = [];
      this._customNodes.push(node);
      return node;
    }

    // Authentic multi-track WebAudio synth for JoJo Part 2 "Awake" (Pillar Men Theme / Taku Iwasaki)
    // Exact transcription in F minor / F Phrygian Dominant:
    //   Intro chant ("AYAYAYAY~~"): C5 - C#5 - F5 - F5~~~
    //   Main Drop (~91 BPM 16th grid):
    //     Bar 1: F-F-F-D#-F-F#-G#-A-G#-F#-F-F
    //     Bar 2: F-F-F-D#-F-F#-G#-A-G#-F#-F-D#
    //     Bar 3: F-F-F-D#-F-F#-G#-A-G#-F#-F-F-F
    //     Bar 4: F#-F#-G#-G#-A-A-C5-A-G#-F#-F!
    playAwakenTheme(shortMode = false) {
      if (!this.ensure() || this.muted) return 0;
      this.stopCustomTrack();
      const ctx = this.ctx, t0 = ctx.currentTime + 0.05;
      const midi = m => 440 * (2 ** ((m - 69) / 12));

      // Formant-filtered operatic choral synth for the iconic "A-YA-YA-YAY~~~" chant
      const chant = (m, start, dur, vol = 0.25, vibrato = false) => {
        const f = midi(m);
        const osc1 = this._regCustom(ctx.createOscillator());
        const osc2 = this._regCustom(ctx.createOscillator());
        const f1 = this._regCustom(ctx.createBiquadFilter());
        const f2 = this._regCustom(ctx.createBiquadFilter());
        const g = this._regCustom(ctx.createGain());
        osc1.type = 'sawtooth'; osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(f, t0 + start);
        osc2.frequency.setValueAtTime(f * 1.006, t0 + start);
        if (vibrato) {
          const lfo = this._regCustom(ctx.createOscillator());
          const lfoG = this._regCustom(ctx.createGain());
          lfo.frequency.value = 6.2;
          lfoG.gain.value = f * 0.018;
          lfo.connect(lfoG); lfoG.connect(osc1.frequency); lfoG.connect(osc2.frequency);
          lfo.start(t0 + start); lfo.stop(t0 + start + dur + 0.05);
        }
        // "AAH" vocal formants (~780 Hz and ~1380 Hz)
        f1.type = 'bandpass'; f1.frequency.value = 780; f1.Q.value = 3.2;
        f2.type = 'bandpass'; f2.frequency.value = 1380; f2.Q.value = 3.6;
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.linearRampToValueAtTime(vol, t0 + start + 0.025);
        g.gain.setValueAtTime(vol * 0.9, t0 + start + Math.max(0.03, dur - 0.08));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
        osc1.connect(f1); osc2.connect(f1);
        osc1.connect(f2); osc2.connect(f2);
        f1.connect(g); f2.connect(g); g.connect(this.master);
        osc1.start(t0 + start); osc1.stop(t0 + start + dur + 0.04);
        osc2.start(t0 + start); osc2.stop(t0 + start + dur + 0.04);
      };

      // Aggressive Aztec brass/dubstep lead synth
      const horn = (m, start, dur, vol = 0.24) => {
        const f = midi(m);
        const osc1 = this._regCustom(ctx.createOscillator());
        const osc2 = this._regCustom(ctx.createOscillator());
        const filt = this._regCustom(ctx.createBiquadFilter());
        const g = this._regCustom(ctx.createGain());
        osc1.type = 'sawtooth'; osc2.type = 'square';
        osc1.frequency.setValueAtTime(f, t0 + start);
        osc2.frequency.setValueAtTime(f * 0.5, t0 + start); // punchy sub-octave weight
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(Math.min(4200, f * 5.2), t0 + start);
        filt.frequency.exponentialRampToValueAtTime(Math.max(650, f * 2.1), t0 + start + dur);
        filt.Q.value = 2.6;
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.linearRampToValueAtTime(vol, t0 + start + 0.01);
        g.gain.setValueAtTime(vol * 0.85, t0 + start + Math.max(0.015, dur - 0.03));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
        osc1.connect(filt); osc2.connect(filt); filt.connect(g); g.connect(this.master);
        osc1.start(t0 + start); osc1.stop(t0 + start + dur + 0.03);
        osc2.start(t0 + start); osc2.stop(t0 + start + dur + 0.03);
      };

      const subBass = (m, start, dur, vol = 0.36) => {
        const osc = this._regCustom(ctx.createOscillator()), g = this._regCustom(ctx.createGain());
        osc.type = 'sine';
        osc.frequency.setValueAtTime(midi(m), t0 + start);
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.linearRampToValueAtTime(vol, t0 + start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
        osc.connect(g); g.connect(this.master);
        osc.start(t0 + start); osc.stop(t0 + start + dur + 0.03);
      };

      const kick = (start) => {
        const osc = this._regCustom(ctx.createOscillator()), g = this._regCustom(ctx.createGain());
        osc.type = 'sine';
        osc.frequency.setValueAtTime(148, t0 + start);
        osc.frequency.exponentialRampToValueAtTime(38, t0 + start + 0.13);
        g.gain.setValueAtTime(0.38, t0 + start);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + 0.17);
        osc.connect(g); g.connect(this.master);
        osc.start(t0 + start); osc.stop(t0 + start + 0.19);
      };

      // 1) Iconic "A - YA - YA - YAY~~~" vocal chant intro (C5 -> C#5 -> F5 -> F5~~~)
      chant(72, 0.00, 0.16, 0.28, false); // A-
      chant(73, 0.16, 0.16, 0.30, false); // YA-
      chant(77, 0.32, 0.20, 0.32, false); // YA-
      chant(77, 0.52, 1.08, 0.34, true);  // YAY~~~~
      // Octave lower choir backing for epic Pillar Men presence
      chant(60, 0.00, 0.16, 0.16, false);
      chant(61, 0.16, 0.16, 0.16, false);
      chant(65, 0.32, 1.28, 0.18, true);
      subBass(41, 0.00, 1.60, 0.32); // Low F1 sub swell
      this.burstNoise(0.14, 'highpass', 1900, 1200, 1.0, 0.14, 1.66); // Pre-drop snare hit

      // 2) Explosive Aztec Dubstep Drop (16th-note step = 0.165s, 1 bar = 16 steps = 2.64s)
      const step = 0.165;
      const drop = 1.82;
      const bars = [
        // Bar 1: F F F D# F F# G# A G# F# F  F
        {
          notes: [[65,0,0.14],[65,1,0.14],[65,2,0.14],[63,3,0.14],[65,4,0.14],[66,5,0.14],[68,6,0.14],[69,7,0.15],[68,8,0.14],[66,9,0.14],[65,10,0.28],[65,12,0.36]],
          bass: [[41,0,1.2],[41,8,1.2]]
        },
        // Bar 2: F F F D# F F# G# A G# F# F  D#
        {
          notes: [[65,0,0.14],[65,1,0.14],[65,2,0.14],[63,3,0.14],[65,4,0.14],[66,5,0.14],[68,6,0.14],[69,7,0.15],[68,8,0.14],[66,9,0.14],[65,10,0.28],[63,12,0.36]],
          bass: [[41,0,1.2],[39,12,0.58]]
        },
        // Bar 3: F F F D# F F# G# A G# F# F F F
        {
          notes: [[65,0,0.14],[65,1,0.14],[65,2,0.14],[63,3,0.14],[65,4,0.14],[66,5,0.14],[68,6,0.14],[69,7,0.15],[68,8,0.14],[66,9,0.14],[65,10,0.14],[65,11,0.14],[65,12,0.36]],
          bass: [[41,0,1.2],[41,8,1.2]]
        },
        // Bar 4 (Climax): F# F# G# G# A A C5 A G# F# F!
        {
          notes: [[66,0,0.14],[66,1,0.14],[68,2,0.14],[68,3,0.14],[69,4,0.14],[69,5,0.14],[72,6,0.30],[69,8,0.14],[68,9,0.14],[66,10,0.28],[65,12,0.72]],
          bass: [[42,0,0.62],[44,4,0.62],[45,8,0.62],[41,12,0.85]]
        }
      ];

      const playBars = shortMode ? [bars[0]] : bars;
      playBars.forEach((bar, bi) => {
        const bt = drop + bi * 16 * step;
        for (const [m, st, dur] of bar.notes) {
          horn(m, bt + st * step, dur, 0.24);
          // High harmonic doubling on accented peak notes (A4 / C5)
          if (m >= 69) horn(m + 12, bt + st * step, dur, 0.11);
        }
        for (const [bm, st, dur] of bar.bass) subBass(bm, bt + st * step, dur, 0.36);
        // Driving trap/dubstep drum groove
        for (const ks of [0, 6, 10]) kick(bt + ks * step);
        this.burstNoise(0.10, 'highpass', 1850, 1100, 1.0, 0.11, bt + 4 * step);
        this.burstNoise(0.11, 'highpass', 1850, 1100, 1.0, 0.12, bt + 12 * step);
        for (let h = 0; h < 16; h += 2) {
          this.burstNoise(0.025, 'highpass', 6200, 4800, 1.4, 0.032, bt + h * step);
        }
      });

      return drop + playBars.length * 16 * step + 0.35;
    }

    // Authentic multi-track WebAudio synth for Dave Porter's "Breaking Bad Theme"
    // Exact Drop-D resonator/dobro slide guitar riff (~76 BPM):
    //   0~  0  1/3  0  5/7  5~  3/5  0  (D - D - Eb/F - D - G/A - G - F/G - D)
    playBreakingBadTheme() {
      if (!this.ensure() || this.muted) return 0;
      this.stopCustomTrack();
      const ctx = this.ctx, t0 = ctx.currentTime + 0.05;
      const midi = m => 440 * (2 ** ((m - 69) / 12));
      const dobro = (m, start, dur, vol = 0.25, slideFrom = null, slideTime = 0.14) => {
        const osc = this._regCustom(ctx.createOscillator());
        const osc2 = this._regCustom(ctx.createOscillator());
        const filt = this._regCustom(ctx.createBiquadFilter());
        const g = this._regCustom(ctx.createGain());
        osc.type = 'sawtooth'; osc2.type = 'triangle';
        const f = midi(m);
        if (slideFrom !== null) {
          osc.frequency.setValueAtTime(midi(slideFrom), t0 + start);
          osc.frequency.exponentialRampToValueAtTime(f, t0 + start + slideTime);
          osc2.frequency.setValueAtTime(midi(slideFrom) * 2, t0 + start);
          osc2.frequency.exponentialRampToValueAtTime(f * 2, t0 + start + slideTime);
        } else {
          osc.frequency.setValueAtTime(f, t0 + start);
          osc2.frequency.setValueAtTime(f * 2, t0 + start);
        }
        // Metallic resonator guitar body resonance around 1.45kHz
        filt.type = 'bandpass'; filt.frequency.setValueAtTime(1450, t0 + start); filt.Q.value = 1.7;
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.linearRampToValueAtTime(vol, t0 + start + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
        osc.connect(filt); osc2.connect(filt); filt.connect(g); g.connect(this.master);
        osc.start(t0 + start); osc.stop(t0 + start + dur + 0.04);
        osc2.start(t0 + start); osc2.stop(t0 + start + dur + 0.04);
      };
      const drone = (m, start, dur, vol = 0.26) => {
        const osc = this._regCustom(ctx.createOscillator()), g = this._regCustom(ctx.createGain());
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(midi(m), t0 + start);
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.linearRampToValueAtTime(vol, t0 + start + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
        osc.connect(g); g.connect(this.master);
        osc.start(t0 + start); osc.stop(t0 + start + dur + 0.04);
      };
      const tom = (start, pitch = 94) => {
        const osc = this._regCustom(ctx.createOscillator()), g = this._regCustom(ctx.createGain());
        osc.type = 'sine';
        osc.frequency.setValueAtTime(pitch, t0 + start);
        osc.frequency.exponentialRampToValueAtTime(42, t0 + start + 0.16);
        g.gain.setValueAtTime(0.28, t0 + start);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + 0.22);
        osc.connect(g); g.connect(this.master);
        osc.start(t0 + start); osc.stop(t0 + start + 0.24);
      };

      // Phrase 1: Classic low Drop-D dobro slide riff (0~ 0 1/3 0 5/7 5~ 3/5 0)
      drone(38, 0.0, 4.6, 0.27); // Low D2 desert drone
      drone(45, 0.0, 4.6, 0.15); // A2 fifth drone
      dobro(50, 0.04, 0.95, 0.27);               // 0~ (D3)
      dobro(50, 0.92, 0.35, 0.23);               // 0  (D3)
      dobro(53, 1.24, 0.55, 0.27, 51, 0.14);     // 1/3 (Eb3 -> F3 slide!)
      dobro(50, 1.78, 0.42, 0.24);               // 0  (D3)
      dobro(57, 2.18, 0.72, 0.28, 55, 0.16);     // 5/7 (G3 -> A3 slide!)
      dobro(55, 2.86, 0.62, 0.26);               // 5~ (G3)
      dobro(55, 3.44, 0.56, 0.25, 53, 0.14);     // 3/5 (F3 -> G3 slide)
      dobro(50, 3.96, 1.15, 0.28);               // 0  (D3 resolution)
      tom(0.04, 92); tom(1.24, 84); tom(2.18, 98); tom(3.44, 82);
      this.burstNoise(0.045, 'bandpass', 2400, 1500, 2.0, 0.085, 0.92);
      this.burstNoise(0.045, 'bandpass', 2400, 1500, 2.0, 0.085, 2.86);

      // Phrase 2: High-register resonator slide response + ominous D-A-D finish
      const p2 = 4.65;
      drone(38, p2, 4.8, 0.28);
      drone(46, p2 + 1.8, 1.1, 0.19); // Bb2 tension
      drone(45, p2 + 2.9, 1.9, 0.22); // A2 -> D2
      dobro(62, p2 + 0.04, 0.85, 0.27, 60, 0.14); // C4 -> D4 slide
      dobro(65, p2 + 0.88, 0.62, 0.28, 63, 0.15); // Eb4 -> F4 slide
      dobro(62, p2 + 1.48, 0.48, 0.25);           // D4
      dobro(69, p2 + 1.96, 0.82, 0.29, 67, 0.16); // G4 -> A4 slide!
      dobro(67, p2 + 2.74, 0.65, 0.26);           // G4
      dobro(65, p2 + 3.34, 0.58, 0.25, 67, 0.14); // G4 -> F4 slide back
      dobro(62, p2 + 3.88, 1.65, 0.30, 65, 0.16); // Final D4 twang
      dobro(50, p2 + 3.90, 1.75, 0.26);           // Low D3 octave
      tom(p2 + 0.04, 95); tom(p2 + 1.96, 88); tom(p2 + 3.88, 108);
      return p2 + 5.65;
    }
  }

  window.TracesAudio = SoundEngine;
})();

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

    // Authentic multi-track WebAudio synth for JoJo Part 2 "Awaken" (Pillar Men / 阿姨压一压)
    // Uses exact Hijaz / Phrygian Dominant intervals + Middle-Eastern brassy reed lead + sub-bass drop + percussion!
    playAwakenTheme(shortMode = false) {
      if (!this.ensure() || this.muted) return 0;
      this.stopCustomTrack();
      const ctx = this.ctx, t0 = ctx.currentTime + 0.05;
      const midi = m => 440 * (2 ** ((m - 69) / 12));
      const lead = (m, start, dur, vol = 0.22, slideFrom = null) => {
        const osc = this._regCustom(ctx.createOscillator());
        const osc2 = this._regCustom(ctx.createOscillator());
        const filt = this._regCustom(ctx.createBiquadFilter());
        const g = this._regCustom(ctx.createGain());
        osc.type = 'sawtooth'; osc2.type = 'triangle';
        const f = midi(m);
        if (slideFrom !== null) {
          osc.frequency.setValueAtTime(midi(slideFrom), t0 + start);
          osc.frequency.exponentialRampToValueAtTime(f, t0 + start + 0.065);
          osc2.frequency.setValueAtTime(midi(slideFrom) * 1.004, t0 + start);
          osc2.frequency.exponentialRampToValueAtTime(f * 1.004, t0 + start + 0.065);
        } else {
          osc.frequency.setValueAtTime(f, t0 + start);
          osc2.frequency.setValueAtTime(f * 1.004, t0 + start);
        }
        filt.type = 'bandpass'; filt.frequency.setValueAtTime(Math.min(3400, f * 2.6), t0 + start); filt.Q.value = 2.2;
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.linearRampToValueAtTime(vol, t0 + start + 0.018);
        g.gain.setValueAtTime(vol * 0.85, t0 + start + Math.max(0.02, dur - 0.05));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
        osc.connect(filt); osc2.connect(filt); filt.connect(g); g.connect(this.master);
        osc.start(t0 + start); osc.stop(t0 + start + dur + 0.03);
        osc2.start(t0 + start); osc2.stop(t0 + start + dur + 0.03);
      };
      const subBass = (m, start, dur, vol = 0.34) => {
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
        osc.frequency.setValueAtTime(135, t0 + start);
        osc.frequency.exponentialRampToValueAtTime(38, t0 + start + 0.14);
        g.gain.setValueAtTime(0.36, t0 + start);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + 0.18);
        osc.connect(g); g.connect(this.master);
        osc.start(t0 + start); osc.stop(t0 + start + 0.2);
      };

      // Signature "AYAYAYAY~~" vocal-horn intro motif (E Hijaz: E5-F5-E5-D5-C5-B4-A4)
      lead(76, 0.00, 0.22, 0.24, 74); // A-
      lead(77, 0.20, 0.18, 0.25);     // YA-
      lead(76, 0.36, 0.18, 0.24);     // YA-
      lead(74, 0.52, 0.24, 0.23);     // YAY~
      lead(72, 0.76, 0.18, 0.22);
      lead(71, 0.94, 0.20, 0.22);
      lead(69, 1.14, 0.52, 0.26, 71);
      subBass(45, 0.00, 1.65, 0.28);

      // Explosive Pillar Men Beat Drop (A Hijaz: A4-Bb4-C#5-D5-E5-F5-G#5-A5)
      const drop = 1.72;
      const bar1 = [
        [69, 0.00, 0.28, 68], [70, 0.30, 0.18, null], [73, 0.48, 0.32, 70], [74, 0.82, 0.22, null],
        [73, 1.06, 0.22, null], [70, 1.28, 0.22, null], [69, 1.50, 0.42, 70]
      ];
      for (const [m, d, dur, sl] of bar1) lead(m, drop + d, dur, 0.26, sl);
      kick(drop + 0.0); kick(drop + 0.48); kick(drop + 0.96); kick(drop + 1.44);
      subBass(45, drop + 0.0, 0.9, 0.36); subBass(46, drop + 0.96, 0.48, 0.34); subBass(45, drop + 1.44, 0.52, 0.36);
      this.burstNoise(0.11, 'highpass', 1800, 1200, 1.0, 0.10, drop + 0.48);
      this.burstNoise(0.11, 'highpass', 1800, 1200, 1.0, 0.10, drop + 1.44);

      if (shortMode) return 3.75;

      // Full auto-play second phrase: soaring climax Hijaz horn run + heavy bass drop!
      const p2 = drop + 2.02;
      const bar2 = [
        [76, 0.00, 0.26, 74], [77, 0.26, 0.20, null], [80, 0.46, 0.34, 77], [81, 0.82, 0.38, null],
        [80, 1.22, 0.20, null], [77, 1.42, 0.22, null], [76, 1.64, 0.26, null], [73, 1.90, 0.28, null],
        [74, 2.18, 0.22, null], [70, 2.40, 0.22, null], [69, 2.64, 0.85, 70]
      ];
      for (const [m, d, dur, sl] of bar2) lead(m, p2 + d, dur, 0.26, sl);
      for (const k of [0, 0.48, 0.96, 1.44, 1.92, 2.40, 2.64]) kick(p2 + k);
      subBass(45, p2 + 0.0, 0.96, 0.36); subBass(48, p2 + 0.96, 0.96, 0.34); subBass(46, p2 + 1.92, 0.70, 0.34); subBass(45, p2 + 2.64, 0.95, 0.38);
      return p2 + 3.7;
    }

    // Authentic multi-track WebAudio synth for Dave Porter's "Breaking Bad Theme"
    // Resonator/dobro metallic slide guitar with pitch-bend glissandos + Western desert bass & rimshots!
    playBreakingBadTheme() {
      if (!this.ensure() || this.muted) return 0;
      this.stopCustomTrack();
      const ctx = this.ctx, t0 = ctx.currentTime + 0.05;
      const midi = m => 440 * (2 ** ((m - 69) / 12));
      const dobro = (m, start, dur, vol = 0.24, slideFrom = null, slideTime = 0.14) => {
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
        // Metallic resonator guitar body resonance around 1.4kHz
        filt.type = 'bandpass'; filt.frequency.setValueAtTime(1450, t0 + start); filt.Q.value = 1.65;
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
      const tom = (start, pitch = 96) => {
        const osc = this._regCustom(ctx.createOscillator()), g = this._regCustom(ctx.createGain());
        osc.type = 'sine';
        osc.frequency.setValueAtTime(pitch, t0 + start);
        osc.frequency.exponentialRampToValueAtTime(42, t0 + start + 0.16);
        g.gain.setValueAtTime(0.28, t0 + start);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + 0.22);
        osc.connect(g); g.connect(this.master);
        osc.start(t0 + start); osc.stop(t0 + start + 0.24);
      };

      // Iconic D-minor / Phrygian Breaking Bad slide guitar riff!
      drone(38, 0.0, 4.2, 0.26); // Low D2 desert drone
      drone(45, 0.0, 4.2, 0.16); // A2 fifth drone
      dobro(50, 0.05, 1.15, 0.26);               // Open D3 twang
      dobro(57, 0.55, 0.65, 0.22);               // A3
      dobro(62, 0.95, 1.35, 0.28, 60, 0.16);     // C4 -> slide up to D4!
      dobro(66, 2.05, 1.15, 0.26, 65, 0.18);     // F4 -> bluesy slide to F#4!
      dobro(62, 2.95, 1.10, 0.26, 65, 0.14);     // slide back down to D4
      tom(0.05, 92); tom(1.45, 84); tom(2.05, 98); tom(3.45, 82);
      this.burstNoise(0.05, 'bandpass', 2200, 1400, 2.0, 0.09, 0.95);
      this.burstNoise(0.05, 'bandpass', 2200, 1400, 2.0, 0.09, 2.95);

      // Second iconic phrase: high metallic slide + ominous low D-A-D resolution
      const p2 = 4.25;
      drone(38, p2, 4.4, 0.28);
      drone(46, p2 + 1.5, 1.2, 0.20); // Bb2 tension
      drone(45, p2 + 2.7, 1.8, 0.22); // A2 -> D2
      dobro(69, p2 + 0.05, 1.05, 0.27, 67, 0.16); // G4 -> slide to A4
      dobro(74, p2 + 0.85, 1.25, 0.28, 72, 0.18); // C5 -> slide to D5!
      dobro(70, p2 + 1.85, 0.95, 0.24, 72, 0.14); // Bb4 bend
      dobro(69, p2 + 2.55, 0.85, 0.25);           // A4
      dobro(62, p2 + 3.20, 1.65, 0.30, 65, 0.16); // Final D4 twang
      dobro(50, p2 + 3.22, 1.75, 0.26);           // Low D3 octave
      tom(p2 + 0.05, 95); tom(p2 + 1.85, 88); tom(p2 + 3.20, 108);
      return p2 + 5.1;
    }
  }

  window.TracesAudio = SoundEngine;
})();

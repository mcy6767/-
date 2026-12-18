// Music generated in Google Flow Music for Qimiao Adventure.


(() => {
  'use strict';

  const musicFiles = {
    "ridge": "assets/audio/ridge.mp3",
    "road": "assets/audio/road.mp3",
    "gobi": "assets/audio/gobi.mp3",
    "night": "assets/audio/night.mp3",
    "finale": "assets/audio/finale.mp3"
  };

  const musicLevel = .68;
  const trackCacheLimit = 3;
  const surfaceSounds = {
    snow: [.135, 2450, 890, 1.25, .105, 310],
    sand: [.15, 1250, 490, .85, .090, 260],
    stone: [.075, 2980, 1290, 1.8, .087, 560],
    gobi: [.104, 2140, 930, 1.7, .110, 430]
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.buffers = new Map();
      this.offsets = new Map();
      this.selection = null;
      this.voice = null;
      this.requestId = 0;
      this.nextBedMix = 0;
      this.fileVoices = new Set();
      this.fileVoice = null;
      this.fileTimer = null;
    }

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return true;
      }
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return false;
      try {
        const ctx = new Context();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.music = ctx.createGain();
      this.approach=ctx.createGain();
        this.effects = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.knee.value = 12;
        limiter.ratio.value = 5;
        limiter.attack.value = .005;
        limiter.release.value = .18;
        this.master.gain.value = this.muted ? 0 : .82;
        this.music.gain.value = musicLevel;
        this.effects.gain.value = .82;
        this.music.connect(this.approach);this.approach.connect(this.master);
        this.effects.connect(this.master);
        this.master.connect(limiter);
        limiter.connect(ctx.destination);
        this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        let low = 0, mid = 0;
        for (let i = 0; i < samples.length; i++) {
          const white = Math.random() * 2 - 1;
          low = .991 * low + .009 * white;
          mid = .79 * mid + .21 * white;
          samples[i] = white * .46 + mid * .60 + low * .85;
        }
        this.wind = this.makeBed('bandpass', 330, .9, .85);
        this.water = this.makeBed('bandpass', 1180, .72, 1.31);
        this.wind.gain.gain.value = 0;
        this.water.gain.gain.value = 0;
        return true;
      } catch {
        this.ctx = null;
        return false;
      }
    }

    makeBed(type, frequency, q, rate) {
      const ctx = this.ctx;
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = this.noise;
      source.loop = true;
      source.playbackRate.value = rate;
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.value = frequency;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.effects);
      source.start();
      return { gain, filter };
    }

    trackBuffer(key) {
      if (this.buffers.has(key)) return this.buffers.get(key);
      const pending = fetch(musicFiles[key]).then(response => {
        if (!response.ok) throw Error('Music asset HTTP '+response.status);
        return response.arrayBuffer();
      }).then(bytes => {
        return this.ctx.decodeAudioData(bytes);
      }).catch(error => {
        this.buffers.delete(key);
        throw error;
      });
      this.buffers.set(key, pending);
      if (this.buffers.size > trackCacheLimit) this.buffers.delete(this.buffers.keys().next().value);
      return pending;
    }

    fadeOut(voice, duration) {
      const now = this.ctx.currentTime;
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setTargetAtTime(0, now, Math.max(.025, duration / 4));
      try { voice.source.stop(now + duration); } catch {}
    }


    selectFileTrack(key, fade) {
      const previous = this.fileVoice;
      if (previous && !key && previous.key !== 'finale') {
        this.offsets.set(previous.key, previous.media.currentTime);
      }
      this.selection = key;
      if (previous) {
        previous.from = previous.level;
        previous.to = 0;
        previous.since = performance.now();
        previous.fade = key ? fade : .22;
      }
      this.fileVoice = null;
      if (key) {
        const media = new Audio(musicFiles[key]);
        media.loop = key !== 'finale';
        media.volume = 0;
        const voice = { key, media, level:0, from:0, to:1, since:performance.now(), fade };
        this.fileVoice = voice;
        this.fileVoices.add(voice);
        const finish = () => {
          this.fileVoices.delete(voice);
          if (this.fileVoice === voice) this.fileVoice = null;
        };
        media.addEventListener('ended', finish, {once:true});
        const offset = media.loop ? this.offsets.get(key) || 0 : 0;
        if(offset>0)media.addEventListener('loadedmetadata', () => {
          if(this.fileVoices.has(voice)&&media.duration>0)media.currentTime=offset%media.duration;
        }, {once:true});
        media.play().catch(error => {
          const isCurrent = this.fileVoice === voice;
          finish();
          if(isCurrent)console.warn('本地配乐播放失败',key,error);
        });
      }
      if (!this.fileTimer && this.fileVoices.size) {
        this.fileTimer = setInterval(() => {
          const now = performance.now();
          const gain = this.muted ? 0 : this.master.gain.value * this.music.gain.value * this.approach.gain.value;
          for (const voice of this.fileVoices) {
            const amount = Math.min(1, (now - voice.since) / (voice.fade * 1000));
            voice.level = voice.from + (voice.to - voice.from) * amount;
            voice.media.volume = Math.max(0, Math.min(1, gain * voice.level));
            if (amount >= 1 && voice.to === 0) {
              voice.media.pause();
              this.fileVoices.delete(voice);
            }
          }
          if (!this.fileVoices.size) {
            clearInterval(this.fileTimer);
            this.fileTimer = null;
          }
        }, 30);
      }
    }

    selectTrack(key, fade = .85) {
      if (!this.ctx || this.selection === key) return;
      if (location.protocol === 'file:') { this.selectFileTrack(key, fade); return; }
      this.selection = key;
      const request = ++this.requestId;
      if (!key) {
        if (this.voice) {
          const prev = this.voice;
          if (prev.key !== 'finale') {
            const elapsed = Math.max(0, this.ctx.currentTime - prev.started);
            this.offsets.set(prev.key, (prev.offset + elapsed) % prev.source.buffer.duration);
          }
          this.fadeOut(prev, .22);
          this.voice = null;
        }
        return;
      }
      this.trackBuffer(key).then(buffer => {
        if (request !== this.requestId || this.muted) return;
        if (this.voice?.key === key) return;
        const ctx = this.ctx, now = ctx.currentTime;
        if (this.voice) this.fadeOut(this.voice, fade);
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = key !== 'finale';
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(1, now + fade);
        source.connect(gain);
        gain.connect(this.music);
        const offset = source.loop ? this.offsets.get(key) || 0 : 0;
        const voice = { key, source, gain, offset, started: now };
        this.voice = voice;
        source.onended = () => {
          if (this.voice === voice) this.voice = null;
          source.disconnect();
          gain.disconnect();
        };
        source.start(now, offset);
      }).catch(error => console.warn('游戏配乐解码失败', key, error));
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : .82, this.ctx.currentTime, .035);
        if (this.muted) this.selectTrack(null);
      }
      return this.muted;
    }

    resetScore() {
      this.selectTrack(null);
      this.offsets.clear();
      this.nextBedMix = 0;
    }

    setAmbient(haze, active, zone, night, performing = false, finale = false, river = 0, menu = false, pulse = 0) {
      if (!this.ctx) return;
      const key = finale ? 'finale' : menu || (night && zone !== 'gobi') ? 'night' : zone;
      this.selectTrack(!this.muted && (finale || (!performing && (active || menu))) ? key : null, finale ? .24 : .85);
      const now = this.ctx.currentTime;
      if (now < this.nextBedMix) return;
      this.nextBedMix = now + .09;
      this.approach.gain.setTargetAtTime(1-.63*pulse,now,.34);
      const windLevel = active ? (.028 + haze * .15) * (performing ? .30 : 1) : menu ? .024 : 0;
      this.wind.gain.gain.setTargetAtTime(windLevel, now, .22);
      this.wind.filter.frequency.setTargetAtTime(280 + haze * 360, now, .24);
      this.water.gain.gain.setTargetAtTime((active || finale) ? river * .105 : 0, now, .26);
    }

    duck() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime, level = this.music.gain;
      level.cancelScheduledValues(now);
      level.setValueAtTime(level.value, now);
      level.linearRampToValueAtTime(musicLevel * .66, now + .08);
      level.setTargetAtTime(musicLevel, now + .23, .48);
    }

    texture({ duration, from, to, q = 1, volume, delay = 0, type = 'bandpass' }) {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime + delay;
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = this.noise;
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + duration);
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.linearRampToValueAtTime(volume, t + Math.min(.036, duration * .23));
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.effects);
      source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
      source.start(t, Math.random() * Math.max(0, this.noise.duration - duration - .1));
      source.stop(t + duration + .015);
    }

    tone(freq, duration, volume, delay = 0, type = 'sine', end = freq) {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime + delay;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (end !== freq) osc.frequency.exponentialRampToValueAtTime(end, t + duration);
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.linearRampToValueAtTime(volume, t + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      osc.connect(gain);
      gain.connect(this.effects);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      osc.start(t);
      osc.stop(t + duration + .014);
    }

    bell(freq, delay = 0, volume = .09, duration = .56) {
      this.tone(freq, duration, volume, delay);
      this.tone(freq * 2.08, duration * .37, volume * .27, delay);
      this.tone(freq * 3.92, duration * .19, volume * .08, delay);
    }

    step(surface, sprint) {
      const [duration, from, to, q, volume, low] = surfaceSounds[surface] || surfaceSounds.gobi;
      const variation = .86 + Math.random() * .28;
      const effort = sprint ? 1.18 : 1;
      this.texture({ duration, from: from * variation, to: to * variation, q, volume: volume * effort });
      this.texture({ duration: .055, from: low, to: low * .60, type: 'lowpass', volume: volume * effort * .65 });
      if (surface === 'gobi' || surface === 'snow'){
        this.texture({ duration: .043, from: from * 1.25, to, q: 2, volume: volume * .43, delay: .024 });
      }
    }

    jump() {
      this.texture({ duration: .17, from: 670, to: 2440, q: 1.2, volume: .085 });
      this.tone(165, .12, .035, 0, 'sine', 104);
    }

    land(impact, surface) {
      const strength = Math.max(.32, Math.min(1.24, impact / 7.5));
      this.step(surface, strength > .75);
      this.tone(120, .18, .15 * strength, 0, 'triangle', 51);
      this.texture({ duration: .19, from: 370, to: 115, type: 'lowpass', volume: .10 * strength });
    }

    scan() {
      this.duck();
      this.tone(355, .22, .047, 0, 'sine', 653);
      [440, 659.25, 880].forEach((f, i) => this.bell(f, .045 + i * .085, .074));
    }

    reveal() {
      this.duck();
      [392, 587.33, 783.99].forEach((f, i) => this.bell(f, i * .075, .093, .77));
    }

    calm() {
      this.duck();
      this.texture({ duration: .68, from: 1350, to: 238, q: .78, volume: .16 });
      this.tone(152, .44, .08, .035, 'triangle', 73);
      this.bell(293.66, .15, .076);
    }

    relic(stage) {
      this.duck();
      const root = stage === 1 ? 440 : 329.63;
      [1, 1.5, 2].forEach((m, i) => this.bell(root * m, i * .13, .11, .97));
    }

    stele() { this.bell(349.23, 0, .053); this.bell(523.25, .13, .039); }
    chime() { this.bell(783.99, 0, .066, .38); }

    heartbeat(strength) {
      const volume = .072 + .13 * strength;
      this.tone(92, .14, volume, 0, 'triangle', 53);
      this.tone(118, .105, volume * .63, .20, 'triangle', 64);
    }

    spring() {
      this.texture({ duration: .91, from: 730, to: 1830, q: .8, volume: .13 });
      this.bell(587.33, .25, .075, 1.10);
    }

    rustle(snow) {
      const f = snow ? 2900 : 2150;
      this.texture({ duration: .105, from: f, to: f * .60, q: 1.25, volume: .064 });
    }

    timeShift(night) {
      const steps = night ? [587.33, 440, 329.63] : [329.63, 493.88, 659.25];
      steps.forEach((f, i) => this.bell(f, i * .105, .062, .73));
      this.texture({ duration: .34, from: 870, to: 380, q: .8, volume: .043 });
    }

    pageTurn(kind = 'flip') {
      const close = kind === 'close';
      this.texture({ duration: close ? .16 : .21, from: close ? 2250 : 3200, to: 680, q: 1.4, volume: .084 });
      this.texture({ duration: .088, from: 1570, to: 488, q: 1.6, volume: .069, delay: .065 });
      if (kind !== 'flip') this.tone(146, .09, .034, .072, 'sine', 91);
    }

    playStoneNote(note, register = 1) {
      if (!this.ensure() || this.muted) return;
      const notes = [130.81, 146.83, 164.81, 174.61, 196, 220, 246.94];
      const reg = Math.max(0, Math.min(2, register | 0));
      const freq = notes[Math.max(0, Math.min(6, note | 0))] * 2 ** reg;
      this.bell(freq, 0, .19 - reg * .026, 1.32 - reg * .23);
      this.texture({ duration: .048, from: Math.min(4000, freq * 6), to: freq * 2.4, q: 1.35, volume: .050 });
    }

    splash() {
      this.texture({ duration: .29, from: 910, to: 2600, q: 1.13, volume: .105 });
      this.texture({ duration: .14, from: 570, to: 260, type: 'lowpass', volume: .084, delay: .024 });
      this.bell(1046.5, .074, .025, .24);
    }

    sluiceOpen(openedCount = 1) {
      this.duck();
      this.tone(122, .47, .14, 0, 'triangle', 52);
      this.texture({ duration: .50, from: 980, to: 385, q: .90, volume: .16 });
      this.texture({ duration: .77, from: 700, to: 1700, q: .75, volume: .095, delay: .19 });
      this.bell([392, 493.88, 587.33][Math.max(0, Math.min(2, openedCount-1))], .35, .092, .81);
    }

    finaleJetChime(tier = 0) {
      this.bell([587.33, 739.99, 880][Math.max(0, Math.min(2, tier))], 0, .087, .90);
      this.splash();
    }

    wheelSpin(locked = false, count = 0) {
      const root = locked ? 261.63 * 2 ** (count / 6) : 165;
      for (let i = 0; i < 3; i++) {
        this.texture({ duration: .061, from: 1600 - i * 190, to: 540, q: 2, volume: .105, delay: i * .065 });
      }
      this.tone(root, .23, .076, .10, 'triangle', root * .78);
      if (locked) this.bell(root * 2, .19, .10);
    }

    burstNoise(duration, filterType, freqStart, freqEnd, q, peakGain, delay = 0) {
      if (!this.ensure() || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime + delay;
      const src = this._regCustom(ctx.createBufferSource());
      src.buffer = this.noise;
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
      src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); };
      src.start(t, Math.random() * 0.8, duration + 0.03);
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


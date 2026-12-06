// Recorded instruments and original scores are shared by the backing tracks and live cues.
(() => {
  'use strict';
  const rate = window.TracesInstruments.sampleRate;
  const instruments = {
    piano: {pan: -.18, gate: .89, release: .26},
    harp:  {pan:  .33, gate: .96, release: .34},
    flute: {pan:  .06, gate: .94, release: .080},
    cello: {pan: -.28, gate: .69, release: .115}
  };
  const semitones = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
  function pitch(name) {
    const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name);
    return 12 * (Number(octave) + 1) + semitones[letter] + Number(Boolean(sharp));
  }

  // Instrument, pitch, entrance in seconds, held duration, relative level.
  const cues = {
    scan: [
      ['harp','D5',0,.19,.77], ['harp','F#5',.095,.20,.65],
      ['harp','A5',.225,.46,.72], ['piano','A4',.235,.26,.32]
    ],
    reveal: [['harp','A5',0,.32,.70], ['piano','D6',.19,.60,.69]],
    calm: [['piano','A4',0,.22,.76], ['harp','E4',.16,.22,.68], ['piano','D4',.32,.54,.83]],
    lens: [['piano','D4',0,.52,.67], ['harp','A4',.075,.57,.67], ['piano','F#5',.22,.80,.77]],
    stone: [['cello','B2',0,.42,.76], ['harp','F#4',.09,.45,.68], ['piano','B4',.27,.72,.74]],
    stele: [['harp','D5',0,.29,.55], ['harp','A4',.15,.35,.46]],
    dusk: [['harp','A4',0,.32,.57], ['piano','D5',.24,.54,.55]],
    night: [['harp','F#5',0,.32,.57], ['piano','B4',.26,.60,.55]],
    chime: [['harp','E6',0,.42,.44], ['harp','B5',.17,.55,.35]],
    finale: [
      ['piano','D4',0,.76,.72], ['harp','A4',.12,.50,.64],
      ['flute','D5',.26,.67,.80], ['harp','F#5',.55,.40,.60],
      ['flute','A4',1.00,.31,.73], ['piano','B3',1.13,.65,.62],
      ['flute','E5',1.34,.38,.78], ['harp','G4',1.52,.58,.56],
      ['flute','F#5',1.76,.74,.82], ['piano','A4',1.92,.62,.61],
      ['cello','D3',2.64,.61,.64], ['flute','D5',2.66,1.10,.74],
      ['piano','F#4',2.72,1.22,.63], ['harp','A5',2.84,1.08,.56]
    ]
  };

  let atlasPromise;
  function loadAtlas() {
    if (!atlasPromise) {
      const data = atob(window.TracesInstruments.flac);
      const bytes = new Uint8Array(data.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = data.charCodeAt(i);
      const decoder = new OfflineAudioContext(1, 1, rate);
      atlasPromise = decoder.decodeAudioData(bytes.buffer);
    }
    return atlasPromise;
  }

  function seats(ctx, destination) {
    const channels = {};
    for (const [name, instrument] of Object.entries(instruments)) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = instrument.pan;
      pan.connect(destination);
      channels[name] = pan;
    }
    return channels;
  }

  function playNote(ctx, atlas, channels, name, key, start, hold, level) {
    const clips = window.TracesInstruments.clips[name];
    const [root, first, count] = clips.reduce((best, clip) =>
      Math.abs(key - clip[0]) < Math.abs(key - best[0]) ? clip : best);
    const speed = 2 ** ((key - root) / 12);
    const end = start + Math.min(count / (rate * speed), hold + instruments[name].release);
    const release = Math.min(start + hold, end - .018);
    const source = ctx.createBufferSource();
    source.buffer = atlas;
    source.playbackRate.value = speed;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + .003);
    gain.gain.setValueAtTime(level, release);
    gain.gain.exponentialRampToValueAtTime(.00001, end);
    source.connect(gain);
    gain.connect(channels[name]);
    source.start(start, first / rate);
    source.stop(end);
    return {source, gain, start};
  }

  // Interrupt a scheduled fade at its audible level, including when the player
  // turns back partway through a transition.
  function rampFromNow(param, now, target, seconds) {
    const level = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(level, now);
    param.linearRampToValueAtTime(target, now + seconds);
  }

  function releaseVoice(voice, now, seconds) {
    if (voice.start > now) {
      voice.source.stop(now);
      return;
    }
    rampFromNow(voice.gain.gain, now, 0, seconds);
    voice.source.stop(now + seconds);
  }

  async function renderLoop(sheet, atlas) {
    const bars = sheet.dynamics.length;
    const length = Math.round(bars * sheet.beats * sheet.eighth * rate);
    const ctx = new OfflineAudioContext(2, length + rate, rate);
    const channels = seats(ctx, ctx.destination);
    for (const [name, part] of Object.entries(sheet.parts)) {
      if (part.bars.length !== bars) throw Error('Incomplete part: ' + name);
      part.bars.forEach((line, bar) => {
        let beat = 0;
        for (const token of line.trim().split(/\s+/).filter(Boolean)) {
          const [chord, count = '1'] = token.split(':');
          const units = Number(count);
          if (!(units > 0) || beat + units > sheet.beats) throw Error('Meter: ' + name + ' bar ' + (bar + 1));
          if (chord !== '-') {
            const accent = beat === 0 ? 1 : beat % sheet.pulse === 0 ? .92 : .82;
            const level = part.level * sheet.dynamics[bar] * accent;
            const keys = chord.split('+');
            const start = (bar * sheet.beats + beat) * sheet.eighth;
            // Let the plucked bass lead the beat and spread piano chords by a few milliseconds.
            const touch = name === 'cello' ? 0 : .006 * (1 + Math.sin(bar * 1.9 + beat));
            keys.forEach((key, i) => playNote(ctx, atlas, channels, name, pitch(key),
              start + touch + i * .011, units * sheet.eighth * instruments[name].gate,
              level / Math.sqrt(keys.length)));
          }
          beat += units;
        }
      });
    }
    const rendered = await ctx.startRendering();
    // Fold the last releases over the downbeat so they ring across the loop seam.
    const loop = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const src = rendered.getChannelData(ch), dst = loop.getChannelData(ch);
      dst.set(src.subarray(0, length));
      for (let i = 0; i < src.length - length; i++) dst[i] += src[length + i];
    }
    return loop;
  }

  const normalLevel = .85;
  // Pickups share a pitch with the opening harmony of the incoming section.
  const pickups = {
    ridge: ['piano', 'A4'], road: ['harp', 'B4'],
    nightRoad: ['piano', 'F#4'], spring: ['harp', 'D5']
  };
  class ChamberMusic {
    constructor(ctx, master) {
      this.ctx = ctx;
      this.mix = ctx.createGain();
      this.mix.gain.value = normalLevel;
      this.mix.connect(master);
      this.cueSeats = seats(ctx, master);
      this.musicSeats = seats(ctx, this.mix);
      this.ready = loadAtlas().then(atlas => { this.atlas = atlas; return atlas; });
      this.loops = new Map();
      this.voices = new Set();
      this.revision = 0;
      this.cueRevision = 0;
      this.requested = null;
      this.current = null;
      this.transition = null;
      this.pickup = null;
      this.bookmark = null;
      this.duckUntil = 0;
    }

    bufferFor(key) {
      if (!this.loops.has(key)) {
        this.loops.set(key, this.ready.then(atlas => renderLoop(window.TracesScore[key], atlas)));
      }
      const buffer = this.loops.get(key);
      this.loops.delete(key);
      this.loops.set(key, buffer);
      if (this.loops.size > 2) this.loops.delete(this.loops.keys().next().value);
      return buffer;
    }

    settleTransition() {
      if (!this.transition || this.ctx.currentTime < this.transition.start) return;
      // Both envelopes and the new downbeat have already played on the audio clock.
      this.current.source.stop();
      this.current = this.transition;
      this.transition = null;
    }

    cancelTransition(restore) {
      const now = this.ctx.currentTime;
      if (this.transition) {
        releaseVoice(this.transition, now, .05);
        this.transition = null;
        if (restore) {
          rampFromNow(this.current.gain.gain, now, 1, .28);
          this.current.fullAt = now + .28;
        }
      }
      if (this.pickup) {
        releaseVoice(this.pickup, now, .09);
        this.pickup = null;
      }
    }

    startLoop(key, buffer, start, offset, joining, fadeIn = .18) {
      const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
      const sheet = window.TracesScore[key];
      const attack = joining ? sheet.eighth * sheet.pulse : fadeIn;
      source.buffer = buffer;
      source.loop = true;
      gain.gain.setValueAtTime(joining ? .60 : 0, start);
      gain.gain.linearRampToValueAtTime(1, start + attack);
      source.connect(gain);
      gain.connect(this.mix);
      source.start(start, offset);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      return {key, source, gain, start, offset, fullAt: start + attack};
    }

    queueTransition(key, buffer) {
      const old = this.current;
      const sheet = window.TracesScore[old.key], next = window.TracesScore[key];
      const bar = sheet.eighth * sheet.beats, beat = sheet.eighth * sheet.pulse;
      const now = this.ctx.currentTime, origin = old.start - old.offset;
      const earliest = Math.max(now + .10, old.fullAt) + beat;
      let barNumber = Math.ceil((earliest - origin) / bar);
      // Prefer the end of a two-bar phrase if the player will hear it soon.
      if (barNumber % 2 && origin + (barNumber + 1) * bar <= now + 3.4) barNumber++;
      const downbeat = origin + barNumber * bar;
      const volume = old.gain.gain;
      volume.setValueAtTime(1, downbeat - beat);
      volume.linearRampToValueAtTime(.70, downbeat - beat * .52);
      volume.linearRampToValueAtTime(.18, downbeat - beat * .14);
      volume.linearRampToValueAtTime(0, downbeat);

      const [instrument, note] = pickups[key];
      const lead = beat * .5;
      const pickup = playNote(this.ctx, this.atlas, this.musicSeats, instrument, pitch(note),
        downbeat - lead, lead + next.eighth * next.pulse * .62, .49);
      this.pickup = pickup;
      pickup.source.onended = () => {
        pickup.source.disconnect();
        pickup.gain.disconnect();
        if (this.pickup === pickup) this.pickup = null;
      };
      this.transition = this.startLoop(key, buffer, downbeat, 0, true);
    }

    select(key, fadeSeconds = .09) {
      this.settleTransition();
      if (key === this.requested) return;
      this.requested = key;
      const revision = ++this.revision;
      this.cancelTransition(Boolean(key));
      if (!key) {
        this.fadeOut(fadeSeconds, true);
        return;
      }
      if (this.current?.key === key) return;
      const fadeIn = Math.max(.18, fadeSeconds);
      this.bufferFor(key).then(buffer => {
        if (revision !== this.revision) return;
        if (this.current) this.queueTransition(key, buffer);
        else {
          const offset = this.bookmark?.key === key ? this.bookmark.offset : 0;
          this.bookmark = null;
          this.current = this.startLoop(key, buffer, this.ctx.currentTime, offset, false, fadeIn);
        }
      }).catch(error => console.error('Music section ' + key, error));
    }

    fadeOut(seconds, remember) {
      if (!this.current) return;
      const {key, source, start, offset} = this.current;
      const now = this.ctx.currentTime;
      if (remember) this.bookmark = {key, offset: (now - start + offset) % source.buffer.duration};
      releaseVoice(this.current, now, seconds);
      this.current = null;
    }

    finish() {
      this.settleTransition();
      this.cancelTransition(false);
      this.revision++;
      this.requested = null;
      this.bookmark = null;
      const now = this.ctx.currentTime;
      let entrance = now;
      if (this.current) {
        const {key, start, offset} = this.current;
        const sheet = window.TracesScore[key];
        const origin = start - offset;
        entrance = origin + Math.ceil((now - origin) / sheet.eighth) * sheet.eighth;
        this.fadeOut(entrance - now + sheet.eighth * sheet.pulse * 1.35, false);
      }
      this.cue('finale', false, entrance);
    }

    cue(key, duck = true, entrance = this.ctx.currentTime) {
      if (!this.atlas) {
        const revision = this.cueRevision, began = this.ctx.currentTime;
        this.ready.then(() => {
          if (revision === this.cueRevision && this.ctx.currentTime - began < .40) this.cue(key, duck, entrance);
        }).catch(error => console.error('Instrument decoding', error));
        return;
      }
      const now = Math.max(this.ctx.currentTime, entrance);
      for (const [name, note, delay, hold, level] of cues[key]) {
        const voice = playNote(this.ctx, this.atlas, this.cueSeats, name, pitch(note), now + delay, hold, level);
        this.voices.add(voice);
        voice.source.onended = () => {
          voice.source.disconnect();
          voice.gain.disconnect();
          this.voices.delete(voice);
        };
        if (duck) this.duckUntil = Math.max(this.duckUntil, now + delay + hold * .7);
      }
      if (duck) {
        const gain = this.mix.gain;
        gain.cancelScheduledValues(now);
        gain.setTargetAtTime(.41, now, .045);
        gain.setTargetAtTime(normalLevel, this.duckUntil, .19);
      }
    }

    clearCues() {
      this.cueRevision++;
      const now = this.ctx.currentTime;
      for (const voice of this.voices) releaseVoice(voice, now, .048);
      this.voices.clear();
      this.mix.gain.cancelScheduledValues(now);
      this.mix.gain.setTargetAtTime(normalLevel, now, .06);
      this.duckUntil = 0;
    }

    reset() {
      this.select(null);
      this.bookmark = null;
      this.clearCues();
    }
  }
  window.TracesChamberMusic = ChamberMusic;
})();

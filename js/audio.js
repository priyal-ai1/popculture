/* =========================================================
   POP CULTURE – sound effects + funky background groove
   Everything is synthesised with the Web Audio API, so there are
   no audio files to license or download. Audio only starts after the
   first tap or click, as browsers require.
   ========================================================= */
window.Sound = (function () {
  'use strict';
  let ac = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = false, musicOn = true;
  const VOL = 0.6, MUSIC_VOL = 0.26;

  // E minor pentatonic: every pop is a note, so fast swipes play a melody
  const SCALE = [329.6, 392.0, 440.0, 493.9, 587.3, 659.3, 784.0, 880.0, 987.8, 1174.7, 1318.5];

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : VOL;
      const comp = ac.createDynamicsCompressor(); // keeps loud combos from clipping
      comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.connect(master);
      musicBus = ac.createGain(); musicBus.gain.value = musicOn ? MUSIC_VOL : 0; musicBus.connect(master);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function env(g, t, a, d, v) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function tone(f, d, type, v, f2, delay, bus, at) {
    const a = ensure(); if (!a || muted) return;
    const t = at != null ? at : a.currentTime + (delay || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    env(g, t, 0.004, d, v || 0.2);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + d + 0.05);
  }

  function noise(d, v, freq, q, type, delay, bus, at) {
    const a = ensure(); if (!a || muted) return null;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const t = at != null ? at : a.currentTime + (delay || 0);
    const s = a.createBufferSource(); s.buffer = noiseBuf;
    const f = a.createBiquadFilter(); f.type = type || 'bandpass';
    f.frequency.setValueAtTime(freq || 1000, t); f.Q.value = q || 1;
    const g = a.createGain(); env(g, t, 0.002, d, v || 0.2);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
    return f;
  }

  // ---------------- background groove (funk loop, 16 steps) ----------------
  let timer = null, nextT = 0, step = 0, bpm = 112, intense = false;
  const KICK  = [1,0,0,0, 0,0,1,0, 1,0,0,1, 0,0,0,0];
  const SNARE = [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1];
  // bassline in E minor pentatonic (0 = rest), syncopated for that funk bounce
  const BASS  = [82.4,0,82.4,98.0, 0,110.0,0,82.4, 0,123.5,110.0,0, 98.0,0,73.4,0];
  const STAB  = [0,0,0,0, 0,0,0,1, 0,0,0,0, 0,0,1,0];

  function kick(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    env(g, t, 0.002, 0.18, 0.9); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.25);
  }
  function scheduleStep(t, i) {
    if (KICK[i]) kick(t);
    if (SNARE[i]) noise(0.12, 0.45, 1800, 0.7, 'bandpass', 0, musicBus, t);
    noise(i % 2 ? 0.03 : 0.05, i % 4 === 2 ? 0.22 : 0.12, 8000, 0.8, 'highpass', 0, musicBus, t); // hats
    if (BASS[i]) {
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(BASS[i], t);
      f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + 0.16); f.Q.value = 6;
      env(g, t, 0.004, 0.17, 0.5); o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.22);
    }
    if (STAB[i]) [329.6, 392.0, 493.9].forEach(fr => tone(fr, 0.09, 'square', 0.07, null, 0, musicBus, t));
    if (intense && i % 4 === 0) tone(1318.5, 0.05, 'triangle', 0.06, null, 0, musicBus, t); // urgency ping
  }
  function scheduler() {
    while (nextT < ac.currentTime + 0.12) {
      scheduleStep(nextT, step);
      nextT += 60 / bpm / 4;
      step = (step + 1) % 16;
    }
  }

  return {
    unlock() { ensure(); },
    setMuted(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : VOL; },
    get muted() { return muted; },
    setMusic(on) { musicOn = !!on; if (musicBus) musicBus.gain.setTargetAtTime(musicOn ? MUSIC_VOL : 0, ac.currentTime, 0.05); },
    get musicOn() { return musicOn; },
    musicStart() {
      const a = ensure(); if (!a || timer) return;
      intense = false; bpm = 112; step = 0; nextT = a.currentTime + 0.05;
      timer = setInterval(scheduler, 25);
    },
    musicStop() { if (timer) { clearInterval(timer); timer = null; } },
    musicIntense(on) { if (intense !== on) { intense = on; bpm = on ? 128 : 112; } },

    // "pew!" laser pop: pitch climbs the scale with your combo
    pop(combo) {
      const n = SCALE[Math.min(SCALE.length - 1, Math.max(0, (combo || 1) - 1) + Math.floor(Math.random() * 2))];
      tone(n * 2.2, 0.13, 'square', 0.13, n * 0.55);       // pew sweep
      tone(n, 0.11, 'triangle', 0.18);                      // musical note
      noise(0.07, 0.45, 2400 + Math.random() * 1200, 0.9);  // balloon crack
    },
    swoosh() {
      const f = noise(0.16, 0.1, 500, 0.7);
      if (f && ac) f.frequency.exponentialRampToValueAtTime(3200, ac.currentTime + 0.16);
    },
    power() { // sparkly coin + arpeggio
      [987.8, 1318.5].forEach((f, i) => tone(f, 0.09, 'square', 0.09, null, i * 0.06));
      [659.3, 784.0, 987.8, 1318.5].forEach((f, i) => tone(f, 0.18, 'sine', 0.16, null, 0.1 + i * 0.05));
    },
    hazard() { // sad trombone "womp womp"
      tone(220, 0.28, 'sawtooth', 0.18, 185); tone(185, 0.5, 'sawtooth', 0.18, 130, 0.3);
      noise(0.3, 0.3, 260, 0.6, 'lowpass');
    },
    combo(n) { // rising funky chord stab
      const root = SCALE[Math.min(6, n - 1)];
      [1, 1.26, 1.5, 2].forEach((m, i) => tone(root * m, 0.2, 'square', 0.07, null, i * 0.035));
      tone(root * 2, 0.35, 'sine', 0.12, root * 4, 0.15);
    },
    tick() { tone(1250, 0.05, 'square', 0.05); },
    count() { tone(523, 0.12, 'square', 0.12); },
    go() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.1, null, i * 0.05)); },
    whistle() { tone(1500, 0.4, 'sine', 0.2, 1250); },
    win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.2, 'square', 0.1, null, i * 0.1)); },
    lose() { [440, 370, 311, 262].forEach((f, i) => tone(f, 0.28, 'triangle', 0.18, null, i * 0.17)); },
    badge() { [1318.5, 1567.98, 2093].forEach((f, i) => tone(f, 0.15, 'sine', 0.14, null, 0.6 + i * 0.08)); },
    click() { tone(720, 0.05, 'triangle', 0.1); }
  };
})();

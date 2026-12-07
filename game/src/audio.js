// Harbor Cup: every sound is synthesised with WebAudio — no audio files,
// no network. Whistle, kick thump, crowd cheer and a goal horn.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(gain, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(g).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noiseBurst(dur, gain, filterFreq) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const g = c.createGain();
      g.gain.value = gain;
      src.connect(filter).connect(g).connect(c.destination);
      src.start();
    } catch { /* ignore */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    kick(power) {
      tone(140 + power * 60, 0.09, 'sine', 0.25 + power * 0.2, 55);
      noiseBurst(0.05, 0.12, 900);
    },
    pass() { tone(220, 0.06, 'triangle', 0.12, 330); },
    whistle(long) {
      tone(2350, long ? 0.55 : 0.16, 'square', 0.07);
      setTimeout(() => tone(2350, long ? 0.55 : 0.16, 'square', 0.07), long ? 650 : 220);
      if (long) setTimeout(() => tone(2350, 0.7, 'square', 0.07), 1300);
    },
    tackle() { noiseBurst(0.09, 0.16, 500); },
    click() { tone(660, 0.05, 'triangle', 0.1); },
    goalHorn() {
      tone(392, 0.5, 'sawtooth', 0.1);
      tone(523, 0.5, 'sawtooth', 0.1);
      tone(659, 0.7, 'sawtooth', 0.12);
    },
    cheer() {
      const c = ensure();
      if (!c || muted) return;
      try {
        const dur = 1.6;
        const len = Math.floor(c.sampleRate * dur);
        const buf = c.createBuffer(1, len, c.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          const env = Math.min(1, i / (c.sampleRate * 0.15)) * (1 - i / len);
          data[i] = (Math.random() * 2 - 1) * env * 0.5;
        }
        const src = c.createBufferSource();
        src.buffer = buf;
        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 0.6;
        const g = c.createGain();
        g.gain.value = 0.5;
        src.connect(filter).connect(g).connect(c.destination);
        src.start();
        cheerNodes = src;
      } catch { /* ignore */ }
    },
    stopCheer() {
      try { cheerNodes?.stop(); } catch { /* already stopped */ }
      cheerNodes = null;
    },
  };
}

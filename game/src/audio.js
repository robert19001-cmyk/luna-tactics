// Sound: every bark, meow and note is synthesised with WebAudio — no files, no
// network. The music is a slow pentatonic pluck loop over a low drone; M mutes.

const PENTA = [0, 3, 5, 7, 10]; // minor pentatonic semitones

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let nextNoteAt = 0;
  let step = 0;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);
    return ctx;
  }

  function tone(freq, at, dur, type, gain, dest, glideTo) {
    if (!ensure() || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, at);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, glideTo), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(dest || master);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  function noise(at, dur, gain, freq, q) {
    if (!ensure() || muted) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq || 800;
    f.Q.value = q || 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(at);
    src.stop(at + dur + 0.02);
  }

  const sfx = {
    select() { const t = ensure()?.currentTime; if (t != null) tone(880, t, 0.07, 'triangle', 0.12); },
    click() { const t = ensure()?.currentTime; if (t != null) tone(520, t, 0.05, 'square', 0.06); },
    step() { const t = ensure()?.currentTime; if (t != null) noise(t, 0.05, 0.05, 300, 0.8); },
    hit() { const t = ensure()?.currentTime; if (t == null) return; noise(t, 0.12, 0.3, 220, 0.7); tone(140, t, 0.12, 'sine', 0.25, null, 70); },
    miss() { const t = ensure()?.currentTime; if (t == null) return; noise(t, 0.16, 0.12, 1400, 0.5); },
    bark() { const t = ensure()?.currentTime; if (t == null) return; noise(t, 0.07, 0.3, 620, 1.6); noise(t + 0.1, 0.09, 0.26, 480, 1.4); },
    meow() { const t = ensure()?.currentTime; if (t == null) return; tone(560, t, 0.28, 'sawtooth', 0.09, null, 760); tone(760, t + 0.14, 0.2, 'sawtooth', 0.07, null, 380); },
    howl() { const t = ensure()?.currentTime; if (t == null) return; tone(300, t, 0.5, 'sine', 0.2, null, 520); tone(520, t + 0.45, 0.5, 'sine', 0.16, null, 260); },
    heal() { const t = ensure()?.currentTime; if (t == null) return; [660, 880, 1320].forEach((f, i) => tone(f, t + i * 0.07, 0.18, 'sine', 0.12)); },
    guard() { const t = ensure()?.currentTime; if (t == null) return; tone(300, t, 0.1, 'square', 0.08); tone(450, t + 0.06, 0.12, 'square', 0.07); },
    fear() { const t = ensure()?.currentTime; if (t == null) return; tone(420, t, 0.3, 'triangle', 0.12, null, 200); },
    down() { const t = ensure()?.currentTime; if (t == null) return; tone(240, t, 0.3, 'sawtooth', 0.1, null, 90); },
    win() { const t = ensure()?.currentTime; if (t == null) return; [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.13, 0.3, 'triangle', 0.16)); },
    lose() { const t = ensure()?.currentTime; if (t == null) return; [392, 349, 311, 262].forEach((f, i) => tone(f, t + i * 0.18, 0.4, 'sine', 0.14)); },
    wave() { const t = ensure()?.currentTime; if (t == null) return; tone(180, t, 0.4, 'sawtooth', 0.1, null, 320); noise(t + 0.1, 0.3, 0.1, 500, 0.6); },
  };

  function scheduleMusic() {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    while (nextNoteAt < now + 0.4) {
      const root = 110; // A2
      const semi = PENTA[step % PENTA.length] + (step % 16 >= 8 ? 12 : 0);
      const f = root * Math.pow(2, semi / 12);
      tone(f, nextNoteAt, 0.5, 'triangle', 0.5, musicGain);
      if (step % 4 === 0) tone(root / 2, nextNoteAt, 0.9, 'sine', 0.6, musicGain);
      if (step % 8 === 4) tone(f * 2, nextNoteAt + 0.02, 0.3, 'sine', 0.25, musicGain);
      nextNoteAt += 0.42;
      step += 1;
    }
  }

  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    play(name) { if (sfx[name]) sfx[name](); },
    toggleMute() {
      muted = !muted;
      if (musicGain) musicGain.gain.value = muted ? 0 : 0.16;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
    startMusic() {
      if (!ensure() || musicTimer) return;
      nextNoteAt = ctx.currentTime + 0.1;
      musicTimer = setInterval(scheduleMusic, 180);
    },
    stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } },
  };
}
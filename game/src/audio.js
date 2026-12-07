// Senja Derby — tiny WebAudio sounds, no audio files.
// One job: whistle and kick blips, created lazily on the first gesture.

let ctx = null;

function audio() {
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

/** Call from any user gesture so the browser unlocks sound. */
export function unlockAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

function blip(freq, dur, type, gain) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Sound is garnish; a silent failure must never break the game.
  }
}

/** A short thump when the ball is kicked. */
export function kickSound() {
  blip(150, 0.09, 'triangle', 0.25);
}

/** Two-tone whistle for kickoff and full-time. */
export function whistleSound(long = false) {
  blip(2200, long ? 0.5 : 0.22, 'sine', 0.12);
  setTimeout(() => blip(2200, long ? 0.5 : 0.22, 'sine', 0.12), long ? 550 : 260);
}

/** A rising cheer swell when a goal goes in. */
export function cheerSound() {
  const ac = audio();
  if (!ac) return;
  try {
    const dur = 0.9;
    const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) * 0.18;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    src.connect(filter).connect(ac.destination);
    src.start();
  } catch {
    // Silent is fine.
  }
}

// WebAudio bleeps for NOVA HARVEST. No audio files, no network — every sound
// is an oscillator shaped by a gain envelope. The context is created lazily
// on the first real user gesture, so screenshot (?shot=) loads stay silent
// and never touch audio at all.

let ctx = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch (e) {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (e) {
    // Audio is decoration; a failure must never break the game.
  }
}

export function sfxPickup(combo) {
  // Pitch climbs with the combo, so a hot streak sounds hot.
  const step = Math.min(combo, 16);
  tone(520 + step * 38, 0.12, "sine", 0.16, 940 + step * 40);
}

export function sfxNova() {
  tone(660, 0.16, "triangle", 0.2, 1320);
  tone(990, 0.2, "sine", 0.12, 1980);
}

export function sfxNearMiss() {
  tone(1500, 0.08, "square", 0.07, 1900);
}

export function sfxDash() {
  tone(300, 0.16, "sawtooth", 0.1, 720);
}

export function sfxHit() {
  tone(220, 0.35, "sawtooth", 0.22, 55);
  tone(110, 0.4, "square", 0.12, 40);
}

export function sfxWave() {
  tone(392, 0.12, "triangle", 0.16, 392);
  setTimeout(() => tone(523, 0.14, "triangle", 0.16, 523), 110);
  setTimeout(() => tone(784, 0.2, "triangle", 0.16, 784), 220);
}

export function sfxGameOver() {
  tone(392, 0.25, "triangle", 0.18, 370);
  setTimeout(() => tone(311, 0.25, "triangle", 0.18, 294), 240);
  setTimeout(() => tone(233, 0.5, "triangle", 0.18, 175), 480);
}

/**
 * VietCards Dojo v12 — Audio neuronal + SFX ligeros con Web Audio API
 */

let currentClip = null;
let audioCtx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(next) {
  muted = Boolean(next);
  if (muted && currentClip) {
    try {
      currentClip.pause();
      currentClip.currentTime = 0;
    } catch (_) {
      // ignore pause errors
    }
    currentClip = null;
  }
  return muted;
}

export function toggleMute() {
  return setMuted(!muted);
}

/**
 * Reproduce un MP3 neuronal sin solapar con el clip anterior.
 * @param {string} src
 * @param {() => void} [onEnd]
 */
export function playClip(src, onEnd) {
  if (muted || !src) {
    if (onEnd) onEnd();
    return false;
  }
  if (currentClip) {
    try {
      currentClip.pause();
      currentClip.currentTime = 0;
    } catch (_) {
      // ignore
    }
    currentClip = null;
  }
  try {
    const audio = new Audio(src);
    audio.preload = 'auto';
    currentClip = audio;
    const finish = () => {
      if (currentClip === audio) currentClip = null;
      if (onEnd) onEnd();
    };
    audio.addEventListener('ended', finish, { once: true });
    audio.addEventListener('error', finish, { once: true });
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(finish);
    }
    return true;
  } catch (_) {
    if (onEnd) onEnd();
    return false;
  }
}

function getCtx() {
  if (audioCtx) return audioCtx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    audioCtx = new Ctx();
  } catch (_) {
    return null;
  }
  return audioCtx;
}

function tone(ctx, freq, startOffset, duration, type = 'triangle', gainPeak = 0.08, endFreq = null) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Efectos de sonido cortos y limpios para feedback táctil.
 * @param {'tap'|'die'|'hit'|'crit'|'weak'|'block'|'victory'|'defeat'} kind
 */
export function playSfx(kind) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  try {
    switch (kind) {
      case 'tap':
        tone(ctx, 520, 0, 0.06, 'sine', 0.05, 620);
        break;
      case 'die':
        tone(ctx, 320, 0, 0.06, 'triangle', 0.06, 440);
        tone(ctx, 410, 0.08, 0.06, 'triangle', 0.06, 560);
        tone(ctx, 520, 0.16, 0.09, 'triangle', 0.07, 680);
        break;
      case 'hit':
        tone(ctx, 210, 0, 0.14, 'triangle', 0.11, 95);
        tone(ctx, 480, 0.02, 0.1, 'sine', 0.05, 360);
        break;
      case 'crit':
        tone(ctx, 392, 0, 0.14, 'triangle', 0.09, 523);
        tone(ctx, 523, 0.08, 0.18, 'triangle', 0.1, 784);
        tone(ctx, 180, 0, 0.2, 'sawtooth', 0.05, 90);
        break;
      case 'weak':
        tone(ctx, 240, 0, 0.14, 'sawtooth', 0.045, 165);
        tone(ctx, 175, 0.12, 0.16, 'triangle', 0.055, 130);
        break;
      case 'block':
        tone(ctx, 440, 0, 0.09, 'sine', 0.07, 660);
        tone(ctx, 660, 0.07, 0.16, 'triangle', 0.08, 880);
        break;
      case 'victory':
        tone(ctx, 392, 0, 0.14, 'triangle', 0.08);
        tone(ctx, 494, 0.12, 0.14, 'triangle', 0.08);
        tone(ctx, 587, 0.24, 0.14, 'triangle', 0.08);
        tone(ctx, 784, 0.36, 0.36, 'triangle', 0.1);
        break;
      case 'defeat':
        tone(ctx, 330, 0, 0.18, 'triangle', 0.07, 260);
        tone(ctx, 262, 0.18, 0.22, 'triangle', 0.07, 196);
        tone(ctx, 196, 0.38, 0.36, 'sine', 0.08, 150);
        break;
      default:
        break;
    }
  } catch (_) {
    // ignore Web Audio failures
  }
}

/**
 * Feedback háptico suave en móvil (tolerante a navegadores sin soporte).
 * @param {'tap'|'hit'|'crit'|'block'|'weak'|'pack'} kind
 */
export function haptic(kind) {
  if (muted || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    switch (kind) {
      case 'tap':
        navigator.vibrate(10);
        break;
      case 'hit':
        navigator.vibrate(18);
        break;
      case 'crit':
        navigator.vibrate([22, 30, 32]);
        break;
      case 'block':
        navigator.vibrate([12, 20, 14]);
        break;
      case 'weak':
        navigator.vibrate([28, 28, 20]);
        break;
      case 'pack':
        navigator.vibrate([16, 24, 16, 24, 28]);
        break;
      default:
        break;
    }
  } catch (_) {
    // ignore vibration permission errors
  }
}

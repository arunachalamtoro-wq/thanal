// Sensory-safe gentle Web Audio chimes + Haptic vibration (100% offline, zero external audio files)

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem("thanal_sound_haptics") !== "false";
}

export function setSoundEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem("thanal_sound_haptics", String(enabled));
}

export function triggerHaptic(pattern: number | number[] = 14) {
  if (!isSoundEnabled()) return;
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported devices
    }
  }
}

function playTone(freq: number, startOffset: number, duration: number, gainPeak = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTapChime() {
  if (!isSoundEnabled()) return;
  triggerHaptic(10);
  playTone(523.25, 0, 0.16, 0.06); // C5 soft marimba tap
}

export function playRecordStart() {
  if (!isSoundEnabled()) return;
  triggerHaptic([14, 28, 14]);
  playTone(440, 0, 0.16, 0.07); // A4
  playTone(587.33, 0.09, 0.22, 0.08); // D5
}

export function playRecordStop() {
  if (!isSoundEnabled()) return;
  triggerHaptic(18);
  playTone(587.33, 0, 0.15, 0.07); // D5
  playTone(440, 0.09, 0.22, 0.06); // A4
}

export function playRoutineReady() {
  if (!isSoundEnabled()) return;
  triggerHaptic([16, 32, 16, 32, 26]);
  // Gentle feel-good pentatonic chord (C5 -> E5 -> G5 -> C6)
  playTone(523.25, 0, 0.28, 0.06);
  playTone(659.25, 0.08, 0.3, 0.06);
  playTone(783.99, 0.16, 0.35, 0.06);
  playTone(1046.5, 0.24, 0.45, 0.05);
}

export function playCalmBell() {
  if (!isSoundEnabled()) return;
  triggerHaptic(22);
  playTone(392.0, 0, 0.65, 0.07); // Warm G4 singing bowl
  playTone(587.33, 0.05, 0.55, 0.03);
}

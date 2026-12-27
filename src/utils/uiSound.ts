let enabled = true;
let context: AudioContext | null = null;
let lastSoundAt = 0;
let ratchetAudio: HTMLAudioElement | null = null;
let lastRatchetAt = 0;

export function setUiSoundEnabled(value: boolean) {
  enabled = value;
  if (!value) {
    ratchetAudio?.pause();
    lastRatchetAt = 0;
  }
}

/** Play one speed-shaped ratchet tick as the pinned project gallery advances. */
export function playRatchetSound(scrollVelocity: number) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    ratchetAudio ??= new Audio('/ratchet.mp3');
    const intensity = Math.min(Math.abs(scrollVelocity) / 1500, 1);
    const now = performance.now();
    const cooldown = 190 - intensity * 90;
    if (now - lastRatchetAt < cooldown) return;
    lastRatchetAt = now;
    ratchetAudio.volume = 0.11 + intensity * 0.2;
    ratchetAudio.playbackRate = 0.82 + intensity * 0.78;
    ratchetAudio.pause();
    ratchetAudio.currentTime = 0;
    void ratchetAudio.play().catch(() => { /* Audio is optional if the browser blocks playback. */ });
  } catch {
    // Audio remains optional if playback is unavailable.
  }
}

/** A short, soft synthetic tick so the interface needs no downloaded audio file. */
export function playUiSound() {
  if (!enabled || typeof window === 'undefined') return;
  const nowMs = performance.now();
  if (nowMs - lastSoundAt < 75) return;
  lastSoundAt = nowMs;

  try {
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) return;
    context ??= new AudioContextConstructor();
    if (context.state === 'suspended') void context.resume();

    const start = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(720, start);
    oscillator.frequency.exponentialRampToValueAtTime(470, start + 0.075);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.025, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.1);
  } catch {
    // Sound remains optional if the browser blocks audio playback.
  }
}

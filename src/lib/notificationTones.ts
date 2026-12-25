export type NotificationToneId =
  "crystal-chime" | "soft-marimba" | "glass-pulse" | "nordic-bell" | "tactile-pop";

export interface NotificationToneOption {
  id: NotificationToneId;
  name: string;
  description: string;
  durationLabel: string;
}

export const NOTIFICATION_TONES: readonly NotificationToneOption[] = [
  {
    id: "crystal-chime",
    name: "Crystal Chime",
    description: "Bright two-note fifth interval with clean decay",
    durationLabel: "0.45s",
  },
  {
    id: "soft-marimba",
    name: "Soft Marimba",
    description: "Warm, calm mallet tap for unobtrusive alerts",
    durationLabel: "0.50s",
  },
  {
    id: "glass-pulse",
    name: "Glass Pulse",
    description: "Minimal single-bell ping with subtle overtone",
    durationLabel: "0.40s",
  },
  {
    id: "nordic-bell",
    name: "Nordic Bell",
    description: "Gentle ascending triad with airy resonance",
    durationLabel: "0.55s",
  },
  {
    id: "tactile-pop",
    name: "Tactile Pop",
    description: "Discreet, ultra-short soft chime",
    durationLabel: "0.28s",
  },
] as const;

export const DEFAULT_NOTIFICATION_TONE: NotificationToneId = "crystal-chime";

const TONE_STORAGE_KEY = "tally.notification_tone.v1";
const SOUND_ENABLED_STORAGE_KEY = "tally.notification_sound_enabled.v1";

type ToneNote = {
  freq: number;
  delay: number;
  duration: number;
  gain: number;
  type: OscillatorType;
};

const TONE_RECIPES: Record<NotificationToneId, readonly ToneNote[]> = {
  "crystal-chime": [
    { freq: 1046.5, delay: 0, duration: 0.24, gain: 0.14, type: "sine" },
    { freq: 1567.98, delay: 0.09, duration: 0.36, gain: 0.12, type: "sine" },
  ],
  "soft-marimba": [
    { freq: 349.23, delay: 0, duration: 0.18, gain: 0.16, type: "triangle" },
    { freq: 440, delay: 0.1, duration: 0.2, gain: 0.14, type: "triangle" },
    { freq: 523.25, delay: 0.2, duration: 0.3, gain: 0.12, type: "sine" },
  ],
  "glass-pulse": [
    { freq: 880, delay: 0, duration: 0.38, gain: 0.14, type: "sine" },
    { freq: 1760, delay: 0, duration: 0.24, gain: 0.04, type: "sine" },
  ],
  "nordic-bell": [
    { freq: 659.25, delay: 0, duration: 0.22, gain: 0.11, type: "sine" },
    { freq: 830.61, delay: 0.09, duration: 0.24, gain: 0.11, type: "sine" },
    { freq: 987.77, delay: 0.18, duration: 0.36, gain: 0.12, type: "sine" },
  ],
  "tactile-pop": [
    { freq: 587.33, delay: 0, duration: 0.11, gain: 0.14, type: "sine" },
    { freq: 880, delay: 0.06, duration: 0.2, gain: 0.11, type: "triangle" },
  ],
};

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

export function isValidNotificationToneId(value: unknown): value is NotificationToneId {
  return typeof value === "string" && NOTIFICATION_TONES.some((tone) => tone.id === value);
}

export function loadSelectedTone(): NotificationToneId {
  if (typeof window === "undefined" || !window.localStorage) {
    return DEFAULT_NOTIFICATION_TONE;
  }
  try {
    const raw = window.localStorage.getItem(TONE_STORAGE_KEY);
    return isValidNotificationToneId(raw) ? raw : DEFAULT_NOTIFICATION_TONE;
  } catch {
    return DEFAULT_NOTIFICATION_TONE;
  }
}

export function saveSelectedTone(toneId: NotificationToneId): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(TONE_STORAGE_KEY, toneId);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadNotificationSoundEnabled(): boolean {
  if (typeof window === "undefined" || !window.localStorage) return true;
  try {
    const raw = window.localStorage.getItem(SOUND_ENABLED_STORAGE_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export function saveNotificationSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(SOUND_ENABLED_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage quota errors
  }
}

function scheduleToneNotes(ctx: AudioContext, toneId: NotificationToneId): void {
  const recipe = TONE_RECIPES[toneId] ?? TONE_RECIPES[DEFAULT_NOTIFICATION_TONE];
  const now = ctx.currentTime;

  for (const note of recipe) {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    const startAt = now + note.delay;
    const endAt = startAt + note.duration;

    osc.type = note.type;
    osc.frequency.setValueAtTime(note.freq, startAt);

    gainNode.gain.setValueAtTime(0.0001, startAt);
    gainNode.gain.linearRampToValueAtTime(note.gain, startAt + 0.012);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, endAt);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(startAt);
    osc.stop(endAt + 0.02);
  }
}

/**
 * Synthesizes and plays one of the 5 lightweight Web Audio notification tones.
 * Returns true if audio playback was scheduled, false if Web Audio is unavailable.
 */
export function playNotificationTone(toneId: NotificationToneId = loadSelectedTone()): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;

  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(() => scheduleToneNotes(ctx, toneId))
      .catch(() => undefined);
    return true;
  }

  scheduleToneNotes(ctx, toneId);
  return true;
}

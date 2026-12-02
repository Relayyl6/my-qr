export type ThemeMode = 'light' | 'dark' | 'system';

export interface UserExperienceSettings {
  theme: ThemeMode;
  defaultLanding: 'workspace' | 'overview';
  analyticsDensity: 'comfortable' | 'compact';
  qrPrecision: 'H' | 'Q' | 'M';
  soundEffects: boolean;
  emailDigests: boolean;
  thresholdAlerts: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserExperienceSettings = {
  theme: 'system',
  defaultLanding: 'workspace',
  analyticsDensity: 'comfortable',
  qrPrecision: 'H',
  soundEffects: false,
  emailDigests: true,
  thresholdAlerts: true,
};

export function getStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const stored = localStorage.getItem('dynamicqr_theme');
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
  } catch (e) {}
  return 'system';
}

export function applyTheme(theme: ThemeMode) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('dynamicqr_theme', theme);
    const isDark =
      theme === 'dark' ||
      (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }

    window.dispatchEvent(new CustomEvent('dynamicqr-theme-change', { detail: { theme, isDark } }));
  } catch (e) {}
}

let sharedAudioCtx: AudioContext | null = null;

export async function playAudioClick(force = false) {
  if (typeof window === 'undefined') return;
  try {
    const prefs = getStoredPreferences();
    if (!force && !prefs.soundEffects) return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioContextClass();
    }
    if (sharedAudioCtx.state === 'suspended') {
      await sharedAudioCtx.resume();
    }

    const now = sharedAudioCtx.currentTime;

    if (force) {
      // Pleasant unmistakable 2-note crystalline confirmation chime for Test / Toggle-On
      const notes = [
        { freq: 587.33, start: 0, dur: 0.14 }, // D5
        { freq: 880, start: 0.09, dur: 0.22 },   // A5
      ];
      for (const n of notes) {
        const osc = sharedAudioCtx.createOscillator();
        const gain = sharedAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.linearRampToValueAtTime(0.24, now + n.start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(sharedAudioCtx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      }
    } else {
      // Crisp tactile click for copy & generate actions
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.075);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    }
  } catch (e) {}
}

export function getStoredPreferences(): UserExperienceSettings {
  if (typeof window === 'undefined') return DEFAULT_USER_PREFERENCES;
  try {
    const raw = localStorage.getItem('dynamicqr_user_preferences');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_USER_PREFERENCES,
        ...parsed,
        theme: getStoredTheme(),
      };
    }
  } catch (e) {}
  return {
    ...DEFAULT_USER_PREFERENCES,
    theme: getStoredTheme(),
  };
}

export function saveStoredPreferences(prefs: Partial<UserExperienceSettings>): UserExperienceSettings {
  if (typeof window === 'undefined') return DEFAULT_USER_PREFERENCES;
  try {
    const current = getStoredPreferences();
    const updated = { ...current, ...prefs };
    if (prefs.theme) {
      applyTheme(prefs.theme);
    }
    localStorage.setItem('dynamicqr_user_preferences', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('dynamicqr-preferences-change', { detail: updated }));
    return updated;
  } catch (e) {
    return DEFAULT_USER_PREFERENCES;
  }
}

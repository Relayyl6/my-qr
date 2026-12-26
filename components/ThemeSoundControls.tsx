'use client';

import { useEffect, useState } from 'react';
import { Sun, Moon, Laptop, Volume2, VolumeX } from 'lucide-react';
import {
  ThemeMode,
  getStoredPreferences,
  saveStoredPreferences,
  playAudioClick,
} from '@/lib/theme';

interface ThemeSoundControlsProps {
  compact?: boolean;
  showSound?: boolean;
}

const THEME_MODES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light mode', icon: Sun },
  { id: 'dark', label: 'Dark mode', icon: Moon },
  { id: 'system', label: 'Auto (System)', icon: Laptop },
];

export default function ThemeSoundControls({
  compact = false,
  showSound = true,
}: ThemeSoundControlsProps) {
  const [theme, setTheme] = useState<ThemeMode>('system');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const prefs = getStoredPreferences();
    setTheme(prefs.theme);
    setSoundEnabled(prefs.soundEffects);
    setMounted(true);

    const onThemeChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.theme) setTheme(detail.theme);
    };

    const onPrefChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.theme) setTheme(detail.theme);
      if (typeof detail?.soundEffects === 'boolean') {
        setSoundEnabled(detail.soundEffects);
      }
    };

    window.addEventListener('dynamicqr-theme-change', onThemeChange);
    window.addEventListener('dynamicqr-preferences-change', onPrefChange);
    return () => {
      window.removeEventListener('dynamicqr-theme-change', onThemeChange);
      window.removeEventListener('dynamicqr-preferences-change', onPrefChange);
    };
  }, []);

  const handleSelectTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    saveStoredPreferences({ theme: nextTheme });
    playAudioClick(false);
  };

  const handleCycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    handleSelectTheme(next);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    saveStoredPreferences({ soundEffects: next });
    if (next) {
      playAudioClick(true);
    }
  };

  const ActiveIcon =
    theme === 'light' ? Sun : theme === 'dark' ? Moon : Laptop;
  const activeLabel =
    theme === 'light' ? 'Light mode' : theme === 'dark' ? 'Dark mode' : 'Auto (System)';

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      {/* Desktop: Icon-Only Segmented Light / Dark / Auto Toggle */}
      {!compact && (
        <div
          role="group"
          aria-label="Theme mode"
          className="hidden sm:flex items-center h-9 p-1 rounded-full border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] shadow-2xs gap-0.5"
        >
          {THEME_MODES.map((m) => {
            const Icon = m.icon;
            const active = mounted && theme === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectTheme(m.id)}
                title={m.label}
                aria-label={m.label}
                aria-pressed={active}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors duration-100 cursor-pointer ${
                  active
                    ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C] shadow-xs'
                    : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {/* Mobile (or compact): 1-tap Light / Dark / Auto Cycle Button */}
      <button
        type="button"
        onClick={handleCycleTheme}
        title={`Theme: ${activeLabel} (click to switch)`}
        aria-label={`Switch theme (current: ${activeLabel})`}
        className={`${
          compact ? 'flex' : 'flex sm:hidden'
        } items-center justify-center w-9 h-9 rounded-full border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] text-[#11140F] dark:text-white hover:bg-[#F4F6F2] dark:hover:bg-[#1A1F17] transition-colors cursor-pointer shrink-0`}
      >
        <ActiveIcon className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399]" />
      </button>

      {/* Optional Tactile Sound Effects Toggle (Hidden when moved into profile dropdown) */}
      {showSound && (
        <button
          type="button"
          onClick={handleToggleSound}
          title={soundEnabled ? 'UI Sound Effects: On' : 'UI Sound Effects: Off'}
          aria-label={soundEnabled ? 'Disable UI sound effects' : 'Enable UI sound effects'}
          aria-pressed={mounted && soundEnabled}
          className={`flex items-center justify-center w-9 h-9 rounded-full border transition-all cursor-pointer shrink-0 ${
            mounted && soundEnabled
              ? 'border-[#2F6B4F]/40 dark:border-[#34D399]/45 bg-[#2F6B4F]/10 dark:bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399]'
              : 'border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] text-[#11140F]/55 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
          }`}
        >
          {mounted && soundEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>
      )}
    </div>
  );
}

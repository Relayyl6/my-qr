'use client';

import { useMemo, useState } from 'react';
import { Minus, Plus, Smartphone, Laptop, ArrowRight, Clock, Play } from 'lucide-react';
import { resolveRule, type DevicePlatform, type RoutingRule } from '@/lib/routing/resolveRule';
import { prefersReducedMotion } from '@/lib/motion';

export interface RoutingSimulatorProps {
  shortCode: string;
  rules: RoutingRule[];
  fallbackDestination: string;
  defaultDevice?: DevicePlatform;
  defaultCountry?: string;
}

function formatMinutes(totalMin: number): string {
  const clamped = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Shared Interactive Routing Simulator (Workstreams K & S).
 * Powered strictly by the pure `resolveRule()` engine — zero fabricated metrics.
 */
export function RoutingSimulator({
  shortCode,
  rules,
  fallbackDestination,
  defaultDevice = 'ios',
  defaultCountry = 'NG',
}: RoutingSimulatorProps) {
  const [minutes, setMinutes] = useState(750); // 12:30
  const [device, setDevice] = useState<DevicePlatform>(defaultDevice);
  const [country, setCountry] = useState(defaultCountry);

  const timeLabel = formatMinutes(minutes);
  const hour = Math.floor((((minutes % 1440) + 1440) % 1440) / 60);

  const result = useMemo(
    () =>
      resolveRule(rules, fallbackDestination, {
        device,
        hour,
        country,
      }),
    [rules, fallbackDestination, device, hour, country]
  );

  const adjustTime = (delta: number) => {
    setMinutes((prev) => (prev + delta + 1440) % 1440);
  };

  const jumpToNow = () => {
    const now = new Date();
    setMinutes(now.getHours() * 60 + Math.floor(now.getMinutes() / 15) * 15);
  };

  const [sweeping, setSweeping] = useState(false);
  const runDemoSweep = () => {
    if (sweeping || prefersReducedMotion()) {
      setMinutes(1140); // jump to 19:00
      return;
    }
    setSweeping(true);
    const checkpoints = [510, 780, 1140, 1380];
    checkpoints.forEach((m, idx) => {
      window.setTimeout(() => {
        setMinutes(m);
        if (idx === checkpoints.length - 1) setSweeping(false);
      }, idx * 550);
    });
  };

  return (
    <div className="rounded-2xl bg-surface-1 border border-border p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs text-muted-foreground">/{shortCode}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={jumpToNow}
            className="min-h-[32px] px-2.5 rounded-full bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-mono font-semibold text-foreground inline-flex items-center gap-1 cursor-pointer"
          >
            <Clock className="w-3 h-3 text-brand" />
            <span>Now</span>
          </button>
          <button
            type="button"
            onClick={runDemoSweep}
            disabled={sweeping}
            className="min-h-[32px] px-2.5 rounded-full bg-brand/15 hover:bg-brand/25 border border-brand/25 text-[11px] font-mono font-semibold text-brand inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3 h-3" />
            <span>{sweeping ? 'Sweeping…' : 'Sweep 24h'}</span>
          </button>
        </div>
      </div>

      {/* Time slider + keyboard 15m stepper */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor={`sim-time-${shortCode}`} className="font-medium text-foreground">
            Scan time (WAT)
          </label>
          <span className="font-mono font-semibold text-foreground">{timeLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => adjustTime(-15)}
            aria-label="Subtract 15 minutes"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            id={`sim-time-${shortCode}`}
            type="range"
            min={0}
            max={1425}
            step={15}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            aria-valuetext={`${timeLabel}, ${result.matchedLabel}`}
            className="flex-1 accent-[hsl(var(--brand))] cursor-pointer"
          />
          <button
            type="button"
            onClick={() => adjustTime(15)}
            aria-label="Add 15 minutes"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Device & Country chips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" role="group" aria-label="Device operating system">
          {(['ios', 'android', 'desktop'] as const).map((d) => {
            const active = device === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDevice(d)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-brand text-brand-foreground border-brand'
                    : 'bg-surface-2 text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {d === 'desktop' ? <Laptop className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
                <span>{d === 'ios' ? 'iOS' : d === 'android' ? 'Android' : 'Desktop'}</span>
              </button>
            );
          })}
        </div>

        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          aria-label="Scanner country"
          className="min-h-[40px] rounded-xl bg-surface-2 border border-border px-2.5 text-xs font-mono text-foreground"
        >
          <option value="NG">NG</option>
          <option value="US">US</option>
          <option value="GB">GB</option>
          <option value="EU">EU</option>
        </select>
      </div>

      {/* Resolved Rule Result */}
      <div className="rounded-xl bg-surface-2 border border-border p-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-wider text-brand">
            {result.usedFallback ? 'Fallback destination' : `Matched · ${result.matchedLabel}`}
          </p>
          <p className="text-sm font-semibold text-foreground truncate">{result.destination}</p>
        </div>
        <ArrowRight className="w-4 h-4 text-brand shrink-0 mt-1" />
      </div>
    </div>
  );
}

export default RoutingSimulator;

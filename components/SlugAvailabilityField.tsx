'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import {
  MICROSAAS_SLUG_PREFIX,
  normalizeMicroSaasSlug,
  type MicroSaasSlugType,
} from '@/lib/microsaas/slugFormat';

interface SlugAvailabilityFieldProps {
  type: MicroSaasSlugType;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder: string;
}

type CheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'available'; normalized: string }
  | { status: 'taken'; normalized: string; suggestion?: string; reason: string }
  | { status: 'invalid'; reason: string };

export default function SlugAvailabilityField({
  type,
  label = 'Custom Slug (Optional)',
  value,
  onChange,
  placeholder,
}: SlugAvailabilityFieldProps) {
  const prefix = MICROSAAS_SLUG_PREFIX[type];
  const [checkState, setCheckState] = useState<CheckState>({ status: 'idle' });

  useEffect(() => {
    const trimmed = value.trim();
    if (!trimmed) {
      setCheckState({ status: 'idle' });
      return;
    }

    const normalized = normalizeMicroSaasSlug(trimmed);
    if (!normalized) {
      setCheckState({ status: 'invalid', reason: 'Use letters, numbers, or hyphens.' });
      return;
    }

    const controller = new AbortController();
    setCheckState({ status: 'checking' });

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/microsaas/check-slug?type=${encodeURIComponent(type)}&slug=${encodeURIComponent(trimmed)}`,
          { cache: 'no-store', signal: controller.signal }
        );
        if (!res.ok) {
          setCheckState({ status: 'idle' });
          return;
        }
        const data = await res.json();
        if (controller.signal.aborted) return;

        if (!data.valid) {
          setCheckState({
            status: 'invalid',
            reason: data.reason || 'Use letters, numbers, or hyphens.',
          });
        } else if (data.available) {
          setCheckState({ status: 'available', normalized: data.normalized || normalized });
        } else {
          setCheckState({
            status: 'taken',
            normalized: data.normalized || normalized,
            suggestion: data.suggestion,
            reason: data.reason || `${prefix}${normalized} is already taken.`,
          });
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setCheckState({ status: 'idle' });
        }
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [type, value, prefix]);

  const inputBorderClass =
    checkState.status === 'taken' || checkState.status === 'invalid'
      ? 'border-red-500/60 focus:border-red-500 dark:border-red-400/60 dark:focus:border-red-400'
      : checkState.status === 'available'
      ? 'border-[#2F6B4F]/60 focus:border-[#2F6B4F] dark:border-emerald-500/60 dark:focus:border-emerald-400'
      : 'border-[#11140F]/15 dark:border-white/15 focus:border-[#2F6B4F] dark:focus:border-emerald-500';

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-[#11140F] dark:text-white/90 block">
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-mono text-[#11140F]/50 dark:text-white/50 shrink-0">
          {prefix}
        </span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={`w-full px-3 py-2 text-xs rounded-xl border bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden transition-colors ${inputBorderClass}`}
        />
      </div>

      {checkState.status === 'checking' && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#11140F]/55 dark:text-white/55">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>Checking {prefix} availability...</span>
        </div>
      )}

      {checkState.status === 'available' && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#2F6B4F] dark:text-emerald-400 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            Available at <span className="font-mono font-semibold">{prefix}{checkState.normalized}</span>
          </span>
        </div>
      )}

      {checkState.status === 'invalid' && (
        <div className="flex items-center gap-1.5 text-[11px] text-red-600 dark:text-red-400 font-medium">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{checkState.reason}</span>
        </div>
      )}

      {checkState.status === 'taken' && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-red-600 dark:text-red-400 font-medium">
          <span className="inline-flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{checkState.reason}</span>
          </span>
          {checkState.suggestion && (
            <button
              type="button"
              onClick={() => onChange(checkState.suggestion!)}
              className="px-2 py-0.5 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-700 dark:text-red-300 font-mono font-semibold transition-colors cursor-pointer"
            >
              Use {checkState.suggestion}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

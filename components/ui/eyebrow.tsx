'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface EyebrowProps extends React.HTMLAttributes<HTMLSpanElement> {
  icon?: React.ReactNode;
}

/**
 * Single micro-label primitive for mono uppercase eyebrows across the app (Workstream N3).
 */
export function Eyebrow({ icon, className, children, ...props }: EyebrowProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-brand',
        className
      )}
      {...props}
    >
      {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

export default Eyebrow;

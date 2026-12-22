'use client';

import React from 'react';
import { Dialog, type DialogProps } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface SheetProps extends Omit<DialogProps, 'mobileSheet'> {
  side?: 'right' | 'left' | 'bottom';
}

/**
 * Shared slide-over Sheet primitive built on <Dialog> (Workstream N3 / AE / S).
 * Replaces ad-hoc `fixed inset-y-0 right-0` drawers with a single focus-trapped,
 * accessible, motion-module-driven portal sheet.
 */
export function Sheet({ side = 'right', className, children, size = 'md', ...props }: SheetProps) {
  const sideClasses =
    side === 'right'
      ? 'md:ml-auto md:h-[100dvh] md:max-h-[100dvh] md:rounded-l-2xl md:rounded-r-none'
      : side === 'left'
        ? 'md:mr-auto md:h-[100dvh] md:max-h-[100dvh] md:rounded-r-2xl md:rounded-l-none'
        : 'md:mt-auto md:rounded-t-2xl md:rounded-b-none';

  return (
    <Dialog
      {...props}
      size={size}
      mobileSheet={true}
      className={cn(sideClasses, className)}
    >
      {children}
    </Dialog>
  );
}

export default Sheet;

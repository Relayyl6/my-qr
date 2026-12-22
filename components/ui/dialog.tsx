'use client';

import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { enter } from '@/lib/motion';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  size?: DialogSize;
  /** On viewports < 768px renders as a bottom sheet with safe-area padding & internal scroll. */
  mobileSheet?: boolean;
  /** Render custom header/body without default header chrome. */
  bare?: boolean;
  hideCloseButton?: boolean;
  footer?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: 'md:max-w-md',
  md: 'md:max-w-xl',
  lg: 'md:max-w-2xl',
  xl: 'md:max-w-4xl',
  full: 'md:max-w-[96vw] md:h-[92dvh]',
};

function getFocusableElements(root: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'textarea:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.hasAttribute('aria-hidden') && el.offsetParent !== null
  );
}

/**
 * Unified Dialog / Mobile Bottom-Sheet primitive (Workstreams N3, O2, O3, AB).
 * - Portal-mounted over the entire viewport with valid Tailwind 3.4.1 scrim (`bg-overlay/[0.72] backdrop-blur-sm`).
 * - Focus moves inside AFTER enter animation finishes (O2).
 * - Mobile bottom sheet supports swipe-to-dismiss (`80px` or `0.5 px/ms`), `overscroll-behavior: contain`,
 *   safe-area bottom padding, and >=44px close touch target.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  size = 'lg',
  mobileSheet = true,
  bare = false,
  hideCloseButton = false,
  footer,
  className,
  children,
}: DialogProps) {
  const headingId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const dragStartRef = useRef<{ y: number; time: number } | null>(null);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const isMobile = window.innerWidth < 768;
    const scrimHandle = enter(scrimRef.current, 'fade');
    const panelHandle = enter(panelRef.current, mobileSheet && isMobile ? 'sheet' : 'dialog');

    let cancelled = false;
    panelHandle.finished.then(() => {
      if (cancelled) return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = getFocusableElements(panel);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      } else {
        panel.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = getFocusableElements(panelRef.current);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !panelRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !panelRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      cancelled = true;
      scrimHandle.cancel();
      panelHandle.cancel();
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [open, mobileSheet]);

  if (!open || typeof document === 'undefined') return null;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!mobileSheet || window.innerWidth >= 768) return;
    dragStartRef.current = { y: e.touches[0].clientY, time: performance.now() };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !panelRef.current) return;
    const dy = e.changedTouches[0].clientY - dragStartRef.current.y;
    const dt = Math.max(1, performance.now() - dragStartRef.current.time);
    const velocity = dy / dt; // px/ms
    dragStartRef.current = null;
    if (dy >= 80 || velocity >= 0.5) {
      onCloseRef.current();
    }
  };

  return createPortal(
    <div
      ref={scrimRef}
      className={cn(
        'fixed inset-0 z-[100] flex justify-center bg-overlay/[0.72] backdrop-blur-sm',
        mobileSheet ? 'items-end md:items-center md:p-6' : 'items-center p-4 md:p-6'
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? headingId : undefined}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'relative w-full bg-surface-1 text-foreground border border-border shadow-2xl flex flex-col overflow-hidden overscroll-contain focus:outline-none',
          mobileSheet
            ? 'max-h-[90dvh] rounded-t-3xl md:rounded-2xl pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-0'
            : 'max-h-[90dvh] rounded-2xl',
          SIZE_CLASSES[size],
          className
        )}
      >
        {mobileSheet && (
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0 cursor-grab touch-none"
            aria-hidden="true"
          >
            <span className="h-1 w-10 rounded-full bg-border" />
          </div>
        )}

        {!bare && (title || !hideCloseButton) && (
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border shrink-0"
          >
            <div className="min-w-0">
              {title && (
                <h2 id={headingId} className="text-base font-semibold tracking-tight text-foreground">
                  {title}
                </h2>
              )}
              {description && (
                <p id={descId} className="mt-0.5 text-xs text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
            {!hideCloseButton && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {bare && !hideCloseButton && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute top-3 right-3 z-20 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full bg-overlay/60 backdrop-blur-md border border-border text-foreground hover:bg-overlay/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className={cn('flex-1 overflow-y-auto overscroll-contain', bare ? '' : 'p-5')}>
          {children}
        </div>

        {footer && (
          <div className="sticky bottom-0 px-5 py-3.5 border-t border-border bg-surface-1 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default Dialog;

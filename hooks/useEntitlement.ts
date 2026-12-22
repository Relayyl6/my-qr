'use client';

import { useMemo } from 'react';
import {
  checkEntitlement,
  type ActorTier,
  type EntitlementCheckResult,
  type EntitlementKey,
} from '@/lib/entitlements';
import type { PlanTier } from '@/lib/plans';

export interface UseEntitlementOptions {
  tier: ActorTier;
  isAdmin?: boolean;
  usage?: number;
  mode?: 'create' | 'use';
  graceFromTier?: PlanTier | null;
  graceEndsAt?: string | null;
}

/**
 * Single client hook for reading ENTITLEMENTS (Workstream X).
 */
export function useEntitlement(
  key: EntitlementKey,
  options: UseEntitlementOptions
): EntitlementCheckResult {
  const { tier, isAdmin, usage = 1, mode = 'create', graceFromTier, graceEndsAt } = options;
  return useMemo(
    () =>
      checkEntitlement(
        { tier, isAdmin, graceFromTier, graceEndsAt },
        key,
        usage,
        { mode }
      ),
    [tier, isAdmin, graceFromTier, graceEndsAt, key, usage, mode]
  );
}

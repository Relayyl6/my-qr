'use client';

import React from 'react';

function Bone({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-[#11140F]/[0.07] dark:bg-white/[0.08] ${className}`}
    />
  );
}

/** 1. Digital Business Cards (vCard) 3-column card grid skeleton */
export function VCardToolSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Loading digital business cards">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-[#131710] overflow-hidden flex flex-col justify-between"
        >
          <div>
            <div className="h-14 w-full bg-[#11140F]/[0.05] dark:bg-white/[0.05] animate-pulse" />
            <div className="px-4 pb-4 -mt-6 space-y-3">
              <div className="flex items-end justify-between gap-2">
                <Bone className="w-12 h-12 rounded-2xl border-2 border-white dark:border-[#131710]" />
                <Bone className="h-5 w-16 rounded-full" />
              </div>
              <div className="space-y-1.5">
                <Bone className="h-4 w-3/5" />
                <Bone className="h-3 w-2/5" />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Bone className="h-6 w-24 rounded-md" />
                <Bone className="h-6 w-16 rounded-md" />
              </div>
            </div>
          </div>
          <div className="px-4 py-3 border-t border-[#11140F]/8 dark:border-white/10 flex items-center justify-between gap-2 bg-white/60 dark:bg-white/[0.02]">
            <div className="flex items-center gap-1.5">
              <Bone className="h-7 w-14 rounded-lg" />
              <Bone className="h-7 w-14 rounded-lg" />
            </div>
            <div className="flex items-center gap-1.5">
              <Bone className="h-7 w-7 rounded-lg" />
              <Bone className="h-7 w-7 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** 2. Branded Short Links 2-column card grid skeleton */
export function ShortenerToolSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-label="Loading short links">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-[#131710] p-4 flex items-start justify-between gap-4"
        >
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex items-center gap-2">
              <Bone className="h-5 w-24 rounded-md" />
              <Bone className="h-5 w-14 rounded-full" />
              <Bone className="h-5 w-16 rounded-full" />
            </div>
            <Bone className="h-4 w-3/4" />
            <Bone className="h-3 w-full" />
            <div className="flex items-center gap-2 pt-1">
              <Bone className="h-7 w-16 rounded-lg" />
              <Bone className="h-7 w-16 rounded-lg" />
              <Bone className="h-7 w-16 rounded-lg" />
            </div>
          </div>
          <Bone className="w-20 h-20 rounded-xl shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** 3. Business Profiles / Catalogs / Menus 2-column storefront card grid skeleton */
export function MenuToolSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-label="Loading business profiles">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-[#131710] overflow-hidden"
        >
          <div className="h-24 w-full bg-[#11140F]/[0.05] dark:bg-white/[0.05] animate-pulse" />
          <div className="p-4 -mt-7 space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div className="flex items-end gap-3">
                <Bone className="w-14 h-14 rounded-2xl border-2 border-white dark:border-[#131710] shrink-0" />
                <div className="space-y-1.5 pb-1">
                  <Bone className="h-4 w-36" />
                  <Bone className="h-3 w-24" />
                </div>
              </div>
              <Bone className="h-6 w-20 rounded-full" />
            </div>

            <div className="flex flex-wrap gap-2">
              <Bone className="h-6 w-24 rounded-md" />
              <Bone className="h-6 w-20 rounded-md" />
              <Bone className="h-6 w-20 rounded-md" />
            </div>

            <div className="pt-2 border-t border-[#11140F]/8 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bone className="h-8 w-24 rounded-xl" />
                <Bone className="h-8 w-20 rounded-xl" />
              </div>
              <Bone className="w-14 h-14 rounded-xl shrink-0" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** 4. Guest Wi-Fi QR Cards 2-column grid skeleton */
export function WifiToolSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Loading Wi-Fi cards">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-[#131710] p-4 flex items-center justify-between gap-4"
        >
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <Bone className="w-9 h-9 rounded-xl shrink-0" />
              <div className="space-y-1.5 flex-1">
                <Bone className="h-4 w-40" />
                <Bone className="h-3 w-24" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Bone className="h-6 w-28 rounded-md" />
              <Bone className="h-6 w-16 rounded-full" />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Bone className="h-7 w-16 rounded-lg" />
              <Bone className="h-7 w-16 rounded-lg" />
            </div>
          </div>
          <Bone className="w-20 h-20 rounded-xl shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** 5. Customer Mailing Lists split workspace skeleton */
export function MailingListsToolSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" aria-label="Loading customer lists">
      <div className="lg:col-span-4 space-y-2.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="p-3.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <Bone className="h-4 w-32" />
              <Bone className="h-5 w-14 rounded-full" />
            </div>
            <Bone className="h-3 w-4/5" />
          </div>
        ))}
      </div>
      <div className="lg:col-span-8 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Bone className="h-5 w-44" />
            <Bone className="h-3 w-64" />
          </div>
          <div className="flex items-center gap-2">
            <Bone className="h-9 w-28 rounded-lg" />
            <Bone className="h-9 w-24 rounded-lg" />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Bone className="h-16 rounded-xl" />
          <Bone className="h-16 rounded-xl" />
          <Bone className="h-16 rounded-xl col-span-2 sm:col-span-1" />
        </div>
        <Bone className="h-40 rounded-xl" />
      </div>
    </div>
  );
}

/** 6. Mailing List Contacts Table skeleton */
export function MailingContactsTableSkeleton() {
  return (
    <div className="p-3 space-y-2.5" aria-label="Loading contacts">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-3 px-2 py-2.5 border-b border-[#11140F]/5 dark:border-white/5 last:border-b-0"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Bone className="w-4 h-4 rounded-sm shrink-0" />
            <div className="space-y-1.5 flex-1">
              <Bone className="h-3.5 w-44 max-w-full" />
              <Bone className="h-2.5 w-24" />
            </div>
          </div>
          <Bone className="h-5 w-16 rounded-md shrink-0" />
          <Bone className="h-3 w-20 hidden sm:block shrink-0" />
          <div className="flex items-center gap-1.5 shrink-0">
            <Bone className="w-6 h-6 rounded-md" />
            <Bone className="w-6 h-6 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 7. Mailing List Broadcast History Table skeleton */
export function MailingCampaignsTableSkeleton() {
  return (
    <div className="p-3 space-y-2.5" aria-label="Loading broadcast logs">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-3 px-2 py-3 border-b border-[#11140F]/5 dark:border-white/5 last:border-b-0"
        >
          <div className="space-y-1.5 flex-1 min-w-0">
            <Bone className="h-3.5 w-52 max-w-full" />
            <Bone className="h-2.5 w-32" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Bone className="h-5 w-16 rounded-full" />
            <Bone className="h-5 w-14 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 8. Domains Search Extension Results skeleton */
export function DomainSearchSkeleton() {
  return (
    <div
      className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] overflow-hidden divide-y divide-[#11140F]/8 dark:divide-white/8"
      aria-label="Searching domain availability"
    >
      <div className="px-5 py-3 bg-[#F7F8F5] dark:bg-white/[0.02] flex items-center justify-between">
        <Bone className="h-3 w-44" />
        <Bone className="h-3 w-36" />
      </div>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Bone className="h-5 w-36" />
              <Bone className="h-5 w-20 rounded-md" />
              <Bone className="h-4 w-16 rounded-full" />
            </div>
            <Bone className="h-3 w-52" />
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-4">
            <Bone className="h-5 w-24" />
            <Bone className="h-8 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 9. Registered Domain Vault cards skeleton */
export function DomainVaultToolSkeleton() {
  return (
    <div className="space-y-3" aria-label="Loading domains">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-[#141711] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bone className="w-8 h-8 rounded-xl" />
              <div className="space-y-1.5">
                <Bone className="h-4 w-40" />
                <Bone className="h-3 w-28" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Bone className="h-6 w-20 rounded-full" />
              <Bone className="h-8 w-24 rounded-xl" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Bone className="h-7 w-28 rounded-lg" />
            <Bone className="h-7 w-24 rounded-lg" />
            <Bone className="h-7 w-24 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 10. DNS Zone Records Table body skeleton */
export function DnsRecordsSkeleton() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <tr key={i} aria-hidden="true">
          <td className="px-4 py-3"><Bone className="h-4 w-12" /></td>
          <td className="px-4 py-3"><Bone className="h-4 w-24" /></td>
          <td className="px-4 py-3"><Bone className="h-4 w-44" /></td>
          <td className="px-4 py-3"><Bone className="h-4 w-14" /></td>
          <td className="px-4 py-3"><Bone className="h-4 w-12" /></td>
          <td className="px-4 py-3 text-right"><Bone className="h-6 w-6 ml-auto rounded-md" /></td>
        </tr>
      ))}
    </>
  );
}

/** 11. Conditional & AI Routing Rules skeleton */
export function RoutingRulesSkeleton() {
  return (
    <div className="space-y-2.5 py-2" aria-label="Loading routing rules">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="p-3 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Bone className="w-6 h-6 rounded-full shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <Bone className="h-4 w-28" />
                <Bone className="h-4 w-36" />
              </div>
              <Bone className="h-3 w-52 max-w-full" />
            </div>
          </div>
          <Bone className="h-7 w-7 rounded-lg shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** 12. Real-time Scan Telemetry Modal skeleton */
export function ScanAnalyticsSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading scan analytics">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] space-y-2"
          >
            <Bone className="h-3 w-20" />
            <Bone className="h-6 w-16" />
            <Bone className="h-2.5 w-24" />
          </div>
        ))}
      </div>
      <div className="p-4 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] space-y-3">
        <div className="flex items-center justify-between">
          <Bone className="h-4 w-36" />
          <Bone className="h-4 w-20" />
        </div>
        <div className="h-28 flex items-end gap-2 pt-2">
          {[35, 60, 45, 85, 50, 95, 70, 55, 75, 40].map((pct, idx) => (
            <div
              key={idx}
              style={{ height: `${pct}%` }}
              className="flex-1 rounded-t-md bg-[#11140F]/[0.07] dark:bg-white/[0.08] animate-pulse"
            />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <Bone key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/** 13. Storefront Catalog Orders Modal skeleton */
export function CatalogOrdersSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading orders">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 space-y-2"
          >
            <Bone className="h-3 w-16" />
            <Bone className="h-5 w-20" />
            <Bone className="h-2.5 w-24" />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Bone className="h-9 flex-1 rounded-xl" />
        <Bone className="h-8 w-16 rounded-full" />
        <Bone className="h-8 w-20 rounded-full" />
      </div>
      <div className="space-y-2.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="p-4 rounded-2xl border border-[#11140F]/10 dark:border-white/10 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 flex-1">
              <Bone className="w-6 h-6 rounded-full shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <Bone className="h-4 w-28" />
                  <Bone className="h-4 w-16 rounded-full" />
                </div>
                <Bone className="h-3 w-48" />
              </div>
            </div>
            <Bone className="h-5 w-20 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** 14. QR Art Studio Canvas & Finish Preview skeleton while generating */
export function QrArtCanvasSkeleton() {
  return (
    <div
      className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10"
      aria-label="Synthesizing QR art preview"
    >
      <div className="p-4 rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#141712] shrink-0">
        <Bone className="w-[196px] h-[196px] rounded-2xl" />
      </div>
      <div className="flex-1 w-full space-y-3">
        <div className="flex items-center gap-2">
          <Bone className="h-5 w-28 rounded-full" />
          <Bone className="h-5 w-24 rounded-full" />
        </div>
        <Bone className="h-4 w-3/4" />
        <Bone className="h-3 w-full" />
        <div className="flex items-center gap-2 pt-2">
          <Bone className="h-9 w-28 rounded-xl" />
          <Bone className="h-9 w-28 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

/** 15. Campaign Intelligence Analyst skeleton */
export function CampaignAnalystSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading campaign intelligence">
      <div className="rounded-2xl bg-[#F7F8F5] dark:bg-[#141720] border border-[#11140F]/[0.08] dark:border-white/10 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <Bone className="h-3.5 w-28" />
          <Bone className="h-3.5 w-20" />
        </div>
        <Bone className="h-4 w-5/6" />
        <Bone className="h-4 w-3/5" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl bg-white dark:bg-[#141720] border border-[#11140F]/[0.08] dark:border-white/10 p-4 space-y-2"
          >
            <Bone className="h-3 w-20" />
            <Bone className="h-6 w-16" />
            <Bone className="h-2.5 w-24" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="rounded-2xl bg-white dark:bg-[#141720] border border-[#11140F]/[0.08] dark:border-white/10 p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <Bone className="h-4 w-36" />
              <Bone className="h-5 w-16 rounded-full" />
            </div>
            <Bone className="h-3 w-full" />
            <Bone className="h-3 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const COMPARISON = [
  {
    feature: 'Built-In Hosted Applications',
    staticQr: 'None — opens a single static URL only',
    dynamicQr: 'Storefronts & Menus, vCards, Mailing Lists, Shortener, Wi-Fi & AI Pages',
  },
  {
    feature: 'Destination Updates',
    staticQr: 'Impossible without reprinting every physical asset',
    dynamicQr: 'Instant updates from your workspace in seconds',
  },
  {
    feature: 'Device-Aware OS Routing',
    staticQr: 'Single hardcoded link for all scanners',
    dynamicQr: 'Native iOS, Android, and desktop edge branching',
  },
  {
    feature: 'Scheduled Time-of-Day Routing',
    staticQr: 'Requires printing separate codes per shift',
    dynamicQr: 'Single printed code adapts 24/7 by schedule & timezone',
  },
  {
    feature: 'Print-Grade Resolution & Art Studio',
    staticQr: 'Blurry raster exports without quiet-zone math',
    dynamicQr: '300 DPI SVG/PNG Print Studio + AI QR Art Studio',
  },
  {
    feature: 'Scan Telemetry & Session Replays',
    staticQr: 'Zero visibility after printing',
    dynamicQr: 'Zero-cookie GDPR analytics, AI analyst & session replays',
  },
  {
    feature: 'Branded Custom Domains',
    staticQr: 'Exposes raw unbranded URLs',
    dynamicQr: 'Masked under qr.yourbrand.com with free Edge SSL',
  },
];

export default function ComparisonSection() {
  return (
    <section className="py-20 lg:py-28 px-4 sm:px-6 md:px-8 max-w-[1280px] mx-auto border-t border-[#11140F]/10 dark:border-white/10">
      <div className="max-w-2xl space-y-3 mb-10">
        <h2
          className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Static QR codes vs. DynamicQR
        </h2>
        <p className="text-[15.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
          A static QR code printed on 10,000 flyers is a permanent liability. DynamicQR upgrades every physical touchpoint into an editable, measurable endpoint.
        </p>
      </div>

      <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] overflow-hidden shadow-xs">
        <Table>
          <TableHeader className="bg-[#F4F6F2] dark:bg-[#161B13]">
            <TableRow className="border-[#11140F]/10 dark:border-white/10 hover:bg-transparent">
              <TableHead className="text-[#11140F]/60 dark:text-white/60 font-mono text-[11px] uppercase tracking-wider w-[30%]">
                Operational Dimension
              </TableHead>
              <TableHead className="text-rose-600 dark:text-rose-400 font-mono text-[11px] uppercase tracking-wider w-[30%]">
                Static QR Code
              </TableHead>
              <TableHead className="text-[#2F6B4F] dark:text-[#34D399] font-mono text-[11px] uppercase tracking-wider w-[40%]">
                DynamicQR Platform
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {COMPARISON.map((row, idx) => (
              <TableRow
                key={idx}
                className="border-[#11140F]/8 dark:border-white/8 hover:bg-[#F7F8F5] dark:hover:bg-white/[0.02]"
              >
                <TableCell className="font-semibold text-[#11140F] dark:text-white text-[13.5px]">
                  {row.feature}
                </TableCell>
                <TableCell className="text-[#11140F]/55 dark:text-white/50 text-[13px]">
                  <span className="inline-flex items-center gap-2">
                    <XCircle className="w-3.5 h-3.5 text-rose-500/70 shrink-0 hidden sm:inline" />
                    <span>{row.staticQr}</span>
                  </span>
                </TableCell>
                <TableCell className="text-[#11140F] dark:text-white font-medium text-[13px]">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 hidden sm:inline" />
                    <span>{row.dynamicQr}</span>
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

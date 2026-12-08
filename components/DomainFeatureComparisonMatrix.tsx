'use client';

import React from 'react';
import { CheckCircle2, XCircle, Globe, ShieldCheck, ArrowRight } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface Row {
  feature: string;
  description: string;
  legacyRegistrar: string;
  legacyStatus: 'check_warn' | 'paid' | 'check' | 'cross';
  dynamicQr: string;
}

const COMPARISON_ROWS: Row[] = [
  {
    feature: 'Automated Edge DNS Management',
    description: 'Cloudflare globally distributed anycast nameservers with sub-second propagation.',
    legacyRegistrar: 'Clunky legacy UI / slow DNS',
    legacyStatus: 'check_warn',
    dynamicQr: '1-Click Vercel / Render Presets',
  },
  {
    feature: 'Automated SSL (HTTPS)',
    description: 'SSL/TLS certificates required for browser security and search ranking.',
    legacyRegistrar: '$12–$70/yr paid add-on',
    legacyStatus: 'paid',
    dynamicQr: '100% Free Edge SSL Forever',
  },
  {
    feature: 'WHOIS Privacy (Identity Guard)',
    description: 'Hides your personal phone number, address, and email from public ICANN registries.',
    legacyRegistrar: 'Often paid or tiered upsell',
    legacyStatus: 'paid',
    dynamicQr: 'Free & Masked by Default',
  },
  {
    feature: 'Domain URL Redirects (301/302)',
    description: 'Forward your domain to an existing website, portfolio, or social profile.',
    legacyRegistrar: 'Basic unmonitored redirect',
    legacyStatus: 'check',
    dynamicQr: 'Built-in (301, 302 & Cloaked)',
  },
  {
    feature: 'Domain Lock & EPP Transfer Out',
    description: 'Theft protection with standard ICANN EPP authorization codes.',
    legacyRegistrar: 'Manual support tickets',
    legacyStatus: 'check',
    dynamicQr: 'Built-in 1-Click ICANN Standard',
  },
  {
    feature: 'Custom & Multi-Email Routing',
    description: 'Custom business email forwarding directly to your inbox.',
    legacyRegistrar: 'Paid upsell ($1.50–$6/mo)',
    legacyStatus: 'paid',
    dynamicQr: 'Built-in + Free Custom Naming',
  },
  {
    feature: 'Dynamic QR Short Link Hub',
    description: 'Turn your custom domain into a branded physical QR routing engine.',
    legacyRegistrar: 'Not offered',
    legacyStatus: 'cross',
    dynamicQr: 'Built-in Native Ecosystem',
  },
];

export default function DomainFeatureComparisonMatrix() {
  return (
    <section className="py-20 lg:py-28 px-4 sm:px-6 md:px-8 max-w-[1280px] mx-auto border-t border-[#11140F]/10 dark:border-white/10">
      <div className="max-w-2xl space-y-3 mb-10">
        <div className="inline-flex items-center gap-2 text-[12px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
          <Globe className="w-3.5 h-3.5" />
          <span>Branded Domain Infrastructure</span>
        </div>
        <h2
          className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white leading-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Why manage custom domains on DynamicQR instead of legacy registrars?
        </h2>
        <p className="text-[15.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
          Legacy registrars charge extra for SSL certificates, upsell WHOIS privacy, and hide DNS behind dated control panels. NameLaunch includes it out of the box.
        </p>
      </div>

      <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] overflow-hidden shadow-xs">
        <Table>
          <TableHeader className="bg-[#F4F6F2] dark:bg-[#161B13]">
            <TableRow className="border-[#11140F]/10 dark:border-white/10 hover:bg-transparent">
              <TableHead className="text-[#11140F]/60 dark:text-white/60 font-mono text-[11px] uppercase tracking-wider w-[36%]">
                Feature
              </TableHead>
              <TableHead className="text-amber-700 dark:text-amber-400 font-mono text-[11px] uppercase tracking-wider w-[30%]">
                Namecheap / GoDaddy / Legacy
              </TableHead>
              <TableHead className="text-[#2F6B4F] dark:text-[#34D399] font-mono text-[11px] uppercase tracking-wider w-[34%]">
                DynamicQR NameLaunch
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {COMPARISON_ROWS.map((row, idx) => (
              <TableRow
                key={idx}
                className="border-[#11140F]/8 dark:border-white/8 hover:bg-[#F7F8F5] dark:hover:bg-white/[0.02]"
              >
                <TableCell className="align-middle">
                  <div className="font-semibold text-[#11140F] dark:text-white text-[13.5px]">
                    {row.feature}
                  </div>
                  <p className="text-[12px] text-[#11140F]/55 dark:text-white/50 mt-0.5 hidden sm:block">
                    {row.description}
                  </p>
                </TableCell>
                <TableCell className="text-[13px] text-[#11140F]/60 dark:text-white/55 align-middle">
                  {row.legacyStatus === 'cross' ? (
                    <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{row.legacyRegistrar}</span>
                    </span>
                  ) : row.legacyStatus === 'paid' ? (
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      {row.legacyRegistrar}
                    </span>
                  ) : (
                    <span>{row.legacyRegistrar}</span>
                  )}
                </TableCell>
                <TableCell className="text-[13px] font-semibold text-[#1F563C] dark:text-[#34D399] align-middle">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
                    <span>{row.dynamicQr}</span>
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="p-4 sm:px-6 bg-[#F4F6F2] dark:bg-[#161B13] border-t border-[#11140F]/10 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12.5px] text-[#11140F]/65 dark:text-white/65">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
            <span>
              All registered domains include automated Cloudflare Edge DNS, free Edge SSL certificates, and transparent renewals.
            </span>
          </div>
          <a
            href="#workspace?section=namelaunch"
            className="font-semibold text-[#2F6B4F] dark:text-[#34D399] hover:underline shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Search Available Domains</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}

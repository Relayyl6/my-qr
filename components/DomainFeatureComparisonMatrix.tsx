'use client';

import React from 'react';
import { CheckCircle2, XCircle, Globe, ShieldCheck, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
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
    description: 'Globally distributed anycast nameservers with sub-second propagation.',
    legacyRegistrar: 'Clunky legacy UI / slow propagation',
    legacyStatus: 'check_warn',
    dynamicQr: '1-Click Vercel & Edge presets',
  },
  {
    feature: 'Automated SSL (HTTPS)',
    description: 'TLS certificates required for browser trust and search rankings.',
    legacyRegistrar: '$12–$70/yr paid add-on',
    legacyStatus: 'paid',
    dynamicQr: '100% Free Edge SSL forever',
  },
  {
    feature: 'WHOIS Privacy Protection',
    description: 'Masks your phone number, address, and email from public ICANN lookups.',
    legacyRegistrar: 'Often paid or tiered upsell',
    legacyStatus: 'paid',
    dynamicQr: 'Free & masked by default',
  },
  {
    feature: 'Domain URL Redirects (301/302)',
    description: 'Forward your domain to any website, store, or social profile.',
    legacyRegistrar: 'Basic unmonitored redirect',
    legacyStatus: 'check',
    dynamicQr: 'Built-in 301, 302 & cloaked routing',
  },
  {
    feature: 'Domain Lock & EPP Transfers',
    description: 'Transfer protection with standard ICANN EPP authorization codes.',
    legacyRegistrar: 'Manual support tickets',
    legacyStatus: 'check',
    dynamicQr: 'Built-in 1-click ICANN controls',
  },
  {
    feature: 'Custom Email Forwarding',
    description: 'Forward branded business addresses directly to your inbox.',
    legacyRegistrar: 'Paid upsell ($1.50–$6/mo)',
    legacyStatus: 'paid',
    dynamicQr: 'Included with custom aliases',
  },
  {
    feature: 'Dynamic QR Short Link Hub',
    description: 'Turn your custom domain into a branded physical QR routing engine.',
    legacyRegistrar: 'Not offered',
    legacyStatus: 'cross',
    dynamicQr: 'Native built-in ecosystem',
  },
];

export default function DomainFeatureComparisonMatrix() {
  return (
    <section className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-[1120px] mx-auto border-t border-white/[0.07]">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
        <Badge
          variant="outline"
          className="bg-white/[0.03] border-white/[0.1] text-zinc-300 font-mono text-[11px]"
        >
          <Globe className="w-3.5 h-3.5 text-orange-400" />
          <span>Branded Domain Infrastructure</span>
        </Badge>
        <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight">
          Why manage custom domains with DynamicQR?
        </h2>
        <p className="text-[14.5px] sm:text-[15.5px] text-zinc-400 leading-relaxed">
          Legacy registrars charge extra for SSL certificates, upsell WHOIS privacy, and hide DNS behind dated control panels.
        </p>
      </div>

      {/* shadcn Card + Table */}
      <Card className="bg-[#111114] border-white/[0.08] overflow-hidden">
        <Table>
          <TableHeader className="bg-white/[0.03]">
            <TableRow className="border-white/[0.08] hover:bg-transparent">
              <TableHead className="text-zinc-400 font-mono text-[11px] uppercase tracking-wider w-[36%]">
                Feature
              </TableHead>
              <TableHead className="text-zinc-400 font-mono text-[11px] uppercase tracking-wider w-[30%]">
                Legacy Registrars
              </TableHead>
              <TableHead className="text-orange-400 font-mono text-[11px] uppercase tracking-wider w-[34%]">
                DynamicQR NameLaunch
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {COMPARISON_ROWS.map((row, idx) => (
              <TableRow key={idx} className="border-white/[0.06] hover:bg-white/[0.02]">
                <TableCell className="align-middle">
                  <div className="font-medium text-white text-[13.5px]">{row.feature}</div>
                  <p className="text-[11.5px] text-zinc-500 mt-0.5 hidden sm:block">
                    {row.description}
                  </p>
                </TableCell>
                <TableCell className="text-[13px] text-zinc-400 align-middle">
                  {row.legacyStatus === 'cross' ? (
                    <span className="inline-flex items-center gap-1.5 text-zinc-500">
                      <XCircle className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                      <span>{row.legacyRegistrar}</span>
                    </span>
                  ) : row.legacyStatus === 'paid' ? (
                    <span className="text-zinc-400">{row.legacyRegistrar}</span>
                  ) : (
                    <span className="text-zinc-500">{row.legacyRegistrar}</span>
                  )}
                </TableCell>
                <TableCell className="text-[13px] font-medium text-zinc-100 align-middle">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>{row.dynamicQr}</span>
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {/* Footer Strip */}
        <div className="p-4 sm:px-6 bg-white/[0.02] border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3 text-[12.5px] text-zinc-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-orange-400 shrink-0" />
            <span>
              Includes automated Edge DNS, free TLS 1.3 SSL certificates, and transparent pricing.
            </span>
          </div>
          <a
            href="#workspace?section=namelaunch"
            className="font-medium text-white hover:text-orange-400 transition-colors shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Search Available Domains</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </Card>
    </section>
  );
}

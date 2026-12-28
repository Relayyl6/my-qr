'use client';

import { CheckCircle2, Minus, ShieldCheck, ArrowRight } from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type CellState =
  | { type: 'yes'; text: string }
  | { type: 'paid'; text: string }
  | { type: 'limited'; text: string }
  | { type: 'na' };

interface ComparisonRow {
  capability: string;
  category: string;
  dynamicQr: string;
  bitly: CellState;
  namecheap: CellState;
  linktree: CellState;
  mailchimp: CellState;
  staticQr: CellState;
}

const MATRIX_ROWS: ComparisonRow[] = [
  {
    capability: 'Dynamic QR + Sub-10ms 307 Routing',
    category: 'Update URLs anytime without reprinting',
    dynamicQr: 'Native (Instant + AI Rules)',
    bitly: { type: 'paid', text: 'Paid tiers ($35+/mo)' },
    namecheap: { type: 'na' },
    linktree: { type: 'limited', text: 'Static bio QR only' },
    mailchimp: { type: 'na' },
    staticQr: { type: 'limited', text: 'Hardcoded forever' },
  },
  {
    capability: 'OS Branching & 24/7 Dayparting',
    category: 'iOS/Android routing + scheduled menu swaps',
    dynamicQr: 'Included + Live Simulator',
    bitly: { type: 'paid', text: 'Enterprise add-on' },
    namecheap: { type: 'na' },
    linktree: { type: 'na' },
    mailchimp: { type: 'na' },
    staticQr: { type: 'na' },
  },
  {
    capability: 'Branded Short Links & UTM Builder',
    category: 'Custom slugs, UTMs & click telemetry',
    dynamicQr: 'Built-in (/s/ & custom)',
    bitly: { type: 'yes', text: 'Core feature' },
    namecheap: { type: 'limited', text: 'Basic 301 forward' },
    linktree: { type: 'na' },
    mailchimp: { type: 'na' },
    staticQr: { type: 'na' },
  },
  {
    capability: 'Executive vCards (.vcf) & Link-in-Bio',
    category: 'One-tap phonebook save + WhatsApp/IG tiles',
    dynamicQr: 'Built-in (.vcf + links)',
    bitly: { type: 'limited', text: 'Basic link-in-bio' },
    namecheap: { type: 'na' },
    linktree: { type: 'paid', text: 'Pro ($9–$24/mo)' },
    mailchimp: { type: 'na' },
    staticQr: { type: 'limited', text: 'Static uneditable vCard' },
  },
  {
    capability: 'Storefronts, Catalogs & Menus + Cart',
    category: 'Live front-view editor, wishlist & cart drawer',
    dynamicQr: 'Built-in (Live Editor)',
    bitly: { type: 'na' },
    namecheap: { type: 'na' },
    linktree: { type: 'limited', text: 'External links only' },
    mailchimp: { type: 'na' },
    staticQr: { type: 'paid', text: '$39+/mo menu apps' },
  },
  {
    capability: 'QR Mailing Lists & Email Broadcasts',
    category: 'Double opt-in capture + native SMTP blasts',
    dynamicQr: 'Built-in (Zero extra fees)',
    bitly: { type: 'na' },
    namecheap: { type: 'na' },
    linktree: { type: 'paid', text: 'Email capture only' },
    mailchimp: { type: 'yes', text: 'Core ($20–$60+/mo)' },
    staticQr: { type: 'na' },
  },
  {
    capability: 'Custom Domains, Edge DNS & Free SSL',
    category: 'Automated DNS, WHOIS privacy & email routing',
    dynamicQr: 'Custom Domains (Free SSL)',
    bitly: { type: 'paid', text: 'Bring your own domain' },
    namecheap: { type: 'paid', text: 'SSL/Email paid upsells' },
    linktree: { type: 'na' },
    mailchimp: { type: 'na' },
    staticQr: { type: 'na' },
  },
  {
    capability: '300 DPI Print Studio & AI QR Art',
    category: '1-sheet PDF posters, SVG vectors & emblems',
    dynamicQr: 'Built-in (ISO Verified)',
    bitly: { type: 'limited', text: 'Basic logo overlay' },
    namecheap: { type: 'na' },
    linktree: { type: 'na' },
    mailchimp: { type: 'na' },
    staticQr: { type: 'limited', text: 'Low-res raster PNG' },
  },
  {
    capability: 'Zero-Cookie Analytics & Session Replays',
    category: 'GDPR rotating salts, AI analyst & rrweb replay',
    dynamicQr: 'Built-in (0 Cookies)',
    bitly: { type: 'limited', text: 'Click counts only' },
    namecheap: { type: 'na' },
    linktree: { type: 'paid', text: 'Basic link clicks' },
    mailchimp: { type: 'limited', text: 'Email opens only' },
    staticQr: { type: 'na' },
  },
];

function renderCompetitorCell(state: CellState) {
  if (state.type === 'na') {
    return (
      <span className="inline-flex items-center gap-1 text-[11.5px] text-[#11140F]/35 dark:text-white/30 font-mono">
        <Minus className="w-3 h-3" />
        <span>Doesn&apos;t apply</span>
      </span>
    );
  }
  if (state.type === 'paid') {
    return (
      <span className="text-[12px] font-medium text-amber-700 dark:text-amber-400">
        {state.text}
      </span>
    );
  }
  if (state.type === 'limited') {
    return (
      <span className="text-[12px] text-[#11140F]/55 dark:text-white/50">
        {state.text}
      </span>
    );
  }
  return (
    <span className="text-[12px] font-medium text-[#11140F]/80 dark:text-white/80">
      {state.text}
    </span>
  );
}

export default function ComparisonSection() {
  return (
    <section className="pt-10 lg:pt-14 pb-10 lg:pb-14 px-4 sm:px-6 lg:px-10 w-full font-sans">
      <div className="max-w-[1600px] mx-auto">
      <FluidReveal preset="blurRise" threshold={0.15} className="max-w-3xl space-y-2.5 mb-10">
        <div className="inline-flex items-center gap-2 text-[11.5px] font-mono font-semibold uppercase tracking-wider text-[#007A52] dark:text-[#00E9A3]">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Full Ecosystem Comparison</span>
        </div>
        <h2
          className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white leading-tight"
          style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
        >
          One unified platform.{' '}
          <span className="text-[#11140F]/45 dark:text-white/45 font-semibold">
            Replace 5 disconnected subscriptions.
          </span>
        </h2>
        <p className="text-[15px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
          Compare DynamicQR side-by-side against category-specific alternatives—only where each tool applies, with clear gaps marked where they don&apos;t.
        </p>
      </FluidReveal>

      <FluidReveal preset="curtainReveal" delayMs={100} threshold={0.1}>
      <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] overflow-hidden shadow-xs">
        <Table>
          <TableHeader className="bg-[#F4F6F2] dark:bg-[#161B13]">
            <TableRow className="border-[#11140F]/10 dark:border-white/10 hover:bg-transparent">
              <TableHead className="text-[#11140F]/65 dark:text-white/65 font-mono text-[10.5px] uppercase tracking-wider min-w-[210px]">
                Platform Tool
              </TableHead>
              <TableHead className="text-[#007A52] dark:text-[#00E9A3] font-mono text-[10.5px] uppercase tracking-wider min-w-[165px] bg-[#00E9A3]/12">
                DynamicQR
              </TableHead>
              <TableHead className="text-[#11140F]/60 dark:text-white/60 font-mono text-[10.5px] uppercase tracking-wider min-w-[125px]">
                Link Tools
              </TableHead>
              <TableHead className="text-[#11140F]/60 dark:text-white/60 font-mono text-[10.5px] uppercase tracking-wider min-w-[130px]">
                Registrars
              </TableHead>
              <TableHead className="text-[#11140F]/60 dark:text-white/60 font-mono text-[10.5px] uppercase tracking-wider min-w-[130px]">
                Bio-Link Apps
              </TableHead>
              <TableHead className="text-[#11140F]/60 dark:text-white/60 font-mono text-[10.5px] uppercase tracking-wider min-w-[125px]">
                Email Tools
              </TableHead>
              <TableHead className="text-[#11140F]/60 dark:text-white/60 font-mono text-[10.5px] uppercase tracking-wider min-w-[135px]">
                Static QR / Menus
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {MATRIX_ROWS.map((row) => (
              <TableRow
                key={row.capability}
                className="border-[#11140F]/10 dark:border-white/10 hover:bg-[#F7F8F5] dark:hover:bg-white/[0.02]"
              >
                <TableCell className="align-middle">
                  <div className="font-semibold text-[#11140F] dark:text-white text-[13px]">
                    {row.capability}
                  </div>
                  <div className="text-[11px] text-[#11140F]/50 dark:text-white/45 mt-0.5">
                    {row.category}
                  </div>
                </TableCell>
                <TableCell className="align-middle bg-[#34D399]/[0.06]">
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1F563C] dark:text-[#34D399]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                    <span>{row.dynamicQr}</span>
                  </span>
                </TableCell>
                <TableCell className="align-middle">{renderCompetitorCell(row.bitly)}</TableCell>
                <TableCell className="align-middle">{renderCompetitorCell(row.namecheap)}</TableCell>
                <TableCell className="align-middle">{renderCompetitorCell(row.linktree)}</TableCell>
                <TableCell className="align-middle">{renderCompetitorCell(row.mailchimp)}</TableCell>
                <TableCell className="align-middle">{renderCompetitorCell(row.staticQr)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="p-4 sm:px-6 bg-[#F4F6F2] dark:bg-[#161B13] border-t border-[#11140F]/10 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12.5px] text-[#11140F]/65 dark:text-white/65">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
            <span>
              One unified dashboard replaces $140+/mo in fragmented link, vCard, menu, email, and domain tooling.
            </span>
          </div>
          <a
            href="/#workspace?section=namelaunch"
            className="font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Explore Domains &amp; Tools</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
      </FluidReveal>
      </div>
    </section>
  );
}

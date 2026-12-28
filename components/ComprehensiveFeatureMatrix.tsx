'use client';

import { useState, useMemo } from 'react';
import {
  Check,
  X,
  Search,
  Sparkles,
  Zap,
  Clock,
  ShieldCheck,
  Share2,
  Globe,
  BarChart3,
  Bot,
  Server,
  Mail,
  Layers,
} from 'lucide-react';
import { TIER_PRICING } from '@/lib/plans';

export interface FeatureItem {
  name: string;
  category: string;
  description: string;
  free: string | boolean;
  pro: string | boolean;
  plus: string | boolean;
  ultra: string | boolean;
  isBespoke?: boolean;
}

export const CATEGORIES = [
  { id: 'routing', label: 'Autonomous Ingress & Routing (13)', icon: Clock },
  { id: 'qr', label: 'QR Engine & Formats (14)', icon: Zap },
  { id: 'email_marketing', label: 'Customer Mailing Lists & Broadcasts (10)', icon: Mail },
  { id: 'microsaas', label: 'Integrated Micro-SaaS Ecosystem (10)', icon: Layers },
  { id: 'marketing', label: 'Marketing, UTM & Pixels (14)', icon: Share2 },
  { id: 'security', label: 'Security & Access Control (12)', icon: ShieldCheck },
  { id: 'domains', label: 'Custom Domains & Fleet Management (17)', icon: Globe },
  { id: 'analytics', label: 'Analytics & Telemetry (13)', icon: BarChart3 },
  { id: 'ai', label: 'AI Suite & Mobile Showcases (12)', icon: Bot },
  { id: 'enterprise', label: 'Enterprise, API & SLA (12)', icon: Server },
];

export const MASTER_FEATURES: FeatureItem[] = [
  // 1. AUTONOMOUS INGRESS & SMART ROUTING (13 features)
  {
    name: 'Autonomous Ingress Matrix (Time-of-day scheduled routing)',
    category: 'routing',
    description: 'Switch destination URLs automatically by time window (e.g. Lunch 11:00-15:00, Dinner 19:00-Close)',
    free: false,
    pro: '2 Time Slots',
    plus: '5 Time Slots',
    ultra: 'Unlimited Matrix',
    isBespoke: true,
  },
  {
    name: 'Day-of-Week Scheduling',
    category: 'routing',
    description: 'Target specific days (Mon-Fri Weekdays vs Sat-Sun Weekends vs custom recurring days)',
    free: false,
    pro: 'Weekdays / Weekends',
    plus: 'Custom Recurring Days',
    ultra: 'Multi-Calendar & Holidays',
    isBespoke: true,
  },
  {
    name: 'Multi-Timezone Clock Alignment',
    category: 'routing',
    description: 'Evaluate schedules against UTC, US/Eastern, Europe, Africa, Asia, or scanner local timezone',
    free: false,
    pro: false,
    plus: 'All Timezones',
    ultra: 'Per-Branch Global Sync',
    isBespoke: true,
  },
  {
    name: 'Live Real-Time Active Slot Indicator',
    category: 'routing',
    description: 'Visual indicator of currently active scheduled slot pulsing in the workspace',
    free: false,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Device OS Targeting (iOS vs Android)',
    category: 'routing',
    description: 'Route iPhones to Apple App Store and Androids to Google Play Store seamlessly',
    free: false,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Desktop vs Mobile Traffic Splitting',
    category: 'routing',
    description: 'Send laptop/workstation scanners to desktop web app and smartphones to mobile app',
    free: false,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Geographic Country Routing (Geo-IP)',
    category: 'routing',
    description: 'Direct visitors based on 2-letter ISO country code (e.g. US, GB, CA, NG, DE)',
    free: false,
    pro: false,
    plus: 'Top 20 Countries',
    ultra: '240+ Global Nations',
  },
  {
    name: 'City & Regional Routing',
    category: 'routing',
    description: 'Route users to their nearest local city store or branch location',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Language & Locale Routing',
    category: 'routing',
    description: 'Match browser Accept-Language headers to serve English, Spanish, French, or German targets',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Referrer Domain Attribution Routing',
    category: 'routing',
    description: 'Detect scans arriving from TikTok, Instagram, Twitter/X, or search engines',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Priority-Ordered Waterfall Rule Engine',
    category: 'routing',
    description: 'Deterministic top-to-bottom priority evaluation with custom integer weights',
    free: false,
    pro: 'Up to 3 Rules',
    plus: 'Up to 10 Rules',
    ultra: 'Unlimited Waterfall',
  },
  {
    name: 'Guaranteed Fallback Destination URL',
    category: 'routing',
    description: 'Always ensures scanners reach a valid default destination if conditions do not match',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Zero-Latency In-Memory Edge Rule Caching',
    category: 'routing',
    description: 'Compiled routing matrices evaluated in sub-2ms on edge compute',
    free: false,
    pro: false,
    plus: 'Sub-15ms',
    ultra: 'Sub-2ms Dedicated Cache',
  },

  // 2. QR ENGINE & FORMATS (14 features)
  {
    name: 'Dynamic 307 Fast Edge Redirects',
    category: 'qr',
    description: 'Lightning-fast temporary redirects executed in under 20ms at nearest edge node',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Permanent Short Links (/id/code)',
    category: 'qr',
    description: 'Your physical printed QR code never breaks because destinations update in software',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: '300 DPI High-Resolution PNG Downloads',
    category: 'qr',
    description: 'Print-grade raster graphics with zero blurring or pixelation on physical flyers',
    free: 'Standard PNG (150 DPI)',
    pro: '300 DPI High-Res',
    plus: '300 DPI High-Res',
    ultra: '600 DPI Commercial Ultra-Res',
  },
  {
    name: 'Vector SVG Lossless Print Export',
    category: 'qr',
    description: 'Infinitely scalable vector formats for billboards, vinyl wraps, and print shops',
    free: false,
    pro: false,
    plus: 'Standard Vector SVG',
    ultra: 'Lossless CMYK Vector SVG/EPS',
  },
  {
    name: 'Offset Print PDF Templates (A4 & Letter)',
    category: 'qr',
    description: 'Ready-to-print full-page sheets with alignment guides and crop marks',
    free: false,
    pro: false,
    plus: 'Standard PDF',
    ultra: 'Commercial Die-Cut Bleed Guides',
  },
  {
    name: 'Table Tent Acrylic Sign Kits (4x6", 5x7")',
    category: 'qr',
    description: 'Pre-formatted vertical table displays designed for restaurant and bar tables',
    free: false,
    pro: false,
    plus: 'Standard Templates',
    ultra: 'Full Custom Die-Cuts',
  },
  {
    name: 'Square Instagram / Poster Aspect Ratio (1080x1350)',
    category: 'qr',
    description: 'High-contrast mobile format optimized for social media and event posters',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'CMYK Color-Space Print Compatibility',
    category: 'qr',
    description: 'Accurate commercial printer color rendering without muddy conversion artifacts',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Configurable Error Correction Levels (L, M, Q, H)',
    category: 'qr',
    description: 'Up to 30% damage recovery for scannability even when stained, scratched, or folded',
    free: 'Medium (15%)',
    pro: 'Medium (15%)',
    plus: 'High (25%)',
    ultra: 'Ultra (30%)',
  },
  {
    name: 'Custom Quiet Zone Buffer Padding',
    category: 'qr',
    description: 'Guaranteed 10% perimeter buffer ensuring camera lenses lock onto the matrix instantly',
    free: 'Fixed 10%',
    pro: 'Fixed 10%',
    plus: 'Configurable 5-15%',
    ultra: 'Sub-Pixel Micro Tuning',
  },
  {
    name: 'Custom Center Brand Logo Embed',
    category: 'qr',
    description: 'Embed your company logo in the center of the QR matrix with auto-calculated error budget',
    free: false,
    pro: false,
    plus: '1 Logo Upload',
    ultra: 'Unlimited Vector SVG Logos',
  },
  {
    name: 'Hide Link Slugs & Footers on Print',
    category: 'qr',
    description: 'Toggle off URLs and technical details on physical table tents for cleaner aesthetics',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'High-Contrast Color Palette Customization',
    category: 'qr',
    description: 'Customize QR dark modules and background colors while maintaining scannability',
    free: false,
    pro: '3 Preset Themes',
    plus: 'Custom Hex Palettes',
    ultra: 'Pantone & Gradient Matching',
  },
  {
    name: 'Bulk QR Code ZIP Batch Download',
    category: 'qr',
    description: 'Download up to 500 numbered and labeled QR PNG/SVG files in a single zip archive',
    free: false,
    pro: false,
    plus: false,
    ultra: 'Unlimited ZIP Batches',
    isBespoke: true,
  },

  // 3. MARKETING, RETARGETING & ATTRIBUTION (14 features)
  {
    name: 'Campaign UTM Parameter Builder',
    category: 'marketing',
    description: 'Interactive UTM generator for source, medium, campaign, term, and content tags',
    free: false,
    pro: 'Manual UTMs',
    plus: 'Auto-Tagging',
    ultra: 'Dynamic Multi-Variable Matrix',
    isBespoke: true,
  },
  {
    name: 'Automatic UTM Injection on Redirect',
    category: 'marketing',
    description: 'Appends attribution tags automatically to final destinations so Google Analytics knows exact source',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Meta (Facebook) Pixel Retargeting',
    category: 'marketing',
    description: 'Inject your Meta Pixel ID to build custom audiences from physical QR flyer scans',
    free: false,
    pro: false,
    plus: '1 Pixel',
    ultra: 'Unlimited Multi-Pixel + Server CAPI',
  },
  {
    name: 'Google Analytics 4 (GA4) Measurement ID',
    category: 'marketing',
    description: 'Fire real-time Google Analytics events before redirecting to external landing pages',
    free: false,
    pro: false,
    plus: '1 Stream',
    ultra: 'Multi-Property Streams',
  },
  {
    name: 'Google Tag Manager (GTM) Container Support',
    category: 'marketing',
    description: 'Deploy full GTM web containers on your custom mobile landing pages',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'TikTok Advertising Pixel Retargeting',
    category: 'marketing',
    description: 'Build retargeting pools for TikTok ad campaigns from in-store physical scans',
    free: false,
    pro: false,
    plus: '1 Pixel',
    ultra: 'Multi-Pixel Retargeting',
  },
  {
    name: 'LinkedIn Insight Tag Attribution',
    category: 'marketing',
    description: 'Track B2B physical conference attendee interactions and company demographics',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Custom OpenGraph Social Preview Title',
    category: 'marketing',
    description: 'Override social share title when links are sent over WhatsApp, Twitter, or iMessage',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Custom OpenGraph Social Description',
    category: 'marketing',
    description: 'Bespoke marketing copy displayed in messaging app preview bubbles',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Custom Social Share Thumbnail (OG Image)',
    category: 'marketing',
    description: 'Set custom rich banner previews on social feeds and chat apps',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Link Cloaking & Masked URL Presentation',
    category: 'marketing',
    description: 'Keep your branded short domain visible in browser address bars',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Native Mobile App Deep Linking',
    category: 'marketing',
    description: 'Open native app URI schemes (e.g. spotify://, instagram://, custom app URL schemes)',
    free: false,
    pro: 'Basic Universal Links',
    plus: 'Custom App Schemes',
    ultra: 'Fallback App Install Handshake',
  },
  {
    name: 'Cross-Channel Campaign Attribution Tags',
    category: 'marketing',
    description: 'Group QR links by marketing campaign, flyer drop, or geographic region',
    free: false,
    pro: 'Up to 5 Tags',
    plus: 'Unlimited Tags',
    ultra: 'Multi-Workspace Channel Groups',
  },
  {
    name: 'Dynamic QR Recycling (Zero Reprinting)',
    category: 'marketing',
    description: 'Re-assign printed physical QR codes to completely new marketing campaigns on the fly',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },

  // 4. SECURITY, PRIVACY & ACCESS CONTROL (12 features)
  {
    name: 'PIN & Passcode Protected Link Gates',
    category: 'security',
    description: 'Require scanners to enter a 4-digit PIN or password before unlocking content',
    free: false,
    pro: false,
    plus: 'Single PIN',
    ultra: 'Multi-User & Expiring PINs',
    isBespoke: true,
  },
  {
    name: 'Branded Passcode Unlock Screen',
    category: 'security',
    description: 'High-polish, mobile-optimized keypad with brute-force rate-limiting',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Scan Count Expiration Budget Caps',
    category: 'security',
    description: 'Automatically expire link after X total scans (e.g. first 200 coupon claimers only)',
    free: false,
    pro: false,
    plus: 'Up to 250 Scans',
    ultra: 'Unlimited Precise Burn Limits',
    isBespoke: true,
  },
  {
    name: 'Date & Time Auto-Expiration',
    category: 'security',
    description: 'Deactivate campaign link automatically at midnight or specified timestamp',
    free: false,
    pro: false,
    plus: '7-Day Limit',
    ultra: 'Precision Minute Scheduling',
  },
  {
    name: 'Expired Link Fallback Destination',
    category: 'security',
    description: 'Gracefully route late visitors to "Promotion Ended" or alternative sales page',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'One-Click Link Pause & Archive',
    category: 'security',
    description: 'Instantly pause QR code scans without deleting campaign telemetry or QR art',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Bot & Camera Crawler Filtering',
    category: 'security',
    description: 'Suppress scanner count inflation from search engine indexing bots and spiders',
    free: 'Basic Filtering',
    pro: 'Standard Defense',
    plus: 'Enhanced Heuristics',
    ultra: 'Real-Time ML Bot Defense',
  },
  {
    name: 'Camera Preview Prefetch Suppression',
    category: 'security',
    description: 'Prevents false scan counts triggered by iOS/Android camera preview popups',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: '1-Way Anonymized IP Hash Telemetry',
    category: 'security',
    description: 'Strict 100% GDPR and CCPA compliant visitor analytics without storing raw PII',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Automatic Let\'s Encrypt SSL Certificates',
    category: 'security',
    description: 'Automatic HTTPS TLS provisioning and 90-day renewal for all custom domains',
    free: false,
    pro: false,
    plus: '1 Domain SSL',
    ultra: 'Wildcard & Apex Domain SSL',
  },
  {
    name: 'End-to-End DNSSEC Domain Verification',
    category: 'security',
    description: 'Cryptographic CNAME verification preventing DNS hijacking or spoofing',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Multi-Factor Authenticated Admin Controls',
    category: 'security',
    description: 'Enterprise super-admin session protection and session revocation',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },

  // 5. CUSTOM DOMAINS & WHITE-LABEL BRANDING (12 features)
  {
    name: 'Custom Branded Domains (e.g. qr.yourbrand.com)',
    category: 'domains',
    description: 'Connect your own domain so customers see your brand instead of a generic shortener',
    free: false,
    pro: false,
    plus: '1 Custom Domain',
    ultra: 'Unlimited Custom Domains',
    isBespoke: true,
  },
  {
    name: 'Zero DynamicQR Branding on Print Materials',
    category: 'domains',
    description: 'Completely eliminate DynamicQR logos and badges from your physical posters and cards',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: '100% White-Label Redirect Experience',
    category: 'domains',
    description: 'Zero third-party footprint — full brand immersion from camera scan to landing page',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Custom Domain Root Redirect (/)',
    category: 'domains',
    description: 'Choose where visitors land if they visit your naked domain root (e.g. your home site)',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Custom 404 Not Found Fallback Destination',
    category: 'domains',
    description: 'Redirect mistyped shortcodes to your main store or dedicated support page',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Custom Favicon on Branded Redirects',
    category: 'domains',
    description: 'Display your company favicon during browser transit and landing showcase pages',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Instant DNS Verification Health Sentinel',
    category: 'domains',
    description: 'Continuous background polling verifying DNS CNAME propagation status',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Bespoke Custom Short Slugs (e.g. qr.co/vip-menu)',
    category: 'domains',
    description: 'Memorable vanity words instead of random alphanumeric strings',
    free: false,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Multi-Domain Workspace Partitioning',
    category: 'domains',
    description: 'Manage multiple brand domains or client properties inside a single workspace',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Automated SSL Renewal Pipeline',
    category: 'domains',
    description: 'Zero-maintenance edge TLS certificate rotation with automated ACME challenges',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Sub-Domain Routing Isolation',
    category: 'domains',
    description: 'Support any sub-domain structure (menu.brand.com, go.brand.com, scan.brand.com)',
    free: false,
    pro: false,
    plus: '1 Subdomain',
    ultra: 'Unlimited Subdomains',
  },
  {
    name: 'Agency White-Label Client Portal',
    category: 'domains',
    description: 'Shareable reporting views without exposing internal administration panels',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Wildcard Catch-All Email Routing (*@domain)',
    category: 'domains',
    description: 'Forward any inbound alias or mistyped address (*@yourbrand.com) directly to your destination inbox',
    free: false,
    pro: false,
    plus: false,
    ultra: 'Full Wildcard (*@domain)',
    isBespoke: true,
  },
  {
    name: 'Automated DMARC, SPF & DKIM Deliverability Shield',
    category: 'domains',
    description: 'Cloudflare edge nameserver authentication preventing email spoofing, phishing, and spam foldering',
    free: false,
    pro: false,
    plus: 'Basic SPF Record',
    ultra: '100% Protected (DMARC Quarantine + DKIM + SPF)',
    isBespoke: true,
  },
  {
    name: 'Instant 1-Click "Coming Soon" Bio & vCard Showcase Page',
    category: 'domains',
    description: 'Immediate landing presence on your newly registered domain with lead capture & RFC 6350 vCard downloads',
    free: false,
    pro: false,
    plus: '1 Showcase Page',
    ultra: 'Unlimited Showcases + CRM Leads + Live vCard',
    isBespoke: true,
  },
  {
    name: 'Multi-Year Domain Bundle Discounts (2–3 Years)',
    category: 'domains',
    description: 'Lock in wholesale rates and prevent expiration dropouts with up to 10% multi-year checkout savings',
    free: false,
    pro: '2-Year (5% Off)',
    plus: '2–3 Year (Up to 10% Off)',
    ultra: 'Multi-Year Registry Lock + 10% Off',
    isBespoke: true,
  },
  {
    name: 'Micro-Landing Page Fast Single-Screen Hub',
    category: 'domains',
    description: 'Responsive 480px centered brand link showcases with curated WCAG AA palettes and zero-latency click tracking',
    free: '1 Page',
    pro: '3 Pages (AI Copy)',
    plus: '10 Pages (6 Curated Palettes)',
    ultra: 'Unlimited Pages + /r/{id}/{link} Telemetry',
    isBespoke: true,
  },

  // 6. ANALYTICS, TELEMETRY & INTELLIGENCE (13 features)
  {
    name: 'Real-Time Edge Scan Counter',
    category: 'analytics',
    description: 'Instantaneous tally of physical QR scans updated directly in database',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Unique Reach vs Scan Velocity Trends',
    category: 'analytics',
    description: 'Distinguish between repeat visitors and first-time unique individuals',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: '24-Hour Diurnal Peak Hours Heatmap',
    category: 'analytics',
    description: 'Hour-by-hour distribution revealing when your physical signs are most scanned',
    free: false,
    pro: 'Last 24 Hours Only',
    plus: 'Last 7 Days',
    ultra: 'Real-Time + Infinite Historical',
    isBespoke: true,
  },
  {
    name: 'Hardware & Platform Telemetry (Android vs iOS)',
    category: 'analytics',
    description: 'Detailed client breakdown across Google Android, Apple iOS, and desktop PCs',
    free: false,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Operating System Version Analytics',
    category: 'analytics',
    description: 'Granular OS versioning for tech marketing and mobile app optimization',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Browser Client Distribution',
    category: 'analytics',
    description: 'Breakdown of Safari, Chrome, Edge, and in-app camera webview browsers',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Inbound Referral Attribution Channels',
    category: 'analytics',
    description: 'Identify if visitors scanned via camera app or followed shared web links',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Top Performing QR Links Leaderboard',
    category: 'analytics',
    description: 'Rank physical locations (e.g. Table 4 vs Table 12 vs Street Poster)',
    free: 'Top 3',
    pro: 'Top 10',
    plus: 'Top 50',
    ultra: 'Unlimited Full Workspace',
  },
  {
    name: 'Geographic Country & City Telemetry',
    category: 'analytics',
    description: 'View which cities and nations generate the most foot traffic engagement',
    free: false,
    pro: 'Country Only',
    plus: 'Country + Top Cities',
    ultra: 'Real-Time City & ISP Geo-Drilldown',
  },
  {
    name: '1-Click Raw CSV Telemetry Export',
    category: 'analytics',
    description: 'Download complete timestamped scan records for analysis in Excel or Python',
    free: false,
    pro: false,
    plus: '1,000 Rows/mo',
    ultra: 'Uncapped CSV & Real-Time JSON',
  },
  {
    name: 'Weekly Automated Scan Digest Email',
    category: 'analytics',
    description: 'Automated executive summary sent to your inbox every Monday morning',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
  },
  {
    name: 'Conversion Rate Telemetry (Scans → Signups)',
    category: 'analytics',
    description: 'Track downstream conversion efficiency from physical flyer scans into customers',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Historical Data Retention',
    category: 'analytics',
    description: 'How long scan logs and visitor telemetry are preserved in the database',
    free: '7 Days',
    pro: '30 Days',
    plus: '90 Days',
    ultra: 'Unlimited Forever',
  },

  // 7. AI CREATIVE SUITE & MOBILE SHOWCASES (12 features)
  {
    name: 'AI Smart Routing Rule Compiler',
    category: 'ai',
    description: 'Convert plain English instructions into strict redirect rules with neural AI',
    free: false,
    pro: 'Basic Prompts',
    plus: 'Full AI Compiler',
    ultra: 'Frontier Multi-Model Cascade',
    isBespoke: true,
  },
  {
    name: 'One-Click AI Destination URL Enricher',
    category: 'ai',
    description: 'Fetches web titles and writes high-converting marketing labels automatically',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Prompt-to-Page AI Mobile Landing Pages (v2)',
    category: 'ai',
    description: 'Generate hosted single-page mobile websites with logo upload and list/grid layouts from a brief in seconds',
    free: '1 Page',
    pro: '3 Pages',
    plus: '10 Pages',
    ultra: 'Unlimited',
    isBespoke: true,
  },
  {
    name: 'Visual Studio Engine (v3)',
    category: 'ai',
    description: 'Multi-breakpoint visual canvas with layers, drag-and-drop grids, nested inspectors, and AI design copilot',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Adaptive Mobile Hero & Catalog Blocks',
    category: 'ai',
    description: 'Restaurant menus, link-in-bio portals, product drops, events, portfolios, and booking buttons',
    free: '6 Templates',
    pro: '6 Templates',
    plus: '6 Templates + Studio v3',
    ultra: 'Unlimited Custom Layouts',
  },
  {
    name: 'Custom Call-to-Action Action Buttons',
    category: 'ai',
    description: 'Direct customers from your mobile showcase to order, call, map, or pay with solid, outline, or pill styles',
    free: 'Solid / Outline / Pill',
    pro: 'Solid / Outline / Pill',
    plus: 'Studio Custom CTAs',
    ultra: 'Multi-CTA Action Dock',
  },
  {
    name: 'QR Art Studio (Shapes, Gradients & Full-Array Art)',
    category: 'ai',
    description: 'Custom colors, gradients, body/eye shapes, freehand backdrop drawing, and full-array club logo painting',
    free: 'Pure PNG + Shapes',
    pro: 'Pure PNG + Shapes',
    plus: 'Full Art + SVG/PDF',
    ultra: 'Full Art + SVG/PDF',
    isBespoke: true,
  },
  {
    name: 'Computer-Vision Scannability Score (0-100%)',
    category: 'ai',
    description: 'Automated contrast & ISO verification ensuring stylized QR codes scan reliably on all phone cameras',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'AI Campaign Orchestrator',
    category: 'ai',
    description: 'Generate UTMs, tags, and marketing schedules across multi-link batches',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Bulk URL AI Classifier & Parser',
    category: 'ai',
    description: 'Paste up to 500 URLs; AI extracts titles, tags, and generates shortcodes in seconds',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Neural Response Cache Engine',
    category: 'ai',
    description: 'Instant zero-cost AI generation for identical queries via database cache',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Generative Brand Color Extraction',
    category: 'ai',
    description: 'AI detects target website color schemes and applies them to mobile pages',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Instant 1-Click Revert to Direct URL',
    category: 'ai',
    description: 'Switch between interactive mobile landing pages and direct redirects in 1 second',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },

  // 8. ENTERPRISE, API & SLA (12 features)
  {
    name: 'Programmatic REST API Access',
    category: 'enterprise',
    description: 'Create, update, and manage QR links, routing rules, and metrics via API',
    free: false,
    pro: false,
    plus: false,
    ultra: '120+ req/min Burst',
    isBespoke: true,
  },
  {
    name: 'Instant Webhook Triggers on Scan',
    category: 'enterprise',
    description: 'POST real-time JSON payloads to your servers whenever a QR code is scanned',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Webhook Cryptographic HMAC Signature',
    category: 'enterprise',
    description: 'Verify webhook authenticity and protect against replay attacks with SHA256 signatures',
    free: false,
    pro: false,
    plus: false,
    ultra: true,
    isBespoke: true,
  },
  {
    name: 'Active Link Quota',
    category: 'enterprise',
    description: 'Total simultaneous live dynamic QR links supported in account',
    free: '5 Active',
    pro: '50 Active',
    plus: '500 Active',
    ultra: 'Unlimited',
  },
  {
    name: 'Monthly Scan Capacity',
    category: 'enterprise',
    description: 'Monthly physical scan redirects included with zero overage charges',
    free: '1,000 / mo',
    pro: '25,000 / mo',
    plus: '250,000 / mo',
    ultra: 'Unlimited',
  },
  {
    name: 'Monthly AI Intelligence Allowance',
    category: 'enterprise',
    description: 'Allowance for neural AI routing compilation, landing page creation, and art',
    free: '$0.25 / mo',
    pro: '$1.50 / mo',
    plus: '$4.50 / mo',
    ultra: '$9.00 / mo',
  },
  {
    name: 'Multi-Tenant Data Isolation',
    category: 'enterprise',
    description: 'Strict foreign key tenant boundaries ensuring complete privacy on Neon PostgreSQL',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Team Workspaces & Multi-Seat RBAC',
    category: 'enterprise',
    description: 'Add team members with role-based access controls (Admin, Editor, Viewer)',
    free: '1 seat',
    pro: '1 seat',
    plus: '3 seats',
    ultra: '10 seats & RBAC',
    isBespoke: true,
  },
  {
    name: 'Priority Neural AI Compute Queue',
    category: 'enterprise',
    description: 'Bypasses standard queue for sub-second AI landing page and art generation',
    free: false,
    pro: false,
    plus: false,
    ultra: 'Dedicated Priority Queue',
    isBespoke: true,
  },
  {
    name: '99.99% Edge Routing Uptime SLA',
    category: 'enterprise',
    description: 'Guaranteed high availability backed by serverless global Neon edge infrastructure',
    free: 'Best-Effort',
    pro: 'Standard SLA',
    plus: '99.5% SLA',
    ultra: '99.99% Enterprise SLA',
  },
  {
    name: 'Cancel or Switch Plans Anytime',
    category: 'enterprise',
    description: 'Zero lock-in. Printed codes stay live permanently even if you change plans',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Customer Engineering Support',
    category: 'enterprise',
    description: 'Direct access to senior engineers for domain setup, API integrations, and SLA',
    free: 'Community',
    pro: 'Email (48h)',
    plus: 'Priority Email (24h)',
    ultra: 'Dedicated Slack/Lead (1h)',
  },

  // 9. CUSTOMER MAILING LISTS & CAMPAIGNS (10 features)
  {
    name: 'Customer Multi-Tenant Mailing Lists',
    category: 'email_marketing',
    description: 'Create and segment customer subscriber lists gathered from your printed QR codes',
    free: '1 List',
    pro: '2 Lists',
    plus: '5 Lists',
    ultra: '10 Lists',
    isBespoke: true,
  },
  {
    name: 'Max Subscribers per Account',
    category: 'email_marketing',
    description: 'Total addressable customer contacts stored across all active mailing lists',
    free: '10 Contacts',
    pro: '50 Contacts',
    plus: '100 Contacts',
    ultra: '500 Contacts (Gmail ceiling)',
    isBespoke: true,
  },
  {
    name: 'Monthly Broadcast Email Campaigns',
    category: 'email_marketing',
    description: 'Send newsletters, product announcements, and sales promotions to your subscribers',
    free: '2 Campaigns / mo',
    pro: '5 Campaigns / mo',
    plus: '15 Campaigns / mo',
    ultra: '30 Campaigns / mo',
    isBespoke: true,
  },
  {
    name: 'Double Opt-In Verification Flow',
    category: 'email_marketing',
    description: 'Single-use 72-hour verification tokens ensure GDPR/NDPA compliance & clean delivery',
    free: 'Standard Verification',
    pro: 'Branded Verification',
    plus: 'Custom Templates',
    ultra: 'Full White-Label & Audit Logs',
  },
  {
    name: 'Deliverability & Provider Routing',
    category: 'email_marketing',
    description: 'Direct Gmail SMTP via Nodemailer with daily volume safety guard (max 500 recipients/day)',
    free: 'Gmail (Max 10 / blast)',
    pro: 'Gmail (Max 50 / blast)',
    plus: 'Gmail (Max 100 / blast)',
    ultra: 'Gmail (Max 500 / blast)',
    isBespoke: true,
  },
  {
    name: 'Native One-Click Unsubscribe (RFC 8058)',
    category: 'email_marketing',
    description: 'List-Unsubscribe and List-Unsubscribe-Post headers for native Gmail/Outlook 1-click unsubscribe',
    free: true,
    pro: true,
    plus: true,
    ultra: true,
  },
  {
    name: 'Rich Email Composer with Merge Tags',
    category: 'email_marketing',
    description: 'Personalize broadcasts with {{first_name}}, {{site_url}}, {{promo_code}}, and fallback values',
    free: 'Basic Merge Tags',
    pro: 'Rich Text & Dynamic Tags',
    plus: 'Full HTML & Custom Variables',
    ultra: 'Drag-and-Drop & Automation APIs',
  },
  {
    name: 'Subscriber Import & Deduplication',
    category: 'email_marketing',
    description: 'Import existing customer lists with CSV duplicate detection and consent timestamp confirmation',
    free: false,
    pro: 'Up to 5,000 rows',
    plus: 'Up to 25,000 rows',
    ultra: 'Unlimited Bulk Import & Webhooks',
  },
  {
    name: 'Bounce & Spam Suppression Engine',
    category: 'email_marketing',
    description: 'Webhook listeners automatically quarantine hard bounces and spam complaints to protect sender reputation',
    free: false,
    pro: 'Auto Suppression List',
    plus: 'Real-time Webhook Sync',
    ultra: 'Enterprise Domain Reputation Guard',
  },
  {
    name: 'Campaign Analytics & Delivery Telemetry',
    category: 'email_marketing',
    description: 'Track sent, delivered, open rates, unique click-throughs, and unsubscribe metrics per campaign',
    free: 'Sent Count Only',
    pro: 'Sent, Delivered & Opens',
    plus: 'Clicks, Opens & Geo Breakdown',
    ultra: 'Attribution & Replay Telemetry',
    isBespoke: true,
  },

  // 10. INTEGRATED MICRO-SAAS ECOSYSTEM (10 features)
  {
    name: 'Dynamic Link Shortener Engine',
    category: 'microsaas',
    description: 'Create memorable branded short links with custom slugs, social metadata, and instant redirect edits',
    free: '1 Short Link',
    pro: '10 Short Links',
    plus: '100 Short Links + Custom Domain',
    ultra: 'Unlimited Short Links',
    isBespoke: true,
  },
  {
    name: 'Digital vCard 3.0 Contact Card',
    category: 'microsaas',
    description: 'Mobile-responsive digital business card with one-tap "Add to Contacts" (.vcf) phone download',
    free: '1 Static vCard',
    pro: '5 Dynamic vCards',
    plus: '25 Dynamic vCards + Headshots',
    ultra: 'Unlimited Enterprise Staff Directory',
  },
  {
    name: 'Customizable Business Profiles & Catalogs',
    category: 'microsaas',
    description: 'Interactive storefronts, jewelry lookbooks, catalogs, and digital menus with live front-view editing',
    free: false,
    pro: '2 Profiles (up to 50 items)',
    plus: '10 Profiles (Multi-collection)',
    ultra: 'Unlimited Multi-Brand Profiles',
    isBespoke: true,
  },
  {
    name: 'Lead & Feedback Form Builder',
    category: 'microsaas',
    description: 'No-code mobile forms for surveys, guest feedback, and lead capture with instant email alerts',
    free: false,
    pro: '1 Form (100 responses/mo)',
    plus: '10 Forms (2,500 responses/mo)',
    ultra: 'Unlimited Forms & Zapier Webhooks',
  },
  {
    name: 'Google & Trustpilot Review Collector',
    category: 'microsaas',
    description: 'Smart review routing funnel: positive 5-star ratings route to Google, private feedback sent to owner',
    free: false,
    pro: '1 Review Funnel',
    plus: '5 Review Funnels + Sentiment Filter',
    ultra: 'Unlimited Review Funnels',
    isBespoke: true,
  },
  {
    name: 'Event Ticket & QR Check-in Pass',
    category: 'microsaas',
    description: 'Digital passes with scannable verification barcodes and mobile gatekeeper check-in validation',
    free: false,
    pro: false,
    plus: '10 Events (500 tickets/event)',
    ultra: 'Unlimited Events + Gate Check-in App',
    isBespoke: true,
  },
  {
    name: 'Promotional Coupon & Voucher Engine',
    category: 'microsaas',
    description: 'Digital redeemable coupons with single-use countdown timers, scan expiration, and barcode redemption',
    free: false,
    pro: '3 Active Coupons',
    plus: '15 Active Coupons + Expiry Caps',
    ultra: 'Unlimited Vouchers & POS Validation',
  },
  {
    name: 'Website Signup & Subscription Embed Widget',
    category: 'microsaas',
    description: 'Embeddable glassmorphic email signup widget to capture newsletter subscribers on external websites',
    free: false,
    pro: false,
    plus: '5 Embed Widgets',
    ultra: 'Unlimited White-label Widgets',
  },
  {
    name: 'Fast Wi-Fi Connect QR Generator',
    category: 'microsaas',
    description: 'WPA/WPA2/WPA3 encrypted credentials QR code for instantaneous zero-typing guest Wi-Fi connection',
    free: '1 Wi-Fi QR',
    pro: '5 Wi-Fi QRs',
    plus: '25 Wi-Fi QRs',
    ultra: 'Unlimited Multi-Venue Wi-Fi QRs',
  },
  {
    name: 'Custom Mobile Landing Page Builder (v2)',
    category: 'microsaas',
    description: 'Modular mobile-first landing page with 6 templates, logo upload, box/content styling, list/grid services, and custom themes',
    free: '1 Mobile Page',
    pro: '3 Mobile Pages',
    plus: '10 Pages + Custom Domain',
    ultra: 'Unlimited Multi-section Pages',
    isBespoke: true,
  },
  {
    name: 'Visual Studio Canvas (v3)',
    category: 'microsaas',
    description: 'Responsive 3-breakpoint visual editor (mobile, tablet, desktop) for bespoke hosted QR pages',
    free: false,
    pro: false,
    plus: true,
    ultra: true,
    isBespoke: true,
  },
];

export default function ComprehensiveFeatureMatrix() {
  const [selectedCategory, setSelectedCategory] = useState<string>('routing');
  const [mobilePlan, setMobilePlan] = useState<'free' | 'pro' | 'plus' | 'ultra'>('pro');
  const [openMobileCats, setOpenMobileCats] = useState<Record<string, boolean>>({ routing: true });
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllInCat, setShowAllInCat] = useState(false);

  const activeCategoryObj =
    CATEGORIES.find((c) => c.id === selectedCategory) || CATEGORIES[0];
  const ActiveIcon = activeCategoryObj.icon;

  const filteredFeatures = useMemo(() => {
    return MASTER_FEATURES.filter((f) => {
      const matchesCategory = f.category === selectedCategory;
      const matchesSearch =
        searchQuery.trim() === '' ||
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const renderValue = (val: string | boolean, plan: 'free' | 'pro' | 'plus' | 'ultra') => {
    if (typeof val === 'boolean') {
      if (val) {
        return (
          <div className="flex items-center justify-center">
            <div
              className={`w-5 h-5 rounded-full flex items-center justify-center ${
                plan === 'ultra'
                  ? 'bg-purple-100 dark:bg-purple-500/20 text-purple-900 dark:text-purple-300 ring-1 ring-purple-300 dark:ring-purple-500/30'
                  : plan === 'plus'
                  ? 'bg-blue-100 dark:bg-blue-500/20 text-blue-900 dark:text-blue-300'
                  : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
          </div>
        );
      }
      return (
        <div className="flex items-center justify-center text-slate-300 dark:text-white/20">
          <X className="w-4 h-4 stroke-[2]" />
        </div>
      );
    }

    return (
      <span
        className={`text-[12px] font-semibold font-mono ${
          plan === 'ultra'
            ? 'text-purple-900 dark:text-purple-300 font-bold'
            : plan === 'plus'
            ? 'text-blue-900 dark:text-blue-300'
            : plan === 'pro'
            ? 'text-emerald-900 dark:text-emerald-300'
            : 'text-slate-800 dark:text-white/80'
        }`}
      >
        {val}
      </span>
    );
  };

  const visibleFeatures =
    searchQuery.trim() !== '' || showAllInCat ? filteredFeatures : filteredFeatures.slice(0, 6);
  const hasMoreInCategory = searchQuery.trim() === '' && filteredFeatures.length > 6;

  return (
    <div className="space-y-6">
      {/* Interactive Controls: Category Filter Tabs & Focused Search */}
      <div className="space-y-4">
        {/* Category Pills (Tabs Only, No All-102 View) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setSearchQuery('');
                  setShowAllInCat(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-medium whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#080907] shadow-xs font-semibold'
                    : 'bg-white dark:bg-[#141721] text-[#11140F]/75 dark:text-white/75 border border-[#11140F]/10 dark:border-white/10 hover:border-[#11140F]/30 dark:hover:border-white/25 hover:bg-[#EEF0EA]/50 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Category Description Banner + Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#141721] p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <ActiveIcon className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-[13.5px] font-bold text-[#11140F] dark:text-white">
                {activeCategoryObj.label}
              </h4>
              <p className="text-[11.5px] text-[#11140F]/55 dark:text-white/55">
                Explore capabilities by category without overwhelming the plan cards.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Box inside Active Category */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#11140F]/40 dark:text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter this category..."
                className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-black/30 pl-9 pr-3 py-1.5 text-[12.5px] text-[#11140F] dark:text-white placeholder:text-[#11140F]/40 dark:placeholder:text-white/40 outline-none focus:border-[#2F6B4F] dark:focus:border-[#34D399] transition-all"
              />
            </div>

            <div className="text-[11.5px] font-mono text-[#11140F]/60 dark:text-white/60 whitespace-nowrap shrink-0">
              <strong>{filteredFeatures.length}</strong> features
            </div>
          </div>
        </div>
      </div>

      {/* Mobile-First Single-Plan Category Accordions (Workstream B — no cramped 5-column table on 360-430px) */}
      <div className="md:hidden space-y-3">
        <div role="tablist" aria-label="Compare plan on mobile" className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-surface-2 border border-border">
          {(['free', 'pro', 'plus', 'ultra'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              role="tab"
              aria-selected={mobilePlan === tier}
              onClick={() => setMobilePlan(tier)}
              className={`min-h-[44px] rounded-xl text-xs font-semibold capitalize cursor-pointer transition-colors ${
                mobilePlan === tier
                  ? 'bg-brand text-brand-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {CATEGORIES.map((cat) => {
            const CatIcon = cat.icon;
            const catItems = MASTER_FEATURES.filter((f) => f.category === cat.id);
            const isOpen = Boolean(openMobileCats[cat.id]);
            return (
              <div key={cat.id} className="rounded-2xl border border-border bg-surface-1 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenMobileCats((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-foreground">
                    <CatIcon className="w-4 h-4 text-brand shrink-0" />
                    <span>{cat.label}</span>
                  </span>
                  <span className="text-xs font-mono text-muted-foreground">{isOpen ? '−' : '+'}</span>
                </button>
                {isOpen && (
                  <div className="divide-y divide-border border-t border-border">
                    {catItems.map((f, i) => (
                      <div key={i} className="px-4 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">{f.name}</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{f.description}</p>
                        </div>
                        <div className="shrink-0">{renderValue(f[mobilePlan], mobilePlan)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Feature Matrix Table for Tablet/Desktop */}
      <div className="hidden md:block rounded-3xl border border-[#11140F]/15 dark:border-white/10 bg-white dark:bg-[#11140F] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-[#141721]">
                <th className="py-3.5 px-5 text-[12px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider min-w-[260px]">
                  Feature &amp; Capability
                </th>
                <th className="py-3.5 px-4 text-center text-[12px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider w-24">
                  Free
                  <span className="block text-[11px] font-normal text-[#11140F]/50 dark:text-white/50 font-mono lowercase">$0</span>
                </th>
                <th className="py-3.5 px-4 text-center text-[12px] font-bold text-[#2F6B4F] dark:text-[#34D399] uppercase tracking-wider w-32 bg-[#2F6B4F]/5 dark:bg-[#34D399]/10">
                  Pro
                  <span className="block text-[11px] font-normal text-[#2F6B4F]/70 dark:text-[#34D399]/80 font-mono lowercase">${TIER_PRICING.pro.monthlyUsd}/mo</span>
                </th>
                <th className="py-3.5 px-4 text-center text-[12px] font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider w-32 bg-blue-50/50 dark:bg-blue-950/30">
                  Plus
                  <span className="block text-[11px] font-normal text-blue-800/70 dark:text-blue-300/75 font-mono lowercase">${TIER_PRICING.plus.monthlyUsd}/mo</span>
                </th>
                <th className="py-3.5 px-4 text-center text-[12px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wider w-36 bg-purple-50/50 dark:bg-purple-950/30">
                  Ultra
                  <span className="block text-[11px] font-normal text-purple-800/70 dark:text-purple-300/75 font-mono lowercase">${TIER_PRICING.ultra.monthlyUsd}/mo</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#11140F]/8 dark:divide-white/8 text-[13px]">
              {visibleFeatures.map((f, idx) => (
                <tr
                  key={idx}
                  className={`hover:bg-[#11140F]/[0.015] dark:hover:bg-white/[0.02] transition-colors ${
                    f.isBespoke ? 'bg-amber-50/20 dark:bg-amber-500/[0.03]' : ''
                  }`}
                >
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[#11140F] dark:text-white">{f.name}</span>
                      {f.isBespoke && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-500/15 text-amber-900 dark:text-amber-300 uppercase">
                          Bespoke
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#11140F]/55 dark:text-white/55 mt-0.5 max-w-xl">
                      {f.description}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-center">{renderValue(f.free, 'free')}</td>
                  <td className="py-3 px-4 text-center bg-[#2F6B4F]/[0.02] dark:bg-[#34D399]/[0.03]">
                    {renderValue(f.pro, 'pro')}
                  </td>
                  <td className="py-3 px-4 text-center bg-blue-50/[0.15] dark:bg-blue-950/15">
                    {renderValue(f.plus, 'plus')}
                  </td>
                  <td className="py-3 px-4 text-center bg-purple-50/[0.15] dark:bg-purple-950/15">
                    {renderValue(f.ultra, 'ultra')}
                  </td>
                </tr>
              ))}

              {filteredFeatures.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#11140F]/45 dark:text-white/45 text-[13px]">
                    No capabilities found in this category matching &ldquo;{searchQuery}&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {hasMoreInCategory && (
          <div className="border-t border-[#11140F]/8 dark:border-white/10 bg-[#FAFAF8] dark:bg-[#141721] px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => setShowAllInCat((prev) => !prev)}
              className="min-h-[36px] px-4 py-1.5 rounded-full border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/5 text-[12px] font-semibold text-[#11140F] dark:text-white hover:border-[#2F6B4F] dark:hover:border-[#34D399] transition-colors cursor-pointer"
            >
              {showAllInCat
                ? 'Show fewer'
                : `Show all ${filteredFeatures.length} capabilities in this category`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

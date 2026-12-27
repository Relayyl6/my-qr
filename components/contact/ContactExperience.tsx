'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { QrMark } from '@/components/Footer';
import TesseractCube from '@/components/contact/TesseractCube';

type GlassMode = 'frosted' | 'clear' | 'blur';

const GLASS_MODES: Array<{
  id: GlassMode;
  title: string;
  subtitle: string;
}> = [
  { id: 'frosted', title: 'Frosted', subtitle: 'Concept' },
  { id: 'clear', title: 'Clear', subtitle: 'iOS' },
  { id: 'blur', title: 'Blur', subtitle: 'One UI' },
];

const TEAM_SIZES = ['Just me', '2–10 people', '11–50 people', '51–200 people', '200+ people'] as const;

const TOPICS = [
  'General',
  'Support',
  'Sales & Enterprise',
  'Custom Domains',
  'API & Partnerships',
  'Billing',
] as const;

const LOCATIONS = [
  'Nigeria',
  'United States',
  'United Kingdom',
  'Canada',
  'Ghana',
  'Kenya',
  'South Africa',
  'Germany',
  'France',
  'Netherlands',
  'Australia',
  'India',
  'Singapore',
  'UAE',
  'Other',
];

function getGlassSurfaceClasses(mode: GlassMode): string {
  if (mode === 'clear') {
    return [
      'bg-white/[0.16] dark:bg-white/[0.04]',
      'backdrop-blur-[3px] backdrop-saturate-150',
      'border border-white/55 dark:border-white/25',
      'shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),inset_0_-1px_1px_rgba(0,0,0,0.08),0_20px_60px_rgba(0,0,0,0.12)]',
      'dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),inset_0_-1px_1px_rgba(0,0,0,0.45),0_24px_70px_rgba(0,0,0,0.55)]',
    ].join(' ');
  }
  if (mode === 'blur') {
    return [
      'bg-white/[0.58] dark:bg-[#141917]/[0.62]',
      'backdrop-blur-2xl backdrop-saturate-125',
      'border border-white/45 dark:border-white/12',
      'shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_18px_50px_rgba(0,0,0,0.09)]',
      'dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_22px_60px_rgba(0,0,0,0.48)]',
    ].join(' ');
  }
  // frosted (Concept default)
  return [
    'bg-white/[0.34] dark:bg-[#0D1311]/[0.46]',
    'backdrop-blur-xl backdrop-saturate-150',
    'border border-white/50 dark:border-white/18',
    'shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),inset_0_0_24px_rgba(255,255,255,0.12),0_24px_64px_rgba(0,0,0,0.1)]',
    'dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),inset_0_0_28px_rgba(0,233,163,0.04),0_28px_72px_rgba(0,0,0,0.55)]',
  ].join(' ');
}

export default function ContactExperience() {
  const [glassMode, setGlassMode] = useState<GlassMode>('frosted');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [teamSize, setTeamSize] = useState<(typeof TEAM_SIZES)[number]>('Just me');
  const [location, setLocation] = useState('Nigeria');
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>('General');
  const [message, setMessage] = useState('');
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const glassCard = getGlassSurfaceClasses(glassMode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!agreePrivacy) {
      setError('Please agree to the privacy policy before sending.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          teamSize,
          location,
          topic,
          message,
          agreePrivacy,
          website,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || data.error || 'Could not send your message. Please try again.');
        return;
      }
      setSubmitted(true);
    } catch {
      setError('Network error while sending your message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmitted(false);
    setFirstName('');
    setLastName('');
    setEmail('');
    setMessage('');
    setAgreePrivacy(false);
    setError(null);
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-clip bg-[#EEF1EB] dark:bg-[#050807] text-[#11140F] dark:text-[#EEF0EA]">
      {/* Subtle SVG edge refraction filter used by the "Clear" liquid glass stage */}
      <svg aria-hidden="true" className="absolute w-0 h-0 pointer-events-none">
        <defs>
          <filter id="dqr-liquid-clear">
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.018" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="10" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* Ambient warm/emerald/teal bokeh backdrop so Frosted, Clear & Blur glass genuinely refract */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-28 -left-24 w-[34rem] h-[34rem] rounded-full bg-[#00E9A3]/28 dark:bg-[#00E9A3]/18 blur-[110px]" />
        <div className="absolute top-[22%] right-[-10%] w-[30rem] h-[30rem] rounded-full bg-amber-300/35 dark:bg-amber-600/18 blur-[120px]" />
        <div className="absolute bottom-[-18%] left-[24%] w-[36rem] h-[36rem] rounded-full bg-sky-400/24 dark:bg-teal-600/18 blur-[130px]" />
        <div className="absolute top-[48%] left-[8%] w-[20rem] h-[20rem] rounded-full bg-emerald-600/18 dark:bg-emerald-500/14 blur-[95px]" />
        {/* Crisp architectural grid lines behind the glass */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(17,20,15,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(17,20,15,0.045)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_38%,transparent_88%)]" />
      </div>

      {/* Main Split Editorial Layout — NO FOOTER */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 lg:py-10 min-h-[100dvh] flex flex-col">
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {/* LEFT COLUMN: Brand, Interactive 4D Tesseract Glass Stage, Material Switcher & Socials */}
          <aside
            className={`lg:col-span-5 rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-6 transition-all duration-300 relative overflow-hidden ${glassCard}`}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3 relative z-10">
              <Link href="/" className="inline-flex items-center gap-2 group">
                <span className="w-8 h-8 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] inline-flex items-center justify-center shadow-sm">
                  <QrMark className="w-4 h-4" fill="currentColor" />
                </span>
                <span className="text-sm font-bold tracking-tight">DynamicQR</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to site</span>
              </Link>
            </div>

            {/* 4D Hypercube (Tesseract) Showcase inside refractive glass frame */}
            <div className="space-y-4 relative z-10">
              <div className="relative aspect-square max-h-[340px] w-full mx-auto rounded-[24px] overflow-hidden border border-white/50 dark:border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_12px_36px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_16px_44px_rgba(0,0,0,0.5)]">
                {/* Inner depth backdrop so the 4D cube pops in both themes */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.45),transparent_55%),radial-gradient(circle_at_75%_80%,rgba(0,233,163,0.18),transparent_60%)] dark:bg-[radial-gradient(circle_at_30%_25%,rgba(0,233,163,0.14),transparent_55%),radial-gradient(circle_at_75%_80%,rgba(56,189,248,0.12),transparent_60%)]"
                />
                {/* Optional liquid-glass refractive rim in Clear mode */}
                {glassMode === 'clear' && (
                  <div
                    aria-hidden="true"
                    style={{ filter: 'url(#dqr-liquid-clear)' }}
                    className="absolute inset-0 rounded-[24px] border-[6px] border-white/35 dark:border-white/20 pointer-events-none opacity-80"
                  />
                )}
                {/* Concentric subtle rings referencing Untitled UI's calm orbital rhythm */}
                <div aria-hidden="true" className="absolute inset-6 rounded-full border border-dashed border-[#11140F]/10 dark:border-white/10 pointer-events-none" />
                <div aria-hidden="true" className="absolute inset-14 rounded-full border border-dashed border-[#11140F]/10 dark:border-white/10 pointer-events-none" />

                <TesseractCube glassMode={glassMode} className="relative z-10" />

                <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 z-20">
                  <span className="px-2.5 py-1 rounded-full bg-white/55 dark:bg-black/40 backdrop-blur-md border border-white/50 dark:border-white/15 text-[10px] font-mono uppercase tracking-wider font-semibold">
                    4D Tesseract
                  </span>
                  <span className="px-2 py-1 rounded-full bg-white/55 dark:bg-black/40 backdrop-blur-md border border-white/50 dark:border-white/15 text-[10px] font-mono text-[#11140F]/65 dark:text-white/65">
                    Drag to rotate
                  </span>
                </div>
              </div>

              {/* Glass Material Selector Tiles inspired by Frosted / Clear / Blur concept */}
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Surface material">
                {GLASS_MODES.map((m) => {
                  const active = glassMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setGlassMode(m.id)}
                      className={`rounded-2xl px-2.5 py-2.5 text-center transition-all cursor-pointer border relative overflow-hidden ${
                        active
                          ? 'bg-white/70 dark:bg-white/14 border-[#007A52]/45 dark:border-[#00E9A3]/55 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_8px_20px_-8px_rgba(0,122,82,0.35)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_8px_24px_-8px_rgba(0,233,163,0.35)]'
                          : m.id === 'clear'
                          ? 'bg-white/18 dark:bg-white/[0.04] backdrop-blur-[2px] border-white/45 dark:border-white/18 hover:bg-white/30 dark:hover:bg-white/[0.08]'
                          : m.id === 'blur'
                          ? 'bg-white/45 dark:bg-white/[0.08] backdrop-blur-2xl border-white/35 dark:border-white/12 hover:bg-white/60 dark:hover:bg-white/[0.12]'
                          : 'bg-white/30 dark:bg-white/[0.06] backdrop-blur-lg border-white/40 dark:border-white/14 hover:bg-white/45 dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      <span className="block text-xs font-bold tracking-tight">{m.title}</span>
                      <span className="block text-[10px] font-mono text-[#11140F]/55 dark:text-white/55 mt-0.5">
                        {m.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Contact Directs & Social Handles */}
            <div className="space-y-2.5 pt-3 border-t border-[#11140F]/10 dark:border-white/10 relative z-10 text-xs">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#11140F]/65 dark:text-white/60">
                <span>Direct inbox</span>
                <a
                  href="mailto:hello@dynamicqr.co"
                  className="font-mono font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline"
                >
                  hello@dynamicqr.co
                </a>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#11140F]/70 dark:text-white/65">
                <a href="https://x.com" target="_blank" rel="noreferrer" className="hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors truncate">
                  𝕏 @dynamicqr
                </a>
                <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors truncate">
                  in /dynamicqr
                </a>
                <a href="https://instagram.com" target="_blank" rel="noreferrer" className="hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors truncate">
                  ig @dynamicqr
                </a>
                <a href="https://youtube.com" target="_blank" rel="noreferrer" className="hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors truncate">
                  yt @dynamicqr
                </a>
              </div>
            </div>
          </aside>

          {/* RIGHT COLUMN: Clean Editorial Form Card */}
          <main
            className={`lg:col-span-7 rounded-[28px] p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-8 transition-all duration-300 ${glassCard}`}
          >
            {submitted ? (
              <div className="my-auto py-12 text-center space-y-5 max-w-md mx-auto">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#007A52]/12 dark:bg-[#00E9A3]/15 border border-[#007A52]/25 dark:border-[#00E9A3]/30 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7 text-[#007A52] dark:text-[#00E9A3]" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Message received</h1>
                  <p className="text-sm text-[#11140F]/70 dark:text-white/65 leading-relaxed">
                    Thanks, <strong className="text-[#11140F] dark:text-white">{firstName || 'there'}</strong>. We&apos;ve sent a confirmation to{' '}
                    <span className="font-mono text-xs">{email}</span> and our team will reply within 24 hours.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="h-10 px-4 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white/60 dark:bg-white/[0.06] text-xs font-semibold hover:bg-white dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
                  >
                    Send another message
                  </button>
                  <Link
                    href="/"
                    className="h-10 px-4 rounded-xl bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Return home</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#007A52]/10 dark:bg-[#00E9A3]/15 border border-[#007A52]/20 dark:border-[#00E9A3]/30 text-[10.5px] font-mono uppercase tracking-wider font-semibold text-[#007A52] dark:text-[#00E9A3]">
                      <Sparkles className="w-3 h-3" />
                      <span>Contact</span>
                    </span>
                    <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                      We&apos;d love to help
                    </h1>
                    <p className="text-sm text-[#11140F]/65 dark:text-white/65">
                      Reach out and we&apos;ll get in touch within 24 hours.
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Honeypot */}
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="hidden"
                      aria-hidden="true"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <label htmlFor="contact-first" className="text-xs font-semibold text-[#11140F]/80 dark:text-white/80">
                          First name
                        </label>
                        <input
                          id="contact-first"
                          type="text"
                          required
                          maxLength={60}
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="Ada"
                          className="w-full h-11 rounded-xl bg-white/75 dark:bg-black/35 border border-[#11140F]/14 dark:border-white/14 px-3.5 text-sm placeholder:text-[#11140F]/35 dark:placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#00E9A3]/55 focus:border-[#007A52] dark:focus:border-[#00E9A3] transition-all"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="contact-last" className="text-xs font-semibold text-[#11140F]/80 dark:text-white/80">
                          Last name
                        </label>
                        <input
                          id="contact-last"
                          type="text"
                          required
                          maxLength={60}
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="Okafor"
                          className="w-full h-11 rounded-xl bg-white/75 dark:bg-black/35 border border-[#11140F]/14 dark:border-white/14 px-3.5 text-sm placeholder:text-[#11140F]/35 dark:placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#00E9A3]/55 focus:border-[#007A52] dark:focus:border-[#00E9A3] transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="contact-email" className="text-xs font-semibold text-[#11140F]/80 dark:text-white/80">
                        Email
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        maxLength={140}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full h-11 rounded-xl bg-white/75 dark:bg-black/35 border border-[#11140F]/14 dark:border-white/14 px-3.5 text-sm placeholder:text-[#11140F]/35 dark:placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#00E9A3]/55 focus:border-[#007A52] dark:focus:border-[#00E9A3] transition-all"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <label htmlFor="contact-team" className="text-xs font-semibold text-[#11140F]/80 dark:text-white/80">
                          Team size
                        </label>
                        <select
                          id="contact-team"
                          value={teamSize}
                          onChange={(e) => setTeamSize(e.target.value as (typeof TEAM_SIZES)[number])}
                          className="w-full h-11 rounded-xl bg-white/75 dark:bg-black/35 border border-[#11140F]/14 dark:border-white/14 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#00E9A3]/55 focus:border-[#007A52] dark:focus:border-[#00E9A3] transition-all"
                        >
                          {TEAM_SIZES.map((s) => (
                            <option key={s} value={s} className="bg-white dark:bg-[#0D110E] text-[#11140F] dark:text-white">
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="contact-location" className="text-xs font-semibold text-[#11140F]/80 dark:text-white/80">
                          Location
                        </label>
                        <select
                          id="contact-location"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          className="w-full h-11 rounded-xl bg-white/75 dark:bg-black/35 border border-[#11140F]/14 dark:border-white/14 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#00E9A3]/55 focus:border-[#007A52] dark:focus:border-[#00E9A3] transition-all"
                        >
                          {LOCATIONS.map((loc) => (
                            <option key={loc} value={loc} className="bg-white dark:bg-[#0D110E] text-[#11140F] dark:text-white">
                              {loc}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-[#11140F]/80 dark:text-white/80 block">
                        Topic
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {TOPICS.map((t) => {
                          const active = topic === t;
                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setTopic(t)}
                              className={`h-8 px-3 rounded-full text-[11.5px] font-medium border transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C] border-transparent font-semibold'
                                  : 'bg-white/50 dark:bg-white/[0.05] border-[#11140F]/12 dark:border-white/14 text-[#11140F]/75 dark:text-white/70 hover:bg-white/80 dark:hover:bg-white/[0.1]'
                              }`}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="contact-message" className="text-xs font-semibold text-[#11140F]/80 dark:text-white/80">
                        Message
                      </label>
                      <textarea
                        id="contact-message"
                        required
                        minLength={10}
                        maxLength={4000}
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Leave us a message about your QR rollout, custom domain, or question…"
                        className="w-full rounded-xl bg-white/75 dark:bg-black/35 border border-[#11140F]/14 dark:border-white/14 p-3.5 text-sm placeholder:text-[#11140F]/35 dark:placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#00E9A3]/55 focus:border-[#007A52] dark:focus:border-[#00E9A3] transition-all resize-y"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 text-xs text-[#11140F]/70 dark:text-white/65 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={agreePrivacy}
                        onChange={(e) => setAgreePrivacy(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#007A52] dark:accent-[#00E9A3] cursor-pointer"
                      />
                      <span>
                        You agree to our friendly{' '}
                        <Link href="/privacy" className="underline hover:text-[#007A52] dark:hover:text-[#00E9A3]">
                          privacy policy
                        </Link>
                        .
                      </span>
                    </label>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-xl bg-destructive/10 border border-destructive/25 px-3.5 py-2.5 text-xs font-medium text-destructive"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-11 rounded-xl bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_10px_28px_-10px_rgba(0,233,163,0.65)] transition-all cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending message…</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Send message</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* Minimal Capability Strip (no footer, no fake logos) */}
                <div className="pt-5 border-t border-[#11140F]/10 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] font-medium text-[#11140F]/60 dark:text-white/55">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                    <span>&lt;24h reply</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                    <span>Edge HTTP 307</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                    <span>99.9% SLA</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                    <span>Global domains</span>
                  </div>
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

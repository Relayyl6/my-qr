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
  Zap,
} from 'lucide-react';
import { QrMark } from '@/components/Footer';
import TesseractCube from '@/components/contact/TesseractCube';

type GlassMode = 'frosted' | 'clear' | 'blur';

const GLASS_MODES: Array<{
  id: GlassMode;
  title: string;
}> = [
  { id: 'frosted', title: 'Frosted' },
  { id: 'clear', title: 'Clear' },
  { id: 'blur', title: 'Blur' },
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
    // Optical liquid glass: almost transparent center, high edge specular, sharp refracted rim
    return [
      'bg-gradient-to-br from-white/[0.18] via-white/[0.04] to-white/[0.11]',
      'dark:from-white/[0.11] dark:via-white/[0.015] dark:to-white/[0.06]',
      'backdrop-blur-[1.5px] backdrop-saturate-[185%] backdrop-contrast-[108%]',
      'border border-white/75 dark:border-white/35',
      'shadow-[inset_0_1.5px_0_rgba(255,255,255,0.92),inset_0_-1.5px_0_rgba(255,255,255,0.32),inset_1px_0_1px_rgba(255,255,255,0.45),0_20px_50px_rgba(0,0,0,0.09)]',
      'dark:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.42),inset_0_-1px_0_rgba(255,255,255,0.14),0_24px_64px_rgba(0,0,0,0.55)]',
    ].join(' ');
  }
  if (mode === 'blur') {
    // Heavy diffused One-UI style satin blur: high opacity, deep Gaussian diffusion, soft rimless border
    return [
      'bg-white/[0.74] dark:bg-[#111715]/[0.82]',
      'backdrop-blur-[42px] backdrop-saturate-[115%]',
      'border border-black/[0.06] dark:border-white/[0.07]',
      'shadow-[0_18px_46px_rgba(0,0,0,0.07)]',
      'dark:shadow-[0_22px_58px_rgba(0,0,0,0.5)]',
    ].join(' ');
  }
  // Frosted (Concept default): balanced satin glass with crisp bevel highlight & tactile grain
  return [
    'bg-white/[0.34] dark:bg-[#0D1311]/[0.46]',
    'backdrop-blur-[18px] backdrop-saturate-[155%]',
    'border border-white/55 dark:border-white/20',
    'shadow-[inset_0_1px_1px_rgba(255,255,255,0.78),inset_0_0_32px_rgba(255,255,255,0.16),0_24px_64px_rgba(0,0,0,0.1)]',
    'dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.24),inset_0_0_32px_rgba(0,233,163,0.06),0_28px_72px_rgba(0,0,0,0.58)]',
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
      {/* SVG edge refraction filter for Clear liquid-glass mode */}
      <svg aria-hidden="true" className="absolute w-0 h-0 pointer-events-none">
        <defs>
          <filter id="dqr-liquid-clear">
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.018" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* Rich high-contrast ambient bokeh behind glass so Frosted, Clear & Blur differ dramatically */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-16 w-[38rem] h-[38rem] rounded-full bg-[#00E9A3]/50 dark:bg-[#00E9A3]/32 blur-[90px]" />
        <div className="absolute top-[12%] right-[-6%] w-[34rem] h-[34rem] rounded-full bg-amber-400/50 dark:bg-amber-500/28 blur-[95px]" />
        <div className="absolute bottom-[-14%] left-[26%] w-[42rem] h-[42rem] rounded-full bg-sky-400/42 dark:bg-cyan-500/26 blur-[100px]" />
        <div className="absolute top-[46%] left-[8%] w-[20rem] h-[20rem] rounded-full bg-emerald-600/35 dark:bg-emerald-400/22 blur-[70px]" />
        <div className="absolute top-[58%] right-[22%] w-[16rem] h-[16rem] rounded-full bg-rose-400/28 dark:bg-violet-500/22 blur-[70px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(17,20,15,0.085)_1px,transparent_1px),linear-gradient(to_bottom,rgba(17,20,15,0.085)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.065)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.065)_1px,transparent_1px)] bg-[size:42px_42px] [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_94%)]" />
      </div>

      {/* Full-Screen Edge-to-Edge 30/70 Split Layout (desktop, tablet & mobile — NO footer) */}
      <div className="relative z-10 w-full min-h-[100dvh] lg:h-[100dvh] p-2.5 sm:p-3.5 lg:p-4 flex flex-col">
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(300px,31%)_minmax(0,1fr)] gap-2.5 sm:gap-3.5 lg:gap-4 items-stretch">
          {/* LEFT GLASS CARD (30%): Brand + Free-Floating 4D Tesseract + Socials */}
          <aside
            className={`rounded-[24px] sm:rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all duration-300 relative overflow-hidden ${glassCard}`}
          >
            {glassMode === 'frosted' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.07] dark:opacity-[0.09] mix-blend-overlay bg-[radial-gradient(#000_0.75px,transparent_0.75px)] [background-size:3px_3px]"
              />
            )}
            {glassMode === 'clear' && (
              <div
                aria-hidden="true"
                style={{ filter: 'url(#dqr-liquid-clear)' }}
                className="pointer-events-none absolute inset-0 rounded-[24px] sm:rounded-[28px] border-[7px] border-white/45 dark:border-white/25 opacity-85"
              />
            )}

            {/* Brand mark */}
            <div className="flex items-center justify-between gap-3 relative z-10">
              <Link href="/" className="inline-flex items-center gap-2.5 group">
                <span className="w-8 h-8 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] inline-flex items-center justify-center shadow-sm">
                  <QrMark className="w-4 h-4" fill="currentColor" />
                </span>
                <span className="text-[15px] font-bold tracking-tight">DynamicQR</span>
              </Link>
            </div>

            {/* Free-floating 4D Tesseract — zero border box, zero badge clutter, true circular rings */}
            <div className="relative flex-1 min-h-[260px] sm:min-h-[340px] lg:min-h-0 w-full flex items-center justify-center z-10">
              <div
                aria-hidden="true"
                className="w-60 h-60 sm:w-72 sm:h-72 aspect-square rounded-full border border-dashed border-[#11140F]/10 dark:border-white/10 pointer-events-none absolute"
              />
              <div
                aria-hidden="true"
                className="w-40 h-40 sm:w-48 sm:h-48 aspect-square rounded-full border border-dashed border-[#11140F]/8 dark:border-white/8 pointer-events-none absolute"
              />
              <TesseractCube glassMode={glassMode} className="relative z-10 w-full h-full" />
            </div>

            {/* Bottom Direct Inbox & Social Handles */}
            <div className="space-y-2.5 pt-3 border-t border-[#11140F]/10 dark:border-white/10 relative z-10 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#11140F]/65 dark:text-white/60">
                <span>Direct inbox</span>
                <a
                  href="mailto:hello@dynamicqr.co"
                  className="font-mono font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline"
                >
                  hello@dynamicqr.co
                </a>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5 text-[11.5px] text-[#11140F]/70 dark:text-white/65">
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

          {/* RIGHT GLASS CARD (70%): Top-Right Switcher + Back Button, Clean Editorial Form */}
          <main
            className={`rounded-[24px] sm:rounded-[28px] p-5 sm:p-7 lg:px-10 lg:py-5 flex flex-col justify-between gap-4 transition-all duration-300 relative overflow-y-auto ${glassCard}`}
          >
            {glassMode === 'frosted' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-[0.08] mix-blend-overlay bg-[radial-gradient(#000_0.75px,transparent_0.75px)] [background-size:3px_3px]"
              />
            )}
            {glassMode === 'clear' && (
              <div
                aria-hidden="true"
                style={{ filter: 'url(#dqr-liquid-clear)' }}
                className="pointer-events-none absolute inset-0 rounded-[24px] sm:rounded-[28px] border-[7px] border-white/45 dark:border-white/25 opacity-85"
              />
            )}

            {/* Top-Right Controls: Frosted / Clear / Blur Switcher beside Back to Site */}
            <div className="flex flex-wrap items-center justify-end gap-2 relative z-10 shrink-0">
              <div
                role="group"
                aria-label="Glass material"
                className="inline-flex items-center gap-0.5 p-1 rounded-full bg-white/45 dark:bg-black/35 border border-white/55 dark:border-white/15 backdrop-blur-md"
              >
                {GLASS_MODES.map((m) => {
                  const active = glassMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setGlassMode(m.id)}
                      className={`h-7 px-3 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C] shadow-xs'
                          : 'text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white'
                      }`}
                    >
                      {m.title}
                    </button>
                  );
                })}
              </div>

              <Link
                href="/"
                className="h-9 px-3.5 rounded-full bg-white/55 dark:bg-white/[0.08] hover:bg-white/80 dark:hover:bg-white/[0.14] border border-white/60 dark:border-white/18 backdrop-blur-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to site</span>
              </Link>
            </div>

            {submitted ? (
              <div className="my-auto py-10 text-center space-y-5 max-w-md mx-auto relative z-10">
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
              <div className="w-full max-w-2xl mx-auto my-auto space-y-3.5 relative z-10">
                <div className="space-y-1">
                  <h1 className="text-2xl sm:text-[34px] font-bold tracking-tight leading-tight">
                    We&apos;d love to help
                  </h1>
                  <p className="text-[13.5px] text-[#11140F]/65 dark:text-white/65">
                    Reach out and we&apos;ll get in touch within 24 hours.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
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
                    <div className="space-y-1">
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

                  <div className="space-y-1">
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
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
                    <div className="space-y-1">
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

                  <div className="space-y-1">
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

                  <div className="space-y-1">
                    <label htmlFor="contact-message" className="text-xs font-semibold text-[#11140F]/80 dark:text-white/80">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      required
                      minLength={10}
                      maxLength={4000}
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Leave us a message about your QR rollout, custom domain, or question…"
                      className="w-full rounded-xl bg-white/75 dark:bg-black/35 border border-[#11140F]/14 dark:border-white/14 p-3 text-sm placeholder:text-[#11140F]/35 dark:placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#00E9A3]/55 focus:border-[#007A52] dark:focus:border-[#00E9A3] transition-all resize-y"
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
            )}

            {/* Minimal Capability Strip */}
            <div className="pt-3 border-t border-[#11140F]/10 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-medium text-[#11140F]/60 dark:text-white/55 relative z-10 shrink-0">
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
          </main>
        </div>
      </div>
    </div>
  );
}

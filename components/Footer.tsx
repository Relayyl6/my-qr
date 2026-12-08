'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Loader2 } from 'lucide-react';

export function QrMark({ className = 'w-5 h-5', fill = 'currentColor' }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <rect x="1" y="1" width="9" height="9" rx="2" stroke={fill} strokeWidth="2" />
      <rect x="4" y="4" width="3" height="3" fill={fill} />
      <rect x="14" y="1" width="9" height="9" rx="2" stroke={fill} strokeWidth="2" />
      <rect x="17" y="4" width="3" height="3" fill={fill} />
      <rect x="1" y="14" width="9" height="9" rx="2" stroke={fill} strokeWidth="2" />
      <rect x="4" y="17" width="3" height="3" fill={fill} />
      <rect x="15" y="15" width="3" height="3" fill={fill} />
      <rect x="20" y="15" width="3" height="3" fill={fill} />
      <rect x="15" y="20" width="3" height="3" fill={fill} />
      <rect x="20" y="20" width="3" height="3" fill={fill} />
    </svg>
  );
}

function LinkedInIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

function InstagramIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function YouTubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function XTwitterIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

interface FooterProps {
  theme?: 'dark' | 'light';
  className?: string;
}

export default function Footer({ theme = 'dark', className = '' }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || status === 'loading') return;

    setStatus('loading');
    setMessage('');

    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: 'footer' }),
      });
      const data = await res.json();

      if (res.ok) {
        setStatus('success');
        setMessage(data.message || 'You are now subscribed!');
        setEmail('');
      } else {
        setStatus('error');
        setMessage(data.error || 'Failed to subscribe. Please try again.');
      }
    } catch {
      setStatus('error');
      setMessage('Network error. Please try again.');
    }
  };

  return (
    <footer
      id="footer"
      className={`w-full bg-[#09090B] text-zinc-100 border-t border-white/[0.08] relative overflow-hidden ${className}`}
    >
      <div className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 md:px-8 pt-14 pb-10 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Column 1: Brand & Bio */}
          <div className="lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-lg bg-white/[0.08] border border-white/[0.12] flex items-center justify-center">
                <QrMark className="w-4 h-4 text-white group-hover:text-orange-400 transition-colors" fill="currentColor" />
              </div>
              <span className="text-lg font-semibold tracking-tight text-white">
                DynamicQR
              </span>
            </Link>

            <p className="text-[13.5px] text-zinc-400 max-w-xs leading-relaxed">
              Dynamic QR routing, real-time scan analytics, and five turnkey micro-apps — keeping every printed link alive forever.
            </p>

            {/* Social Icons */}
            <div className="flex items-center gap-2 pt-1">
              {[
                { href: 'https://linkedin.com', label: 'LinkedIn', Icon: LinkedInIcon },
                { href: 'https://instagram.com', label: 'Instagram', Icon: InstagramIcon },
                { href: 'https://youtube.com', label: 'YouTube', Icon: YouTubeIcon },
                { href: 'https://x.com', label: 'X (Twitter)', Icon: XTwitterIcon },
              ].map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-400 hover:text-white hover:border-white/[0.2] hover:bg-white/[0.08] transition-all"
                >
                  <Icon className="w-3.5 h-3.5" />
                </a>
              ))}
            </div>
          </div>

          {/* Columns 2–5: Links & Newsletter */}
          <div className="lg:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-8">
            {/* Product */}
            <div className="space-y-3">
              <h4 className="text-[13px] font-semibold text-white">Product</h4>
              <ul className="space-y-2.5 text-[13px] text-zinc-400">
                <li>
                  <Link href="/product-tour" className="hover:text-white transition-colors">
                    Overview
                  </Link>
                </li>
                <li>
                  <a href="#features" className="hover:text-white transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#microsaas" className="hover:text-white transition-colors">
                    Micro-Apps
                  </a>
                </li>
                <li>
                  <Link href="/#workspace" className="hover:text-white transition-colors">
                    Workspace
                  </Link>
                </li>
              </ul>
            </div>

            {/* Resources */}
            <div className="space-y-3">
              <h4 className="text-[13px] font-semibold text-white">Resources</h4>
              <ul className="space-y-2.5 text-[13px] text-zinc-400">
                <li>
                  <Link href="/pricing" className="hover:text-white transition-colors">
                    Pricing
                  </Link>
                </li>
                <li>
                  <a href="#industries" className="hover:text-white transition-colors">
                    Industry Playbooks
                  </a>
                </li>
                <li>
                  <Link href="/pricing#matrix" className="hover:text-white transition-colors">
                    Plan Comparison
                  </Link>
                </li>
                <li>
                  <Link href="/#workspace" className="hover:text-white transition-colors">
                    Documentation
                  </Link>
                </li>
              </ul>
            </div>

            {/* Company */}
            <div className="space-y-3">
              <h4 className="text-[13px] font-semibold text-white">Company</h4>
              <ul className="space-y-2.5 text-[13px] text-zinc-400">
                <li>
                  <a href="mailto:hello@dynamicqr.co" className="hover:text-white transition-colors">
                    Contact
                  </a>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-white transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white transition-colors">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link href="/refund" className="hover:text-white transition-colors">
                    Refund Policy
                  </Link>
                </li>
              </ul>
            </div>

            {/* Newsletter */}
            <div className="col-span-2 md:col-span-1 space-y-3">
              <h4 className="text-[13px] font-semibold text-white">
                Product updates
              </h4>

              <form onSubmit={handleSubscribe} className="space-y-2">
                <div className="relative flex items-center bg-white/[0.04] border border-white/[0.1] rounded-lg p-1 focus-within:border-white/[0.25] transition-colors">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    required
                    disabled={status === 'loading'}
                    className="bg-transparent text-[12.5px] text-white placeholder-zinc-500 px-2.5 py-1.5 outline-none w-full min-w-0"
                  />
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    aria-label="Subscribe to newsletter"
                    className="h-7 w-7 rounded-md bg-white text-zinc-950 flex items-center justify-center hover:bg-zinc-200 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {status === 'loading' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : status === 'success' ? (
                      <Check className="w-3.5 h-3.5 text-orange-600" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {message ? (
                  <p
                    className={`text-[11.5px] leading-tight ${
                      status === 'success' ? 'text-orange-400' : 'text-rose-400'
                    }`}
                  >
                    {message}
                  </p>
                ) : (
                  <p className="text-[11px] text-zinc-500">
                    No spam. Unsubscribe anytime.
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Legal Bar */}
        <div className="mt-12 pt-6 border-t border-white/[0.07] flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-zinc-500">
          <div className="flex items-center gap-2">
            <span>© {new Date().getFullYear()} DynamicQR. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
            <span>All edge routing systems operational</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

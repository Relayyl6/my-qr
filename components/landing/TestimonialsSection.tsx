'use client';

import React from 'react';
import { Star } from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';

interface Testimonial {
  quote: string;
  author: string;
  role: string;
  useCase: string;
}

const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      'We reprinted zero table tents when we swapped our brunch menu prices. One edit in DynamicQR updated every table instantly.',
    author: 'Tunde Adebayo',
    role: 'Founder, Bistro Lumina',
    useCase: 'QR Menu',
  },
  {
    quote:
      'Our jewelry lookbook feels like a luxury boutique app. Buyers save pieces to their wishlist and check out straight to WhatsApp.',
    author: 'Twayo Okonkwo',
    role: 'Creative Director, Adorned by Twayo',
    useCase: 'Jewelry Lookbook',
  },
  {
    quote:
      'I stopped ordering paper business cards completely. One scan saves my vCard, portfolio, and WhatsApp straight to their phone.',
    author: 'Amaka Eze',
    role: 'Independent Brand Designer',
    useCase: 'Digital vCard',
  },
  {
    quote:
      'Time-slot routing sends morning scanners to breakfast and evening scanners to cocktails automatically. Conversion jumped immediately.',
    author: 'Daniel Mensah',
    role: 'Ops Lead, Harbor Cafe',
    useCase: 'Smart Routing',
  },
  {
    quote:
      'Every product box carries one permanent QR. Switching promo landing pages after a campaign ends takes literally five seconds.',
    author: 'Hannah Boateng',
    role: 'Head of Growth, Nile Essentials',
    useCase: 'Packaging QR',
  },
  {
    quote:
      'Guests scan the frame in the lobby and join Wi-Fi without ever typing a password. Easily the cleanest welcome touch we added.',
    author: 'David Osei',
    role: 'Manager, Casa Verde Suites',
    useCase: 'Guest Wi-Fi',
  },
  {
    quote:
      'Webhooks and the REST API let our team create and track hundreds of campaign codes cleanly with zero manual spreadsheet chaos.',
    author: 'Samuel Bello',
    role: 'Engineering Lead, Pulse Media',
    useCase: 'REST API',
  },
];

function TestimonialCard({ item }: { item: Testimonial }) {
  return (
    <figure className="w-[300px] sm:w-[340px] shrink-0 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E100D] p-5 flex flex-col justify-between gap-4 shadow-xs">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 text-[#007A52] dark:text-[#00E9A3]" aria-label="5 out of 5 stars">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="w-3.5 h-3.5 fill-current" />
            ))}
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#11140F]/45 dark:text-white/45">
            {item.useCase}
          </span>
        </div>

        <blockquote className="text-[13.5px] leading-relaxed text-[#11140F]/85 dark:text-white/85">
          &ldquo;{item.quote}&rdquo;
        </blockquote>
      </div>

      <figcaption className="pt-2 border-t border-[#11140F]/6 dark:border-white/8">
        <div className="text-[13px] font-semibold text-[#11140F] dark:text-white">
          {item.author}
        </div>
        <div className="text-[11.5px] text-[#11140F]/55 dark:text-white/50">
          {item.role}
        </div>
      </figcaption>
    </figure>
  );
}

export default function TestimonialsSection() {
  // Duplicate array once for seamless infinite horizontal loop
  const track = [...TESTIMONIALS, ...TESTIMONIALS];

  return (
    <section
      id="testimonials"
      aria-label="Customer testimonials"
      className="relative py-10 sm:py-12 overflow-hidden bg-[#F7F8F5] dark:bg-[#080907]"
    >
      <FluidReveal preset="blurRise" threshold={0.18} className="max-w-7xl mx-auto px-5 sm:px-8 mb-10 text-center space-y-2.5">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#007A52] dark:text-[#00E9A3] font-semibold">
          Trusted in the real world
        </p>
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[#11140F] dark:text-white">
          Printed once, loved every scan.
        </h2>
      </FluidReveal>

      {/* Edge gradient fade masks + seamless hover-pausable infinite marquee */}
      <FluidReveal preset="fade" delayMs={120} threshold={0.1} className="relative w-full">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-28 z-10 bg-gradient-to-r from-[#F7F8F5] dark:from-[#080907] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-28 z-10 bg-gradient-to-l from-[#F7F8F5] dark:from-[#080907] to-transparent" />

        <div className="dqr-marquee-track flex w-max gap-4 px-2 hover:[animation-play-state:paused]">
          {track.map((item, idx) => (
            <TestimonialCard key={`${item.author}-${idx}`} item={item} />
          ))}
        </div>
      </FluidReveal>
    </section>
  );
}

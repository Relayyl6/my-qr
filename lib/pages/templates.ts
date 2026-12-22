// lib/pages/templates.ts — Unified PageDocument schema & 50 template outlines (Workstreams U & V)

export type PageTemplateCategory =
  | 'restaurant'
  | 'retail'
  | 'services'
  | 'creator'
  | 'events'
  | 'real_estate'
  | 'healthcare'
  | 'education'
  | 'hospitality'
  | 'nonprofit';

export interface PageTemplateOutline {
  id: string;
  name: string;
  category: PageTemplateCategory;
  defaultLookId: string;
  sections: readonly string[];
}

export interface PageDocument {
  version: 2;
  id: string;
  slug: string;
  title: string;
  templateId: string;
  lookId: string;
  status: 'draft' | 'published' | 'paused' | 'archived';
  blocks: Array<{
    id: string;
    type: 'hero' | 'links' | 'catalog' | 'gallery' | 'booking' | 'contact' | 'faq' | 'footer';
    props: Record<string, unknown>;
  }>;
}

const CATEGORY_TEMPLATES: Record<PageTemplateCategory, ReadonlyArray<[string, string, string]>> = {
  restaurant: [
    ['bistro-menu', 'Bistro Table Menu', 'bistro-noir'],
    ['cafe-roastery', 'Specialty Cafe & Roastery', 'espresso-bar'],
    ['patisserie-order', 'Patisserie Pre-Order', 'patisserie-cream'],
    ['street-kitchen', 'Street Kitchen & Grill', 'street-drop'],
    ['wine-lounge', 'Wine & Cocktail Lounge', 'velvet-lounge'],
  ],
  retail: [
    ['atelier-lookbook', 'Atelier Fashion Lookbook', 'atelier-linen'],
    ['sneaker-drop', 'Limited Streetwear Drop', 'street-drop'],
    ['skincare-boutique', 'Botanical Skincare Boutique', 'botanical-table'],
    ['handmade-craft', 'Artisan Craft Shop', 'market-fresh'],
    ['tech-accessories', 'Minimal Hardware Store', 'studio-grid'],
  ],
  services: [
    ['barber-booking', 'Barber & Grooming Studio', 'espresso-bar'],
    ['salon-spa', 'Hair & Wellness Spa', 'atelier-linen'],
    ['auto-detailing', 'Auto Detailing Packages', 'studio-grid'],
    ['home-cleaning', 'Home Care & Cleaning', 'market-fresh'],
    ['photo-studio', 'Photography Booking Hub', 'gallery-minimal'],
  ],
  creator: [
    ['creator-bio', 'Creator Link Hub', 'creator-dock'],
    ['podcast-show', 'Podcast Episode Hub', 'midnight-badge'],
    ['musician-epk', 'Artist Release & Tour', 'founder-mono'],
    ['author-press', 'Author & Press Kit', 'editorial-press'],
    ['newsletter-home', 'Newsletter & Archive', 'ivory-card'],
  ],
  events: [
    ['conference-pass', 'Conference Schedule & Pass', 'studio-grid'],
    ['music-festival', 'Festival Lineup & Map', 'street-drop'],
    ['wedding-rsvp', 'Wedding RSVP & Registry', 'patisserie-cream'],
    ['popup-gallery', 'Pop-Up Exhibition Guide', 'gallery-minimal'],
    ['workshop-checkin', 'Workshop Check-In Hub', 'botanical-table'],
  ],
  real_estate: [
    ['open-house', 'Open House Property Tour', 'atelier-linen'],
    ['agent-vcard', 'Realtor Digital Card', 'executive-slate'],
    ['shortlet-guide', 'Short-Let Guest Welcome', 'sandstone-bio'],
    ['commercial-lease', 'Commercial Space Brochure', 'studio-glass'],
    ['new-development', 'Estate Launch Showcase', 'ivory-card'],
  ],
  healthcare: [
    ['dental-clinic', 'Dental Clinic Booking', 'market-fresh'],
    ['physio-practice', 'Physiotherapy Practice', 'botanical-table'],
    ['optometry-care', 'Eye Care & Frames', 'gallery-minimal'],
    ['pharmacy-refill', 'Community Pharmacy Hub', 'sandstone-bio'],
    ['fitness-coach', 'Personal Trainer Programs', 'founder-mono'],
  ],
  education: [
    ['cohort-bootcamp', 'Cohort Bootcamp Syllabus', 'studio-grid'],
    ['tutor-profile', 'Private Tutor Booking', 'ivory-card'],
    ['campus-orientation', 'Campus Orientation Map', 'market-fresh'],
    ['music-lessons', 'Music Academy Lessons', 'editorial-press'],
    ['language-club', 'Language Exchange Hub', 'creator-dock'],
  ],
  hospitality: [
    ['boutique-hotel', 'Boutique Hotel Concierge', 'velvet-lounge'],
    ['resort-amenities', 'Resort Pool & Spa Guide', 'botanical-table'],
    ['airport-lounge', 'Lounge Wi-Fi & Dining', 'executive-slate'],
    ['tour-operator', 'City Tour Itinerary', 'sandstone-bio'],
    ['coworking-pass', 'Coworking Day Pass', 'studio-glass'],
  ],
  nonprofit: [
    ['community-drive', 'Community Donation Drive', 'market-fresh'],
    ['charity-gala', 'Annual Charity Gala', 'velvet-lounge'],
    ['volunteer-hub', 'Volunteer Sign-Up Hub', 'botanical-table'],
    ['civic-notice', 'Public Notice & Feedback', 'editorial-press'],
    ['youth-sports', 'Youth Sports League', 'creator-dock'],
  ],
};

export const PAGE_TEMPLATE_OUTLINES: readonly PageTemplateOutline[] = (
  Object.entries(CATEGORY_TEMPLATES) as Array<
    [PageTemplateCategory, ReadonlyArray<[string, string, string]>]
  >
).flatMap(([category, entries]) =>
  entries.map(([id, name, defaultLookId]) => ({
    id,
    name,
    category,
    defaultLookId,
    sections: ['hero', 'catalog', 'contact', 'footer'] as const,
  }))
);

export function createPageDocumentFromTemplate(params: {
  id: string;
  slug: string;
  title: string;
  templateId: string;
}): PageDocument {
  const tpl =
    PAGE_TEMPLATE_OUTLINES.find((t) => t.id === params.templateId) || PAGE_TEMPLATE_OUTLINES[0];
  return {
    version: 2,
    id: params.id,
    slug: params.slug,
    title: params.title,
    templateId: tpl.id,
    lookId: tpl.defaultLookId,
    status: 'draft',
    blocks: [
      { id: `${params.id}_hero`, type: 'hero', props: { headline: params.title } },
      { id: `${params.id}_contact`, type: 'contact', props: {} },
    ],
  };
}

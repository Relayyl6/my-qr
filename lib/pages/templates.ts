// lib/pages/templates.ts — Exact Appendix A 50 Template Outlines & Unified PageDocument (Workstreams U & V)

import type { PlanTier } from '@/lib/plans';

export type PageTemplateCategory =
  | 'link_in_bio'
  | 'digital_card'
  | 'storefront'
  | 'food'
  | 'services'
  | 'events'
  | 'community';

export interface PageTemplateOutline {
  number: number;
  id: string;
  name: string;
  category: PageTemplateCategory;
  minTier: PlanTier;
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

/**
 * Exact 50 template outlines from Appendix A.
 * Category counts: Link-in-bio 8, Digital card 7, Storefront 9, Food and menus 7, Services 8, Events and promos 6, Community 5.
 * Tier counts: Free 14, Pro 18, Plus 12, Ultra 6.
 */
export const PAGE_TEMPLATE_OUTLINES: readonly PageTemplateOutline[] = [
  // Link-in-bio (8)
  { number: 1, id: 'tpl_clean_links', name: 'Clean Links', category: 'link_in_bio', minTier: 'free', defaultLookId: 'look_classic', sections: ['avatar_name', 'bio', 'link_list', 'social_row', 'footer'] },
  { number: 2, id: 'tpl_creator_hub', name: 'Creator Hub', category: 'link_in_bio', minTier: 'pro', defaultLookId: 'look_split', sections: ['avatar_bio', 'featured_link', 'link_list', 'video', 'newsletter_form'] },
  { number: 3, id: 'tpl_musician_release', name: 'Musician Release', category: 'link_in_bio', minTier: 'pro', defaultLookId: 'look_midnight', sections: ['cover_art', 'listen_buttons', 'tour_dates', 'merch_link', 'socials'] },
  { number: 4, id: 'tpl_photographer_links', name: 'Photographer Links', category: 'link_in_bio', minTier: 'pro', defaultLookId: 'look_paper', sections: ['hero', 'six_image_gallery', 'booking_button', 'socials'] },
  { number: 5, id: 'tpl_podcast_home', name: 'Podcast Home', category: 'link_in_bio', minTier: 'pro', defaultLookId: 'look_compact', sections: ['cover', 'latest_episodes', 'platform_buttons', 'subscribe_form'] },
  { number: 6, id: 'tpl_influencer_media_kit', name: 'Influencer Media Kit', category: 'link_in_bio', minTier: 'plus', defaultLookId: 'look_glass', sections: ['hero', 'audience_stats', 'brand_work_gallery', 'rates_whatsapp', 'contact'] },
  { number: 7, id: 'tpl_dj_mc_booking', name: 'DJ and MC Booking', category: 'link_in_bio', minTier: 'plus', defaultLookId: 'look_glass', sections: ['hero', 'mixes_video', 'availability_countdown', 'whatsapp_booking', 'socials'] },
  { number: 8, id: 'tpl_launch_countdown', name: 'Launch Countdown', category: 'link_in_bio', minTier: 'free', defaultLookId: 'look_midnight', sections: ['countdown', 'teaser_text', 'email_capture', 'socials'] },

  // Digital card (7)
  { number: 9, id: 'tpl_classic_card', name: 'Classic Card', category: 'digital_card', minTier: 'free', defaultLookId: 'look_classic', sections: ['avatar', 'name_title', 'save_contact', 'call', 'whatsapp', 'email'] },
  { number: 10, id: 'tpl_executive_card', name: 'Executive Card', category: 'digital_card', minTier: 'free', defaultLookId: 'look_midnight', sections: ['hero', 'save_vcard', 'about', 'links', 'location'] },
  { number: 11, id: 'tpl_freelancer_card', name: 'Freelancer Card', category: 'digital_card', minTier: 'pro', defaultLookId: 'look_paper', sections: ['card_header', 'services_list', 'portfolio_gallery', 'booking_button'] },
  { number: 12, id: 'tpl_sales_rep_card', name: 'Sales Rep Card', category: 'digital_card', minTier: 'ultra', defaultLookId: 'look_executive_gold', sections: ['card_header', 'product_links', 'lead_form', 'regional_routing', 'calendar_link'] },
  { number: 13, id: 'tpl_real_estate_agent', name: 'Real Estate Agent', category: 'digital_card', minTier: 'plus', defaultLookId: 'look_glass', sections: ['card_header', 'listings_carousel', 'viewing_whatsapp', 'testimonials'] },
  { number: 14, id: 'tpl_team_directory', name: 'Team Directory', category: 'digital_card', minTier: 'plus', defaultLookId: 'look_split', sections: ['company_hero', 'members_list', 'shared_contact', 'location'] },
  { number: 15, id: 'tpl_event_badge_card', name: 'Event Badge Card', category: 'digital_card', minTier: 'pro', defaultLookId: 'look_badge', sections: ['attendee_card', 'session_link', 'lead_exchange_form'] },

  // Storefront (9)
  { number: 16, id: 'tpl_mini_shop', name: 'Mini Shop', category: 'storefront', minTier: 'pro', defaultLookId: 'look_showcase_grid', sections: ['hero', 'six_product_grid', 'add_to_bag', 'order_whatsapp'] },
  { number: 17, id: 'tpl_jewellery_boutique', name: 'Jewellery Boutique', category: 'storefront', minTier: 'pro', defaultLookId: 'look_signature', sections: ['hero', 'collection_chips', 'product_cards', 'wishlist', 'brand_story', 'contact'] },
  { number: 18, id: 'tpl_fashion_lookbook', name: 'Fashion Lookbook', category: 'storefront', minTier: 'pro', defaultLookId: 'look_lookbook', sections: ['lookbook_gallery', 'product_cards', 'size_guide_faq', 'order_button'] },
  { number: 19, id: 'tpl_beauty_nails_studio', name: 'Beauty and Nails Studio', category: 'storefront', minTier: 'free', defaultLookId: 'look_signature', sections: ['hero', 'services_prices', 'product_row', 'booking_button'] },
  { number: 20, id: 'tpl_home_decor_store', name: 'Home and Decor Store', category: 'storefront', minTier: 'plus', defaultLookId: 'look_editorial', sections: ['hero', 'category_tiles', 'product_grid', 'delivery_info', 'faq'] },
  { number: 21, id: 'tpl_pharmacy_wellness', name: 'Pharmacy and Wellness', category: 'storefront', minTier: 'plus', defaultLookId: 'look_marketplace', sections: ['hero', 'categories', 'product_list', 'delivery_zones', 'opening_hours'] },
  { number: 22, id: 'tpl_electronics_reseller', name: 'Electronics Reseller', category: 'storefront', minTier: 'plus', defaultLookId: 'look_marketplace', sections: ['hero', 'product_grid_specs', 'warranty_note', 'order_whatsapp'] },
  { number: 23, id: 'tpl_bookshop', name: 'Bookshop', category: 'storefront', minTier: 'free', defaultLookId: 'look_catalogue_list', sections: ['hero', 'featured_shelf', 'new_arrivals', 'newsletter', 'hours'] },
  { number: 24, id: 'tpl_handmade_vendor', name: 'Handmade Vendor', category: 'storefront', minTier: 'pro', defaultLookId: 'look_boutique_light', sections: ['maker_story', 'product_grid', 'custom_order_form', 'reviews'] },

  // Food and menus (7)
  { number: 25, id: 'tpl_table_menu', name: 'Table Menu', category: 'food', minTier: 'free', defaultLookId: 'look_catalogue_list', sections: ['header', 'menu_sections', 'allergen_note', 'hours', 'map_link'] },
  { number: 26, id: 'tpl_cafe_bakery', name: 'Cafe and Bakery', category: 'food', minTier: 'free', defaultLookId: 'look_signature', sections: ['hero', 'menu', 'specials_carousel', 'hours', 'location'] },
  { number: 27, id: 'tpl_suya_grill_spot', name: 'Suya and Grill Spot', category: 'food', minTier: 'pro', defaultLookId: 'look_menu_first', sections: ['hero', 'menu', 'combo_deals', 'order_whatsapp', 'location'] },
  { number: 28, id: 'tpl_time_based_restaurant', name: 'Time-Based Restaurant', category: 'food', minTier: 'ultra', defaultLookId: 'look_bold_poster', sections: ['hero', 'time_bound_menus', 'reservations', 'gallery'] },
  { number: 29, id: 'tpl_bar_lounge', name: 'Bar and Lounge', category: 'food', minTier: 'pro', defaultLookId: 'look_lookbook', sections: ['hero', 'drinks_menu', 'event_calendar', 'table_booking', 'dress_code'] },
  { number: 30, id: 'tpl_catering_service', name: 'Catering Service', category: 'food', minTier: 'plus', defaultLookId: 'look_editorial', sections: ['hero', 'packages', 'tasting_booking', 'gallery', 'testimonials', 'quote_form'] },
  { number: 31, id: 'tpl_food_truck', name: 'Food Truck', category: 'food', minTier: 'free', defaultLookId: 'look_catalogue_list', sections: ['todays_location', 'menu', 'weekly_schedule', 'socials'] },

  // Services (8)
  { number: 32, id: 'tpl_salon_booking', name: 'Salon Booking', category: 'services', minTier: 'free', defaultLookId: 'look_signature', sections: ['services_prices', 'stylists', 'gallery', 'booking_button', 'hours'] },
  { number: 33, id: 'tpl_barber_shop', name: 'Barber Shop', category: 'services', minTier: 'pro', defaultLookId: 'look_showcase_grid', sections: ['services', 'price_list', 'gallery', 'booking_button', 'location'] },
  { number: 34, id: 'tpl_photographer_sessions', name: 'Photographer Sessions', category: 'services', minTier: 'pro', defaultLookId: 'look_boutique_light', sections: ['session_categories', 'packages', 'availability', 'booking_form', 'gallery'] },
  { number: 35, id: 'tpl_fitness_trainer', name: 'Fitness Trainer', category: 'services', minTier: 'free', defaultLookId: 'look_signature', sections: ['hero', 'programmes', 'transformations_gallery', 'pricing', 'whatsapp'] },
  { number: 36, id: 'tpl_tutor_lessons', name: 'Tutor and Lessons', category: 'services', minTier: 'pro', defaultLookId: 'look_boutique_light', sections: ['hero', 'subjects', 'schedule', 'pricing', 'testimonials', 'enquiry_form'] },
  { number: 37, id: 'tpl_clinic_dentist', name: 'Clinic or Dentist', category: 'services', minTier: 'plus', defaultLookId: 'look_editorial', sections: ['hero', 'services', 'doctors', 'hours', 'appointment_request', 'location'] },
  { number: 38, id: 'tpl_auto_repair_wash', name: 'Auto Repair and Car Wash', category: 'services', minTier: 'free', defaultLookId: 'look_catalogue_list', sections: ['services', 'price_list', 'booking', 'location', 'gallery'] },
  { number: 39, id: 'tpl_home_services', name: 'Home Services', category: 'services', minTier: 'pro', defaultLookId: 'look_showcase_grid', sections: ['services', 'areas_served', 'quote_form', 'reviews', 'faq'] },

  // Events and promos (6)
  { number: 40, id: 'tpl_wedding_invite', name: 'Wedding Invite', category: 'events', minTier: 'free', defaultLookId: 'look_signature', sections: ['couple_hero', 'countdown', 'schedule', 'venue_link', 'rsvp_form', 'gallery'] },
  { number: 41, id: 'tpl_conference_hub', name: 'Conference Hub', category: 'events', minTier: 'ultra', defaultLookId: 'look_bold_poster', sections: ['hero', 'agenda', 'speakers', 'venue', 'ticket_button', 'sponsors'] },
  { number: 42, id: 'tpl_product_launch', name: 'Product Launch', category: 'events', minTier: 'plus', defaultLookId: 'look_glass_lux', sections: ['hero', 'countdown', 'features', 'promo_block', 'email_capture'] },
  { number: 43, id: 'tpl_seasonal_sale', name: 'Seasonal Sale', category: 'events', minTier: 'ultra', defaultLookId: 'look_bold_poster', sections: ['announcement_bar', 'scheduled_promos', 'highlights', 'countdown', 'faq'] },
  { number: 44, id: 'tpl_concert_party_tickets', name: 'Concert and Party Tickets', category: 'events', minTier: 'plus', defaultLookId: 'look_glass_lux', sections: ['hero', 'lineup', 'ticket_button', 'faq', 'venue'] },
  { number: 45, id: 'tpl_birthday_fundraiser_rsvp', name: 'Birthday or Fundraiser RSVP', category: 'events', minTier: 'free', defaultLookId: 'look_signature', sections: ['hero', 'details', 'rsvp_form', 'gift_links'] },

  // Community (5)
  { number: 46, id: 'tpl_church_ministry', name: 'Church or Ministry', category: 'community', minTier: 'pro', defaultLookId: 'look_boutique_light', sections: ['hero', 'service_times', 'sermon_video', 'giving_links', 'events', 'prayer_form'] },
  { number: 47, id: 'tpl_school_academy', name: 'School or Academy', category: 'community', minTier: 'plus', defaultLookId: 'look_editorial', sections: ['hero', 'programmes', 'admissions_steps', 'faq', 'enquiry_form', 'calendar'] },
  { number: 48, id: 'tpl_ngo_donations', name: 'NGO and Donations', category: 'community', minTier: 'pro', defaultLookId: 'look_boutique_light', sections: ['mission', 'impact_stats', 'project_gallery', 'donate_buttons', 'volunteer_form'] },
  { number: 49, id: 'tpl_estate_association', name: 'Estate Association', category: 'community', minTier: 'ultra', defaultLookId: 'look_bold_poster', sections: ['notices', 'contacts_directory', 'payment_info', 'forms'] },
  { number: 50, id: 'tpl_multi_branch_directory', name: 'Multi-Branch Directory', category: 'community', minTier: 'ultra', defaultLookId: 'look_bold_poster', sections: ['company_hero', 'branch_list', 'per_branch_hours', 'whatsapp', 'map_links'] },
] as const;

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

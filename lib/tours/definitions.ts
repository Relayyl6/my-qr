/**
 * Deep, interactive, branched full-screen walkthrough definitions for EVERY DynamicQR tool.
 * - Every step targets a REAL live DOM control (create buttons, modal presets, inputs,
 *   slug checkers, branding, security options, and Publish bars).
 * - Supports preset branching (e.g. Restaurant vs Jewelry vs Product Shop vs Custom on
 *   Business Profiles; Executive vs Creator vs Sales on vCards; Café vs Office vs Hotel on
 *   Wi-Fi) so instructions, examples, and tips adapt to the exact thing the user is building.
 * - Supports "Minimize / Free edit" mode where blur turns off completely so the user can
 *   edit ANY field freely — after 10 seconds idle, the tour pops back up with a playful,
 *   tool-specific nudge ("Done editing? Try publishing.").
 */

export type TourToolId =
  | 'all'
  | 'links'
  | 'analyst'
  | 'domains'
  | 'mailing'
  | 'vcard'
  | 'shortener'
  | 'menu'
  | 'wifi'
  | 'namelaunch'
  | 'pages'
  | 'analytics'
  | 'settings'
  | 'link-detail';

export interface TourChoice {
  id: string;
  label: string;
  description: string;
  /** Optional real button selector to click inside the live modal when this choice is picked */
  clickSelector?: string;
}

export interface TourBranchOverride {
  title?: string;
  instruction?: string;
  actionLabel?: string;
  tip?: string;
}

export interface TourStep {
  id: string;
  title: string;
  instruction: string;
  /** Short mono hint above title, e.g. "Click this", "Type here", "Pick your path" */
  actionLabel?: string;
  /** Optional extra tip displayed crisply underneath */
  tip?: string;
  /** Marks the step optional so users feel comfortable skipping or free-editing */
  optional?: boolean;
  /** Real CSS selector(s), tried in order, targeting the live DOM element */
  selector: string;
  /** If true, clicking the highlighted real element automatically advances to the next step */
  advanceOnClick?: boolean;
  /** If true, pressing Next clicks the highlighted trigger button so its modal opens */
  autoClickOnNext?: boolean;
  /** Branch selector pills rendered inside the card (e.g. Restaurant / Jewelry / Product Shop / Custom) */
  choices?: TourChoice[];
  /** Per-branch customized copy for later steps based on the user's chosen path */
  branchOverrides?: Record<string, TourBranchOverride>;
}

export interface ToolTour {
  id: TourToolId;
  label: string;
  summary: string;
  /** Snarky playful messages shown when the tour wakes back up after 10s of idle free-editing */
  snarkyResumeLines: string[];
  steps: TourStep[];
}

export const IDLE_RESUME_MS = 10_000;

export const DEFAULT_SNARKY_LINES = [
  'Done editing? Try publishing — you can always tweak it later.',
  'Still admiring your work? Ten seconds passed, let’s ship it.',
  'Looks sharp. Ready to stop polishing and hit Publish?',
  'Take your time… okay, ten seconds is up. Next step?',
  'Plot twist: your future customers can’t scan a draft. Publish it!',
];

export const TOOL_TOURS: Record<TourToolId, ToolTour> = {
  all: {
    id: 'all',
    label: 'Workspace Tour',
    summary: 'Jump between tools, create anything fast, and keep guides handy.',
    snarkyResumeLines: [
      'Done exploring? Pick a tool and build something real.',
      'Ten seconds of window shopping is enough — hit "+ New".',
    ],
    steps: [
      {
        id: 'all-new',
        title: 'Launch anything from "+ New"',
        actionLabel: 'Click this',
        instruction:
          'Press "+ New" anytime to spin up a dynamic QR link, Business Profile, vCard, Wi-Fi code, mailing list, or landing page without digging through menus.',
        selector: '[data-tour="new-tool-btn"]',
      },
      {
        id: 'all-help',
        title: 'Every tool has a live walkthrough',
        actionLabel: 'Always here',
        instruction:
          'Whenever you open a tool, tap "How it works" here to highlight real buttons, choose your preset path, minimize to edit freely, and publish with confidence.',
        selector: '[data-tour="how-it-works-btn"]',
      },
    ],
  },

  menu: {
    id: 'menu',
    label: 'Business Profiles & Storefronts',
    summary: 'Pick Restaurant, Jewelry, Product Shop, or Custom — then build & publish live.',
    snarkyResumeLines: [
      'Done editing? Your storefront looks ready — try publishing.',
      'Okay Gordon Ramsay / Tiffany’s, ten seconds elapsed. Ship it?',
      'Still tweaking copy? Customers love live catalogs more than drafts.',
      'Nice details. Want to jump straight to Publish now?',
    ],
    steps: [
      {
        id: 'menu-open',
        title: 'Open the Business Profile modal',
        actionLabel: 'Click this',
        instruction:
          'Click "New Business Profile" directly through the spotlight — or press "Open & Next" below — to launch the live creator modal.',
        selector: '[data-tour="menu-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'menu-preset',
        title: 'Choose what you’re building',
        actionLabel: 'Pick your branch',
        instruction:
          'Select your industry preset below (we will click it in the real modal for you) and the rest of this walkthrough will adapt to your exact setup.',
        selector: '[data-tour="menu-preset"]',
        choices: [
          {
            id: 'restaurant',
            label: 'Restaurant',
            description: 'Menus, courses, prices & table QR ordering',
            clickSelector: '[data-tour="menu-preset-restaurant"]',
          },
          {
            id: 'jewelry',
            label: 'Jewelry',
            description: 'Luxury showcases, wishlist, carat specs & rings',
            clickSelector: '[data-tour="menu-preset-jewelry"]',
          },
          {
            id: 'retail',
            label: 'Product Shop',
            description: 'Catalog grids, cart bag & WhatsApp checkout',
            clickSelector: '[data-tour="menu-preset-retail"]',
          },
          {
            id: 'custom',
            label: 'Custom',
            description: 'Services, bookings, studios & custom lineups',
            clickSelector: '[data-tour="menu-preset-custom"]',
          },
        ],
      },
      {
        id: 'menu-title',
        title: 'Enter your business name',
        actionLabel: 'Type here',
        instruction: 'Give your page a clear storefront or brand name.',
        selector: '[data-tour="menu-title"]',
        branchOverrides: {
          restaurant: {
            title: 'Enter your restaurant or café name',
            instruction:
              'Type the exact dining name guests know (e.g. "Bistro Lumina" or "Koko Kitchen"). This anchors your QR menu header.',
          },
          jewelry: {
            title: 'Enter your jewelry house or brand',
            instruction:
              'Type your atelier or store name (e.g. "Adorned by Twayo" or "Aurelia Fine Jewelry"). Luxury buyers recognize the brand first.',
          },
          retail: {
            title: 'Enter your shop or catalog name',
            instruction:
              'Type your store name (e.g. "Atelier Studio Shop" or "Nile Essentials"). This appears at the top of your shopping bag & receipts.',
          },
          custom: {
            title: 'Enter your brand or studio name',
            instruction:
              'Use the name your audience recognizes (studio, salon, agency, clinic, or event brand).',
          },
        },
      },
      {
        id: 'menu-subtitle',
        title: 'Add a short subtitle / promise',
        actionLabel: 'Optional · Type here',
        optional: true,
        instruction: 'Summarize what visitors can browse or order in one crisp line.',
        selector: '[data-tour="menu-subtitle"]',
        branchOverrides: {
          restaurant: {
            instruction: 'Example: "All-day brunch, wood-fired plates & table ordering."',
          },
          jewelry: {
            instruction: 'Example: "18K gold-vermeil pieces, bespoke rings & private fitting."',
          },
          retail: {
            instruction: 'Example: "Hand-picked essentials · Instant WhatsApp order confirmation."',
          },
          custom: {
            instruction: 'Example: "Packages, bookings & direct inquiries in one scan."',
          },
        },
      },
      {
        id: 'menu-currency',
        title: 'Select your pricing currency',
        actionLabel: 'Choose currency',
        instruction:
          'Pick the currency shown across every item, cart subtotal, and WhatsApp order message (USD, NGN, EUR, GBP, JPY, CAD, AUD).',
        selector: '[data-tour="menu-currency"]',
      },
      {
        id: 'menu-slug',
        title: 'Claim your unique /c/ handle',
        actionLabel: 'Check availability',
        instruction:
          'Pick a clean URL slug — we check live availability automatically so nobody else can steal or collide with your link.',
        selector: '[data-tour="menu-slug"]',
        branchOverrides: {
          jewelry: { tip: 'Short house names like /c/twayo or /c/aurelia look cleanest on packaging cards.' },
          restaurant: { tip: 'Match your signage, e.g. /c/bistro-lumina.' },
        },
      },
      {
        id: 'menu-display',
        title: 'Pick Cards vs Compact List',
        actionLabel: 'Layout choice',
        instruction:
          'Choose Visual Cards (great for photography) or Compact List (great for dense price sheets). Visitors can still toggle live later.',
        selector: '[data-tour="menu-display"]',
        branchOverrides: {
          jewelry: { tip: 'Visual Cards + Pop-Up shines for high-resolution jewelry photography & wishlist saves.' },
          retail: { tip: 'Visual Cards let shoppers tap + to add straight into the Order Bag.' },
          restaurant: { tip: 'Compact List works amazingly for quick bar/drinks menus; Visual Cards shine for signature dishes.' },
        },
      },
      {
        id: 'menu-branding',
        title: 'Upload logo & cover banner',
        actionLabel: 'Optional · Free edit',
        optional: true,
        instruction:
          'Drop in your logo and hero banner here — hit "Minimize" if you want to take your time uploading images, and we will nudge you back in 10s.',
        selector: '[data-tour="menu-branding"]',
      },
      {
        id: 'menu-publish',
        title: 'Save draft or publish live',
        actionLabel: 'Final step',
        instruction:
          'Press Publish to put your storefront live right now and generate its downloadable QR code — or Save Draft to add items first. Free users can publish and operate 1 Business Profile live!',
        selector: '[data-tour="menu-publish"]',
      },
    ],
  },

  vcard: {
    id: 'vcard',
    label: 'Digital vCards & Bio Hubs',
    summary: 'Tailor a tap/scan contact card for founders, creators, or sales teams.',
    snarkyResumeLines: [
      'Done editing your bio? Time to publish and drop the paper cards.',
      'Ten seconds passed — stop polishing your job title and ship it!',
      'Looking iconic. Ready to publish your vCard?',
    ],
    steps: [
      {
        id: 'vcard-open',
        title: 'Open the vCard creator modal',
        actionLabel: 'Click this',
        instruction:
          'Click "Create vCard" (or press "Open & Next") to launch the real card builder modal.',
        selector: '[data-tour="vcard-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'vcard-role-branch',
        title: 'What kind of card are you building?',
        actionLabel: 'Pick your focus',
        instruction:
          'Choose your style below so our field tips match how people actually contact you.',
        selector: '[data-tour="vcard-first-name"]',
        choices: [
          { id: 'founder', label: 'Founder / Exec', description: 'Direct email, phone, pitch & office' },
          { id: 'creator', label: 'Creator / Designer', description: 'Portfolio, Instagram, Telegram & bio' },
          { id: 'sales', label: 'Sales / Team', description: 'WhatsApp, company role & quick booking' },
        ],
      },
      {
        id: 'vcard-first',
        title: 'Input your first & last name',
        actionLabel: 'Type here',
        instruction: 'Enter your first name (required) and last name so saved phone contacts look clean.',
        selector: '[data-tour="vcard-first-name"]',
      },
      {
        id: 'vcard-title',
        title: 'Add your job title & company',
        actionLabel: 'Optional · Type here',
        optional: true,
        instruction: 'Tell people what you do and who you represent.',
        selector: '[data-tour="vcard-title"]',
        branchOverrides: {
          founder: { tip: 'Example: "Founder & CEO" at "Acme Labs".' },
          creator: { tip: 'Example: "Independent Brand Designer" or "Filmmaker".' },
          sales: { tip: 'Example: "Account Executive" — adds instant trust when saved.' },
        },
      },
      {
        id: 'vcard-email',
        title: 'Input your primary email',
        actionLabel: 'Required · Type here',
        instruction: 'Required so visitors can save a complete RFC vCard directly into iOS/Android Contacts.',
        selector: '[data-tour="vcard-email"]',
      },
      {
        id: 'vcard-phone',
        title: 'Add your phone number',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Include country code (e.g. +234 or +1) so one-tap dialing and WhatsApp work globally.',
        selector: '[data-tour="vcard-phone"]',
      },
      {
        id: 'vcard-website',
        title: 'Link your website or portfolio',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Send scanners straight to your main site, deck, or booking link.',
        selector: '[data-tour="vcard-website"]',
        branchOverrides: {
          creator: { tip: 'Link your portfolio, Behance, or Linktree replacement here.' },
          sales: { tip: 'Link your Calendly / booking page so leads schedule immediately.' },
        },
      },
      {
        id: 'vcard-bio',
        title: 'Write a punchy 1–2 line bio',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Keep it human — what problem do you solve or what should people reach out for?',
        selector: '[data-tour="vcard-bio"]',
      },
      {
        id: 'vcard-socials',
        title: 'Add WhatsApp, Instagram & Telegram',
        actionLabel: 'Action tiles',
        optional: true,
        instruction:
          'Hit "Minimize" if you want to fill all social handles peacefully — after 10s we’ll pop back to help you publish.',
        selector: '[data-tour="vcard-socials"]',
      },
      {
        id: 'vcard-publish',
        title: 'Save draft or publish your vCard',
        actionLabel: 'Final step',
        instruction: 'Press Publish to activate your live vCard URL and printable contact QR.',
        selector: '[data-tour="vcard-publish"]',
      },
    ],
  },

  shortener: {
    id: 'shortener',
    label: 'Smart Short Links',
    summary: 'Shorten URLs, pull social OG metadata, add passcode gates, and publish.',
    snarkyResumeLines: [
      'Done tweaking your OG preview? Try publishing that link.',
      'Ten seconds idle — your long URL isn’t going to shorten itself.',
      'Ready to turn that draft into a real link?',
    ],
    steps: [
      {
        id: 'shortener-open',
        title: 'Open the Short Link modal',
        actionLabel: 'Click this',
        instruction: 'Click "Create Short Link" to launch the modal creator.',
        selector: '[data-tour="shortener-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'shortener-url',
        title: 'Paste the destination URL',
        actionLabel: 'Type here',
        instruction: 'Drop in the long URL you want redirected quickly and tracked cleanly.',
        selector: '[data-tour="shortener-url"]',
      },
      {
        id: 'shortener-auto',
        title: 'Auto-Detect social preview meta',
        actionLabel: 'Shortcut',
        optional: true,
        instruction: 'Press this to automatically scrape the target page’s title, description, and preview image for WhatsApp/X cards.',
        selector: '[data-tour="shortener-autodetect"]',
      },
      {
        id: 'shortener-title',
        title: 'Name it for your dashboard',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Add a short internal memo so you recognize the campaign weeks from now.',
        selector: '[data-tour="shortener-title"]',
      },
      {
        id: 'shortener-slug',
        title: 'Claim a custom back-half slug',
        actionLabel: 'Check availability',
        optional: true,
        instruction: 'Pick a memorable slug — we verify it isn’t already taken or reserved.',
        selector: '[data-tour="shortener-slug"]',
      },
      {
        id: 'shortener-og',
        title: 'Customize social unfurl card',
        actionLabel: 'Optional · Live preview',
        optional: true,
        instruction: 'Override the exact title, description, and image shown when people share this link on WhatsApp, LinkedIn, or X.',
        selector: '[data-tour="shortener-og"]',
      },
      {
        id: 'shortener-security',
        title: 'Passcode, limits & expiry',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Protect VIP drops or internal docs with a passcode gate, click cap, or expiry date.',
        selector: '[data-tour="shortener-security"]',
      },
      {
        id: 'shortener-publish',
        title: 'Publish your short link',
        actionLabel: 'Final step',
        instruction: 'Click Publish to reserve your link and generate its companion QR code.',
        selector: '[data-tour="shortener-publish"]',
      },
    ],
  },

  wifi: {
    id: 'wifi',
    label: 'Guest Wi-Fi QR',
    summary: 'Encode venue Wi-Fi securely into a camera-scannable card.',
    snarkyResumeLines: [
      'Done typing your Wi-Fi details? Publish it before guests ask for the password again.',
      'Ten seconds passed — hit Publish and print that card!',
    ],
    steps: [
      {
        id: 'wifi-open',
        title: 'Open the Wi-Fi QR modal',
        actionLabel: 'Click this',
        instruction: 'Click "Create Wi-Fi QR" to launch the modal.',
        selector: '[data-tour="wifi-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'wifi-venue',
        title: 'Where will guests scan this?',
        actionLabel: 'Pick your venue',
        instruction: 'Select your venue type so our tips match how you’ll display the card.',
        selector: '[data-tour="wifi-ssid"]',
        choices: [
          { id: 'cafe', label: 'Café / Restaurant', description: 'Table tents & counter signs' },
          { id: 'office', label: 'Office / Studio', description: 'Lobby, boardroom & guest badges' },
          { id: 'hotel', label: 'Hotel / Airbnb', description: 'Welcome guide & bedside frames' },
        ],
      },
      {
        id: 'wifi-ssid',
        title: 'Enter the exact Wi-Fi SSID',
        actionLabel: 'Required · Case-sensitive',
        instruction: 'Type your Wi-Fi network name exactly as it appears on phones.',
        selector: '[data-tour="wifi-ssid"]',
      },
      {
        id: 'wifi-password',
        title: 'Enter network password',
        actionLabel: 'Type here',
        optional: true,
        instruction: 'Leave blank for open networks. We never echo plaintext Wi-Fi passwords in analytics logs.',
        selector: '[data-tour="wifi-password"]',
      },
      {
        id: 'wifi-auth',
        title: 'Verify encryption type',
        actionLabel: 'Select one',
        instruction: 'Most modern routers use WPA / WPA2 / WPA3. Choose Open only if there is no password.',
        selector: '[data-tour="wifi-auth"]',
      },
      {
        id: 'wifi-location',
        title: 'Label the room or area',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Helpful when managing multiple floors, lounges, or Airbnb rooms.',
        selector: '[data-tour="wifi-location"]',
        branchOverrides: {
          hotel: { tip: 'Example: "Suite 204 — Guest Network".' },
          office: { tip: 'Example: "Floor 3 — Boardroom A".' },
          cafe: { tip: 'Example: "Main Patio & Espresso Bar".' },
        },
      },
      {
        id: 'wifi-slug',
        title: 'Pick a custom card slug',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Give your digital Wi-Fi welcome page an easy-to-type slug.',
        selector: '[data-tour="wifi-slug"]',
      },
      {
        id: 'wifi-branding',
        title: 'Add venue logo or banner',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Make your guest welcome card look unmistakably on-brand.',
        selector: '[data-tour="wifi-branding"]',
      },
      {
        id: 'wifi-publish',
        title: 'Publish & print',
        actionLabel: 'Final step',
        instruction: 'Click Publish to save your Wi-Fi QR and download a clean table-tent print card.',
        selector: '[data-tour="wifi-publish"]',
      },
    ],
  },

  mailing: {
    id: 'mailing',
    label: 'Mailing Lists & Broadcasts',
    summary: 'Launch double-opt-in lists, customize signup copy, and send rich broadcasts.',
    snarkyResumeLines: [
      'Done crafting that signup copy? Click Create List already!',
      'Ten seconds of perfecting the headline is plenty — let’s launch it.',
    ],
    steps: [
      {
        id: 'mailing-create',
        title: 'Open the New List modal',
        actionLabel: 'Click this',
        instruction: 'Click here to open the real mailing list creator modal.',
        selector: '[data-tour="mailing-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'mailing-name',
        title: 'Input your list name',
        actionLabel: 'Required · Type here',
        instruction: 'Give your audience a memorable name like "VIP Customers" or "Drop Alerts".',
        selector: '[data-tour="mailing-name"]',
      },
      {
        id: 'mailing-badge',
        title: 'Customize the form badge tag',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Short pill label shown above your signup headline (e.g. "Scan to Join").',
        selector: '[data-tour="mailing-badge"]',
      },
      {
        id: 'mailing-cta',
        title: 'Customize the button label',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Action-focused text works best (e.g. "Claim 10% Off" or "Join the Club").',
        selector: '[data-tour="mailing-cta"]',
      },
      {
        id: 'mailing-headline',
        title: 'Write your public headline',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Tell scanners immediately why subscribing is worth 5 seconds.',
        selector: '[data-tour="mailing-headline"]',
      },
      {
        id: 'mailing-desc',
        title: 'Add a brief description',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Set clear expectations on email frequency and perks.',
        selector: '[data-tour="mailing-desc"]',
      },
      {
        id: 'mailing-success',
        title: 'Personalize the thank-you note',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Shown right after someone joins — great for revealing a promo code or perk.',
        selector: '[data-tour="mailing-success"]',
      },
      {
        id: 'mailing-submit',
        title: 'Create your list',
        actionLabel: 'Final step',
        instruction: 'Hit Create List to get your shareable signup URL, QR sign, and embed snippet.',
        selector: '[data-tour="mailing-submit"]',
      },
    ],
  },

  links: {
    id: 'links',
    label: 'Dynamic QR Links',
    summary: 'Create a permanent QR code you can redirect, track, and tag anytime.',
    snarkyResumeLines: [
      'Done editing your link? Try publishing — QR codes love being scanned.',
      'Ten seconds idle. Ready to generate that permanent QR?',
    ],
    steps: [
      {
        id: 'links-dest',
        title: 'Paste your destination URL',
        actionLabel: 'Required · Type here',
        instruction: 'Enter the URL scanners should open. You can swap this anytime without reprinting.',
        selector: '[data-tour="link-destination"], input[name="destinationUrl"]',
      },
      {
        id: 'links-shortcode',
        title: 'Choose your short back-half',
        actionLabel: 'Optional / editable',
        instruction: 'Customize the slug used on your short URL and check the live preview right underneath.',
        selector: '[data-tour="link-shortcode"], #shortCode',
      },
      {
        id: 'links-label',
        title: 'Add a campaign label',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Example: "Summer promo flyer" or "Front door window QR".',
        selector: '[data-tour="link-label"], #label',
      },
      {
        id: 'links-utm',
        title: 'Attach UTM tracking tags',
        actionLabel: 'Optional',
        optional: true,
        instruction: 'Click this dialog button to tag source, medium, and campaign cleanly.',
        selector: '[data-tour="link-utm"]',
      },
      {
        id: 'links-publish',
        title: 'Save draft or publish live',
        actionLabel: 'Final step',
        instruction: 'Press Publish to generate your permanent short link and downloadable QR code.',
        selector: '[data-tour="link-publish"]',
      },
    ],
  },

  domains: {
    id: 'domains',
    label: 'Custom Branded Domains',
    summary: 'Serve short links and QR codes from your own branded domain.',
    snarkyResumeLines: ['Done typing your domain? Let’s verify DNS and go live.'],
    steps: [
      {
        id: 'domains-input',
        title: 'Enter your domain or subdomain',
        actionLabel: 'Type here',
        instruction: 'Use something crisp like qr.yourbrand.com or go.yourbrand.com.',
        selector: '[data-tour="domain-input"], input[name="domain"]',
      },
      {
        id: 'domains-publish',
        title: 'Save draft or add & verify',
        actionLabel: 'Final step',
        instruction: 'Submit here to receive your CNAME/TXT records and verify ownership.',
        selector: 'main form button[type="submit"], main button',
      },
    ],
  },

  analyst: {
    id: 'analyst',
    label: 'AI Campaign Analyst',
    summary: 'Ask plain-English questions against your real scan rollups.',
    snarkyResumeLines: ['Done thinking? Ask the analyst a real question!'],
    steps: [
      {
        id: 'analyst-prompt',
        title: 'Ask about your scan trends',
        actionLabel: 'Type here',
        instruction: 'Try: "Which QR had the biggest weekend spike?" or "Compare iOS vs Android scans."',
        selector: 'main textarea, main input[type="text"]',
      },
      {
        id: 'analyst-run',
        title: 'Run the analysis',
        actionLabel: 'Click this',
        instruction: 'We inspect your real rollup stats without training public models on your private data.',
        selector: 'main button[type="submit"], main form button',
      },
    ],
  },

  namelaunch: {
    id: 'namelaunch',
    label: 'Domains & Business Email',
    summary: 'Search open domain names and connect branded email routing.',
    snarkyResumeLines: ['Done brainstorming names? Hit Search before someone else grabs it!'],
    steps: [
      {
        id: 'name-search',
        title: 'Search a brand or domain name',
        actionLabel: 'Type here',
        instruction: 'Check real-time availability across .com, .co, .ng, .io, and more.',
        selector: 'main input[type="text"], main input[type="search"]',
      },
      {
        id: 'name-submit',
        title: 'Compare open options',
        actionLabel: 'Click this',
        instruction: 'Press Search to review live availability and pricing.',
        selector: 'main form button[type="submit"], main button',
      },
    ],
  },

  pages: {
    id: 'pages',
    label: 'Pages & Storefronts',
    summary: 'Pick from 50 templates and 18 publish-time Looks.',
    snarkyResumeLines: ['Done browsing? Click New page and ship something awesome!'],
    steps: [
      {
        id: 'pages-new',
        title: 'Click "New page"',
        actionLabel: 'Click this',
        instruction: 'Explore all 50 templates and launch straight into the visual builder.',
        selector: '[data-tour="new-page-btn"], a[href="/pages/new"]',
      },
      {
        id: 'pages-help',
        title: 'Replay guides anytime',
        actionLabel: 'Tip',
        instruction: 'Tap "How it works" here whenever you want a quick tour.',
        selector: '[data-tour="how-it-works-btn"]',
      },
    ],
  },

  analytics: {
    id: 'analytics',
    label: 'Analytics Hub',
    summary: 'Slice scan history, export CSV, and open Your Wrapped.',
    snarkyResumeLines: ['Done inspecting stats? Open Your Wrapped and share the highlight reel!'],
    steps: [
      {
        id: 'analytics-range',
        title: 'Choose your date window',
        actionLabel: 'Select here',
        instruction: 'Toggle between 7, 30, 90 days, or a full year.',
        selector: '#analytics-range, select',
      },
      {
        id: 'analytics-wrapped',
        title: 'Open "Your Wrapped"',
        actionLabel: 'Click this',
        instruction: 'Generate an interactive multi-slide story card from your real scan data.',
        selector: 'a[href="/wrapped/me"]',
      },
    ],
  },

  settings: {
    id: 'settings',
    label: 'Settings & Developers',
    summary: 'Team roles, API keys, signed webhooks, MCP tools & 8 in-app AI agents.',
    snarkyResumeLines: ['Done configuring? Everything autosaves cleanly.'],
    steps: [
      {
        id: 'settings-docs',
        title: 'Open live API docs',
        actionLabel: 'Click this',
        instruction: 'Full OpenAPI 3.1.0 reference, webhook signatures, and remote MCP tools.',
        selector: 'a[href="/docs"]',
      },
      {
        id: 'settings-nav',
        title: 'Switch sections smoothly',
        actionLabel: 'Click any tab',
        instruction: 'Jump between Profile, Team Roles (RBAC), Billing, API Keys, Webhooks, and AI Agents without losing scroll position.',
        selector: 'aside, nav',
      },
    ],
  },

  'link-detail': {
    id: 'link-detail',
    label: 'QR Link Details',
    summary: 'Inspect destination, routing rules, aliases, QR scannability, analytics & exports in one clean view.',
    snarkyResumeLines: [
      'Done polishing this QR? Remember: printed codes update instantly on save!',
      'Ten seconds idle — try checking your routing rules or exporting the CSV.',
    ],
    steps: [
      {
        id: 'ld-shorturl',
        title: 'Your permanent short URL',
        actionLabel: 'Important first',
        instruction:
          'This URL is encoded into the printed QR code. Swapping the destination below never changes the printed code.',
        selector: '[data-tour="ld-shorturl"]',
      },
      {
        id: 'ld-edit',
        title: 'Edit destination or pause anytime',
        actionLabel: 'Press Edit / Pause',
        instruction:
          'Change where scanners land, rename the title, or pause/resume redirects with optimistic version safety.',
        selector: '[data-tour="ld-edit"]',
      },
      {
        id: 'ld-tools',
        title: 'Launch advanced tools',
        actionLabel: 'All in one place',
        instruction:
          'Jump straight to Visual Studio, Scan CSV export, or deep Analytics without cluttering the main Links list.',
        selector: '[data-tour="ld-tools"]',
      },
      {
        id: 'ld-rules',
        title: 'Conditional routing rules',
        actionLabel: 'Smart routing',
        instruction:
          'Review active schedule, device OS, and geo-country redirects prioritized top to bottom before falling back to the default URL.',
        selector: '[data-tour="ld-rules"]',
      },
      {
        id: 'ld-qr',
        title: 'Scannability & live QR card',
        actionLabel: 'Print-ready',
        instruction:
          'Download HD PNG or vector SVG directly, and check contrast safety before printing signs, packaging, or flyers.',
        selector: '[data-tour="ld-qr"]',
      },
      {
        id: 'ld-analytics',
        title: 'Inline analytics & Global Scan Map',
        actionLabel: 'Live locations',
        instruction:
          'Every scan location plots directly on this interactive world map alongside daily volume, device split, referrers, and recent scan logs — no modal needed.',
        selector: '[data-tour="ld-analytics"]',
      },
    ],
  },
};

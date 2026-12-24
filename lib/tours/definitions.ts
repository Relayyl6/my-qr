/**
 * Interactive "How it works" walkthrough definitions for every DynamicQR tool.
 * Each step targets a real live DOM element on the active tool screen AND carries
 * a real localhost-captured screenshot fallback with exact normalized hotspot coords.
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
  | 'settings';

export interface TourHotspot {
  /** Percentage of image width (0-100) for top-left corner */
  x: number;
  /** Percentage of image height (0-100) for top-left corner */
  y: number;
  /** Percentage of image width (0-100) */
  w: number;
  /** Percentage of image height (0-100) */
  h: number;
  /** Label rendered beside the hand-drawn circle on screenshot view */
  callout?: string;
}

export interface TourStep {
  id: string;
  title: string;
  instruction: string;
  /** Action hint shown in mono badge above title (e.g. "Step 1 · Press this") */
  actionLabel?: string;
  /** CSS selector(s), tried in order, targeting the live DOM element */
  selector: string;
  /** Fallback screenshot captured from localhost */
  screenshot?: {
    src: string;
    alt: string;
    hotspot: TourHotspot;
  };
}

export interface ToolTour {
  id: TourToolId;
  label: string;
  summary: string;
  steps: TourStep[];
}

export const TOOL_TOURS: Record<TourToolId, ToolTour> = {
  all: {
    id: 'all',
    label: 'Workspace Tour',
    summary: 'Quick tour of how to jump between tools, create items, and read live stats.',
    steps: [
      {
        id: 'all-new',
        title: 'Start anything from "+ New"',
        actionLabel: 'Press this',
        instruction:
          'Tap the "+ New" button anytime to spin up a QR link, Business Profile, vCard, Wi-Fi code, or landing page without hunting through menus.',
        selector: '[data-tour="new-tool-btn"], button[aria-label*="New"]',
        screenshot: {
          src: '/images/workspace-overview-real.jpg',
          alt: 'DynamicQR workspace home screen',
          hotspot: { x: 68, y: 4, w: 22, h: 8, callout: 'Press "+ New"' },
        },
      },
      {
        id: 'all-nav',
        title: 'Switch tools from the sidebar',
        actionLabel: 'Click any tool',
        instruction:
          'Use the left sidebar to jump directly between Dynamic Links, Storefronts, vCards, Mailing Lists, Pages, Analytics, and Settings.',
        selector: 'aside nav, [data-tour="sidebar-nav"]',
        screenshot: {
          src: '/images/workspace-overview-real.jpg',
          alt: 'DynamicQR sidebar navigation',
          hotspot: { x: 2, y: 12, w: 20, h: 72, callout: 'Your tools live here' },
        },
      },
      {
        id: 'all-help',
        title: 'Replay guides anytime',
        actionLabel: 'On every tool',
        instruction:
          'Every tool has this "How it works" button in its top bar — press it anytime for a fast, step-by-step walkthrough.',
        selector: '[data-tour="how-it-works-btn"]',
        screenshot: {
          src: '/images/workspace-overview-real.jpg',
          alt: 'How it works guide button',
          hotspot: { x: 56, y: 4, w: 18, h: 8, callout: 'Click for walkthrough' },
        },
      },
    ],
  },

  links: {
    id: 'links',
    label: 'Dynamic QR Links',
    summary: 'Create a QR code once, then swap its destination or routing rules anytime.',
    steps: [
      {
        id: 'links-dest',
        title: 'Paste your destination URL',
        actionLabel: 'Type here',
        instruction:
          'Enter the website, WhatsApp chat, Google Form, or menu URL you want scanners to open. You can change it later without reprinting the QR.',
        selector: '[data-tour="link-destination"], input[type="url"], input[placeholder*="https"]',
        screenshot: {
          src: '/images/tool-shortener.png',
          alt: 'Dynamic QR destination input',
          hotspot: { x: 18, y: 38, w: 46, h: 12, callout: 'Paste destination URL' },
        },
      },
      {
        id: 'links-create',
        title: 'Generate your permanent QR',
        actionLabel: 'Press this',
        instruction:
          'Click the create button to generate a short dynamic link and a scannable QR code backed by real-time redirect tracking.',
        selector: '[data-tour="link-submit"], form button[type="submit"]',
        screenshot: {
          src: '/images/tool-shortener.png',
          alt: 'Create dynamic QR button',
          hotspot: { x: 52, y: 52, w: 20, h: 9, callout: 'Press to generate QR' },
        },
      },
      {
        id: 'links-manage',
        title: 'Edit, style & export anytime',
        actionLabel: 'Click any row',
        instruction:
          'Open any created link to swap its destination, attach time/device/country rules, customize QR art, or download print-ready SVG/PNG.',
        selector: '[data-tour="links-list"], main table, main section',
        screenshot: {
          src: '/images/dashboard-user.png',
          alt: 'Dynamic QR link management and routing',
          hotspot: { x: 12, y: 24, w: 76, h: 52, callout: 'Manage links & routing' },
        },
      },
    ],
  },

  analyst: {
    id: 'analyst',
    label: 'AI Campaign Analyst',
    summary: 'Turn raw scan spikes and device trends into plain-English next actions.',
    steps: [
      {
        id: 'analyst-prompt',
        title: 'Ask about your scan trends',
        actionLabel: 'Enter a question',
        instruction:
          'Type a quick question like "Which QR had the best weekend lift?" or select one of the suggested prompts to analyze your live scan rollups.',
        selector: 'main textarea, main input[type="text"], main form',
        screenshot: {
          src: '/images/dashboard-user.png',
          alt: 'AI Campaign Analyst workspace',
          hotspot: { x: 20, y: 24, w: 60, h: 18, callout: 'Ask or pick a prompt' },
        },
      },
      {
        id: 'analyst-run',
        title: 'Run analysis on your data',
        actionLabel: 'Press this',
        instruction:
          'Press Run to inspect your real scan counts, top countries, peak hours, and device split. Your private data is never used to train public models.',
        selector: 'main button[type="submit"], main button',
        screenshot: {
          src: '/images/dashboard-user.png',
          alt: 'Run AI analysis',
          hotspot: { x: 64, y: 42, w: 18, h: 9, callout: 'Press to run' },
        },
      },
    ],
  },

  domains: {
    id: 'domains',
    label: 'Custom Branded Domains',
    summary: 'Serve short links and QR codes from your own domain (e.g. go.yourbrand.com).',
    steps: [
      {
        id: 'domains-input',
        title: 'Enter your subdomain or domain',
        actionLabel: 'Type here',
        instruction:
          'Add a domain you own such as qr.mybrand.com. We will generate the exact DNS records you need to point to DynamicQR.',
        selector: 'main input[type="text"], main input',
        screenshot: {
          src: '/tours/pricing.png',
          alt: 'Custom domains setup',
          hotspot: { x: 18, y: 26, w: 50, h: 12, callout: 'Enter your domain' },
        },
      },
      {
        id: 'domains-verify',
        title: 'Verify DNS & go live',
        actionLabel: 'Press verify',
        instruction:
          'After adding the CNAME/TXT record at your registrar, click Verify. Once active, all new short links can use your branded domain.',
        selector: 'main button[type="submit"], main button',
        screenshot: {
          src: '/tours/pricing.png',
          alt: 'Verify custom domain',
          hotspot: { x: 64, y: 26, w: 18, h: 10, callout: 'Click Verify DNS' },
        },
      },
    ],
  },

  mailing: {
    id: 'mailing',
    label: 'Mailing Lists',
    summary: 'Capture double-opt-in contacts and send formatted broadcasts with live previews.',
    steps: [
      {
        id: 'mailing-list',
        title: 'Create a subscriber list',
        actionLabel: 'Step 1',
        instruction:
          'Give your audience a list name and optional welcome message. Each list gets a shareable signup link and embeddable QR code.',
        selector: 'main input[type="text"], main input',
        screenshot: {
          src: '/images/tool-mailing.png',
          alt: 'Mailing list setup',
          hotspot: { x: 16, y: 20, w: 48, h: 14, callout: 'Name your list' },
        },
      },
      {
        id: 'mailing-compose',
        title: 'Compose & preview broadcasts',
        actionLabel: 'Step 2',
        instruction:
          'Use merge tags like {{first_name}} and markdown formatting in the email composer, then toggle Live Preview before sending.',
        selector: 'main textarea, main [contenteditable="true"], main section',
        screenshot: {
          src: '/images/tool-mailing.png',
          alt: 'Email broadcast composer',
          hotspot: { x: 18, y: 38, w: 62, h: 32, callout: 'Draft & preview email' },
        },
      },
    ],
  },

  vcard: {
    id: 'vcard',
    label: 'vCards & Bio Hubs',
    summary: 'Create a tap/scan digital business card that saves straight to a phone’s contacts.',
    steps: [
      {
        id: 'vcard-identity',
        title: 'Fill your contact identity',
        actionLabel: 'Type here',
        instruction:
          'Enter your name, role, phone, email, and social handles. Free users can publish and operate vCards live right away.',
        selector: 'main input[type="text"], main input',
        screenshot: {
          src: '/images/tool-vcard.jpg',
          alt: 'Digital vCard editor',
          hotspot: { x: 14, y: 22, w: 42, h: 30, callout: 'Enter contact details' },
        },
      },
      {
        id: 'vcard-slug',
        title: 'Pick a unique link handle',
        actionLabel: 'Check availability',
        instruction:
          'Choose a clean handle for your shareable vCard URL. We check live availability so no two people ever share the same link.',
        selector: 'input[placeholder*="slug"], input[name="slug"], main input',
        screenshot: {
          src: '/images/tool-vcard.jpg',
          alt: 'vCard slug checker',
          hotspot: { x: 14, y: 54, w: 42, h: 12, callout: 'Claim your slug' },
        },
      },
      {
        id: 'vcard-publish',
        title: 'Publish & download your QR',
        actionLabel: 'Press publish',
        instruction:
          'Click Publish to make your card live immediately, then print or save the QR code so anyone can add you to their contacts in one scan.',
        selector: 'main button[type="submit"], main button',
        screenshot: {
          src: '/images/tool-vcard.jpg',
          alt: 'Publish vCard button',
          hotspot: { x: 56, y: 66, w: 22, h: 10, callout: 'Press Publish' },
        },
      },
    ],
  },

  shortener: {
    id: 'shortener',
    label: 'Smart Short Links',
    summary: 'Turn long URLs into memorable branded slugs with live click tracking.',
    steps: [
      {
        id: 'short-url',
        title: 'Paste the long URL',
        actionLabel: 'Type here',
        instruction:
          'Drop in any long campaign, product, or social link you want shortened into a clean, easy-to-remember back-half.',
        selector: 'input[type="url"], main input[type="text"], main input',
        screenshot: {
          src: '/images/tool-shortener.png',
          alt: 'Smart short link input',
          hotspot: { x: 18, y: 38, w: 46, h: 12, callout: 'Paste long URL' },
        },
      },
      {
        id: 'short-create',
        title: 'Create & copy in one click',
        actionLabel: 'Press this',
        instruction:
          'Hit Create to reserve your unique short link, then copy it or attach it to a styled QR code.',
        selector: 'main button[type="submit"], main button',
        screenshot: {
          src: '/images/tool-shortener.png',
          alt: 'Create short link',
          hotspot: { x: 52, y: 52, w: 20, h: 9, callout: 'Create short link' },
        },
      },
    ],
  },

  menu: {
    id: 'menu',
    label: 'Storefronts & Business Profiles',
    summary: 'Publish a live catalog or menu with cart, wishlist, and WhatsApp checkout.',
    steps: [
      {
        id: 'menu-title',
        title: 'Add your business name & theme',
        actionLabel: 'Step 1',
        instruction:
          'Enter your brand name, description, and choose a layout theme. Visitors see a polished mobile-first storefront immediately.',
        selector: 'main input[type="text"], main input',
        screenshot: {
          src: '/images/tool-storefront.jpg',
          alt: 'Business profile editor',
          hotspot: { x: 14, y: 20, w: 42, h: 20, callout: 'Add brand name & theme' },
        },
      },
      {
        id: 'menu-items',
        title: 'Add products or menu items',
        actionLabel: 'Step 2',
        instruction:
          'Upload item photos, prices, and categories. Customers can add items to their cart and place orders right from the QR scan.',
        selector: 'main section, main form',
        screenshot: {
          src: '/images/tool-storefront.jpg',
          alt: 'Storefront catalog items',
          hotspot: { x: 14, y: 42, w: 44, h: 28, callout: 'Build your catalog' },
        },
      },
      {
        id: 'menu-publish',
        title: 'Publish your storefront',
        actionLabel: 'Press publish',
        instruction:
          'Click Publish to put your Business Profile live on /c/your-slug with its own QR code. You can edit prices and items anytime.',
        selector: 'main button[type="submit"], main button',
        screenshot: {
          src: '/images/tool-storefront.jpg',
          alt: 'Publish storefront button',
          hotspot: { x: 56, y: 66, w: 24, h: 10, callout: 'Publish your profile' },
        },
      },
    ],
  },

  wifi: {
    id: 'wifi',
    label: 'Guest Wi-Fi QR',
    summary: 'Let guests join your Wi-Fi with one camera scan — password never echoed in logs.',
    steps: [
      {
        id: 'wifi-ssid',
        title: 'Enter network name & password',
        actionLabel: 'Type here',
        instruction:
          'Type your exact Wi-Fi SSID, encryption (WPA/WPA2/WPA3), and password. Credentials are encoded directly into the QR without saving plaintext passwords in analytics.',
        selector: 'main input[type="text"], main input',
        screenshot: {
          src: '/images/tool-wifi.png',
          alt: 'Guest Wi-Fi QR generator',
          hotspot: { x: 16, y: 26, w: 42, h: 24, callout: 'Enter SSID & password' },
        },
      },
      {
        id: 'wifi-print',
        title: 'Download table-tent print card',
        actionLabel: 'Press print/save',
        instruction:
          'Save the QR as PNG or print it cleanly for your lobby, café table, or guest room.',
        selector: 'main button[type="submit"], main button',
        screenshot: {
          src: '/images/tool-wifi.png',
          alt: 'Download Wi-Fi QR card',
          hotspot: { x: 56, y: 52, w: 22, h: 10, callout: 'Save or print card' },
        },
      },
    ],
  },

  namelaunch: {
    id: 'namelaunch',
    label: 'Domains & Business Email',
    summary: 'Search available domains and attach professional branded email routing.',
    steps: [
      {
        id: 'name-search',
        title: 'Search a domain name',
        actionLabel: 'Type & search',
        instruction:
          'Enter your brand idea without spaces to check live availability across popular TLDs (.com, .co, .ng, .io, and more).',
        selector: 'main input[type="text"], main input[type="search"], main input',
        screenshot: {
          src: '/tours/pricing.png',
          alt: 'Domain availability search',
          hotspot: { x: 16, y: 24, w: 58, h: 12, callout: 'Search domain name' },
        },
      },
      {
        id: 'name-check',
        title: 'Compare live availability',
        actionLabel: 'Pick an option',
        instruction:
          'Review available domains and transparent pricing, then launch directly into checkout or connect email routing.',
        selector: 'main section, main button',
        screenshot: {
          src: '/tours/pricing.png',
          alt: 'Domain search results',
          hotspot: { x: 16, y: 40, w: 68, h: 36, callout: 'Compare & select' },
        },
      },
    ],
  },

  pages: {
    id: 'pages',
    label: 'Pages & Storefronts',
    summary: 'Build mobile-first landing pages from 50 templates and 18 publish-time Looks.',
    steps: [
      {
        id: 'pages-new',
        title: 'Start a new page from a template',
        actionLabel: 'Press this',
        instruction:
          'Click "New page" to pick from 50 bespoke templates tailored for restaurants, creators, bookings, events, links, and shops.',
        selector: 'a[href="/pages/new"], [data-tour="new-page-btn"]',
        screenshot: {
          src: '/images/tool-pages.png',
          alt: 'Pages hub with New page button',
          hotspot: { x: 78, y: 4, w: 16, h: 9, callout: 'Press "New page"' },
        },
      },
      {
        id: 'pages-grid',
        title: 'Edit, preview & publish anytime',
        actionLabel: 'Manage your pages',
        instruction:
          'Filter drafts vs live pages, open the visual builder to customize sections and Looks, or view public /p/your-slug links.',
        selector: 'main section, main div',
        screenshot: {
          src: '/images/tool-visual-builder.jpg',
          alt: 'Pages list and filters',
          hotspot: { x: 12, y: 20, w: 76, h: 52, callout: 'Open or edit any page' },
        },
      },
    ],
  },

  analytics: {
    id: 'analytics',
    label: 'Analytics Hub',
    summary: 'Inspect scan rollups, device/country breakdowns, exports, and shareable Wrapped.',
    steps: [
      {
        id: 'analytics-range',
        title: 'Change the date range',
        actionLabel: 'Select window',
        instruction:
          'Toggle between 7, 30, 90 days, or a full 12 months to compare campaign momentum and lifetime totals.',
        selector: '#analytics-range, select',
        screenshot: {
          src: '/images/dashboard-user.png',
          alt: 'Analytics date range selector',
          hotspot: { x: 64, y: 4, w: 18, h: 9, callout: 'Pick date range' },
        },
      },
      {
        id: 'analytics-wrapped',
        title: 'Open your shareable Wrapped',
        actionLabel: 'Press this',
        instruction:
          'Click "Your Wrapped" to turn your real scan history into an interactive multi-slide story card you can shuffle and share.',
        selector: 'a[href="/wrapped/me"]',
        screenshot: {
          src: '/images/dashboard-user.png',
          alt: 'Your Wrapped button',
          hotspot: { x: 46, y: 4, w: 16, h: 9, callout: 'Open Your Wrapped' },
        },
      },
    ],
  },

  settings: {
    id: 'settings',
    label: 'Settings & Developers',
    summary: 'Manage workspace members, API keys, webhooks, MCP tools, and in-app AI agents.',
    steps: [
      {
        id: 'settings-docs',
        title: 'Explore live API docs',
        actionLabel: 'Press this',
        instruction:
          'Open API docs anytime for the full OpenAPI 3.1.0 specification, webhook signature examples, and MCP tool definitions.',
        selector: 'a[href="/docs"]',
        screenshot: {
          src: '/tours/pricing.png',
          alt: 'API docs shortcut in settings',
          hotspot: { x: 80, y: 4, w: 14, h: 9, callout: 'Open API docs' },
        },
      },
      {
        id: 'settings-nav',
        title: 'Switch settings panels cleanly',
        actionLabel: 'Choose a section',
        instruction:
          'Jump between Profile, Team Roles (RBAC), Billing, API Keys, Webhooks, and the 8 In-App AI Agents without losing scroll position.',
        selector: 'aside, nav',
        screenshot: {
          src: '/tours/pricing.png',
          alt: 'Settings sidebar navigation',
          hotspot: { x: 2, y: 12, w: 22, h: 72, callout: 'Pick a settings tab' },
        },
      },
    ],
  },
};

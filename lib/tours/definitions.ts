/**
 * Live full-screen interactive walkthrough definitions for every DynamicQR tool.
 * Every step points directly to a REAL live DOM element (button, modal input, or
 * Publish bar). Clicking trigger buttons opens the real modal and glides the
 * rounded-lg spotlight directly onto the form fields inside it — zero static screenshots.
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

export interface TourStep {
  id: string;
  title: string;
  instruction: string;
  /** Short mono hint above title, e.g. "Click this" or "Type here" */
  actionLabel?: string;
  /** Real CSS selector(s), tried in order, targeting the live DOM element */
  selector: string;
  /** If true, clicking the highlighted real element automatically advances to the next step */
  advanceOnClick?: boolean;
  /** If true, pressing "Open & Next" clicks the highlighted trigger button so its modal opens */
  autoClickOnNext?: boolean;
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
    summary: 'Quick tour of how to jump between tools and create anything fast.',
    steps: [
      {
        id: 'all-new',
        title: 'Start anything from "+ New"',
        actionLabel: 'Click this',
        instruction:
          'Press this button anytime to create a QR link, Business Profile, vCard, Wi-Fi code, or landing page without digging through menus.',
        selector: '[data-tour="new-tool-btn"]',
      },
      {
        id: 'all-help',
        title: 'Replay walkthroughs on any tool',
        actionLabel: 'Always here',
        instruction:
          'Every tool keeps this "How it works" button in its top bar so you can highlight exact controls and step through any modal whenever you need.',
        selector: '[data-tour="how-it-works-btn"]',
      },
    ],
  },

  links: {
    id: 'links',
    label: 'Dynamic QR Links',
    summary: 'Create a QR code once, then update its destination or routing rules anytime.',
    steps: [
      {
        id: 'links-dest',
        title: 'Paste your destination URL',
        actionLabel: 'Type here',
        instruction:
          'Enter the website, WhatsApp link, menu, or form scanners should open. You can change it later without reprinting the QR.',
        selector: '[data-tour="link-destination"], input[name="destinationUrl"]',
      },
      {
        id: 'links-publish',
        title: 'Save draft or publish your QR',
        actionLabel: 'Press this',
        instruction:
          'Save as a draft anytime, or click Publish to generate your permanent short link and downloadable QR code immediately.',
        selector: '[data-tour="link-publish"]',
      },
    ],
  },

  analyst: {
    id: 'analyst',
    label: 'AI Campaign Analyst',
    summary: 'Turn raw scan trends into clear next steps.',
    steps: [
      {
        id: 'analyst-prompt',
        title: 'Ask a question about your scans',
        actionLabel: 'Type here',
        instruction:
          'Enter a question like "Which QR performed best this week?" or pick a suggested prompt to analyze your real rollups.',
        selector: 'main textarea, main input[type="text"]',
      },
      {
        id: 'analyst-run',
        title: 'Run the analysis',
        actionLabel: 'Click this',
        instruction:
          'Press this to inspect live scan counts, top countries, peak hours, and device splits. Private data is never used to train public models.',
        selector: 'main button[type="submit"], main form button',
      },
    ],
  },

  domains: {
    id: 'domains',
    label: 'Custom Branded Domains',
    summary: 'Serve short links and QR codes from your own domain.',
    steps: [
      {
        id: 'domains-input',
        title: 'Enter your custom domain',
        actionLabel: 'Type here',
        instruction:
          'Add a domain or subdomain you own, like qr.yourbrand.com. We will generate the exact DNS records to point to DynamicQR.',
        selector: '[data-tour="domain-input"], input[name="domain"]',
      },
      {
        id: 'domains-publish',
        title: 'Add & verify DNS',
        actionLabel: 'Press this',
        instruction:
          'Submit your domain here to inspect its CNAME/TXT records and verify ownership.',
        selector: 'main form button[type="submit"], main button',
      },
    ],
  },

  mailing: {
    id: 'mailing',
    label: 'Mailing Lists',
    summary: 'Create double-opt-in subscriber lists and send live broadcasts.',
    steps: [
      {
        id: 'mailing-create',
        title: 'Open the New List modal',
        actionLabel: 'Click this',
        instruction:
          'Click here to open the list creator. We will guide you through naming and launching your signup form.',
        selector: '[data-tour="mailing-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'mailing-name',
        title: 'Input your list name',
        actionLabel: 'Type here',
        instruction:
          'Give your audience a clear name (for example "VIP Customers" or "Weekend Brunch Club"). You can customize the badge and headline right below.',
        selector: '[data-tour="mailing-name"]',
      },
      {
        id: 'mailing-submit',
        title: 'Create your list',
        actionLabel: 'Press this',
        instruction:
          'Click Create List to launch your double-opt-in signup form and start capturing subscribers via QR.',
        selector: '[data-tour="mailing-submit"]',
      },
    ],
  },

  vcard: {
    id: 'vcard',
    label: 'vCards & Bio Hubs',
    summary: 'Create a scannable digital business card right from the modal.',
    steps: [
      {
        id: 'vcard-open',
        title: 'Click "Create vCard"',
        actionLabel: 'Click this',
        instruction:
          'Tap this button to open the live vCard creator modal — then we will point out every key field inside it.',
        selector: '[data-tour="vcard-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'vcard-name',
        title: 'Input your name & role',
        actionLabel: 'Type here',
        instruction:
          'Start with your first name, then optionally fill in your last name, job title, and company.',
        selector: '[data-tour="vcard-first-name"]',
      },
      {
        id: 'vcard-email',
        title: 'Input your contact email',
        actionLabel: 'Type here',
        instruction:
          'Enter the email visitors will save to their contacts when they scan your vCard QR.',
        selector: '[data-tour="vcard-email"]',
      },
      {
        id: 'vcard-publish',
        title: 'Save draft or publish live',
        actionLabel: 'Press this',
        instruction:
          'Hit Publish to put your vCard live immediately and unlock your downloadable contact QR code.',
        selector: '[data-tour="vcard-publish"]',
      },
    ],
  },

  shortener: {
    id: 'shortener',
    label: 'Smart Short Links',
    summary: 'Shorten long URLs and claim clean unique slugs.',
    steps: [
      {
        id: 'shortener-open',
        title: 'Click "Create Short Link"',
        actionLabel: 'Click this',
        instruction:
          'Press this button to open the short-link modal so we can walk you through pasting your URL and claiming a slug.',
        selector: '[data-tour="shortener-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'shortener-url',
        title: 'Paste your destination URL',
        actionLabel: 'Type here',
        instruction:
          'Drop in the long link you want shortened. You can also click "Auto-Detect Meta" right above this box to pull the title and preview image.',
        selector: '[data-tour="shortener-url"]',
      },
      {
        id: 'shortener-title',
        title: 'Add a title & custom slug',
        actionLabel: 'Optional',
        instruction:
          'Give your link a memo title and claim a custom back-half slug so it is easy to share.',
        selector: '[data-tour="shortener-title"]',
      },
      {
        id: 'shortener-publish',
        title: 'Publish your short link',
        actionLabel: 'Press this',
        instruction:
          'Click Publish to activate your short link and generate its companion QR code.',
        selector: '[data-tour="shortener-publish"]',
      },
    ],
  },

  menu: {
    id: 'menu',
    label: 'Storefronts & Business Profiles',
    summary: 'Open the modal, pick a preset, add your brand name, and publish.',
    steps: [
      {
        id: 'menu-open',
        title: 'Click "New Business Profile"',
        actionLabel: 'Click this',
        instruction:
          'Start by clicking here to open the live Business Profile modal. We will walk you through every field inside it.',
        selector: '[data-tour="menu-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'menu-preset',
        title: 'Pick your business type',
        actionLabel: 'Select one',
        instruction:
          'Choose Restaurant, Jewelry, Product Shop, or Custom — this configures your storefront labels and layout automatically.',
        selector: '[data-tour="menu-preset"]',
      },
      {
        id: 'menu-title',
        title: 'Input your business name',
        actionLabel: 'Type here',
        instruction:
          'Enter the brand or storefront name customers will see at the top of your public /c/your-slug page.',
        selector: '[data-tour="menu-title"]',
      },
      {
        id: 'menu-publish',
        title: 'Publish your storefront',
        actionLabel: 'Press this',
        instruction:
          'Save as a draft to finish later, or press Publish to launch your Business Profile and QR code live right now.',
        selector: '[data-tour="menu-publish"]',
      },
    ],
  },

  wifi: {
    id: 'wifi',
    label: 'Guest Wi-Fi QR',
    summary: 'Create a camera-scannable Wi-Fi QR card inside the modal.',
    steps: [
      {
        id: 'wifi-open',
        title: 'Click "Create Wi-Fi QR"',
        actionLabel: 'Click this',
        instruction:
          'Click here to open the Wi-Fi QR modal so we can guide you through entering your network name and password.',
        selector: '[data-tour="wifi-create-btn"]',
        advanceOnClick: true,
        autoClickOnNext: true,
      },
      {
        id: 'wifi-ssid',
        title: 'Input your Wi-Fi SSID',
        actionLabel: 'Type here',
        instruction:
          'Type your exact Wi-Fi network name (case-sensitive) so guest phones connect automatically.',
        selector: '[data-tour="wifi-ssid"]',
      },
      {
        id: 'wifi-password',
        title: 'Input password & encryption',
        actionLabel: 'Type here',
        instruction:
          'Enter your network password (or leave blank for open networks). We encode it securely without logging plaintext passwords.',
        selector: '[data-tour="wifi-password"]',
      },
      {
        id: 'wifi-publish',
        title: 'Publish & print your card',
        actionLabel: 'Press this',
        instruction:
          'Click Publish to save your Wi-Fi QR and download a clean table-tent card for your space.',
        selector: '[data-tour="wifi-publish"]',
      },
    ],
  },

  namelaunch: {
    id: 'namelaunch',
    label: 'Domains & Business Email',
    summary: 'Search available domains and configure branded email routing.',
    steps: [
      {
        id: 'name-search',
        title: 'Search a domain idea',
        actionLabel: 'Type here',
        instruction:
          'Enter your brand name to check live domain availability across .com, .co, .ng, .io, and more.',
        selector: 'main input[type="text"], main input[type="search"]',
      },
      {
        id: 'name-submit',
        title: 'Run availability check',
        actionLabel: 'Click this',
        instruction:
          'Press Search to compare open domains and pricing, then proceed directly to checkout when ready.',
        selector: 'main form button[type="submit"], main button',
      },
    ],
  },

  pages: {
    id: 'pages',
    label: 'Pages & Storefronts',
    summary: 'Build mobile-first pages from 50 templates and 18 publish-time Looks.',
    steps: [
      {
        id: 'pages-new',
        title: 'Click "New page"',
        actionLabel: 'Click this',
        instruction:
          'Press "New page" to browse all 50 templates and launch the visual builder in seconds.',
        selector: '[data-tour="new-page-btn"], a[href="/pages/new"]',
      },
      {
        id: 'pages-help',
        title: 'Replay this guide anytime',
        actionLabel: 'Tip',
        instruction:
          'Click "How it works" here whenever you want a quick reminder of where to start.',
        selector: '[data-tour="how-it-works-btn"]',
      },
    ],
  },

  analytics: {
    id: 'analytics',
    label: 'Analytics Hub',
    summary: 'Filter scan rollups and jump straight into your shareable Wrapped.',
    steps: [
      {
        id: 'analytics-range',
        title: 'Choose your date range',
        actionLabel: 'Select here',
        instruction:
          'Switch between 7, 30, 90 days, or 12 months to compare scan velocity and lifetime totals.',
        selector: '#analytics-range, select',
      },
      {
        id: 'analytics-wrapped',
        title: 'Open "Your Wrapped"',
        actionLabel: 'Click this',
        instruction:
          'Tap this to generate an interactive story summary of your real scan milestones that you can shuffle and share.',
        selector: 'a[href="/wrapped/me"]',
      },
    ],
  },

  settings: {
    id: 'settings',
    label: 'Settings & Developers',
    summary: 'Configure team roles, API keys, webhooks, MCP tools, and in-app agents.',
    steps: [
      {
        id: 'settings-docs',
        title: 'Open API docs anytime',
        actionLabel: 'Click this',
        instruction:
          'Jump straight to the full OpenAPI 3.1.0 reference, webhook signature docs, and remote MCP tools.',
        selector: 'a[href="/docs"]',
      },
      {
        id: 'settings-nav',
        title: 'Pick a settings section',
        actionLabel: 'Click any tab',
        instruction:
          'Switch between Profile, Team Roles (RBAC), Billing, API Keys, Webhooks, and the 8 In-App AI Agents cleanly.',
        selector: 'aside, nav',
      },
    ],
  },
};

export type CatalogMode = 'restaurant' | 'jewelry' | 'retail' | 'custom';
export type CatalogThemePreset = 'ink_ivory' | 'obsidian_gold' | 'rose_atelier' | 'emerald_bistro';
export type CatalogFilterMode = 'dietary' | 'tags' | 'none';

export interface CatalogItemSpec {
  id: string;
  title: string;
  description: string;
  price: string;
  imageUrl?: string;
  galleryUrls?: string[];
  badge?: string;
  metaText?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  tags?: string[];
  isSoldOut?: boolean;
  isVegetarian?: boolean;
  isGlutenFree?: boolean;
  isSpicy?: boolean;
}

export interface CatalogSectionSpec {
  name: string;
  items: CatalogItemSpec[];
}

export interface FeaturedShowcaseSpec {
  enabled: boolean;
  imageUrl: string;
  galleryUrls?: string[];
  badge?: string;
  title: string;
  subtitle?: string;
  description?: string;
  price?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

export interface ThemePalette {
  id: CatalogThemePreset;
  label: string;
  headerBg: string;
  headerText: string;
  pageBg: string;
  pageText: string;
  accent: string;
  cardTheme: 'light' | 'dark';
  pillActiveBg: string;
  pillActiveText: string;
  surfaceBg: string;
  surfaceBorder: string;
}

export const CATALOG_THEMES: Record<CatalogThemePreset, ThemePalette> = {
  ink_ivory: {
    id: 'ink_ivory',
    label: 'Classic Ink & Ivory',
    headerBg: '#11140F',
    headerText: '#FFFFFF',
    pageBg: '#F7F7F5',
    pageText: '#11140F',
    accent: '#2F6B4F',
    cardTheme: 'light',
    pillActiveBg: '#11140F',
    pillActiveText: '#FFFFFF',
    surfaceBg: '#FFFFFF',
    surfaceBorder: 'rgba(17, 20, 15, 0.1)',
  },
  obsidian_gold: {
    id: 'obsidian_gold',
    label: 'Luxury Obsidian & Gold',
    headerBg: '#09090B',
    headerText: '#FAF5EB',
    pageBg: '#111114',
    pageText: '#F5F2EA',
    accent: '#D4AF37',
    cardTheme: 'dark',
    pillActiveBg: '#D4AF37',
    pillActiveText: '#09090B',
    surfaceBg: 'rgba(255, 255, 255, 0.04)',
    surfaceBorder: 'rgba(255, 255, 255, 0.1)',
  },
  rose_atelier: {
    id: 'rose_atelier',
    label: 'Rose Atelier & Pearl',
    headerBg: '#2C1B22',
    headerText: '#FFF8F6',
    pageBg: '#FBF7F5',
    pageText: '#23161B',
    accent: '#B76E79',
    cardTheme: 'light',
    pillActiveBg: '#2C1B22',
    pillActiveText: '#FFF8F6',
    surfaceBg: '#FFFFFF',
    surfaceBorder: 'rgba(44, 27, 34, 0.12)',
  },
  emerald_bistro: {
    id: 'emerald_bistro',
    label: 'Emerald & Warm Linen',
    headerBg: '#102A21',
    headerText: '#F8FAF8',
    pageBg: '#F6F5F0',
    pageText: '#11140F',
    accent: '#059669',
    cardTheme: 'light',
    pillActiveBg: '#102A21',
    pillActiveText: '#FFFFFF',
    surfaceBg: '#FFFFFF',
    surfaceBorder: 'rgba(16, 42, 33, 0.12)',
  },
};

export interface CatalogModePresetConfig {
  id: CatalogMode;
  label: string;
  shortLabel: string;
  defaultSubtitle: string;
  defaultSearchPlaceholder: string;
  defaultFilterMode: CatalogFilterMode;
  defaultTheme: CatalogThemePreset;
  defaultDisplayMode: 'cards' | 'list';
  defaultFooterLabel: string;
  defaultTags: string[];
  itemNoun: string;
  categoryNoun: string;
}

export const CATALOG_MODE_PRESETS: Record<CatalogMode, CatalogModePresetConfig> = {
  restaurant: {
    id: 'restaurant',
    label: 'Restaurant / Dining Menu',
    shortLabel: 'Restaurant',
    defaultSubtitle: 'Digital Dining Menu',
    defaultSearchPlaceholder: 'Search dishes, drinks, ingredients...',
    defaultFilterMode: 'dietary',
    defaultTheme: 'ink_ivory',
    defaultDisplayMode: 'cards',
    defaultFooterLabel: 'Contactless Dining',
    defaultTags: ['Chef Special', 'Gluten-Free', 'Spicy', 'Vegan'],
    itemNoun: 'Dish',
    categoryNoun: 'Menu Section',
  },
  jewelry: {
    id: 'jewelry',
    label: 'Jewelry & Luxury Atelier',
    shortLabel: 'Jewelry',
    defaultSubtitle: 'Fine Jewelry & Bespoke Collection',
    defaultSearchPlaceholder: 'Search rings, necklaces, 18K gold, sets...',
    defaultFilterMode: 'tags',
    defaultTheme: 'obsidian_gold',
    defaultDisplayMode: 'cards',
    defaultFooterLabel: 'Fine Jewelry Showcase',
    defaultTags: ['18K Gold', 'Sterling Silver', 'Bridal', 'Ready to Ship', 'Custom Order'],
    itemNoun: 'Piece',
    categoryNoun: 'Collection',
  },
  retail: {
    id: 'retail',
    label: 'Retail Store & Product Lookbook',
    shortLabel: 'Product Catalog',
    defaultSubtitle: 'Curated Product Catalog',
    defaultSearchPlaceholder: 'Search products, collections, SKUs...',
    defaultFilterMode: 'tags',
    defaultTheme: 'ink_ivory',
    defaultDisplayMode: 'cards',
    defaultFooterLabel: 'Interactive Lookbook',
    defaultTags: ['New Arrival', 'Bestseller', 'Limited Edition', 'In Stock'],
    itemNoun: 'Product',
    categoryNoun: 'Collection',
  },
  custom: {
    id: 'custom',
    label: 'Custom Showcase / Portfolio',
    shortLabel: 'Custom',
    defaultSubtitle: 'Featured Catalog & Offerings',
    defaultSearchPlaceholder: 'Search items, categories...',
    defaultFilterMode: 'tags',
    defaultTheme: 'ink_ivory',
    defaultDisplayMode: 'cards',
    defaultFooterLabel: 'Digital Showcase',
    defaultTags: ['Featured', 'Popular'],
    itemNoun: 'Item',
    categoryNoun: 'Section',
  },
};

export function buildSampleFeaturedShowcase(mode: CatalogMode, title: string): FeaturedShowcaseSpec | undefined {
  if (mode === 'jewelry') {
    return {
      enabled: true,
      imageUrl: '',
      galleryUrls: [],
      badge: 'Signature Collection',
      title: `${title || 'Aurelia'} Flagship Lookbook`,
      subtitle: 'Handcrafted 18K Gold & Natural Gemstone Pieces',
      description:
        'Explore our signature bridal sets, solid Cuban chains, and made-to-order signet rings. Tap any piece below for close-up angles, specifications, and direct WhatsApp ordering.',
      price: '',
      ctaLabel: 'Inquire on WhatsApp',
      ctaUrl: '',
    };
  }
  if (mode === 'retail') {
    return {
      enabled: true,
      imageUrl: '',
      galleryUrls: [],
      badge: 'New Season Drop',
      title: `${title || 'Studio'} Featured Lineup`,
      subtitle: 'Handpicked essentials & signature releases',
      description: 'Browse all available items by collection below or tap any item for sizing, photos, and instant order links.',
      price: '',
      ctaLabel: 'Shop Featured',
      ctaUrl: '',
    };
  }
  return undefined;
}

export function buildSampleSectionsForMode(mode: CatalogMode): CatalogSectionSpec[] {
  if (mode === 'jewelry') {
    return [
      {
        name: 'Necklaces & Chains',
        items: [
          {
            id: 'j-1',
            title: '18K Vermeil Herringbone Chain',
            description: 'Fluid 4mm Italian-weave necklace crafted for effortless layering and everyday tarnish-free shine.',
            price: '145',
            metaText: '18K Gold Vermeil · 16" / 18"',
            badge: 'Bestseller',
            tags: ['18K Gold', 'Ready to Ship'],
            ctaLabel: 'Order / Inquire',
            isSoldOut: false,
          },
          {
            id: 'j-2',
            title: 'Solitaire Freshwater Pearl Pendant',
            description: 'Baroque hand-selected natural pearl suspended from a fine cable box chain with lobster clasp.',
            price: '110',
            metaText: '925 Sterling Silver · 18"',
            badge: 'NEW',
            tags: ['Sterling Silver', 'Bridal'],
            ctaLabel: 'Order / Inquire',
            isSoldOut: false,
          },
        ],
      },
      {
        name: 'Rings & Bands',
        items: [
          {
            id: 'j-3',
            title: 'Oval Moissanite Pavé Solitaire Ring',
            description: '2.0ct VVS1 crushed-ice oval center stone set on a micro-pavé hidden-halo cathedral band.',
            price: '320',
            metaText: '18K Gold / Platinum Finish · Sizes 5–9',
            badge: '4.9',
            tags: ['18K Gold', 'Bridal', 'Custom Order'],
            ctaLabel: 'Book Sizing / Order',
            isSoldOut: false,
          },
          {
            id: 'j-4',
            title: 'Sculpted Domed Signet Ring',
            description: 'Bold heirloom silhouette with mirror polish, available plain or custom initial-engraved.',
            price: '95',
            metaText: '18K PVD Waterproof Gold',
            tags: ['18K Gold', 'Ready to Ship'],
            ctaLabel: 'Order / Inquire',
            isSoldOut: false,
          },
        ],
      },
      {
        name: 'Bracelets & Earrings',
        items: [
          {
            id: 'j-5',
            title: 'Diamond-Cut Tennis Bracelet',
            description: 'Sparkling 3mm prong-set stones with double-safety box clasp for seamless wrist movement.',
            price: '165',
            metaText: 'Sterling Silver · 6.5" / 7"',
            badge: 'Limited',
            tags: ['Sterling Silver', 'Bridal', 'Ready to Ship'],
            ctaLabel: 'Order / Inquire',
            isSoldOut: false,
          },
        ],
      },
    ];
  }

  if (mode === 'retail') {
    return [
      {
        name: 'New Arrivals',
        items: [
          {
            id: 'r-1',
            title: 'Signature Minimal Tote Bag',
            description: 'Full-grain pebbled leather everyday carryall with magnetic closure and detachable zip pouch.',
            price: '125',
            metaText: '38cm × 28cm · 3 Colors',
            badge: 'New Arrival',
            tags: ['New Arrival', 'In Stock'],
            ctaLabel: 'Buy / Order',
            isSoldOut: false,
          },
          {
            id: 'r-2',
            title: 'Artisan Linen Overshirt',
            description: 'Breathable Belgian flax overshirt cut for a relaxed structured drape.',
            price: '78',
            metaText: 'Sizes S – XL',
            tags: ['Bestseller', 'In Stock'],
            ctaLabel: 'Buy / Order',
            isSoldOut: false,
          },
        ],
      },
      {
        name: 'Bestsellers',
        items: [
          {
            id: 'r-3',
            title: 'Hand-Poured Amber & Oud Candle',
            description: 'Small-batch soy-coconut wax blend with 55-hour clean burn time in reusable matte vessel.',
            price: '36',
            metaText: '280g · Cedar, Oud, Vanilla',
            badge: '4.9',
            tags: ['Bestseller', 'Limited Edition'],
            ctaLabel: 'Buy / Order',
            isSoldOut: false,
          },
        ],
      },
    ];
  }

  if (mode === 'custom') {
    return [
      {
        name: 'Featured Lineup',
        items: [
          {
            id: 'c-1',
            title: 'Signature Package / Offering',
            description: 'Describe what makes this piece or service unique, materials used, or what is included.',
            price: '99',
            metaText: 'Ships worldwide · Ready in 48h',
            badge: 'Featured',
            tags: ['Featured', 'Popular'],
            ctaLabel: 'Inquire Now',
            isSoldOut: false,
          },
        ],
      },
    ];
  }

  return [
    {
      name: 'Starters & Appetizers',
      items: [
        {
          id: '1',
          title: 'Crispy Truffle Fries',
          description: 'Parmesan, herbs, black truffle aioli',
          price: '12',
          isSoldOut: false,
          isVegetarian: true,
        },
        {
          id: '2',
          title: 'Artisan Bruschetta',
          description: 'Heirloom tomatoes, fresh basil, balsamic reduction',
          price: '14',
          isSoldOut: false,
          isVegetarian: true,
        },
      ],
    },
    {
      name: 'Main Courses',
      items: [
        {
          id: '3',
          title: 'Wood-Fired Ribeye',
          description: 'Grass-fed beef, rosemary roasted baby potatoes, red wine demi',
          price: '34',
          isSoldOut: false,
          isSpicy: false,
        },
        {
          id: '4',
          title: 'Pan-Seared Salmon',
          description: 'Wild Alaskan salmon, asparagus risotto, lemon-dill emulsion',
          price: '28',
          isSoldOut: false,
          isGlutenFree: true,
        },
      ],
    },
    {
      name: 'Craft Cocktails & Drinks',
      items: [
        {
          id: '5',
          title: 'Smoked Old Fashioned',
          description: 'Bourbon, angostura bitters, orange zest, cherry smoke',
          price: '16',
          isSoldOut: false,
        },
      ],
    },
  ];
}

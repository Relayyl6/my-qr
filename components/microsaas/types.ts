import type { CatalogMode } from '@/lib/catalog/presets';
import type { ShowcaseItem } from '@/components/ShowcaseCardGrid';

export type MicroSaasTab = 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi';

export interface MicroSaasHubProps {
  userTier: string;
  isAdmin?: boolean;
  hideHeader?: boolean;
  externalActiveTab?: MicroSaasTab;
  onTabChange?: (tab: MicroSaasTab) => void;
}

export interface MicroItem {
  id: string;
  type: string;
  slug: string;
  title: string;
  spec: any;
  scansCount: number;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ShareModalTarget {
  url: string;
  title: string;
  subtitle?: string;
  kindLabel: string;
  shortCode: string;
  isDraft?: boolean;
}

export type OpenShareFn = (
  pathOrUrl: string,
  item: { title?: string | null; slug: string; active?: boolean },
  kindLabel: string,
  subtitle?: string
) => void;

export interface VCardFormFields {
  firstName: string;
  lastName: string;
  title: string;
  company: string;
  phone: string;
  email: string;
  website: string;
  bio: string;
  whatsapp: string;
  telegram: string;
  address: string;
  instagram: string;
  linkedin: string;
  twitter: string;
  github: string;
  youtube: string;
  customLinks: Array<{ id: string; title: string; url: string }>;
  showcaseEnabled: boolean;
  showcaseTitle: string;
  showcaseItems: ShowcaseItem[];
  theme: string;
  avatarUrl: string;
  logoUrl: string;
  bannerUrl: string;
}

export interface VCardCreateFormState extends VCardFormFields {
  slug: string;
}

export interface ShortenerFormFields {
  title: string;
  destinationUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  iosUrl: string;
  androidUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  password: string;
  maxClicks: string;
  expiresAt: string;
}

export interface ShortenerCreateFormState extends ShortenerFormFields {
  slug: string;
}

export interface MenuCreateFormState {
  title: string;
  catalogMode: CatalogMode;
  subtitle: string;
  currency: string;
  displayMode: 'cards' | 'list';
  slug: string;
  whatsappNumber: string;
  bannerUrl: string;
  logoUrl: string;
  starterItems: Array<{ id: string; category: string; title: string; price: string }>;
}

export interface StarterDraftState {
  category: string;
  title: string;
  price: string;
}

export interface WifiCreateFormState {
  ssid: string;
  password: string;
  authType: string;
  location: string;
  welcomeMessage: string;
  slug: string;
  bannerUrl: string;
  logoUrl: string;
  sovereignMode: boolean;
  accessCode: string;
  expiresAt: string;
  maxConnections: string;
}

export interface WifiEditFormState {
  ssid: string;
  password: string;
  authType: string;
  isHidden: boolean;
  location: string;
  welcomeMessage: string;
  bannerUrl: string;
  logoUrl: string;
  sovereignMode: boolean;
  revoked: boolean;
  accessCode: string;
  expiresAt: string;
  maxConnections: string;
}

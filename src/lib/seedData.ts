import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import type { Banner, Category, PaymentSettings, Product, SiteSettings } from '../types';
import { db } from './firebase';

export const ASSET_IMAGES = {
  bannerLiving: '/src/assets/images/banner_atelier_living_1798744002902.jpg',
  bannerScent: '/src/assets/images/banner_signature_scent_1798744003106.jpg',
  watch: '/src/assets/images/product_chrono_watch_1798744004222.jpg',
  lamp: '/src/assets/images/product_travertine_lamp_1798744002713.jpg',
  speaker: '/src/assets/images/product_walnut_speaker_1798744003982.jpg',
  tote: '/src/assets/images/product_leather_tote_1798744003484.jpg',
} as const;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'The ShopPlaza',
  logoUrl: '',
  faviconUrl: '',
  primaryColor: '#16A34A',
  secondaryColor: '#15803D',
  currencySymbol: '৳',
  announcementText: 'Complimentary courier delivery across Dhaka on orders above ৳12,000',
  tagline: 'Architectural homeware, fine leather, horology, and acoustic objects made to endure.',
  showFeaturedSection: true,
  showLatestSection: true,
  showPopularSection: true,
  showOffersSection: true,
  shippingFeeStandard: 150,
  freeShippingThreshold: 12000,
  contactEmail: 'concierge@theshopplaza.example',
  contactPhone: '+880 1700-000000',
  contactAddress: 'House 18, Road 71, Gulshan 2, Dhaka 1212',
  socialInstagram: '',
  socialFacebook: '',
  socialYoutube: '',
  footerNote: 'Curated directly by The ShopPlaza. All orders include tracked nationwide dispatch.',
  updatedAt: null,
};

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  codEnabled: true,
  codInstructions: 'Pay in cash upon delivery at your doorstep across Bangladesh.',
  bkashEnabled: true,
  bkashNumber: '',
  bkashAccountType: 'Personal',
  bkashMode: 'manual_reference',
  bkashInstructions:
    'Send Money / Payment to our bKash number below, then enter your Transaction ID and upload the payment screenshot if available.',
  nagadEnabled: true,
  nagadNumber: '',
  nagadAccountType: 'Personal',
  nagadMode: 'manual_reference',
  nagadInstructions:
    'Send Money / Payment to our Nagad number below, then enter your Transaction ID and upload the payment screenshot if available.',
  rocketEnabled: true,
  rocketNumber: '',
  rocketAccountType: 'Personal',
  rocketMode: 'manual_reference',
  rocketInstructions:
    'Send Money / Payment to our Rocket number below, then enter your Transaction ID and upload the payment screenshot if available.',
  updatedAt: null,
};

export const INITIAL_CATEGORIES: Omit<Category, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'cat-horology',
    name: 'Horology',
    slug: 'horology',
    description: 'Minimalist dress watches engineered in brushed steel and calfskin.',
    imageUrl: ASSET_IMAGES.watch,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'cat-lighting',
    name: 'Lighting',
    slug: 'lighting',
    description: 'Sculptural natural stone lamps and warm pleated linen shades.',
    imageUrl: ASSET_IMAGES.lamp,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'cat-audio',
    name: 'Acoustics',
    slug: 'acoustics',
    description: 'Reference wireless speakers finished in anodized aluminum and walnut.',
    imageUrl: ASSET_IMAGES.speaker,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'cat-leather',
    name: 'Leather Goods',
    slug: 'leather-goods',
    description: 'Structured full-grain travel totes and everyday carry silhouettes.',
    imageUrl: ASSET_IMAGES.tote,
    isActive: true,
    sortOrder: 4,
  },
];

export const INITIAL_PRODUCTS: Omit<Product, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'prod-kestrel-watch',
    name: 'Kestrel 38 Slate Dress Watch',
    slug: 'kestrel-38-slate-dress-watch',
    sku: 'MW-HR-001',
    description:
      'Brushed 316L stainless steel case framing a sunray slate dial with sapphire crystal glass, date aperture, and hand-stitched matte black calfskin strap. Water-resistant to 5 ATM with a precision Japanese automatic movement.',
    categoryId: 'cat-horology',
    categoryName: 'Horology',
    regularPrice: 24500,
    discountPrice: 21500,
    stock: 14,
    soldCount: 42,
    images: [ASSET_IMAGES.watch],
    isFeatured: true,
    isPopular: true,
    isActive: true,
  },
  {
    id: 'prod-siena-lamp',
    name: 'Siena Fluted Travertine Lamp',
    slug: 'siena-fluted-travertine-lamp',
    sku: 'MW-LT-002',
    description:
      'Turned from a solid cylinder of honed Roman travertine and paired with a tailored off-white pleated linen shade. Emits a soft, architectural warm glow via an integrated linen-braided cord and rotary brass dimmer.',
    categoryId: 'cat-lighting',
    categoryName: 'Lighting',
    regularPrice: 18200,
    discountPrice: 15900,
    stock: 9,
    soldCount: 31,
    images: [ASSET_IMAGES.lamp],
    isFeatured: true,
    isPopular: true,
    isActive: true,
  },
  {
    id: 'prod-monolith-speaker',
    name: 'Atelier Reference Speaker M1',
    slug: 'atelier-reference-speaker-m1',
    sku: 'MW-AC-003',
    description:
      'Compact wireless reference monitor machined from bead-blasted aluminum with acoustic charcoal wool weave and oiled American walnut side panels. Delivers room-filling balanced acoustics with 18-hour battery life.',
    categoryId: 'cat-audio',
    categoryName: 'Acoustics',
    regularPrice: 32000,
    discountPrice: 0,
    stock: 7,
    soldCount: 28,
    images: [ASSET_IMAGES.speaker],
    isFeatured: true,
    isPopular: false,
    isActive: true,
  },
  {
    id: 'prod-varenne-weekender',
    name: 'Varenne Espresso Leather Weekender',
    slug: 'varenne-espresso-leather-weekender',
    sku: 'MW-LG-004',
    description:
      'Cut from full-grain vegetable-tanned pebble leather in deep espresso with solid brushed brass hardware, rolled bridle handles, and suede-lined interior organizer pockets sized for overhead cabins.',
    categoryId: 'cat-leather',
    categoryName: 'Leather Goods',
    regularPrice: 28500,
    discountPrice: 24900,
    stock: 6,
    soldCount: 19,
    images: [ASSET_IMAGES.tote],
    isFeatured: false,
    isPopular: true,
    isActive: true,
  },
  {
    id: 'prod-cedar-edp',
    name: 'No. 04 Smoked Cedar Eau de Parfum',
    slug: 'no-04-smoked-cedar-eau-de-parfum',
    sku: 'MW-FR-005',
    description:
      'A dry woody extrait housed in heavy smoked amber apothecary glass. Top notes of black cardamom and bergamot settle into Atlas cedarwood, vetiver root, and warm mineral amber. 100 ml.',
    categoryId: 'cat-lighting',
    categoryName: 'Lighting',
    regularPrice: 9800,
    discountPrice: 8400,
    stock: 22,
    soldCount: 54,
    images: [ASSET_IMAGES.bannerScent],
    isFeatured: false,
    isPopular: true,
    isActive: true,
  },
  {
    id: 'prod-living-study',
    name: 'Solstice Oak & Travertine Set',
    slug: 'solstice-oak-travertine-set',
    sku: 'MW-HM-006',
    description:
      'Curated architectural pairing comprising our low-profile smoked oak lounge silhouette and hand-finished travertine plinth table, produced in small numbered runs for quiet modern interiors.',
    categoryId: 'cat-lighting',
    categoryName: 'Lighting',
    regularPrice: 84000,
    discountPrice: 76000,
    stock: 3,
    soldCount: 8,
    images: [ASSET_IMAGES.bannerLiving],
    isFeatured: true,
    isPopular: false,
    isActive: true,
  },
];

export const INITIAL_BANNERS: Omit<Banner, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'banner-autumn-living',
    title: 'Quiet Architecture for Daily Living',
    subtitle: 'Smoked oak, honed travertine, and tailored linen forms crafted in small seasonal editions.',
    imageUrl: ASSET_IMAGES.bannerLiving,
    ctaLabel: 'Explore Collection',
    destinationUrl: '/products',
    theme: 'dark',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'banner-smoked-cedar',
    title: 'No. 04 Smoked Cedar Extrait',
    subtitle: 'Warm mineral amber, black cardamom, and dry Atlas cedarwood bottled in smoked apothecary glass.',
    imageUrl: ASSET_IMAGES.bannerScent,
    ctaLabel: 'View Fragrance',
    destinationUrl: '/products',
    theme: 'dark',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'banner-leather-archive',
    title: 'Seasonal Privileges — Up to 15% Off',
    subtitle: 'Selected horology, full-grain leather travel goods, and travertine lighting available with complimentary Dhaka delivery.',
    imageUrl: '',
    ctaLabel: 'Shop Special Offers',
    destinationUrl: '/offers',
    theme: 'editorial',
    sortOrder: 3,
    isActive: true,
  },
];

export async function seedInitialDatabase(): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.set(doc(db, 'settings', 'site'), {
    ...DEFAULT_SITE_SETTINGS,
    updatedAt: now,
  });

  batch.set(doc(db, 'settings', 'payments'), {
    ...DEFAULT_PAYMENT_SETTINGS,
    updatedAt: now,
  });

  for (const cat of INITIAL_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      imageUrl: cat.imageUrl,
      isActive: cat.isActive,
      sortOrder: cat.sortOrder,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const prod of INITIAL_PRODUCTS) {
    batch.set(doc(db, 'products', prod.id), {
      name: prod.name,
      slug: prod.slug,
      sku: prod.sku,
      description: prod.description,
      categoryId: prod.categoryId,
      categoryName: prod.categoryName,
      regularPrice: prod.regularPrice,
      discountPrice: prod.discountPrice,
      stock: prod.stock,
      soldCount: prod.soldCount,
      images: prod.images,
      isFeatured: prod.isFeatured,
      isPopular: prod.isPopular,
      isActive: prod.isActive,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const banner of INITIAL_BANNERS) {
    batch.set(doc(db, 'banners', banner.id), {
      title: banner.title,
      subtitle: banner.subtitle,
      imageUrl: banner.imageUrl,
      ctaLabel: banner.ctaLabel,
      destinationUrl: banner.destinationUrl,
      theme: banner.theme,
      sortOrder: banner.sortOrder,
      isActive: banner.isActive,
      createdAt: now,
      updatedAt: now,
    });
  }

  await batch.commit();
}

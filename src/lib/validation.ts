import { z } from 'zod';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const SLUG_PATTERN = /^[a-z0-9-]+$/;
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function isSafeImageUrl(url: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (trimmed.length > 1000) return false;
  if (trimmed.includes('..')) return false;
  if (trimmed.startsWith('/src/assets/images/')) return true;
  if (trimmed.startsWith('/assets/')) return true;
  if (/^\/[a-zA-Z0-9_\-./]+$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

const ORDER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const RECENT_ORDERS_STORAGE_KEY = 'shopplaza_recent_orders_v1';

export function generateOrderNumber(): string {
  let code = '';
  try {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i += 1) {
      code += ORDER_ID_ALPHABET[bytes[i] % ORDER_ID_ALPHABET.length];
    }
  } catch {
    for (let i = 0; i < 8; i += 1) {
      code += ORDER_ID_ALPHABET[Math.floor(Math.random() * ORDER_ID_ALPHABET.length)];
    }
  }
  return `SP-${code}`;
}

export function normalizeOrderNumber(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40);
}

export function saveRecentOrderRef(entry: {
  orderNumber: string;
  total: number;
  paymentMethod: 'COD' | 'bkash' | 'nagad' | 'rocket';
  createdAtMs: number;
}): void {
  try {
    const existing = getRecentOrderRefs().filter((e) => e.orderNumber !== entry.orderNumber);
    const next = [entry, ...existing].slice(0, 12);
    localStorage.setItem(RECENT_ORDERS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getRecentOrderRefs(): Array<{
  orderNumber: string;
  total: number;
  paymentMethod: 'COD' | 'bkash' | 'nagad' | 'rocket';
  createdAtMs: number;
}> {
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x) =>
        typeof x?.orderNumber === 'string' &&
        typeof x?.total === 'number' &&
        ['COD', 'bkash', 'nagad', 'rocket'].includes(x?.paymentMethod) &&
        typeof x?.createdAtMs === 'number'
    );
  } catch {
    return [];
  }
}

export function formatCurrency(amount: number, symbol = '৳'): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return `${symbol}${safe.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function effectivePrice(regularPrice: number, discountPrice: number): number {
  return discountPrice > 0 && discountPrice < regularPrice ? discountPrice : regularPrice;
}

export function discountPercent(regularPrice: number, discountPrice: number): number {
  if (discountPrice <= 0 || discountPrice >= regularPrice || regularPrice <= 0) return 0;
  return Math.round(((regularPrice - discountPrice) / regularPrice) * 100);
}

export function formatTimestamp(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  try {
    return ts.toDate().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Just now';
  }
}

export function formatTimeShort(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Now';
  try {
    return ts.toDate().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Now';
  }
}

export function isValidPaymentNumber(num: string): boolean {
  const cleaned = num.replace(/[\s\-()]/g, '');
  if (!cleaned) return true;
  // Supports Bangladesh mobile numbers (013-019, optional +880) and Rocket 12-digit numbers
  return /^(?:\+?88)?01[3-9]\d{8,9}$/.test(cleaned);
}

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter your full name').max(120),
  phone: z
    .string()
    .trim()
    .min(6, 'Enter a valid phone number')
    .max(32)
    .regex(/^[0-9+\-\s()]+$/, 'Use digits, spaces, +, or -'),
  address: z.string().trim().min(5, 'Enter complete delivery address').max(400),
  district: z.string().trim().min(2, 'Select a district').max(80),
  deliveryNotes: z.string().trim().max(500),
  paymentMethod: z.enum(['COD', 'bkash', 'nagad', 'rocket']),
  paymentReference: z.string().trim().max(120),
  paymentScreenshotUrl: z
    .string()
    .trim()
    .max(1000)
    .refine(isSafeImageUrl, 'Invalid payment screenshot URL'),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(1, 'Product name is required').max(140),
    slug: z.string().trim().min(1).max(140).regex(SLUG_PATTERN, 'Use lowercase letters, numbers, and hyphens'),
    sku: z.string().trim().max(64),
    description: z.string().trim().max(3000),
    categoryId: z.string().trim().min(1, 'Select a category').max(128).regex(ID_PATTERN),
    categoryName: z.string().trim().min(1).max(80),
    regularPrice: z.number().min(0).max(10000000),
    discountPrice: z.number().min(0).max(10000000),
    stock: z.number().int().min(0).max(100000),
    images: z
      .array(z.string().trim().refine(isSafeImageUrl, 'Use HTTPS URL or local asset path'))
      .max(8, 'Up to 8 images allowed'),
    isFeatured: z.boolean(),
    isPopular: z.boolean(),
    isActive: z.boolean(),
  })
  .refine((d) => d.discountPrice <= d.regularPrice, {
    message: 'Discount price cannot exceed regular price',
    path: ['discountPrice'],
  });

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(80),
  slug: z.string().trim().min(1).max(80).regex(SLUG_PATTERN),
  description: z.string().trim().max(400),
  imageUrl: z.string().trim().refine(isSafeImageUrl, 'Use a valid HTTPS image URL'),
  sortOrder: z.number().int().min(0).max(1000),
  isActive: z.boolean(),
});

export const bannerSchema = z.object({
  title: z.string().trim().min(1, 'Banner title is required').max(120),
  subtitle: z.string().trim().max(280),
  imageUrl: z.string().trim().refine(isSafeImageUrl, 'Use a valid HTTPS image URL'),
  ctaLabel: z.string().trim().max(48),
  destinationUrl: z.string().trim().refine(isSafeImageUrl, 'Use a valid destination path or HTTPS URL'),
  theme: z.enum(['dark', 'light', 'editorial']),
  sortOrder: z.number().int().min(0).max(100),
  isActive: z.boolean(),
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(120),
  phone: z.string().trim().max(32),
  address: z.string().trim().max(400),
  district: z.string().trim().max(80),
});

export const chatbotFaqSchema = z.object({
  question: z.string().trim().min(1, 'প্রশ্ন লিখুন (Question is required)').max(300),
  answer: z.string().trim().min(1, 'উত্তর লিখুন (Answer is required)').max(2000),
  keywords: z
    .array(z.string().trim().min(1).max(80))
    .max(20, 'Maximum 20 keywords allowed'),
  sortOrder: z.number().int().min(0).max(1000),
  isActive: z.boolean(),
});

export const EMAIL_DOC_ID_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export function normalizeAdminEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export const adminEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Enter a valid email address')
    .max(200)
    .refine((v) => !v.includes('..') && EMAIL_DOC_ID_PATTERN.test(v), 'Enter a valid email address'),
  label: z.string().trim().max(80, 'Label is too long'),
});

export function mapFirestoreError(error: unknown, fallback = 'Operation failed. Please try again.'): string {
  const code = (error as { code?: string })?.code ?? '';
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (code === 'permission-denied' || message.includes('Missing or insufficient permissions')) {
    return 'Permission denied by Firestore rules. Ensure you are signed in with an authorized admin account and all required fields are valid.';
  }
  if (code === 'storage/unauthorized' || code === 'storage/bucket-not-found' || code === 'storage/unknown' || message.includes('storage/')) {
    return 'Firebase Storage is not enabled or blocked yet. Paste an HTTPS image URL or choose a studio gallery image instead.';
  }
  if (code === 'unavailable' || message.includes('offline')) {
    return 'Network or Firebase is temporarily unavailable. Check your connection and try again.';
  }
  if (code === 'resource-exhausted' || message.toLowerCase().includes('quota')) {
    return 'Firebase daily free-tier quota exceeded. It resets at midnight Pacific.';
  }
  if (code === 'invalid-argument') {
    return 'One or more fields have invalid values. Please check prices, stock, and URLs.';
  }
  return message && message.length < 180 ? message : fallback;
}

export function mapAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In or enable Email/Password.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

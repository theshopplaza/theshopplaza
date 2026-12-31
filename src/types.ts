import type { Timestamp } from 'firebase/firestore';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'COD' | 'bkash' | 'nagad' | 'rocket';
export type PaymentStatus = 'pending' | 'verification_required' | 'paid' | 'refunded';
export type PaymentMode = 'disabled' | 'manual_reference' | 'merchant_pending';
export type PaymentAccountType = 'Personal' | 'Agent' | 'Merchant';

export interface AdminRole {
  uid: string;
  email: string;
  displayName: string;
  grantedAt: Timestamp | null;
  grantedBy: string;
}

export interface AdminEmailInvite {
  id: string;
  email: string;
  label: string;
  addedAt: Timestamp | null;
  addedBy: string;
  addedByEmail: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  address: string;
  district: string;
  isActive: boolean;
  role: 'customer';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  categoryId: string;
  categoryName: string;
  regularPrice: number;
  discountPrice: number;
  stock: number;
  soldCount: number;
  images: string[];
  isFeatured: boolean;
  isPopular: boolean;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  destinationUrl: string;
  theme: 'dark' | 'light' | 'editorial';
  sortOrder: number;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OrderItem {
  productId: string;
  name: string;
  sku: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  district: string;
  deliveryNotes: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  paymentScreenshotUrl?: string;
  status: OrderStatus;
  stockRestored: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OrderTracking {
  orderNumber: string;
  orderId: string;
  district: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RecentOrderRef {
  orderNumber: string;
  total: number;
  paymentMethod: PaymentMethod;
  createdAtMs: number;
}

export interface Conversation {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  lastMessage: string;
  lastSenderRole: 'customer' | 'admin';
  unreadForAdmin: number;
  unreadForCustomer: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'admin';
  text: string;
  createdAt: Timestamp | null;
}

export interface ChatbotFaq {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  isActive: boolean;
  sortOrder: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SiteSettings {
  siteName: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  secondaryColor: string;
  currencySymbol: string;
  announcementText: string;
  tagline: string;
  showFeaturedSection: boolean;
  showLatestSection: boolean;
  showPopularSection: boolean;
  showOffersSection: boolean;
  shippingFeeStandard: number;
  freeShippingThreshold: number;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  socialInstagram: string;
  socialFacebook: string;
  socialYoutube: string;
  footerNote: string;
  updatedAt: Timestamp | null;
}

export interface PaymentSettings {
  codEnabled: boolean;
  codInstructions: string;
  bkashEnabled: boolean;
  bkashNumber: string;
  bkashAccountType: PaymentAccountType;
  bkashMode: PaymentMode;
  bkashInstructions: string;
  nagadEnabled: boolean;
  nagadNumber: string;
  nagadAccountType: PaymentAccountType;
  nagadMode: PaymentMode;
  nagadInstructions: string;
  rocketEnabled: boolean;
  rocketNumber: string;
  rocketAccountType: PaymentAccountType;
  rocketMode: PaymentMode;
  rocketInstructions: string;
  updatedAt: Timestamp | null;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type AppView =
  | 'home'
  | 'products'
  | 'product-detail'
  | 'checkout'
  | 'chat'
  | 'profile'
  | 'admin';

export type AdminTab =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'banners'
  | 'orders'
  | 'customers'
  | 'chat'
  | 'chatbot'
  | 'settings'
  | 'payments'
  | 'admins';

export const BOOTSTRAP_ADMIN_EMAIL = 'mssabbirload@gmail.com';

export const BANGLADESH_DISTRICTS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  'Bogura',
  'Cox\'s Bazar',
  'Jashore',
  'Tangail',
  'Noakhali',
  'Faridpur',
  'Dinajpur',
  'Pabna',
  'Kushtia',
  'Narsingdi',
  'Brahmanbaria',
  'Feni',
  'Manikganj',
  'Munshiganj',
] as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

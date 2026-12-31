import type { ChatbotFaq } from '../types';

export const CHATBOT_FALLBACK_MESSAGE =
  'দুঃখিত! আপনার প্রশ্নের উত্তর আমাদের Support System-এ নেই। অনুগ্রহ করে সঠিক প্রশ্ন লিখুন।';

/**
 * Filler / stop words removed when computing strict token overlap.
 * Covers English, Bengali, and common Banglish (romanized Bengali) filler words.
 */
const STOP_WORDS = new Set([
  // English
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am',
  'do', 'does', 'did', 'done', 'can', 'could', 'will', 'would', 'shall', 'should',
  'may', 'might', 'must', 'have', 'has', 'had', 'i', 'me', 'my', 'mine', 'myself',
  'you', 'your', 'yours', 'we', 'us', 'our', 'ours', 'they', 'them', 'their',
  'it', 'its', 'this', 'that', 'these', 'those', 'to', 'of', 'in', 'on', 'at',
  'for', 'with', 'about', 'from', 'by', 'as', 'into', 'and', 'or', 'but', 'if',
  'so', 'please', 'pls', 'plz', 'kindly', 'tell', 'give', 'let', 'know', 'want',
  'wanted', 'need', 'needed', 'like', 'would', 'really', 'just', 'now', 'here',
  'there', 'what', 'how', 'when', 'where', 'which', 'who', 'why', 'any', 'some',
  'all', 'very', 'much', 'more', 'get', 'got', 'make', 'take', 'also', 'sir',
  'mam', 'maam', 'bro', 'bhai', 'vaia', 'vaiya', 'dear', 'team',
  // Bengali
  'কি', 'কী', 'হয়', 'হয়', 'হবে', 'হচ্ছে', 'হলো', 'হল', 'আছে', 'আছেন', 'নাই', 'নেই',
  'আমার', 'আপনার', 'আপনাদের', 'তোমার', 'তোমাদের', 'আমি', 'আমরা', 'তুমি', 'আপনি',
  'এই', 'ওই', 'এটা', 'ওটা', 'সেটা', 'একটা', 'একটি', 'করে', 'করতে', 'করব', 'করবো',
  'করবেন', 'করা', 'করার', 'করি', 'করছি', 'চাই', 'চাচ্ছি', 'চাইছি', 'জানতে', 'জানাতে',
  'জানি', 'বলুন', 'বলেন', 'বলবেন', 'বলো', 'দয়া', 'দয়া', 'প্লিজ', 'একটু', 'দিতে',
  'দিব', 'দিবো', 'দিন', 'নিতে', 'নিব', 'নিবো', 'নিন', 'পারি', 'পারব', 'পারবো',
  'পারবেন', 'লাগবে', 'দরকার', 'হলে', 'কিন্তু', 'এবং', 'অথবা', 'বা', 'আর', 'ও',
  'থেকে', 'জন্য', 'জন্যে', 'নিয়ে', 'নিয়ে', 'সাথে', 'দিয়ে', 'দিয়ে', 'কাছে',
  'কোন', 'কোনো', 'কিছু', 'কেন', 'কিভাবে', 'কীভাবে', 'কেমন', 'কোথায়', 'কোথায়',
  'ভাই', 'ভাইয়া', 'ভাইয়া', 'আপু', 'স্যার', 'ম্যাম', 'যাবে', 'যায়', 'যায়', 'হয়তো',
  'টা', 'টি', 'খানা', 'গুলো', 'গুলা', 'তো', 'না', 'নয়', 'নয়', 'যদি', 'তাহলে',
  // Banglish (romanized Bengali)
  'ami', 'amra', 'apni', 'apnar', 'apnader', 'amar', 'tumi', 'tomar', 'tomader',
  'eta', 'ota', 'seta', 'ekta', 'ekti', 'ki', 'kono', 'kon', 'keno', 'kivabe',
  'kibhabe', 'kemne', 'kemon', 'kothay', 'kothai', 'korte', 'korbo', 'korben',
  'kori', 'korchi', 'kora', 'korar', 'chai', 'chacchi', 'chaichi', 'jante', 'bolun',
  'bolen', 'bolben', 'bolo', 'dite', 'dibo', 'din', 'nite', 'nibo', 'nin', 'pari',
  'parbo', 'parben', 'lagbe', 'dorkar', 'ache', 'achhe', 'nai', 'nei', 'hobe',
  'hocche', 'hoy', 'hole', 'ektu', 'daya', 'doya', 'kintu', 'ebong', 'ba', 'ar',
  'theke', 'jonno', 'jonne', 'niye', 'sathe', 'diye', 'kache', 'jabe', 'jay',
  'to', 'na', 'noy', 'jodi', 'tahole', 'apu', 'bhaia', 'via',
]);

/**
 * Bidirectional multilingual concept table (English ↔ Bengali ↔ Banglish).
 * Guarantees that if an Admin saves an FAQ in Bengali (e.g. "আমি অর্ডার করতে চাই")
 * and a customer asks in English (e.g. "I want to order") or Banglish ("ami order korte chai"),
 * both map to the exact same canonical concept and return the Admin's exact saved answer.
 *
 * Strictly deterministic — never fabricates or modifies answers outside saved FAQs.
 */
interface ConceptDef {
  id: string;
  phrases?: string[]; // multi-word phrases checked before tokenization
  terms: string[]; // single words / normalized roots
  /**
   * Optional conflicting intent tags: if the user asks with one of these intents
   * (e.g. CANCEL, RETURN, REFUND, TRACK) and the FAQ does NOT contain it,
   * we refuse to fall back to a generic ORDER FAQ.
   */
  exclusiveAction?: boolean;
  /** Low-weight politeness / helper concepts */
  isSoft?: boolean;
}

const CONCEPTS: ConceptDef[] = [
  {
    id: 'ORDER',
    phrases: [
      'place order', 'place an order', 'make order', 'make an order', 'want to order',
      'want to buy', 'how to order', 'how to buy', 'order now', 'buy now',
      'অর্ডার করতে', 'অর্ডার করব', 'অর্ডার করবো', 'অর্ডার দিতে', 'অর্ডার দেবো',
      'কিনতে চাই', 'কিনবো কিভাবে', 'কিনব কিভাবে', 'order korte', 'order korbo',
      'order dite', 'kinte chai', 'kinbo kivabe', 'kibhabe order', 'kivabe order',
    ],
    terms: [
      'order', 'orders', 'ordered', 'ordering', 'buy', 'buying', 'purchase', 'purchasing',
      'book', 'booking', 'shop', 'shopping', 'checkout', 'ordar', 'ordr',
      'অর্ডার', 'অডার', 'অরডার', 'কিনতে', 'কিনব', 'কিনবো', 'কেনা', 'কেনাকাটা',
      'ক্রয়', 'ক্রয়', 'বুক', 'বুকিং', 'চেকআউট',
      'kina', 'kinte', 'kinbo', 'kena', 'kenakata', 'kroy',
    ],
  },
  {
    id: 'CANCEL',
    exclusiveAction: true,
    phrases: ['cancel order', 'cancel my order', 'অর্ডার বাতিল', 'অর্ডার ক্যান্সেল', 'order cancel', 'order batil'],
    terms: [
      'cancel', 'cancle', 'canceled', 'cancelled', 'cancellation', 'batil', 'baatil',
      'ক্যান্সেল', 'ক্যানসেল', 'কেন্সেল', 'বাতিল', 'বন্ধ', 'বাদ',
    ],
  },
  {
    id: 'RETURN',
    exclusiveAction: true,
    phrases: [
      'return policy', 'return order', 'return product', 'send back', 'ফেরত দিতে', 'ফেরত দেব',
      'রিটার্ন পলিসি', 'ফেরত নীতি', 'return korte', 'ferot dite',
    ],
    terms: [
      'return', 'returns', 'returned', 'returning', 'ferot', 'pherot', 'ritarn',
      'রিটার্ন', 'রিটান', 'ফেরত', 'ফেরৎ',
    ],
  },
  {
    id: 'REFUND',
    exclusiveAction: true,
    phrases: ['money back', 'refund policy', 'get refund', 'টাকা ফেরত', 'রিফান্ড পলিসি', 'taka ferot'],
    terms: [
      'refund', 'refunds', 'refunded', 'reimbursement', 'refand',
      'রিফান্ড', 'রিফান',
    ],
  },
  {
    id: 'EXCHANGE',
    exclusiveAction: true,
    phrases: ['exchange product', 'size exchange', 'change size', 'change color', 'বদল করতে', 'পরিবর্তন করতে'],
    terms: [
      'exchange', 'replace', 'replacement', 'swap', 'bodol', 'poriborton',
      'এক্সচেঞ্জ', 'এক্সচেন্জ', 'রিপ্লেস', 'রিপ্লেসমেন্ট', 'বদল', 'বদলাতে', 'বদলে', 'পরিবর্তন', 'পাল্টাতে', 'পাল্টানো',
    ],
  },
  {
    id: 'TRACK',
    exclusiveAction: true,
    phrases: [
      'track order', 'order status', 'order tracking', 'where is my order', 'track my order',
      'order id', 'অর্ডার ট্র্যাক', 'অর্ডার কোথায়', 'অর্ডার কোথায়', 'অর্ডার আইডি', 'অর্ডারের অবস্থা',
      'order kothay', 'order status', 'order track', 'parcel status', 'track parcel',
    ],
    terms: [
      'track', 'tracking', 'tracker', 'status', 'where', 'traking', 'trck',
      'ট্র্যাক', 'ট্র্যাকিং', 'ট্রাক', 'স্ট্যাটাস', 'অবস্থা', 'অবস্থান',
    ],
  },
  {
    id: 'FREE_DELIVERY',
    exclusiveAction: true,
    phrases: ['free delivery', 'free shipping', 'no delivery charge', 'ফ্রি ডেলিভারি', 'ফ্রী ডেলিভারি', 'বিনামূল্যে ডেলিভারি'],
    terms: [],
  },
  {
    id: 'INSIDE_DHAKA',
    exclusiveAction: true,
    phrases: [
      'inside dhaka', 'in dhaka', 'within dhaka', 'dhaka city',
      'ঢাকার ভিতরে', 'ঢাকার ভেতরে', 'ঢাকা শহরে', 'ঢাকা সিটি', 'ঢাকায়', 'ঢাকায়',
      'dhakar vitore', 'dhakar bhitore', 'dhaka vitore', 'dhaka bhitore', 'dhaka city',
    ],
    terms: [],
  },
  {
    id: 'OUTSIDE_DHAKA',
    exclusiveAction: true,
    phrases: [
      'outside dhaka', 'out of dhaka', 'other district', 'all over bangladesh',
      'ঢাকার বাইরে', 'ঢাকার বাহিরে', 'সারা বাংলাদেশ', 'সারাদেশে', 'সারা দেশে',
      'dhakar baire', 'dhakar bahire', 'dhaka baire', 'sara bangladesh', 'saradeshe',
    ],
    terms: [],
  },
  {
    id: 'SAME_DAY',
    exclusiveAction: true,
    phrases: ['same day', 'urgent delivery', 'express delivery', 'fast delivery', 'আজকেই', 'একই দিনে', 'জরুরি ডেলিভারি', 'আর্জেন্ট'],
    terms: ['urgent', 'express', 'জরুরি', 'আর্জেন্ট', 'দ্রুত'],
  },
  {
    id: 'DELIVERY',
    phrases: ['home delivery', 'shipping method', 'হোম ডেলিভারি', 'কুরিয়ার সার্ভিস', 'কুরিয়ার সার্ভিস'],
    terms: [
      'delivery', 'deliver', 'delivered', 'delivering', 'shipping', 'ship', 'shipment',
      'courier', 'parcel', 'delivary', 'delevery', 'shiping', 'kuriar', 'kuriyar', 'pathao', 'steadfast', 'redx', 'sundarban',
      'ডেলিভারি', 'ডেলিভারী', 'ডেলিভার', 'শিপিং', 'কুরিয়ার', 'কুরিয়ার', 'পার্সেল', 'পৌঁছাবে', 'পৌছাবে', 'পাঠান', 'পাঠানো',
    ],
  },
  {
    id: 'CHARGE',
    phrases: [
      'delivery charge', 'shipping charge', 'delivery fee', 'shipping fee', 'delivery cost',
      'shipping cost', 'how much delivery', 'ডেলিভারি চার্জ', 'ডেলিভারি খরচ', 'ডেলিভারি ফি', 'কুরিয়ার চার্জ',
      'delivery charge koto', 'charge koto', 'shipping charge koto', 'khoroch koto',
    ],
    terms: [
      'charge', 'charges', 'fee', 'fees', 'cost', 'costs', 'fare', 'khoroch', 'khoroj', 'charj', 'chrg',
      'চার্জ', 'ফি', 'খরচ', 'ভাড়া', 'ভাড়া',
    ],
  },
  {
    id: 'DELIVERY_TIME',
    exclusiveAction: true,
    phrases: [
      'how many days', 'how long', 'delivery time', 'when will i get', 'when arrive', 'arrival time',
      'কত দিন', 'কতদিন', 'কত সময়', 'কত সময়', 'কবে পাব', 'কবে পাবো', 'কখন পাব', 'কখন পাবো', 'কতক্ষণ',
      'koto din', 'kotodin', 'kobe pabo', 'kokhon pabo', 'delivery time', 'koto somoy', 'kotokhon',
    ],
    terms: [
      'days', 'day', 'hours', 'hour', 'duration', 'arrival',
      'দিন', 'দিনে', 'ঘণ্টা', 'ঘন্টা', 'ঘণ্টায়', 'ঘন্টায়', 'কবে', 'কখন',
    ],
  },
  {
    id: 'COD',
    exclusiveAction: true,
    phrases: [
      'cash on delivery', 'pay on delivery', 'pay after delivery', 'hand cash',
      'ক্যাশ অন ডেলিভারি', 'ক্যাস অন ডেলিভারি', 'পণ্য হাতে পেয়ে', 'হাতে পেয়ে টাকা', 'হাতে পেয়ে টাকা', 'মাল হাতে পেয়ে',
      'cash on', 'hate peye', 'hatek peye', 'hand cash',
    ],
    terms: ['cod', 'ক্যাশ', 'ক্যাস'],
  },
  {
    id: 'PAYMENT',
    phrases: [
      'payment method', 'payment system', 'how to pay', 'payment option', 'pay online', 'advance payment',
      'পেমেন্ট পদ্ধতি', 'পেমেন্ট সিস্টেম', 'কিভাবে পেমেন্ট', 'টাকা পাঠাবো', 'টাকা পাঠাব', 'অগ্রিম টাকা',
      'payment kivabe', 'payment korbo', 'taka pathabo', 'pay korbo', 'payment system',
    ],
    terms: [
      'payment', 'pay', 'paying', 'paid', 'online', 'advance', 'prepaid', 'bill', 'billing', 'taka', 'money', 'peyment', 'paymnt',
      'পেমেন্ট', 'পেইমেন্ট', 'পরিশোধ', 'টাকা', 'বিল', 'অগ্রিম', 'এডভান্স', 'পে',
    ],
  },
  {
    id: 'BKASH',
    exclusiveAction: true,
    terms: ['bkash', 'bikas', 'bikash', 'vikash', 'বিকাশ', 'ভিকাশ'],
  },
  {
    id: 'NAGAD',
    exclusiveAction: true,
    terms: ['nagad', 'nogod', 'nogad', 'নগদ'],
  },
  {
    id: 'ROCKET',
    exclusiveAction: true,
    terms: ['rocket', 'roket', 'dbbl', 'রকেট', 'রোকেট'],
  },
  {
    id: 'TRXID',
    exclusiveAction: true,
    phrases: ['transaction id', 'trx id', 'payment screenshot', 'payment proof', 'send screenshot', 'স্ক্রিনশট', 'ট্রানজেকশন আইডি'],
    terms: [
      'trxid', 'txnid', 'transaction', 'screenshot', 'proof', 'receipt', 'reference',
      'ট্রানজেকশন', 'ট্রাঞ্জ্যাকশন', 'স্ক্রিনশট', 'স্ক্রীনশট', 'রসিদ', 'প্রমাণ',
    ],
  },
  {
    id: 'PRICE',
    phrases: [
      'how much', 'what price', 'price list', 'দাম কত', 'মূল্য কত', 'প্রাইস কত', 'টাকা কত',
      'dam koto', 'price koto', 'daam koto', 'mullo koto', 'koto taka', 'koto tk',
    ],
    terms: [
      'price', 'prices', 'pricing', 'rate', 'rates', 'mrp', 'tk', 'bdt', 'dam', 'daam', 'mullo', 'prais',
      'দাম', 'মূল্য', 'প্রাইস', 'রেট', 'টাকার',
    ],
  },
  {
    id: 'DISCOUNT',
    exclusiveAction: true,
    phrases: ['promo code', 'discount code', 'voucher code', 'any offer', 'special offer', 'কোনো অফার', 'কোন অফার'],
    terms: [
      'discount', 'discounts', 'offer', 'offers', 'sale', 'promo', 'coupon', 'voucher', 'deal', 'deals', 'char', 'chhar', 'ofar',
      'ডিসকাউন্ট', 'অফার', 'ছাড়', 'ছাড়', 'কুপন', 'প্রোমো', 'ভাউচার', 'সেল',
    ],
  },
  {
    id: 'STOCK',
    exclusiveAction: true,
    phrases: ['in stock', 'out of stock', 'available now', 'stock available', 'স্টকে আছে', 'পাওয়া যাবে', 'পাওয়া যাবে'],
    terms: [
      'stock', 'available', 'availability', 'restock', 'inventory', 'stok', 'pawa', 'paoya',
      'স্টক', 'স্টকে', 'এভেইলেবল', 'এভেলেবল', 'পাওয়া', 'পাওয়া', 'মজুদ',
    ],
  },
  {
    id: 'SIZE',
    exclusiveAction: true,
    phrases: ['size chart', 'size guide', 'available size', 'which size', 'সাইজ চার্ট'],
    terms: ['size', 'sizes', 'measurement', 'fit', 'fitting', 'saiz', 'map', 'সাইজ', 'মাপ', 'ফিট', 'ফিটিং'],
  },
  {
    id: 'COLOR',
    exclusiveAction: true,
    terms: ['color', 'colors', 'colour', 'colours', 'shade', 'rong', 'kalar', 'রং', 'রঙ', 'কালার'],
  },
  {
    id: 'QUALITY',
    exclusiveAction: true,
    phrases: ['good quality', 'product quality', '100% original', 'is it original', 'আসল নাকি', 'অরিজিনাল কিনা'],
    terms: [
      'quality', 'original', 'authentic', 'genuine', 'fake', 'copy', 'premium', 'real', 'asol', 'orijinal', 'kualiti',
      'কোয়ালিটি', 'কোয়ালিটি', 'মান', 'গুণগত', 'অরিজিনাল', 'আসল', 'নকল', 'প্রিমিয়াম', 'প্রিমিয়াম', 'খাঁটি', 'খাটি',
    ],
  },
  {
    id: 'WARRANTY',
    exclusiveAction: true,
    terms: [
      'warranty', 'warrenty', 'guarantee', 'garantee', 'guaranty', 'guarentee',
      'ওয়ারেন্টি', 'ওয়ারেন্টি', 'গ্যারান্টি', 'গ্যারান্টী',
    ],
  },
  {
    id: 'DAMAGE',
    exclusiveAction: true,
    phrases: [
      'wrong product', 'broken product', 'damaged item', 'missing item', 'defective product',
      'ভুল প্রোডাক্ট', 'ভাঙা প্রোডাক্ট', 'ভাঙ্গা প্রোডাক্ট', 'নষ্ট প্রোডাক্ট', 'নষ্ট পণ্য',
    ],
    terms: [
      'damage', 'damaged', 'broken', 'defect', 'defective', 'faulty', 'wrong', 'missing', 'complaint', 'complain', 'issue', 'problem', 'noshto', 'vanga', 'bhanga', 'vhul', 'bhul',
      'নষ্ট', 'ভাঙা', 'ভাঙ্গা', 'ভুল', 'ড্যামেজ', 'ত্রুটি', 'অভিযোগ', 'কমপ্লেইন', 'সমস্যা', 'মিসিং',
    ],
  },
  {
    id: 'LOCATION',
    exclusiveAction: true,
    phrases: [
      'shop address', 'store address', 'office address', 'shop location', 'your location', 'where are you',
      'দোকানের ঠিকানা', 'শোরুমের ঠিকানা', 'অফিসের ঠিকানা', 'ঠিকানা কোথায়', 'ঠিকানা কোথায়', 'কোথায় অবস্থিত',
      'dokan kothay', 'shop kothay', 'address kothay', 'location kothay', 'thikana kothay',
    ],
    terms: [
      'location', 'address', 'office', 'showroom', 'outlet', 'branch', 'map', 'place', 'thikana', 'lokeshon', 'dokan',
      'ঠিকানা', 'লোকেশন', 'অবস্থান', 'শোরুম', 'অফিস', 'আউটলেট', 'ব্রাঞ্চ', 'শাখা', 'দোকান', 'শপ',
    ],
  },
  {
    id: 'CONTACT',
    exclusiveAction: true,
    phrases: [
      'contact number', 'phone number', 'mobile number', 'customer care', 'call you', 'hotline number', 'whatsapp number',
      'ফোন নাম্বার', 'মোবাইল নাম্বার', 'যোগাযোগের নাম্বার', 'হোয়াটসঅ্যাপ নাম্বার', 'হেল্পলাইন',
      'phone number', 'contact number', 'jogajog number', 'mobile number', 'call korbo',
    ],
    terms: [
      'contact', 'phone', 'mobile', 'number', 'call', 'calling', 'hotline', 'helpline', 'email', 'mail',
      'whatsapp', 'facebook', 'messenger', 'inbox', 'telegram', 'jogajog', 'nambar', 'phn',
      'যোগাযোগ', 'ফোন', 'মোবাইল', 'নাম্বার', 'নম্বর', 'কল', 'হটলাইন', 'হেল্পলাইন', 'ইমেইল', 'মেইল',
      'হোয়াটসঅ্যাপ', 'হোয়াটসঅ্যাপ', 'ফেসবুক', 'মেসেঞ্জার', 'ইনবক্স',
    ],
  },
  {
    id: 'TIMING',
    exclusiveAction: true,
    phrases: [
      'opening hours', 'open time', 'closing time', 'business hours', 'when open', 'open today', 'friday open',
      'কখন খোলা', 'কখন বন্ধ', 'খোলার সময়', 'খোলার সময়', 'বন্ধের দিন', 'শুক্রবার খোলা',
      'kokhon khola', 'kokhon bondho', 'open time', 'off day',
    ],
    terms: [
      'open', 'opening', 'close', 'closed', 'closing', 'hours', 'timing', 'schedule', 'friday', 'holiday', 'eid', 'khola', 'bondho', 'shomoy', 'somoy',
      'খোলা', 'খোলার', 'বন্ধ', 'সময়', 'সময়', 'টাইম', 'শুক্রবার', 'ছুটি', 'ঈদ',
    ],
  },
  {
    id: 'WHOLESALE',
    exclusiveAction: true,
    terms: [
      'wholesale', 'reseller', 'reselling', 'bulk', 'dealer', 'distribution', 'paikari', 'paikery',
      'পাইকারি', 'পাইকারী', 'হোলসেল', 'রিসেলার', 'রিসেলিং', 'বাল্ক', 'ডিলার',
    ],
  },
  {
    id: 'GIFT',
    exclusiveAction: true,
    phrases: ['gift wrap', 'gift box', 'gift packing', 'গিফট প্যাক', 'উপহার প্যাক'],
    terms: ['gift', 'present', 'wrap', 'wrapping', 'packaging', 'upohar', 'গিফট', 'উপহার', 'প্যাকিং', 'প্যাকেজিং'],
  },
  {
    id: 'TRUST',
    exclusiveAction: true,
    phrases: ['is this safe', 'is it trusted', 'real or fake', 'বিশ্বাস করা যাবে', 'বিশ্বস্ত কিনা'],
    terms: [
      'trust', 'trusted', 'trustworthy', 'safe', 'secure', 'scam', 'fraud', 'legit', 'bishwas', 'biswas',
      'বিশ্বাস', 'বিশ্বস্ত', 'নিরাপদ', 'ভুয়া', 'ভুয়া', 'প্রতারণা', 'ফেক',
    ],
  },
  {
    id: 'REVIEW',
    exclusiveAction: true,
    phrases: ['real photo', 'customer review', 'actual picture', 'আসল ছবি', 'কাস্টমার রিভিউ'],
    terms: [
      'review', 'reviews', 'rating', 'feedback', 'photo', 'picture', 'image', 'video', 'chobi', 'pic',
      'রিভিউ', 'রেটিং', 'ফিডব্যাক', 'ছবি', 'ফটো', 'ভিডিও',
    ],
  },
  {
    id: 'PRODUCT',
    isSoft: true,
    terms: [
      'product', 'products', 'item', 'items', 'goods', 'collection', 'catalog', 'catalogue', 'ponno', 'prodakt',
      'পণ্য', 'প্রোডাক্ট', 'আইটেম', 'জিনিস', 'কালেকশন', 'ক্যাটালগ',
    ],
  },
  {
    id: 'ACCOUNT',
    exclusiveAction: true,
    terms: [
      'account', 'login', 'signin', 'signup', 'register', 'password', 'profile',
      'অ্যাকাউন্ট', 'একাউন্ট', 'লগইন', 'সাইনইন', 'পাসওয়ার্ড', 'পাসওয়ার্ড', 'প্রোফাইল', 'রেজিস্টার',
    ],
  },
  {
    id: 'CART',
    exclusiveAction: true,
    phrases: ['add to cart', 'shopping cart', 'my cart', 'কার্টে যোগ', 'কার্ট'],
    terms: ['cart', 'basket', 'bag', 'কার্ট', 'ব্যাগ'],
  },
  {
    id: 'GREETING',
    isSoft: true,
    phrases: ['assalamu alaikum', 'as salamu alaikum', 'good morning', 'good evening', 'good afternoon', 'আসসালামু আলাইকুম', 'সালাম'],
    terms: [
      'hi', 'hello', 'hey', 'hlo', 'hlw', 'helo', 'salam', 'assalamualaikum', 'nomoskar', 'adaab',
      'হাই', 'হ্যালো', 'হেলো', 'সালাম', 'নমস্কার', 'আদাব',
    ],
  },
  {
    id: 'THANKS',
    isSoft: true,
    phrases: ['thank you', 'thanks a lot', 'ধন্যবাদ', 'অনেক ধন্যবাদ'],
    terms: ['thanks', 'thank', 'ty', 'thnx', 'thx', 'dhonnobad', 'dhanyabad', 'ধন্যবাদ', 'থ্যাংকস'],
  },
  {
    id: 'HELP',
    isSoft: true,
    phrases: ['need help', 'customer support', 'live agent', 'talk to human', 'সাপোর্ট দরকার', 'সাহায্য চাই'],
    terms: [
      'help', 'support', 'assist', 'assistance', 'agent', 'admin', 'owner', 'operator', 'manager', 'sahajjo', 'shahajjo',
      'সাহায্য', 'সাপোর্ট', 'হেল্প', 'অ্যাডমিন', 'এডমিন', 'মালিক', 'এজেন্ট',
    ],
  },
];

// Fast reverse lookup maps built once at module load
const TERM_TO_CONCEPTS = new Map<string, string[]>();
const EXCLUSIVE_CONCEPT_IDS = new Set<string>();
const SOFT_CONCEPT_IDS = new Set<string>();
const NORMALIZED_PHRASES: Array<{ phrase: string; conceptId: string }> = [];

/**
 * Unicode-safe normalizer preserving all Bengali & English letters/marks/digits.
 */
export function normalizeChatText(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

for (const def of CONCEPTS) {
  if (def.exclusiveAction) EXCLUSIVE_CONCEPT_IDS.add(def.id);
  if (def.isSoft) SOFT_CONCEPT_IDS.add(def.id);
  for (const term of def.terms) {
    const key = normalizeChatText(term);
    if (!key) continue;
    const list = TERM_TO_CONCEPTS.get(key) ?? [];
    if (!list.includes(def.id)) list.push(def.id);
    TERM_TO_CONCEPTS.set(key, list);
  }
  if (def.phrases) {
    for (const ph of def.phrases) {
      const normPh = normalizeChatText(ph);
      if (normPh) {
        NORMALIZED_PHRASES.push({ phrase: normPh, conceptId: def.id });
      }
    }
  }
}

// Longer phrases checked first
NORMALIZED_PHRASES.sort((a, b) => b.phrase.length - a.phrase.length);

// Common Bengali & English suffixes for lightweight root stripping
const BN_SUFFIXES = [
  'গুলোকে', 'গুলোর', 'গুলো', 'গুলা', 'টাতে', 'টিকে', 'টার', 'টির', 'ের', 'তে', 'কে', 'টা', 'টি', 'য়', 'য়', 'ে',
];

function candidateWordForms(word: string): string[] {
  const forms = [word];
  if (/^[a-z]+$/.test(word)) {
    if (word.length > 5 && word.endsWith('ing')) forms.push(word.slice(0, -3));
    if (word.length > 4 && word.endsWith('ed')) forms.push(word.slice(0, -2));
    if (word.length > 4 && word.endsWith('es')) forms.push(word.slice(0, -2));
    if (word.length > 3 && word.endsWith('s')) forms.push(word.slice(0, -1));
  } else {
    for (const suf of BN_SUFFIXES) {
      if (word.endsWith(suf) && word.length - suf.length >= 2) {
        forms.push(word.slice(0, -suf.length));
      }
    }
  }
  return forms;
}

function isWithinEditDistance1(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      edits += 1;
      if (edits > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
  }
  if (i < a.length || j < b.length) edits += 1;
  return edits <= 1;
}

// Precompute ASCII terms >= 5 chars for typo tolerance (e.g. "ordar", "delivary", "paymnt")
const ASCII_FUZZY_TERMS: Array<{ term: string; conceptIds: string[] }> = [];
for (const [term, conceptIds] of TERM_TO_CONCEPTS.entries()) {
  if (/^[a-z]{5,}$/.test(term)) {
    ASCII_FUZZY_TERMS.push({ term, conceptIds });
  }
}

function extractConcepts(normalized: string): Set<string> {
  const concepts = new Set<string>();
  if (!normalized) return concepts;

  const padded = ` ${normalized} `;

  // 1. Multi-word phrase matches across English, Bengali, and Banglish
  for (const { phrase, conceptId } of NORMALIZED_PHRASES) {
    const isAsciiOnly = /^[a-z0-9\s]+$/.test(phrase);
    const hit = isAsciiOnly ? padded.includes(` ${phrase} `) : normalized.includes(phrase);
    if (hit) {
      concepts.add(conceptId);
    }
  }

  // 2. Single-token & stripped-root matches
  const tokens = normalized.split(' ').filter(Boolean);
  for (const token of tokens) {
    let matchedDirect = false;
    for (const form of candidateWordForms(token)) {
      const hit = TERM_TO_CONCEPTS.get(form);
      if (hit) {
        for (const id of hit) concepts.add(id);
        matchedDirect = true;
      }
    }
    // 3. Single-edit typo tolerance for longer ASCII words only (e.g. "delivary", "cancle")
    if (!matchedDirect && /^[a-z]{5,}$/.test(token)) {
      for (const entry of ASCII_FUZZY_TERMS) {
        if (isWithinEditDistance1(token, entry.term)) {
          for (const id of entry.conceptIds) concepts.add(id);
          break;
        }
      }
    }
  }

  return concepts;
}

function meaningfulTokens(normalized: string): string[] {
  if (!normalized) return [];
  const tokens = normalized.split(' ').filter(Boolean);
  const filtered = tokens.filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered : tokens;
}

/**
 * Deterministic, cross-language (English ↔ Bengali ↔ Banglish) FAQ matcher.
 * ONLY returns a saved active FAQ entry's exact answer when a question, keyword,
 * or clearly equivalent cross-language concept matches.
 * Never fabricates or extrapolates outside admin-saved FAQs.
 */
export function matchChatbotFaq(
  userMessage: string,
  faqs: ChatbotFaq[]
): ChatbotFaq | null {
  const inputNorm = normalizeChatText(userMessage);
  if (!inputNorm) return null;

  const activeFaqs = faqs.filter((f) => f.isActive && f.question.trim() && f.answer.trim());
  if (activeFaqs.length === 0) return null;

  const inputTokens = meaningfulTokens(inputNorm);
  const inputTokenSet = new Set(inputTokens);
  const inputConcepts = extractConcepts(inputNorm);
  const inputExclusive = [...inputConcepts].filter((c) => EXCLUSIVE_CONCEPT_IDS.has(c));
  const paddedInput = ` ${inputNorm} `;

  let bestFaq: ChatbotFaq | null = null;
  let bestScore = 0;

  for (const faq of activeFaqs) {
    const qNorm = normalizeChatText(faq.question);
    const keywordsNorm = (Array.isArray(faq.keywords) ? faq.keywords : [])
      .map((k) => normalizeChatText(String(k)))
      .filter(Boolean);

    let score = 0;

    // 1. Exact normalized question match
    if (qNorm && inputNorm === qNorm) {
      score = 1000;
    }

    // 2. Exact normalized keyword match
    if (score < 900 && keywordsNorm.includes(inputNorm)) {
      score = 900;
    }

    // 3. Full saved question phrase inside customer message
    if (score < 800 && qNorm.length >= 3 && inputNorm.includes(qNorm)) {
      score = 800 + Math.min(qNorm.length, 80);
    }

    // 4. Customer message (at least 4 chars) directly contained inside saved question
    if (score < 720 && inputNorm.length >= 4 && qNorm.includes(inputNorm)) {
      const coverage = inputNorm.length / Math.max(qNorm.length, 1);
      if (coverage >= 0.45) {
        score = 720 + Math.round(coverage * 60);
      }
    }

    // 5. Saved keyword phrase matched in customer message
    if (score < 600 && keywordsNorm.length > 0) {
      let keywordHits = 0;
      let longestHit = 0;
      for (const kw of keywordsNorm) {
        if (kw.length < 2) continue;
        const isAsciiOnly = /^[a-z0-9\s]+$/.test(kw);
        const matched = isAsciiOnly
          ? paddedInput.includes(` ${kw} `)
          : inputNorm.includes(kw);
        if (matched) {
          keywordHits += 1;
          if (kw.length > longestHit) longestHit = kw.length;
        }
      }
      if (keywordHits > 0) {
        score = 600 + keywordHits * 25 + Math.min(longestHit, 40);
      }
    }

    // 6. Strict meaningful token overlap against saved question
    if (score < 450 && qNorm && inputTokens.length > 0) {
      const qTokens = meaningfulTokens(qNorm);
      if (qTokens.length > 0) {
        const matchedCount = qTokens.filter((t) => {
          if (inputTokenSet.has(t)) return true;
          const forms = candidateWordForms(t);
          return forms.some((f) => inputTokenSet.has(f));
        }).length;
        const qCoverage = matchedCount / qTokens.length;
        const minRequiredHits = qTokens.length >= 3 ? 2 : 1;
        if (matchedCount >= minRequiredHits && qCoverage >= 0.6) {
          score = 450 + Math.round(qCoverage * 120) + matchedCount * 10;
        }
      }
    }

    // 7. Cross-language concept matching (English ↔ Bengali ↔ Banglish)
    if (score < 560 && inputConcepts.size > 0) {
      const faqTextCombined = [qNorm, ...keywordsNorm].filter(Boolean).join(' ');
      const faqConcepts = extractConcepts(faqTextCombined);

      if (faqConcepts.size > 0) {
        const sharedAll = [...inputConcepts].filter((c) => faqConcepts.has(c));
        const sharedStrong = sharedAll.filter((c) => !SOFT_CONCEPT_IDS.has(c));

        // Guard against false positives: if the customer asks a specific exclusive
        // action (e.g. "cancel order", "track order", "bkash payment", "delivery time")
        // and this FAQ does NOT share that exclusive intent, do not wrongly match a generic FAQ.
        const missingExclusiveFromFaq = inputExclusive.filter((c) => !faqConcepts.has(c));
        const hasSpecificActionMismatch =
          missingExclusiveFromFaq.length > 0 &&
          !(
            // Allow minor extra qualifiers when FAQ already shares an exclusive concept
            (sharedAll.some((c) => EXCLUSIVE_CONCEPT_IDS.has(c)) && sharedStrong.length >= 1)
          );

        const faqStrongCount = [...faqConcepts].filter((c) => !SOFT_CONCEPT_IDS.has(c)).length;

        if (!hasSpecificActionMismatch) {
          if (sharedStrong.length > 0) {
            const faqRecall = sharedStrong.length / Math.max(faqStrongCount, 1);
            const userStrongCount = [...inputConcepts].filter((c) => !SOFT_CONCEPT_IDS.has(c)).length;
            const userPrecision = sharedStrong.length / Math.max(userStrongCount, 1);

            if (faqRecall >= 0.5 || sharedStrong.length >= 2) {
              const conceptScore =
                350 +
                sharedStrong.length * 45 +
                Math.round(faqRecall * 90) +
                Math.round(userPrecision * 60);
              if (conceptScore > score) {
                score = conceptScore;
              }
            }
          } else if (
            // Pure soft intents like "Hi" / "Hello" / "হ্যালো" / "Thanks" / "ধন্যবাদ"
            sharedAll.length > 0 &&
            faqStrongCount === 0 &&
            inputConcepts.size === sharedAll.length
          ) {
            const softScore = 340 + sharedAll.length * 30;
            if (softScore > score) {
              score = softScore;
            }
          }
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestFaq = faq;
    }
  }

  return bestScore >= 300 ? bestFaq : null;
}

export function parseKeywordsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim().slice(0, 80);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= 20) break;
  }
  return result;
}

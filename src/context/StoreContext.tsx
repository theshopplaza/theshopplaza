import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
} from '../lib/seedData';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  type AppView,
  type Banner,
  type CartItem,
  type Category,
  type Conversation,
  type Order,
  type PaymentSettings,
  type Product,
  type SiteSettings,
  type UserProfile,
} from '../types';
import { effectivePrice } from '../lib/validation';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

interface StoreContextValue {
  // Auth
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  adminCheckReady: boolean;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (name: string, email: string, password: string) => Promise<void>;
  sendReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (data: {
    displayName: string;
    phone: string;
    address: string;
    district: string;
  }) => Promise<void>;

  // Navigation
  view: AppView;
  navigate: (view: AppView, opts?: { productId?: string; categoryId?: string; offersOnly?: boolean }) => void;
  selectedProductId: string | null;
  selectedCategoryId: string;
  setSelectedCategoryId: (id: string) => void;
  offersOnly: boolean;
  setOffersOnly: (v: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;

  // Store Data (Live Firestore with read-only showcase preview until seeded)
  products: Product[];
  allProducts: Product[];
  categories: Category[];
  banners: Banner[];
  siteSettings: SiteSettings;
  paymentSettings: PaymentSettings;
  catalogLoaded: boolean;
  usingPreviewCatalog: boolean;
  myOrders: Order[];
  myConversation: Conversation | null;
  unreadCustomerCount: number;

  // Cart
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (productId: string, quantity?: number, openDrawer?: boolean) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
  shippingFee: number;
  cartTotal: number;
  cartDetails: Array<{ item: CartItem; product: Product; unitPrice: number; lineTotal: number }>;

  // Wishlist
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;

  // Notifications
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
}

const CART_STORAGE_KEY = 'marlowe_cart_v1';
const WISHLIST_STORAGE_KEY = 'marlowe_wishlist_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckReady, setAdminCheckReady] = useState(false);

  const [view, setView] = useState<AppView>(() =>
    window.location.hash === '#admin' ? 'admin' : 'home'
  );
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [offersOnly, setOffersOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [dbProducts, setDbProducts] = useState<Product[]>([]);
  const [dbCategories, setDbCategories] = useState<Category[]>([]);
  const [dbBanners, setDbBanners] = useState<Banner[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [myConversation, setMyConversation] = useState<Conversation | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((c) => typeof c?.productId === 'string' && typeof c?.quantity === 'number' && c.quantity > 0)
        : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Persist cart & wishlist locally
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore storage quota errors
    }
  }, [wishlist]);

  // Apply dynamic brand theme colors, title, and favicon
  useEffect(() => {
    document.documentElement.style.setProperty('--brand-primary', siteSettings.primaryColor || '#16A34A');
    document.documentElement.style.setProperty('--brand-secondary', siteSettings.secondaryColor || '#15803D');
    document.title = `${siteSettings.siteName} — Objects of Quiet Craft`;

    if (siteSettings.logoUrl) {
      let icon = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!icon) {
        icon = document.createElement('link');
        icon.rel = 'icon';
        document.head.appendChild(icon);
      }
      icon.href = siteSettings.logoUrl;
    }
  }, [siteSettings.primaryColor, siteSettings.secondaryColor, siteSettings.siteName, siteSettings.logoUrl]);

  // Hash routing support (#admin vs storefront)
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === '#admin') {
        setView('admin');
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Startup connection check
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfile(null);
        setIsAdmin(false);
        setAdminCheckReady(true);
        return;
      }

      // Check admin role (verified bootstrap email, /adminEmails allowlist, OR /admins/{uid} doc)
      const lowerEmail = nextUser.email?.trim().toLowerCase() ?? '';
      const isBootstrap =
        lowerEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
        nextUser.emailVerified;

      if (isBootstrap) {
        setIsAdmin(true);
        setAdminCheckReady(true);
      } else {
        setAdminCheckReady(false);
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          if (adminSnap.exists()) {
            setIsAdmin(true);
          } else if (lowerEmail && nextUser.emailVerified && !lowerEmail.includes('..')) {
            const invitedSnap = await getDoc(doc(db, 'adminEmails', lowerEmail));
            setIsAdmin(invitedSnap.exists());
          } else {
            setIsAdmin(false);
          }
        } catch {
          setIsAdmin(false);
        } finally {
          setAdminCheckReady(true);
        }
      }

      // Ensure customer profile document exists
      const profileRef = doc(db, 'users', nextUser.uid);
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists()) {
          const payload = {
            uid: nextUser.uid,
            displayName: (nextUser.displayName || nextUser.email?.split('@')[0] || 'Customer').slice(0, 120),
            email: (nextUser.email || '').slice(0, 200),
            phone: '',
            address: '',
            district: 'Dhaka',
            isActive: true,
            role: 'customer' as const,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, payload);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${nextUser.uid}`);
      }
    });
    return unsub;
  }, []);

  // Live profile listener when signed in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    );
    return unsub;
  }, [authReady, uid]);

  // Live public catalog listeners (settings, active categories, active products, active banners)
  useEffect(() => {
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) setCatalogLoaded(true);
    };

    const unsubSite = onSnapshot(
      doc(db, 'settings', 'site'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SiteSettings;
          const legacyName = !data.siteName || data.siteName.trim().toLowerCase() === 'marlowe';
          const normalizedFooter = (data.footerNote || DEFAULT_SITE_SETTINGS.footerNote)
            .replace(/Marlowe Atelier/gi, 'The ShopPlaza')
            .replace(/Marlowe/gi, 'The ShopPlaza');
          const normalizedEmail = (data.contactEmail || DEFAULT_SITE_SETTINGS.contactEmail).includes('marlowe-atelier')
            ? DEFAULT_SITE_SETTINGS.contactEmail
            : data.contactEmail;
          setSiteSettings({
            ...DEFAULT_SITE_SETTINGS,
            ...data,
            siteName: legacyName ? DEFAULT_SITE_SETTINGS.siteName : data.siteName,
            footerNote: normalizedFooter,
            contactEmail: normalizedEmail,
            primaryColor: !data.primaryColor || data.primaryColor === '#0F3A2B' ? '#16A34A' : data.primaryColor,
            secondaryColor: !data.secondaryColor || data.secondaryColor === '#1E8E5E' ? '#15803D' : data.secondaryColor,
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/site')
    );

    const unsubPayments = onSnapshot(
      doc(db, 'settings', 'payments'),
      (snap) => {
        if (snap.exists()) {
          setPaymentSettings({ ...DEFAULT_PAYMENT_SETTINGS, ...(snap.data() as PaymentSettings) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/payments')
    );

    const unsubCats = onSnapshot(
      query(collection(db, 'categories'), where('isActive', '==', true), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setDbCategories(list);
        markLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'categories');
        markLoaded();
      }
    );

    const unsubProds = onSnapshot(
      query(collection(db, 'products'), where('isActive', '==', true), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
        setDbProducts(list);
        markLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'products');
        markLoaded();
      }
    );

    const unsubBanners = onSnapshot(
      query(collection(db, 'banners'), where('isActive', '==', true), limit(20)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Banner, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setDbBanners(list);
        markLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'banners');
        markLoaded();
      }
    );

    return () => {
      unsubSite();
      unsubPayments();
      unsubCats();
      unsubProds();
      unsubBanners();
    };
  }, []);

  // Customer orders & chat conversation listener (gated on auth)
  useEffect(() => {
    if (!authReady || !uid) {
      setMyOrders([]);
      setMyConversation(null);
      return;
    }

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setMyOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubConvo = onSnapshot(
      doc(db, 'conversations', uid),
      (snap) => {
        if (snap.exists()) {
          setMyConversation({ id: snap.id, ...(snap.data() as Omit<Conversation, 'id'>) });
        } else {
          setMyConversation(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `conversations/${uid}`)
    );

    return () => {
      unsubOrders();
      unsubConvo();
    };
  }, [authReady, uid]);

  // If Firestore hasn't been seeded by admin yet, present read-only initial preview catalog
  const usingPreviewCatalog = catalogLoaded && dbProducts.length === 0;

  const products = useMemo<Product[]>(() => {
    if (dbProducts.length > 0) return dbProducts;
    if (!catalogLoaded) return [];
    return INITIAL_PRODUCTS.map((p) => ({ ...p, createdAt: null, updatedAt: null }));
  }, [dbProducts, catalogLoaded]);

  const categories = useMemo<Category[]>(() => {
    if (dbCategories.length > 0) return dbCategories;
    if (!catalogLoaded) return [];
    return INITIAL_CATEGORIES.map((c) => ({ ...c, createdAt: null, updatedAt: null }));
  }, [dbCategories, catalogLoaded]);

  const banners = useMemo<Banner[]>(() => {
    if (dbBanners.length > 0) return dbBanners;
    if (!catalogLoaded) return [];
    return INITIAL_BANNERS.map((b) => ({ ...b, createdAt: null, updatedAt: null }));
  }, [dbBanners, catalogLoaded]);

  const navigate = useCallback(
    (
      nextView: AppView,
      opts?: { productId?: string; categoryId?: string; offersOnly?: boolean }
    ) => {
      if (opts?.productId !== undefined) setSelectedProductId(opts.productId);
      if (opts?.categoryId !== undefined) setSelectedCategoryId(opts.categoryId);
      if (opts?.offersOnly !== undefined) setOffersOnly(opts.offersOnly);
      else if (nextView !== 'products') setOffersOnly(false);

      setView(nextView);
      if (nextView === 'admin') {
        window.location.hash = '#admin';
      } else if (window.location.hash === '#admin') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    },
    []
  );

  // Cart calculations
  const cartDetails = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        const unitPrice = effectivePrice(product.regularPrice, product.discountPrice);
        return {
          item,
          product,
          unitPrice,
          lineTotal: unitPrice * item.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, products]);

  const cartCount = useMemo(
    () => cartDetails.reduce((acc, row) => acc + row.item.quantity, 0),
    [cartDetails]
  );

  const cartSubtotal = useMemo(
    () => cartDetails.reduce((acc, row) => acc + row.lineTotal, 0),
    [cartDetails]
  );

  const shippingFee = useMemo(() => {
    if (cartSubtotal === 0) return 0;
    if (siteSettings.freeShippingThreshold > 0 && cartSubtotal >= siteSettings.freeShippingThreshold) {
      return 0;
    }
    return siteSettings.shippingFeeStandard;
  }, [cartSubtotal, siteSettings.freeShippingThreshold, siteSettings.shippingFeeStandard]);

  const cartTotal = cartSubtotal + shippingFee;

  const addToCart = useCallback(
    (productId: string, quantity = 1, openDrawer = true) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return;
      if (product.stock <= 0) {
        notify('This piece is currently out of stock.', 'error');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((c) => c.productId === productId);
        const nextQty = Math.min(product.stock, (existing?.quantity ?? 0) + quantity);
        if (existing) {
          return prev.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c));
        }
        return [...prev, { productId, quantity: nextQty }];
      });
      notify(`Added ${product.name} to your bag`, 'success');
      if (openDrawer) setCartOpen(true);
    },
    [products, notify]
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) => prev.filter((c) => c.productId !== productId));
        return;
      }
      const product = products.find((p) => p.id === productId);
      const maxStock = product ? product.stock : 99;
      setCart((prev) =>
        prev.map((c) =>
          c.productId === productId ? { ...c, quantity: Math.min(maxStock, quantity) } : c
        )
      );
    },
    [products]
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        notify(exists ? 'Removed from favorites' : 'Saved to favorites', exists ? 'neutral' : 'success');
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    },
    [notify]
  );

  const isWishlisted = useCallback((productId: string) => wishlist.includes(productId), [wishlist]);

  // Auth actions
  const signInGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    await setDoc(doc(db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      displayName: (name.trim() || email.split('@')[0]).slice(0, 120),
      email: email.trim().slice(0, 200),
      phone: '',
      address: '',
      district: 'Dhaka',
      isActive: true,
      role: 'customer',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }, []);

  const sendReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    notify('Signed out successfully');
  }, [notify]);

  const updateUserProfile = useCallback(
    async (data: { displayName: string; phone: string; address: string; district: string }) => {
      if (!auth.currentUser) throw new Error('Not signed in');
      const ref = doc(db, 'users', auth.currentUser.uid);
      try {
        await updateDoc(ref, {
          displayName: data.displayName.trim().slice(0, 120),
          phone: data.phone.trim().slice(0, 32),
          address: data.address.trim().slice(0, 400),
          district: data.district.trim().slice(0, 80),
          updatedAt: serverTimestamp(),
        });
        notify('Profile saved', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`, true);
      }
    },
    [notify]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      profile,
      authReady,
      isAdmin,
      adminCheckReady,
      signInGoogle,
      signInEmail,
      registerEmail,
      sendReset,
      logout,
      updateUserProfile,
      view,
      navigate,
      selectedProductId,
      selectedCategoryId,
      setSelectedCategoryId,
      offersOnly,
      setOffersOnly,
      searchQuery,
      setSearchQuery,
      products,
      allProducts: dbProducts,
      categories,
      banners,
      siteSettings,
      paymentSettings,
      catalogLoaded,
      usingPreviewCatalog,
      myOrders,
      myConversation,
      unreadCustomerCount: myConversation?.unreadForCustomer ?? 0,
      cart,
      cartOpen,
      setCartOpen,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      cartCount,
      cartSubtotal,
      shippingFee,
      cartTotal,
      cartDetails,
      wishlist,
      toggleWishlist,
      isWishlisted,
      toasts,
      notify,
    }),
    [
      user,
      profile,
      authReady,
      isAdmin,
      adminCheckReady,
      signInGoogle,
      signInEmail,
      registerEmail,
      sendReset,
      logout,
      updateUserProfile,
      view,
      navigate,
      selectedProductId,
      selectedCategoryId,
      offersOnly,
      searchQuery,
      products,
      dbProducts,
      categories,
      banners,
      siteSettings,
      paymentSettings,
      catalogLoaded,
      usingPreviewCatalog,
      myOrders,
      myConversation,
      cart,
      cartOpen,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      cartCount,
      cartSubtotal,
      shippingFee,
      cartTotal,
      cartDetails,
      wishlist,
      toggleWishlist,
      isWishlisted,
      toasts,
      notify,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

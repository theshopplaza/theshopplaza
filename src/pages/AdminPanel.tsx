import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  ArrowLeft,
  Bot,
  CreditCard,
  Database,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  Settings,
  ShoppingCart,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { seedInitialDatabase } from '../lib/seedData';
import { formatCurrency, formatTimestamp, mapAuthError, mapFirestoreError } from '../lib/validation';
import {
  ORDER_STATUS_LABELS,
  type AdminEmailInvite,
  type AdminTab,
  type Banner,
  type Category,
  type ChatbotFaq,
  type Conversation,
  type Order,
  type Product,
  type UserProfile,
} from '../types';
import {
  BannersManager,
  CategoriesManager,
  ProductsManager,
} from '../components/admin/AdminCatalogTabs';
import {
  AdminChatInbox,
  CustomersManager,
  OrdersManager,
} from '../components/admin/AdminOpsTabs';
import {
  PaymentSettingsTab,
  SiteSettingsTab,
} from '../components/admin/AdminSettingsTabs';
import { AdminChatbotTab } from '../components/admin/AdminChatbotTab';
import { AdminAccessTab } from '../components/admin/AdminAccessTab';
import { SmartImage } from '../components/SmartImage';

export function AdminPanel() {
  const {
    user,
    authReady,
    isAdmin,
    adminCheckReady,
    siteSettings,
    paymentSettings,
    signInGoogle,
    signInEmail,
    logout,
    navigate,
    notify,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [chatbotFaqs, setChatbotFaqs] = useState<ChatbotFaq[]>([]);
  const [adminEmails, setAdminEmails] = useState<AdminEmailInvite[]>([]);
  const [seeding, setSeeding] = useState(false);

  // Admin-only real-time listeners
  useEffect(() => {
    if (!authReady || !adminCheckReady || !user || !isAdmin) return;

    const u1 = onSnapshot(
      query(collection(db, 'products'), limit(150)),
      (s) => setProducts(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))),
      (e) => handleFirestoreError(e, OperationType.LIST, 'products')
    );
    const u2 = onSnapshot(
      query(collection(db, 'categories'), limit(60)),
      (s) =>
        setCategories(
          s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        ),
      (e) => handleFirestoreError(e, OperationType.LIST, 'categories')
    );
    const u3 = onSnapshot(
      query(collection(db, 'banners'), limit(30)),
      (s) =>
        setBanners(
          s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Banner, 'id'>) }))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        ),
      (e) => handleFirestoreError(e, OperationType.LIST, 'banners')
    );
    const u4 = onSnapshot(
      query(collection(db, 'orders'), limit(150)),
      (s) =>
        setOrders(
          s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
            .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
        ),
      (e) => handleFirestoreError(e, OperationType.LIST, 'orders')
    );
    const u5 = onSnapshot(
      query(collection(db, 'users'), limit(150)),
      (s) => setCustomers(s.docs.map((d) => d.data() as UserProfile)),
      (e) => handleFirestoreError(e, OperationType.LIST, 'users')
    );
    const u6 = onSnapshot(
      query(collection(db, 'conversations'), limit(100)),
      (s) =>
        setConversations(
          s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }))
            .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0))
        ),
      (e) => handleFirestoreError(e, OperationType.LIST, 'conversations')
    );
    const u7 = onSnapshot(
      query(collection(db, 'chatbotFaqs'), limit(200)),
      (s) =>
        setChatbotFaqs(
          s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatbotFaq, 'id'>) }))
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        ),
      (e) => handleFirestoreError(e, OperationType.LIST, 'chatbotFaqs')
    );
    const u8 = onSnapshot(
      query(collection(db, 'adminEmails'), limit(100)),
      (s) =>
        setAdminEmails(
          s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminEmailInvite, 'id'>) }))
            .sort((a, b) => (b.addedAt?.toMillis?.() ?? 0) - (a.addedAt?.toMillis?.() ?? 0))
        ),
      (e) => handleFirestoreError(e, OperationType.LIST, 'adminEmails')
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
      u8();
    };
  }, [authReady, adminCheckReady, user, isAdmin]);

  const stats = useMemo(() => {
    const pending = orders.filter((o) => o.status === 'pending').length;
    const completed = orders.filter((o) => o.status === 'delivered').length;
    const cancelled = orders.filter((o) => o.status === 'cancelled').length;
    const totalSales = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
    const unreadChat = conversations.reduce((s, c) => s + (c.unreadForAdmin || 0), 0);

    const byStatus = (Object.keys(ORDER_STATUS_LABELS) as Array<keyof typeof ORDER_STATUS_LABELS>).map(
      (key) => ({
        name: ORDER_STATUS_LABELS[key],
        revenue: orders.filter((o) => o.status === key).reduce((s, o) => s + o.total, 0),
        count: orders.filter((o) => o.status === key).length,
      })
    );

    return { pending, completed, cancelled, totalSales, unreadChat, byStatus };
  }, [orders, conversations]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialDatabase();
      notify('Starter catalog, banners, and settings saved to Firestore!', 'success');
    } catch (err) {
      notify(mapFirestoreError(err, 'Failed to seed Firestore.'), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'seed');
    } finally {
      setSeeding(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    setLoggingIn(true);
    try {
      await signInEmail(loginEmail, loginPass);
    } catch (err) {
      setLoginErr(mapAuthError(err));
    } finally {
      setLoggingIn(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoginErr('');
    setLoggingIn(true);
    try {
      await signInGoogle();
    } catch (err) {
      setLoginErr(mapAuthError(err));
    } finally {
      setLoggingIn(false);
    }
  };

  // Dedicated Admin Login Gate
  if (!authReady || !adminCheckReady) {
    return (
      <div className="min-h-screen bg-[#0F3A2B] text-[#F4F9F6] flex items-center justify-center text-sm">
        Verifying administrator access...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0F3A2B] text-[#F4F9F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#134734] border border-white/10 p-8 sm:p-10 space-y-6">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-2 text-xs text-[#F4F9F6]/60 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Storefront
          </button>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-[#7BE3B0] text-xs uppercase tracking-[0.12em]">
              <ShieldCheck className="w-4 h-4" />
              Restricted Console
            </div>
            {siteSettings.logoUrl && (
              <SmartImage
                src={siteSettings.logoUrl}
                alt={siteSettings.siteName}
                className="h-10 w-auto object-contain rounded-lg bg-white/95 p-1 mb-1"
              />
            )}
            <h1 className="font-serif text-3xl font-normal text-white">
              {siteSettings.siteName} Admin
            </h1>
            <p className="text-xs text-[#F4F9F6]/65 leading-relaxed">
              Sign in with your authorized administrator account. Role permissions are verified directly by Firestore Security Rules.
            </p>
          </div>

          {user && !isAdmin ? (
            <div className="space-y-4">
              <div className="p-4 bg-[#9F3A2F]/20 border border-[#9F3A2F]/40 text-xs text-[#F4F9F6] space-y-1">
                <p className="font-semibold">Access Denied</p>
                <p className="text-[#F4F9F6]/80">
                  Signed in as <span className="font-mono">{user.email}</span>, which does not have administrator privileges.
                </p>
                {!user.emailVerified && (
                  <p className="text-[#FCD34D] pt-1">
                    If your email was added as an Admin, please sign out and use <span className="font-semibold">Sign In with Google</span> so your email is verified.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-full h-11 border border-white/25 text-xs font-semibold uppercase tracking-[0.06em] hover:bg-white/10 cursor-pointer"
              >
                Sign Out & Switch Account
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <button
                type="button"
                disabled={loggingIn}
                onClick={handleGoogleLogin}
                className="w-full h-11 bg-[#16A34A] text-white text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#15803D] cursor-pointer disabled:opacity-50 transition-colors"
              >
                Sign In with Google
              </button>

              <div className="relative flex items-center justify-center">
                <span className="w-full border-t border-white/10" />
                <span className="bg-[#134734] px-3 text-[11px] text-[#F4F9F6]/50 uppercase tracking-[0.08em] absolute">
                  or email
                </span>
              </div>

              <form onSubmit={handleEmailLogin} className="space-y-3.5">
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Admin email"
                  className="w-full h-11 px-3.5 bg-[#0F3A2B] border border-white/15 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#7BE3B0]"
                />
                <input
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Password"
                  className="w-full h-11 px-3.5 bg-[#0F3A2B] border border-white/15 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#7BE3B0]"
                />
                {loginErr && (
                  <p className="text-xs text-[#F2A199] leading-relaxed">{loginErr}</p>
                )}
                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full h-11 border border-white/25 text-xs font-semibold uppercase tracking-[0.06em] text-white hover:bg-white/10 cursor-pointer disabled:opacity-50"
                >
                  {loggingIn ? 'Signing In...' : 'Sign In'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'banners', label: 'Banners', icon: ImageIcon },
    { id: 'orders', label: 'Orders', icon: ShoppingCart, badge: stats.pending },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'chat', label: 'Messages', icon: MessageSquare, badge: stats.unreadChat },
    { id: 'chatbot', label: 'Chatbot Q&A', icon: Bot },
    { id: 'settings', label: 'Website', icon: Settings },
    { id: 'payments', label: 'Payment Numbers', icon: CreditCard },
    { id: 'admins', label: 'Admin Access', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#0E241C] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-60 bg-[#0F3A2B] text-[#F4F9F6] flex flex-col shrink-0">
        <div className="px-5 h-16 border-b border-white/10 flex items-center gap-2.5">
          {siteSettings.logoUrl && (
            <SmartImage
              src={siteSettings.logoUrl}
              alt={siteSettings.siteName}
              className="h-7 w-auto object-contain rounded-md bg-white/95 p-0.5 shrink-0"
            />
          )}
          <span className="font-serif text-xl font-medium truncate">{siteSettings.siteName} Admin</span>
        </div>

        <nav className="flex lg:flex-col overflow-x-auto lg:overflow-x-visible no-scrollbar p-2 lg:p-3 gap-1 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F3A2B]'
                    : 'text-[#F4F9F6]/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4" strokeWidth={1.6} />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 tabular-nums ${
                      active ? 'bg-[#16A34A] text-white' : 'bg-[#16A34A] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block p-4 border-t border-white/10 space-y-2 text-xs">
          <p className="text-[#F4F9F6]/60 truncate font-mono">{user.email}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex-1 py-2 border border-white/20 text-white/85 hover:bg-white/10 cursor-pointer"
            >
              Storefront
            </button>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="px-3 py-2 border border-white/20 text-white/85 hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-5 sm:p-8 lg:p-10 space-y-8">
        {tab === 'dashboard' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6E6E2] pb-5">
              <div>
                <h1 className="font-serif text-4xl font-normal text-[#0E241C]">Overview</h1>
                <p className="text-xs text-[#52665D]">
                  Live statistics calculated from Cloud Firestore records.
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                {products.length === 0 && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeed}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D] cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <Database className="w-3.5 h-3.5" />
                    {seeding ? 'Initializing...' : 'Initialize Starter Catalog'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="px-4 py-2.5 border border-[#E6E6E2] bg-white text-xs font-semibold cursor-pointer hover:border-[#16A34A] transition-colors"
                >
                  View Storefront
                </button>
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Sales', value: formatCurrency(stats.totalSales, siteSettings.currencySymbol) },
                { label: 'Total Orders', value: String(orders.length) },
                { label: 'Total Products', value: String(products.length) },
                { label: 'Total Customers', value: String(customers.length) },
                { label: 'Pending Orders', value: String(stats.pending) },
                { label: 'Completed Orders', value: String(stats.completed) },
                { label: 'Cancelled Orders', value: String(stats.cancelled) },
                { label: 'Unread Messages', value: String(stats.unreadChat) },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-[#E6E6E2] soft-card-shadow p-5 space-y-1.5">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#52665D]">
                    {kpi.label}
                  </p>
                  <p className="font-mono tabular-nums text-2xl font-medium text-[#0E241C]">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Sales Chart & Recent Orders */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-7 bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-4">
                <h2 className="font-serif text-xl text-[#0E241C]">Revenue by Order Status</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.byStatus}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E6E2" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#52665D' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#52665D' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val: unknown) =>
                          formatCurrency(Number(val ?? 0), siteSettings.currencySymbol)
                        }
                      />
                      <Bar dataKey="revenue" fill="#16A34A" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="xl:col-span-5 bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl text-[#0E241C]">Recent Orders</h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs text-[#15803D] font-semibold hover:text-[#16A34A] cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="text-xs text-[#52665D] py-8 text-center">No orders yet.</p>
                ) : (
                  <div className="divide-y divide-[#E6E6E2]">
                    {orders.slice(0, 6).map((o) => (
                      <div key={o.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-mono font-medium text-[#0F3A2B]">{o.orderNumber}</p>
                          <p className="text-[#5C7268] truncate">
                            {o.customerName} · {formatTimestamp(o.createdAt)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono tabular-nums font-medium text-[#0F3A2B]">
                            {formatCurrency(o.total, siteSettings.currencySymbol)}
                          </p>
                          <p className="text-[#5C7268]">{ORDER_STATUS_LABELS[o.status]}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'products' && (
          <ProductsManager
            products={products}
            categories={categories}
            currencySymbol={siteSettings.currencySymbol}
            notify={notify}
          />
        )}
        {tab === 'categories' && (
          <CategoriesManager categories={categories} notify={notify} />
        )}
        {tab === 'banners' && (
          <BannersManager banners={banners} notify={notify} />
        )}
        {tab === 'orders' && (
          <OrdersManager
            orders={orders}
            currencySymbol={siteSettings.currencySymbol}
            notify={notify}
          />
        )}
        {tab === 'customers' && (
          <CustomersManager
            customers={customers}
            orders={orders}
            currencySymbol={siteSettings.currencySymbol}
            notify={notify}
          />
        )}
        {tab === 'chat' && (
          <AdminChatInbox
            conversations={conversations}
            adminUid={user.uid}
            adminName={user.displayName || 'Admin'}
            notify={notify}
          />
        )}
        {tab === 'chatbot' && (
          <AdminChatbotTab faqs={chatbotFaqs} notify={notify} />
        )}
        {tab === 'settings' && (
          <SiteSettingsTab settings={siteSettings} notify={notify} />
        )}
        {tab === 'payments' && (
          <PaymentSettingsTab settings={paymentSettings} notify={notify} />
        )}
        {tab === 'admins' && (
          <AdminAccessTab
            adminEmails={adminEmails}
            currentUserUid={user.uid}
            currentUserEmail={user.email || ''}
            notify={notify}
          />
        )}
      </main>
    </div>
  );
}

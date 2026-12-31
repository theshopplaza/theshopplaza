import { useEffect, useState, type FormEvent } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../context/StoreContext';
import { db } from '../lib/firebase';
import {
  formatCurrency,
  formatTimestamp,
  getRecentOrderRefs,
  normalizeOrderNumber,
} from '../lib/validation';
import {
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type OrderTracking,
  type RecentOrderRef,
} from '../types';
import { SmartImage } from '../components/SmartImage';

const STATUS_STEPS: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export function ProfilePage() {
  const { siteSettings, navigate, notify } = useStore();

  const [orderSearchInput, setOrderSearchInput] = useState('');
  const [activeSearchId, setActiveSearchId] = useState('');
  const [searching, setSearching] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState<OrderTracking | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<RecentOrderRef[]>([]);

  useEffect(() => {
    setRecentOrders(getRecentOrderRefs());
  }, []);

  const lookupOrderById = async (rawId: string) => {
    const normalized = normalizeOrderNumber(rawId);
    if (!normalized) {
      setHasSearched(false);
      setActiveSearchId('');
      setTrackedOrder(null);
      setSearchError('');
      return;
    }

    if (normalized.length < 3) {
      setSearchError('Please enter a valid Order ID (at least 3 characters).');
      return;
    }

    setOrderSearchInput(normalized);
    setActiveSearchId(normalized);
    setSearching(true);
    setSearchError('');
    setHasSearched(true);

    try {
      // Exact single-document lookup on strictly non-PII /orderTracking/{orderNumber}
      const snap = await getDoc(doc(db, 'orderTracking', normalized));
      if (!snap.exists()) {
        setTrackedOrder(null);
      } else {
        setTrackedOrder(snap.data() as OrderTracking);
      }
    } catch {
      setTrackedOrder(null);
      setSearchError('Unable to look up this Order ID right now. Please check the ID and try again.');
    } finally {
      setSearching(false);
    }
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await lookupOrderById(orderSearchInput);
  };

  const clearSearch = () => {
    setOrderSearchInput('');
    setActiveSearchId('');
    setTrackedOrder(null);
    setHasSearched(false);
    setSearchError('');
  };

  const copyOrderId = async (orderNumber: string) => {
    try {
      await navigator.clipboard?.writeText(orderNumber);
      setCopiedId(orderNumber);
      notify(`Copied Order ID ${orderNumber}`, 'success');
      window.setTimeout(() => setCopiedId((prev) => (prev === orderNumber ? null : prev)), 1800);
    } catch {
      notify(orderNumber);
    }
  };

  const formatSavedDate = (ms: number) => {
    try {
      return new Date(ms).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return 'Recent';
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      {/* Page Heading */}
      <div className="space-y-2 border-b border-[#E6E6E2] pb-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#15803D]">
          <Package className="w-4 h-4" strokeWidth={2} />
          Order Tracking
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0E241C]">
          Track Your Order
        </h1>
        <p className="text-sm text-[#52665D] max-w-xl">
          No login required. Enter your unique Order ID from checkout to securely view live delivery status and order items.
        </p>
      </div>

      {/* Secure Order ID Search Card */}
      <div className="bg-white rounded-[28px] border border-[#E6E6E2] p-6 sm:p-8 soft-card-shadow space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#52665D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={orderSearchInput}
              onChange={(e) => setOrderSearchInput(e.target.value)}
              maxLength={40}
              placeholder="Enter Order ID (e.g. SP-8F3K9M2A)"
              aria-label="Order ID"
              className="w-full h-12 pl-11 pr-10 rounded-full bg-[#F7F7F5] border border-[#E6E6E2] text-sm font-mono text-[#0E241C] uppercase placeholder:normal-case placeholder:font-sans placeholder:text-[#52665D]/70 focus:outline-none focus:border-[#16A34A] focus:bg-white transition-colors"
            />
            {orderSearchInput && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear Order ID search"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#52665D] hover:text-[#0E241C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="h-12 px-7 rounded-full bg-[#16A34A] text-white text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#15803D] disabled:opacity-50 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap forest-glow-shadow"
          >
            {searching ? 'Checking...' : 'Track Order'}
          </button>
        </form>

        <div className="flex items-center gap-2 text-xs text-[#52665D]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
          <span>For privacy, personal contact details are never shown on public tracking lookup.</span>
        </div>

        {searchError && (
          <p className="p-3 rounded-xl bg-[#9F3A2F]/10 border border-[#9F3A2F]/25 text-xs text-[#9F3A2F]">
            {searchError}
          </p>
        )}
      </div>

      {/* Lookup Results */}
      <AnimatePresence mode="wait">
        {searching && (
          <motion.div
            key="loading"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white rounded-[28px] border border-[#E6E6E2] p-6 sm:p-8 soft-card-shadow animate-pulse space-y-4"
          >
            <div className="h-6 w-48 bg-[#E6E6E2] rounded-full" />
            <div className="grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-2 bg-[#E6E6E2] rounded-full" />
              ))}
            </div>
            <div className="h-16 bg-[#F7F7F5] rounded-2xl" />
          </motion.div>
        )}

        {!searching && hasSearched && !trackedOrder && !searchError && (
          <motion.div
            key="not-found"
            initial={{ opacity: 0, y: 12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white rounded-[28px] border border-[#E6E6E2] soft-card-shadow py-14 px-6 text-center space-y-4"
          >
            <Package className="w-10 h-10 text-[#52665D]/40 mx-auto" strokeWidth={1.4} />
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#0E241C]">No matching order found</h2>
              <p className="text-sm text-[#52665D] max-w-md mx-auto">
                We couldn&apos;t find an order with ID{' '}
                <span className="font-mono font-semibold text-[#0E241C]">{activeSearchId}</span>. Please double-check the code from your confirmation screen.
              </p>
            </div>
            <button
              type="button"
              onClick={clearSearch}
              className="px-6 py-2.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Try Another Order ID
            </button>
          </motion.div>
        )}

        {!searching && trackedOrder && (
          <motion.article
            key={trackedOrder.orderNumber}
            initial={{ opacity: 0, y: 14, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white rounded-[28px] border border-[#E6E6E2] p-6 sm:p-8 soft-card-shadow space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6E6E2] pb-5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#52665D]">
                  <span className="font-mono text-base font-bold text-[#0E241C] tracking-wide">
                    {trackedOrder.orderNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyOrderId(trackedOrder.orderNumber)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] hover:text-[#16A34A] cursor-pointer"
                  >
                    {copiedId === trackedOrder.orderNumber ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === trackedOrder.orderNumber ? 'Copied' : 'Copy ID'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#52665D]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {formatTimestamp(trackedOrder.createdAt)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {trackedOrder.district}
                  </span>
                  <span className="uppercase font-semibold">{trackedOrder.paymentMethod}</span>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1">
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
                    trackedOrder.status === 'cancelled'
                      ? 'bg-[#9F3A2F]/10 text-[#9F3A2F]'
                      : trackedOrder.status === 'delivered'
                      ? 'bg-[#ECFDF3] text-[#15803D]'
                      : 'bg-[#F7F7F5] text-[#0E241C]'
                  }`}
                >
                  {ORDER_STATUS_LABELS[trackedOrder.status]}
                </span>
                <p className="font-mono tabular-nums text-lg font-extrabold text-[#15803D]">
                  {formatCurrency(trackedOrder.total, siteSettings.currencySymbol)}
                </p>
              </div>
            </div>

            {/* Live Progress Bar */}
            {trackedOrder.status !== 'cancelled' && (
              <div className="space-y-3">
                <div className="grid grid-cols-5 gap-2">
                  {STATUS_STEPS.map((st, idx) => {
                    const stepIdx = STATUS_STEPS.indexOf(trackedOrder.status);
                    const reached = idx <= stepIdx;
                    return (
                      <div key={st} className="space-y-2">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{
                            duration: 0.4,
                            delay: idx * 0.06,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          style={{ transformOrigin: 'left' }}
                          className={`h-2 rounded-full w-full ${
                            reached ? 'bg-[#16A34A]' : 'bg-[#E6E6E2]'
                          }`}
                        />
                        <p
                          className={`text-[11px] truncate ${
                            reached ? 'text-[#0E241C] font-bold' : 'text-[#52665D]'
                          }`}
                        >
                          {ORDER_STATUS_LABELS[st]}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ordered Items */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#52665D]">
                Ordered Items
              </h3>
              <div className="divide-y divide-[#E6E6E2] border-y border-[#E6E6E2]">
                {trackedOrder.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="py-3 flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-xl bg-[#F7F7F5] overflow-hidden shrink-0">
                      <SmartImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#0E241C] truncate">{item.name}</p>
                      <p className="text-xs text-[#52665D] font-mono tabular-nums">
                        Qty {item.quantity} × {formatCurrency(item.unitPrice, siteSettings.currencySymbol)}
                      </p>
                    </div>
                    <p className="font-mono tabular-nums text-sm font-bold text-[#0E241C] shrink-0">
                      {formatCurrency(item.lineTotal, siteSettings.currencySymbol)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-1.5 text-sm max-w-xs ml-auto">
              <div className="flex justify-between text-[#52665D]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(trackedOrder.subtotal, siteSettings.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between text-[#52665D]">
                <span>Delivery</span>
                <span className="font-mono tabular-nums">
                  {trackedOrder.shippingFee === 0
                    ? 'Complimentary'
                    : formatCurrency(trackedOrder.shippingFee, siteSettings.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E6E6E2] font-bold text-[#0E241C]">
                <span>Total</span>
                <span className="font-mono tabular-nums text-[#15803D]">
                  {formatCurrency(trackedOrder.total, siteSettings.currencySymbol)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={clearSearch}
                className="text-xs font-semibold text-[#52665D] hover:text-[#0E241C] cursor-pointer"
              >
                Clear Lookup
              </button>
              <button
                type="button"
                onClick={() => navigate('products')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Continue Shopping
              </button>
            </div>
          </motion.article>
        )}
      </AnimatePresence>

      {/* Recent Orders Placed on This Device */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-[#0E241C]">Recent Orders on This Device</h2>
          {recentOrders.length > 0 && (
            <span className="text-xs text-[#52665D] font-mono tabular-nums">
              {recentOrders.length} saved
            </span>
          )}
        </div>

        {recentOrders.length === 0 ? (
          <div className="bg-white rounded-[24px] border border-[#E6E6E2] soft-card-shadow p-8 text-center space-y-3">
            <p className="text-sm text-[#52665D]">
              When you place an order, its Order ID is automatically saved here for quick one-tap tracking.
            </p>
            <button
              type="button"
              onClick={() => navigate('products')}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Explore Products
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {recentOrders.map((ref) => {
              const active = trackedOrder?.orderNumber === ref.orderNumber;
              return (
                <div
                  key={ref.orderNumber}
                  className={`bg-white rounded-[22px] border p-5 soft-card-shadow flex items-center justify-between gap-4 transition-colors ${
                    active ? 'border-[#16A34A]' : 'border-[#E6E6E2]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#0E241C] truncate">
                        {ref.orderNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyOrderId(ref.orderNumber)}
                        aria-label={`Copy Order ID ${ref.orderNumber}`}
                        className="text-[#15803D] hover:text-[#16A34A] cursor-pointer"
                      >
                        {copiedId === ref.orderNumber ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-[#52665D]">
                      {formatSavedDate(ref.createdAtMs)} ·{' '}
                      <span className="uppercase">{ref.paymentMethod}</span> ·{' '}
                      <span className="font-mono tabular-nums font-semibold text-[#0E241C]">
                        {formatCurrency(ref.total, siteSettings.currencySymbol)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => lookupOrderById(ref.orderNumber)}
                    className="px-4 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    Track
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

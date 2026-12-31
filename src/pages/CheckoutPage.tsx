import { useState, type FormEvent } from 'react';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { ArrowLeft, Check, CheckCircle2, Copy, Info, Lock, Upload, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType, uploadImageToStorage } from '../lib/firebase';
import {
  checkoutSchema,
  effectivePrice,
  formatCurrency,
  generateOrderNumber,
  makeSafeDocId,
  saveRecentOrderRef,
} from '../lib/validation';
import {
  BANGLADESH_DISTRICTS,
  type OrderItem,
  type PaymentAccountType,
  type PaymentMethod,
} from '../types';
import { SmartImage } from '../components/SmartImage';

interface OrderConfirmation {
  orderNumber: string;
  total: number;
  paymentMethod: PaymentMethod;
  district: string;
}

export function CheckoutPage() {
  const {
    user,
    profile,
    cartDetails,
    cartSubtotal,
    shippingFee,
    cartTotal,
    clearCart,
    siteSettings,
    paymentSettings,
    usingPreviewCatalog,
    navigate,
    notify,
  } = useStore();

  const [customerName, setCustomerName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [district, setDistrict] = useState(profile?.district || 'Dhaka');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentScreenshotUrl, setPaymentScreenshotUrl] = useState('');
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [copiedPaymentNumber, setCopiedPaymentNumber] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  const allPaymentOptions: Array<{
    id: PaymentMethod;
    label: string;
    enabled: boolean;
    mode: string;
    number?: string;
    accountType?: PaymentAccountType;
    instructions: string;
  }> = [
    {
      id: 'COD',
      label: 'Cash on Delivery',
      enabled: paymentSettings.codEnabled,
      mode: 'active',
      instructions: paymentSettings.codInstructions,
    },
    {
      id: 'bkash',
      label: 'bKash',
      enabled: paymentSettings.bkashEnabled,
      mode: paymentSettings.bkashMode,
      number: paymentSettings.bkashNumber,
      accountType: paymentSettings.bkashAccountType || 'Personal',
      instructions: paymentSettings.bkashInstructions,
    },
    {
      id: 'nagad',
      label: 'Nagad',
      enabled: paymentSettings.nagadEnabled,
      mode: paymentSettings.nagadMode,
      number: paymentSettings.nagadNumber,
      accountType: paymentSettings.nagadAccountType || 'Personal',
      instructions: paymentSettings.nagadInstructions,
    },
    {
      id: 'rocket',
      label: 'Rocket',
      enabled: paymentSettings.rocketEnabled,
      mode: paymentSettings.rocketMode,
      number: paymentSettings.rocketNumber,
      accountType: paymentSettings.rocketAccountType || 'Personal',
      instructions: paymentSettings.rocketInstructions,
    },
  ];
  const paymentOptions = allPaymentOptions.filter((o) => o.enabled);

  const activePayment = paymentOptions.find((o) => o.id === paymentMethod) ?? paymentOptions[0];

  const handleCopyPaymentNumber = async (num: string) => {
    try {
      await navigator.clipboard?.writeText(num);
      setCopiedPaymentNumber(true);
      notify(`Copied payment number ${num}`, 'success');
      window.setTimeout(() => setCopiedPaymentNumber(false), 1800);
    } catch {
      notify(num);
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingScreenshot(true);
    try {
      const url = await uploadImageToStorage(file, 'catalog');
      setPaymentScreenshotUrl(url);
      notify('Payment screenshot uploaded!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not upload screenshot.', 'error');
    } finally {
      setUploadingScreenshot(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (cartDetails.length === 0) {
      setFormError('Your shopping bag is empty.');
      return;
    }

    if (usingPreviewCatalog) {
      setFormError(
        'Store catalog is still in preview mode. An administrator must initialize the live Firestore catalog inside the Admin Panel before accepting orders.'
      );
      return;
    }

    const selectedMethod = activePayment?.id ?? paymentMethod;
    const parsed = checkoutSchema.safeParse({
      customerName,
      phone,
      address,
      district,
      deliveryNotes,
      paymentMethod: selectedMethod,
      paymentReference,
      paymentScreenshotUrl,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check your delivery details.');
      return;
    }

    if (
      selectedMethod !== 'COD' &&
      activePayment?.number?.trim() &&
      !parsed.data.paymentReference.trim()
    ) {
      setFormError(`Please enter your ${activePayment.label} Transaction ID to submit payment.`);
      return;
    }

    setSubmitting(true);
    try {
      const orderId = makeSafeDocId('ord');
      const orderNumber = generateOrderNumber();

      const finalTotal = await runTransaction(db, async (tx) => {
        const orderItems: OrderItem[] = [];
        let authoritativeSubtotal = 0;

        // Read all product documents first (Firestore transaction requirement)
        const snaps = await Promise.all(
          cartDetails.map((row) => tx.get(doc(db, 'products', row.product.id)))
        );

        snaps.forEach((snap, idx) => {
          const row = cartDetails[idx];
          if (!snap.exists()) {
            throw new Error(`Product "${row.product.name}" is no longer available.`);
          }
          const data = snap.data();
          if (!data.isActive) {
            throw new Error(`"${data.name}" is currently unavailable.`);
          }
          if (data.stock < row.item.quantity) {
            throw new Error(`Only ${data.stock} left in stock for "${data.name}".`);
          }
          const unitPrice = effectivePrice(Number(data.regularPrice), Number(data.discountPrice));
          const lineTotal = unitPrice * row.item.quantity;
          authoritativeSubtotal += lineTotal;

          orderItems.push({
            productId: snap.id,
            name: String(data.name).slice(0, 140),
            sku: String(data.sku || '').slice(0, 64),
            imageUrl: Array.isArray(data.images) && data.images[0] ? String(data.images[0]) : '',
            unitPrice,
            quantity: row.item.quantity,
            lineTotal,
          });
        });

        const authoritativeShipping =
          siteSettings.freeShippingThreshold > 0 &&
          authoritativeSubtotal >= siteSettings.freeShippingThreshold
            ? 0
            : siteSettings.shippingFeeStandard;

        const computedTotal = authoritativeSubtotal + authoritativeShipping;

        // Atomically decrement stock & increment soldCount
        snaps.forEach((snap, idx) => {
          const row = cartDetails[idx];
          const data = snap.data()!;
          tx.update(doc(db, 'products', snap.id), {
            stock: Number(data.stock) - row.item.quantity,
            soldCount: Number(data.soldCount || 0) + row.item.quantity,
            updatedAt: serverTimestamp(),
          });
        });

        const isManualMfs =
          parsed.data.paymentMethod !== 'COD' && parsed.data.paymentReference.trim().length > 0;

        const paymentStatus = isManualMfs ? 'verification_required' : 'pending';

        tx.set(doc(db, 'orders', orderId), {
          orderNumber,
          userId: user ? user.uid : 'guest',
          customerName: parsed.data.customerName,
          customerEmail: (user?.email || 'guest@theshopplaza.example').slice(0, 200),
          phone: parsed.data.phone,
          address: parsed.data.address,
          district: parsed.data.district,
          deliveryNotes: parsed.data.deliveryNotes,
          items: orderItems,
          subtotal: authoritativeSubtotal,
          shippingFee: authoritativeShipping,
          total: computedTotal,
          paymentMethod: parsed.data.paymentMethod,
          paymentStatus,
          paymentReference: parsed.data.paymentReference,
          paymentScreenshotUrl: parsed.data.paymentScreenshotUrl || '',
          status: 'pending',
          stockRestored: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Strictly non-PII public lookup document keyed by Order ID
        tx.set(doc(db, 'orderTracking', orderNumber), {
          orderNumber,
          orderId,
          district: parsed.data.district,
          items: orderItems,
          subtotal: authoritativeSubtotal,
          shippingFee: authoritativeShipping,
          total: computedTotal,
          paymentMethod: parsed.data.paymentMethod,
          paymentStatus,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        return computedTotal;
      });

      saveRecentOrderRef({
        orderNumber,
        total: finalTotal,
        paymentMethod: parsed.data.paymentMethod,
        createdAtMs: Date.now(),
      });

      clearCart();
      setConfirmation({
        orderNumber,
        total: finalTotal,
        paymentMethod: parsed.data.paymentMethod,
        district: parsed.data.district,
      });
      notify(`Order ${orderNumber} confirmed`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to place order right now.';
      setFormError(msg);
      if (msg.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.WRITE, 'orders');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="bg-white rounded-[28px] border border-[#E6E6E2] p-8 sm:p-12 text-center soft-card-shadow space-y-6">
          <CheckCircle2 className="w-12 h-12 text-[#16A34A] mx-auto" strokeWidth={1.6} />
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#15803D]">Order Received</p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0E241C] tracking-tight">
              Thank you for your order
            </h1>
            <p className="text-sm text-[#52665D]">
              Save your Order ID below and enter it inside <strong className="text-[#0E241C]">Track Order</strong> anytime to check live delivery status — no login required.
            </p>
          </div>

          <div className="inline-flex items-center gap-3 px-5 py-3 rounded-full bg-[#ECFDF3] border border-[#DCFCE7] mx-auto">
            <span className="font-mono text-base font-bold text-[#0E241C] tracking-wide">
              {confirmation.orderNumber}
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard?.writeText(confirmation.orderNumber);
                  notify(`Copied Order ID ${confirmation.orderNumber}`, 'success');
                } catch {
                  notify(confirmation.orderNumber);
                }
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:text-[#16A34A] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
          </div>

          <div className="border-y border-[#E6E6E2] py-5 grid grid-cols-2 gap-4 text-left text-sm max-w-sm mx-auto">
            <div>
              <p className="text-xs text-[#52665D]">Payment Method</p>
              <p className="font-semibold text-[#0E241C] uppercase">{confirmation.paymentMethod}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#52665D]">Order Total</p>
              <p className="font-mono tabular-nums font-bold text-[#15803D]">
                {formatCurrency(confirmation.total, siteSettings.currencySymbol)}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="px-7 py-3 rounded-full bg-[#16A34A] text-white text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#15803D] transition-colors cursor-pointer forest-glow-shadow"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => navigate('products')}
              className="px-7 py-3 rounded-full border border-[#E6E6E2] bg-white text-[#0E241C] text-xs font-semibold uppercase tracking-[0.06em] hover:border-[#16A34A] transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="space-y-2 border-b border-[#E6E6E2] pb-5">
        <button
          type="button"
          onClick={() => navigate('products')}
          className="inline-flex items-center gap-2 text-xs text-[#52665D] hover:text-[#0E241C] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Continue Shopping
        </button>
        <h1 className="font-serif text-4xl font-normal text-[#0E241C]">Checkout</h1>
      </div>

      {cartDetails.length === 0 ? (
        <div className="bg-white border border-[#E6E6E2] soft-card-shadow py-16 text-center space-y-4">
          <p className="font-serif text-2xl text-[#0E241C]">Your bag is currently empty</p>
          <button
            type="button"
            onClick={() => navigate('products')}
            className="px-6 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Customer Details & Payment */}
          <div className="lg:col-span-7 space-y-8">
            <section className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 sm:p-8 space-y-5">
              <h2 className="font-serif text-2xl text-[#0E241C]">Delivery Information</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#52665D]">Full Name</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Tariq Hasan"
                    className="w-full h-11 px-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm focus:outline-none focus:border-[#16A34A]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#52665D]">Phone Number</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+880 17XX-XXXXXX"
                    className="w-full h-11 px-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm font-mono focus:outline-none focus:border-[#16A34A]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#52665D]">Complete Address</span>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House, road, apartment, area"
                  className="w-full p-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm focus:outline-none focus:border-[#16A34A]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#52665D]">District</span>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full h-11 px-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm focus:outline-none focus:border-[#16A34A]"
                  >
                    {BANGLADESH_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#52665D]">Delivery Notes (optional)</span>
                  <input
                    type="text"
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="Gate code or preferred time"
                    className="w-full h-11 px-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm focus:outline-none focus:border-[#16A34A]"
                  />
                </label>
              </div>
            </section>

            {/* Payment Selection */}
            <section className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 sm:p-8 space-y-5">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl text-[#0E241C]">Payment Method</h2>
                <p className="text-xs text-[#52665D]">
                  Select how you would like to settle your order.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {paymentOptions.map((opt) => {
                  const selected = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`py-3 px-3 border text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#16A34A] text-white border-[#16A34A]'
                          : 'bg-[#F7F7F5] text-[#0E241C] border-[#E6E6E2] hover:border-[#16A34A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {activePayment && (
                <div className="p-5 bg-[#F7F7F5] border border-[#E6E6E2] rounded-2xl space-y-4 text-xs text-[#52665D]">
                  <div className="flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#0E241C]">
                          {activePayment.id === 'COD'
                            ? 'Cash on Delivery'
                            : `${activePayment.label} Payment`}
                        </p>
                        {activePayment.id !== 'COD' && activePayment.accountType && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF3] border border-[#BBF7D0] text-[11px] font-bold text-[#15803D]">
                            Account Type: {activePayment.accountType}
                          </span>
                        )}
                      </div>

                      {activePayment.id !== 'COD' && (
                        activePayment.number?.trim() ? (
                          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-[#E6E6E2]">
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-[11px] text-[#52665D]">Payment Number</p>
                              <p className="font-mono text-base font-extrabold text-[#0E241C] tracking-wide">
                                {activePayment.number}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyPaymentNumber(activePayment.number!)}
                              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                            >
                              {copiedPaymentNumber ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy Number
                                </>
                              )}
                            </button>
                          </div>
                        ) : (
                          <p className="p-3 rounded-xl bg-white border border-[#E6E6E2] text-[#9F3A2F] font-medium">
                            {activePayment.label} payment number has not been configured yet by the store admin.
                          </p>
                        )
                      )}

                      <p className="leading-relaxed">{activePayment.instructions}</p>
                    </div>
                  </div>

                  {activePayment.id !== 'COD' && (
                    <div className="space-y-3 pt-3 border-t border-[#E6E6E2]">
                      <label className="block space-y-1.5">
                        <span className="text-[#0E241C] font-semibold">
                          Transaction ID (TrxID) {activePayment.number?.trim() ? '*' : '(optional)'}
                        </span>
                        <input
                          type="text"
                          value={paymentReference}
                          onChange={(e) => setPaymentReference(e.target.value)}
                          placeholder="e.g. TRX98AB12CD"
                          className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6E6E2] text-xs font-mono text-[#0E241C] focus:outline-none focus:border-[#16A34A]"
                        />
                      </label>

                      <div className="space-y-2">
                        <span className="block text-[#0E241C] font-semibold">
                          Payment Screenshot (optional)
                        </span>
                        {paymentScreenshotUrl ? (
                          <div className="inline-flex items-center gap-3 p-2 rounded-xl bg-white border border-[#E6E6E2]">
                            <img
                              src={paymentScreenshotUrl}
                              alt="Uploaded payment proof"
                              className="w-16 h-16 rounded-lg object-cover border border-[#E6E6E2]"
                            />
                            <div className="space-y-1 pr-2">
                              <p className="text-[11px] font-semibold text-[#15803D]">
                                Screenshot attached
                              </p>
                              <button
                                type="button"
                                onClick={() => setPaymentScreenshotUrl('')}
                                className="inline-flex items-center gap-1 text-[11px] text-[#9F3A2F] hover:underline cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                Remove
                              </button>
                            </div>
                          </div>
                        ) : (
                          <label className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-white border border-[#E6E6E2] hover:border-[#16A34A] text-xs font-semibold text-[#0E241C] cursor-pointer transition-colors">
                            <Upload className="w-3.5 h-3.5 text-[#16A34A]" />
                            {uploadingScreenshot ? 'Uploading Screenshot...' : 'Upload Payment Screenshot'}
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingScreenshot}
                              onChange={handleScreenshotUpload}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Order Summary */}
          <aside className="lg:col-span-5 bg-white border border-[#E6E6E2] soft-card-shadow p-6 sm:p-8 space-y-5 lg:sticky lg:top-28">
            <h2 className="font-serif text-2xl text-[#0E241C]">Order Summary</h2>

            <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
              {cartDetails.map(({ item, product, lineTotal }) => (
                <div key={item.productId} className="flex gap-3 items-center">
                  <div className="w-16 h-16 bg-[#E6F6EE] shrink-0 overflow-hidden">
                    <SmartImage
                      src={product.images[0]}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0F3A2B] truncate">{product.name}</p>
                    <p className="text-xs text-[#5C7268] font-mono tabular-nums">
                      Qty {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-mono tabular-nums text-[#0F3A2B] shrink-0">
                    {formatCurrency(lineTotal, siteSettings.currencySymbol)}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-[#E6E6E2] pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-[#52665D]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(cartSubtotal, siteSettings.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between text-[#52665D]">
                <span>Delivery ({district})</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0
                    ? 'Complimentary'
                    : formatCurrency(shippingFee, siteSettings.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E6E6E2] text-base font-bold text-[#0E241C]">
                <span>Total</span>
                <span className="font-mono tabular-nums text-[#15803D]">
                  {formatCurrency(cartTotal, siteSettings.currencySymbol)}
                </span>
              </div>
            </div>

            {formError && (
              <p className="p-3 bg-[#9F3A2F]/10 border border-[#9F3A2F]/30 text-xs text-[#9F3A2F]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || uploadingScreenshot}
              className="w-full py-3.5 px-5 bg-[#16A34A] text-white text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 cursor-pointer forest-glow-shadow"
            >
              <Lock className="w-3.5 h-3.5" />
              {submitting
                ? 'Submitting Order...'
                : uploadingScreenshot
                ? 'Uploading Screenshot...'
                : activePayment && activePayment.id !== 'COD'
                ? 'Submit Payment & Place Order'
                : 'Place Order'}
            </button>
          </aside>
        </form>
      )}
    </div>
  );
}

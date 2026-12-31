import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/validation';
import { SmartImage } from './SmartImage';

export function CartDrawer() {
  const {
    cartOpen,
    setCartOpen,
    cartDetails,
    cartSubtotal,
    shippingFee,
    cartTotal,
    updateCartQuantity,
    removeFromCart,
    siteSettings,
    navigate,
  } = useStore();

  const freeThreshold = siteSettings.freeShippingThreshold;
  const remainingForFree = Math.max(0, freeThreshold - cartSubtotal);
  const progress = freeThreshold > 0 ? Math.min(100, (cartSubtotal / freeThreshold) * 100) : 100;

  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 z-50 bg-[#0B2E22]/40 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-[#F7F7F5] flex flex-col sm:rounded-l-[28px] overflow-hidden shadow-2xl"
            aria-label="Shopping bag"
          >
            <div className="px-6 h-16 border-b border-[#E6E6E2] flex items-center justify-between shrink-0 bg-white">
              <h2 className="text-xl font-bold text-[#0E241C]">
                Your Cart{' '}
                <span className="font-mono text-sm font-medium text-[#15803D] tabular-nums">
                  ({cartDetails.reduce((s, r) => s + r.item.quantity, 0)})
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close bag"
                className="w-9 h-9 rounded-full bg-[#F7F7F5] flex items-center justify-center text-[#0E241C] hover:bg-[#ECFDF3] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {freeThreshold > 0 && cartDetails.length > 0 && (
              <div className="px-6 py-3 bg-[#ECFDF3] border-b border-[#E6E6E2] space-y-2">
                <p className="text-xs font-medium text-[#0E241C]">
                  {remainingForFree > 0
                    ? `Add ${formatCurrency(remainingForFree, siteSettings.currencySymbol)} more for free delivery.`
                    : 'Your order qualifies for free delivery!'}
                </p>
                <div className="h-1.5 w-full rounded-full bg-white overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3">
              {cartDetails.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-4 py-12">
                  <div className="w-16 h-16 rounded-full bg-[#ECFDF3] flex items-center justify-center text-[#15803D]">
                    <ShoppingBag className="w-7 h-7" strokeWidth={1.6} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-lg font-bold text-[#0E241C]">Your cart is empty</p>
                    <p className="text-xs text-[#52665D] max-w-[220px]">
                      Browse our collection to add favorites to your cart.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('products');
                    }}
                    className="mt-2 px-7 py-3 rounded-full bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D] transition-colors cursor-pointer forest-glow-shadow"
                  >
                    Explore Catalog
                  </button>
                </div>
              ) : (
                cartDetails.map(({ item, product, unitPrice, lineTotal }) => (
                  <div
                    key={item.productId}
                    className="flex gap-3.5 p-3 bg-white rounded-2xl border border-[#E6E6E2] soft-card-shadow"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        navigate('product-detail', { productId: product.id });
                      }}
                      className="w-20 h-20 rounded-xl bg-[#F7F7F5] shrink-0 overflow-hidden cursor-pointer"
                    >
                      <SmartImage
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-[#5C7268]">
                            {product.categoryName}
                          </p>
                          <p className="text-sm font-bold text-[#0E241C] truncate">
                            {product.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="p-1 text-[#5C7268] hover:text-[#B42318] transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div className="inline-flex items-center rounded-full border border-[#E6E6E2] bg-[#F7F7F5] p-0.5">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(product.id, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={item.quantity >= product.stock}
                            onClick={() => updateCartQuantity(product.id, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="w-7 h-7 rounded-full flex items-center justify-center bg-[#16A34A] hover:bg-[#15803D] text-white disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="text-right font-mono tabular-nums">
                          <p className="text-sm font-bold text-[#15803D]">
                            {formatCurrency(lineTotal, siteSettings.currencySymbol)}
                          </p>
                          {item.quantity > 1 && (
                            <p className="text-[10px] text-[#52665D]">
                              {formatCurrency(unitPrice, siteSettings.currencySymbol)} each
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cartDetails.length > 0 && (
              <div className="px-6 py-5 border-t border-[#E6E6E2] bg-white space-y-4 shrink-0">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#52665D]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(cartSubtotal, siteSettings.currencySymbol)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#52665D]">
                    <span>Delivery</span>
                    <span className="font-mono tabular-nums">
                      {shippingFee === 0
                        ? 'Free'
                        : formatCurrency(shippingFee, siteSettings.currencySymbol)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2.5 border-t border-[#E6E6E2] font-bold text-[#0E241C]">
                    <span>Total</span>
                    <span className="font-mono tabular-nums text-base text-[#15803D]">
                      {formatCurrency(cartTotal, siteSettings.currencySymbol)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate('checkout');
                  }}
                  className="w-full py-3.5 px-5 rounded-full bg-[#16A34A] text-white text-sm font-bold hover:bg-[#15803D] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer forest-glow-shadow"
                >
                  Proceed to Checkout
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

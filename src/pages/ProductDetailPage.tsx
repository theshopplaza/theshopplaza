import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { discountPercent, effectivePrice, formatCurrency } from '../lib/validation';
import { SmartImage } from '../components/SmartImage';
import { ProductCard } from '../components/ProductCard';

export function ProductDetailPage() {
  const {
    products,
    selectedProductId,
    navigate,
    addToCart,
    siteSettings,
    isWishlisted,
    toggleWishlist,
    notify,
  } = useStore();
  const product = products.find((p) => p.id === selectedProductId) ?? null;

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const related = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id)
      .sort((a, b) => (a.categoryId === product.categoryId ? -1 : b.categoryId === product.categoryId ? 1 : 0))
      .slice(0, 3);
  }, [products, product]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <p className="text-3xl font-bold text-[#0E241C]">Product unavailable</p>
        <p className="text-sm text-[#5C7268]">This item could not be found in the current catalog.</p>
        <button
          type="button"
          onClick={() => navigate('products')}
          className="px-7 py-3 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer forest-glow-shadow"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  const price = effectivePrice(product.regularPrice, product.discountPrice);
  const pct = discountPercent(product.regularPrice, product.discountPrice);
  const outOfStock = product.stock <= 0;
  const images = product.images.length > 0 ? product.images : [''];
  const currentImg = images[activeImageIdx % images.length];
  const saved = isWishlisted(product.id);

  const handleShare = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      notify('Link copied to clipboard', 'success');
    } catch {
      notify('Ready to share');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Signature Mint Backdrop Image Card matching reference right phone */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative rounded-[32px] bg-white border border-[#E6E6E2] p-5 sm:p-8 soft-card-shadow overflow-hidden">
            {/* Floating top bar inside image card */}
            <div className="flex items-center justify-between mb-4">
              <button
                type="button"
                onClick={() => navigate('products')}
                aria-label="Back to catalog"
                className="w-11 h-11 rounded-2xl bg-[#F7F7F5] text-[#0E241C] flex items-center justify-center shadow-sm hover:bg-[#ECFDF3] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share product"
                className="w-11 h-11 rounded-2xl bg-[#F7F7F5] text-[#0E241C] flex items-center justify-center shadow-sm hover:bg-[#ECFDF3] transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-[4/3] w-full rounded-[24px] overflow-hidden bg-[#F7F7F5]">
              <SmartImage
                src={currentImg}
                alt={product.name}
                fallbackTitle={product.name}
                className="w-full h-full object-cover object-center"
              />
            </div>

            {/* Overlapping White Price Card */}
            <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-8 sm:left-8 inline-flex flex-col bg-white rounded-[22px] border border-[#E6E6E2] px-5 py-3.5 shadow-md">
              <span className="text-xs font-medium text-[#52665D]">Price</span>
              <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                <span className="text-2xl font-extrabold text-[#15803D]">
                  {formatCurrency(price, siteSettings.currencySymbol)}
                </span>
                {pct > 0 && (
                  <span className="text-xs text-[#52665D] line-through">
                    {formatCurrency(product.regularPrice, siteSettings.currencySymbol)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
              {images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImageIdx(i)}
                  className={`aspect-square rounded-2xl bg-[#F7F7F5] border-2 overflow-hidden cursor-pointer transition-colors ${
                    i === activeImageIdx ? 'border-[#16A34A]' : 'border-transparent hover:border-[#16A34A]/50'
                  }`}
                >
                  <SmartImage src={img} alt={`${product.name} view ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Details & Purchase Module */}
        <div className="lg:col-span-5 bg-white rounded-[32px] border border-[#E6E6E2] p-6 sm:p-8 soft-card-shadow space-y-6">
          <div className="space-y-2 border-b border-[#E6E6E2] pb-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[#15803D] uppercase tracking-[0.06em]">
                {product.categoryName} {product.sku ? `· ${product.sku}` : ''}
              </p>
              {pct > 0 && (
                <span className="rounded-full bg-[#ECFDF3] text-[#15803D] px-2.5 py-0.5 text-[11px] font-bold">
                  Save {pct}%
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-[34px] font-extrabold text-[#0E241C] leading-tight tracking-tight">
              {product.name}
            </h1>

            <div className="flex items-center gap-1.5 pt-1 text-xs text-[#52665D]">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Star key={idx} className="w-3.5 h-3.5 fill-[#16A34A] text-[#16A34A]" />
              ))}
              <Star className="w-3.5 h-3.5 fill-[#E6E6E2] text-[#E6E6E2]" />
              <span className="ml-1 font-mono tabular-nums">({product.soldCount || 12} sold)</span>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-bold text-[#0E241C]">Description</h2>
            <p className="text-sm text-[#5C7268] leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          </div>

          <div className="space-y-4 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5C7268] font-medium">Stock Status</span>
              <span className={outOfStock ? 'font-bold text-[#B42318]' : 'font-bold text-[#0F3A2B]'}>
                {outOfStock ? 'Out of stock' : `${product.stock} available`}
              </span>
            </div>

            {!outOfStock && (
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5C7268]">Quantity</span>
                <div className="inline-flex items-center rounded-full bg-[#F7F7F5] border border-[#E6E6E2] p-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-bold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                    aria-label="Increase quantity"
                    className="w-9 h-9 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Heart + Full-width Rounded-Full Primary Green Add to Cart */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Save to favorites"
                className="w-14 h-14 rounded-2xl border border-[#E6E6E2] bg-[#F7F7F5] hover:bg-[#ECFDF3] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Heart
                  className={`w-5 h-5 ${saved ? 'fill-[#16A34A] text-[#16A34A]' : 'text-[#0E241C]'}`}
                />
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product.id, quantity, true)}
                className="flex-1 h-14 rounded-full bg-[#16A34A] text-white text-sm font-bold hover:bg-[#15803D] disabled:bg-[#E6E6E2] disabled:text-[#52665D] disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer forest-glow-shadow"
              >
                <ShoppingCart className="w-4 h-4" />
                Add to Cart
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                addToCart(product.id, quantity, false);
                navigate('checkout');
              }}
              className="w-full h-12 rounded-full border-2 border-[#16A34A] text-[#15803D] text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#ECFDF3] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Buy Now
            </button>
          </div>

          <div className="pt-4 border-t border-[#E6E6E2] space-y-2.5 text-xs text-[#52665D]">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[#15803D] shrink-0" />
              <span>
                Nationwide tracked delivery. Free above{' '}
                {formatCurrency(siteSettings.freeShippingThreshold, siteSettings.currencySymbol)}.
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
              <span>Cash on Delivery, bKash, Nagad, and Rocket supported.</span>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="space-y-6 pt-4 border-t border-[#E6E6E2]">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0E241C]">Related Picks</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

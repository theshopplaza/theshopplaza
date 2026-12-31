import { motion } from 'framer-motion';
import { Heart, Plus } from 'lucide-react';
import type { Product } from '../types';
import { useStore } from '../context/StoreContext';
import { discountPercent, effectivePrice, formatCurrency } from '../lib/validation';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { navigate, addToCart, siteSettings, isWishlisted, toggleWishlist } = useStore();
  const price = effectivePrice(product.regularPrice, product.discountPrice);
  const pct = discountPercent(product.regularPrice, product.discountPrice);
  const outOfStock = product.stock <= 0;
  const saved = isWishlisted(product.id);

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="group flex flex-col bg-white rounded-[24px] p-3 border border-[#E6E6E2] soft-card-shadow overflow-hidden"
    >
      {/* Soft Neutral Image Canvas */}
      <div className="relative aspect-[4/3] w-full rounded-[18px] bg-[#F7F7F5] overflow-hidden">
        <button
          type="button"
          onClick={() => navigate('product-detail', { productId: product.id })}
          className="w-full h-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]"
          aria-label={`View ${product.name}`}
        >
          <SmartImage
            src={product.images[0]}
            alt={product.name}
            fallbackTitle={product.name}
            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          />
        </button>

        {/* Heart Wishlist Icon */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={saved ? `Remove ${product.name} from favorites` : `Save ${product.name} to favorites`}
          className="absolute top-3 left-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-[#0E241C] hover:bg-white transition-colors shadow-sm cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${saved ? 'fill-[#16A34A] text-[#16A34A]' : 'text-[#0E241C]'}`}
            strokeWidth={1.9}
          />
        </button>

        {pct > 0 && !outOfStock && (
          <span className="absolute top-3 right-3 rounded-full bg-[#0F3A2B] text-white text-[11px] font-mono font-semibold tabular-nums px-2.5 py-0.5">
            -{pct}%
          </span>
        )}

        {outOfStock && (
          <span className="absolute inset-0 bg-white/65 backdrop-blur-[2px] flex items-center justify-center text-xs font-bold text-[#0E241C]">
            Sold Out
          </span>
        )}
      </div>

      {/* Card Body matching reference */}
      <div className="px-2 pt-3.5 pb-1.5 flex flex-col flex-1 gap-3">
        <div className="space-y-1 flex-1">
          <button
            type="button"
            onClick={() => navigate('product-detail', { productId: product.id })}
            className="text-left text-[15px] font-bold text-[#0E241C] leading-snug hover:text-[#15803D] transition-colors cursor-pointer line-clamp-1"
          >
            {product.name}
          </button>

          <p className="text-xs text-[#52665D]">
            {product.categoryName} · {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
          </p>
        </div>

        {/* Price Left + Circular Primary Green '+' Button Right */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex flex-col font-mono tabular-nums">
            <span className="text-[17px] font-bold text-[#15803D] leading-none">
              {formatCurrency(price, siteSettings.currencySymbol)}
            </span>
            {pct > 0 && (
              <span className="text-[11px] text-[#52665D] line-through mt-1">
                {formatCurrency(product.regularPrice, siteSettings.currencySymbol)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('product-detail', { productId: product.id })}
              className="px-3 h-10 rounded-full text-xs font-semibold text-[#0E241C] bg-[#F7F7F5] border border-[#E6E6E2] hover:bg-[#ECFDF3] hover:text-[#15803D] transition-colors cursor-pointer whitespace-nowrap"
            >
              Details
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(product.id, 1, true)}
              aria-label={`Add ${product.name} to cart`}
              className="w-10 h-10 rounded-full bg-[#16A34A] text-white flex items-center justify-center hover:bg-[#15803D] disabled:bg-[#E6E6E2] disabled:text-[#52665D] disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 active:scale-95 forest-glow-shadow"
            >
              <Plus className="w-5 h-5" strokeWidth={2.4} />
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-[24px] p-3 border border-[#E6E6E2] soft-card-shadow animate-pulse">
      <div className="aspect-[4/3] rounded-[18px] bg-[#EFEFEC]" />
      <div className="px-2 pt-3.5 pb-1.5 space-y-2.5">
        <div className="h-4 w-3/4 rounded-full bg-[#EFEFEC]" />
        <div className="h-3 w-1/2 rounded-full bg-[#EFEFEC]" />
        <div className="flex items-center justify-between pt-2">
          <div className="h-5 w-20 rounded-full bg-[#EFEFEC]" />
          <div className="h-10 w-10 rounded-full bg-[#EFEFEC]" />
        </div>
      </div>
    </div>
  );
}

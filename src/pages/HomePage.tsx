import {
  Briefcase,
  Clock,
  Flame,
  Lamp,
  Sparkles,
  Tag,
  Volume2,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HeroSlider } from '../components/HeroSlider';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';

function getCategoryIcon(slug: string, name: string) {
  const key = `${slug} ${name}`.toLowerCase();
  if (key.includes('watch') || key.includes('horolog') || key.includes('time')) return Clock;
  if (key.includes('lamp') || key.includes('light')) return Lamp;
  if (key.includes('audio') || key.includes('acoust') || key.includes('speak')) return Volume2;
  if (key.includes('leather') || key.includes('bag') || key.includes('tote')) return Briefcase;
  if (key.includes('scent') || key.includes('frag') || key.includes('perfum')) return Sparkles;
  return Flame;
}

export function HomePage() {
  const {
    banners,
    categories,
    products,
    siteSettings,
    catalogLoaded,
    navigate,
    usingPreviewCatalog,
    isAdmin,
  } = useStore();

  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 6);
  const latestProducts = [...products]
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
    .slice(0, 3);
  const popularProducts = [...products]
    .sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0))
    .filter((p) => p.isPopular || p.soldCount > 0)
    .slice(0, 3);
  const offerProducts = products
    .filter((p) => p.discountPrice > 0 && p.discountPrice < p.regularPrice)
    .slice(0, 3);

  return (
    <div className="space-y-10 sm:space-y-14 pb-6">
      <HeroSlider banners={banners} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {usingPreviewCatalog && isAdmin && (
          <div className="rounded-2xl border border-[#E6E6E2] bg-white p-5 soft-card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#0E241C]">
                Preview catalog active — initialize Firestore to publish live edits
              </p>
              <p className="text-xs text-[#52665D]">
                Open the Admin Panel to populate your live products, categories, banners, and store settings in one click.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="px-5 py-2.5 rounded-full bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D] transition-colors whitespace-nowrap shrink-0 cursor-pointer forest-glow-shadow"
            >
              Open Admin Panel
            </button>
          </div>
        )}

        {/* Signature Rounded Icon Category Tiles */}
        <section aria-label="Product categories" className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => navigate('products', { categoryId: 'all' })}
            className="flex flex-col items-center justify-center gap-2 w-[84px] h-[92px] sm:w-[98px] sm:h-[98px] rounded-[22px] bg-[#16A34A] hover:bg-[#15803D] text-white shrink-0 forest-glow-shadow cursor-pointer transition-all active:scale-95"
          >
            <Zap className="w-6 h-6" strokeWidth={1.9} />
            <span className="text-xs font-bold whitespace-nowrap">Popular</span>
          </button>

          {categories.map((cat) => {
            const Icon = getCategoryIcon(cat.slug, cat.name);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate('products', { categoryId: cat.id })}
                className="flex flex-col items-center justify-center gap-2 w-[84px] h-[92px] sm:w-[98px] sm:h-[98px] rounded-[22px] bg-white text-[#0E241C] border border-[#E6E6E2] soft-card-shadow hover:border-[#16A34A] hover:bg-[#ECFDF3] shrink-0 cursor-pointer transition-colors"
              >
                <Icon className="w-6 h-6 text-[#0E241C]" strokeWidth={1.8} />
                <span className="text-xs font-semibold truncate max-w-[78px]">{cat.name}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => navigate('products', { offersOnly: true })}
            className="flex flex-col items-center justify-center gap-2 w-[84px] h-[92px] sm:w-[98px] sm:h-[98px] rounded-[22px] bg-white text-[#0E241C] border border-[#E6E6E2] soft-card-shadow hover:border-[#16A34A] hover:bg-[#ECFDF3] shrink-0 cursor-pointer transition-colors"
          >
            <Tag className="w-6 h-6 text-[#15803D]" strokeWidth={1.8} />
            <span className="text-xs font-semibold whitespace-nowrap">Offers</span>
          </button>
        </section>

        {/* Top Picks / Featured */}
        {siteSettings.showFeaturedSection && (
          <section className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0E241C] tracking-tight">
                Top Picks
              </h2>
              <button
                type="button"
                onClick={() => navigate('products', { categoryId: 'all' })}
                className="text-sm font-semibold text-[#15803D] hover:text-[#16A34A] transition-colors whitespace-nowrap cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {!catalogLoaded
                ? Array.from({ length: 3 }).map((_, i) => <ProductCardSkeleton key={i} />)
                : (featuredProducts.length > 0 ? featuredProducts : products.slice(0, 3)).map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
            </div>
          </section>
        )}

        {/* Special Offers */}
        {siteSettings.showOffersSection && offerProducts.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0E241C] tracking-tight">
                Special Offers
              </h2>
              <button
                type="button"
                onClick={() => navigate('products', { offersOnly: true })}
                className="text-sm font-semibold text-[#15803D] hover:text-[#16A34A] transition-colors whitespace-nowrap cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {offerProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Most Requested / Latest */}
        {(siteSettings.showLatestSection || siteSettings.showPopularSection) && (
          <section className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0E241C] tracking-tight">
                {siteSettings.showPopularSection ? 'Most Popular' : 'Latest Arrivals'}
              </h2>
              <button
                type="button"
                onClick={() => navigate('products')}
                className="text-sm font-semibold text-[#15803D] hover:text-[#16A34A] transition-colors whitespace-nowrap cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {(siteSettings.showPopularSection && popularProducts.length > 0
                ? popularProducts
                : latestProducts
              ).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

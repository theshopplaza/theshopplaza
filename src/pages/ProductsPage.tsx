import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { effectivePrice } from '../lib/validation';

type SortOption = 'newest' | 'popular' | 'price-asc' | 'price-desc';

export function ProductsPage() {
  const {
    products,
    categories,
    catalogLoaded,
    selectedCategoryId,
    setSelectedCategoryId,
    offersOnly,
    setOffersOnly,
    searchQuery,
    setSearchQuery,
  } = useStore();

  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (offersOnly && !(p.discountPrice > 0 && p.discountPrice < p.regularPrice)) return false;
      if (q) {
        const hay = `${p.name} ${p.categoryName} ${p.sku} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return (
            effectivePrice(a.regularPrice, a.discountPrice) -
            effectivePrice(b.regularPrice, b.discountPrice)
          );
        case 'price-desc':
          return (
            effectivePrice(b.regularPrice, b.discountPrice) -
            effectivePrice(a.regularPrice, a.discountPrice)
          );
        case 'popular':
          return (b.soldCount ?? 0) - (a.soldCount ?? 0);
        case 'newest':
        default:
          return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      }
    });
  }, [products, selectedCategoryId, offersOnly, searchQuery, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-7">
      <div className="space-y-1">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0E241C] tracking-tight">
          {offersOnly ? 'Special Offers' : 'All Products'}
        </h1>
        <p className="text-sm text-[#52665D]">
          Showing{' '}
          <span className="font-mono font-semibold tabular-nums text-[#0E241C]">
            {filteredProducts.length}
          </span>{' '}
          active {filteredProducts.length === 1 ? 'item' : 'items'}.
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => {
            setSelectedCategoryId('all');
            setOffersOnly(false);
          }}
          className={`px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCategoryId === 'all' && !offersOnly
              ? 'bg-[#16A34A] text-white forest-glow-shadow'
              : 'bg-white text-[#52665D] border border-[#E6E6E2] hover:border-[#16A34A] hover:text-[#0E241C]'
          }`}
        >
          All Products
        </button>

        {categories.map((cat) => {
          const active = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#16A34A] text-white forest-glow-shadow'
                  : 'bg-white text-[#52665D] border border-[#E6E6E2] hover:border-[#16A34A] hover:text-[#0E241C]'
              }`}
            >
              {cat.name}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setOffersOnly(!offersOnly)}
          className={`px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            offersOnly
              ? 'bg-[#16A34A] text-white forest-glow-shadow'
              : 'bg-[#ECFDF3] text-[#15803D] border border-[#DCFCE7] hover:bg-[#DCFCE7]'
          }`}
        >
          Special Offers
        </button>
      </div>

      {/* Search & Sorting Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#52665D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="w-full h-11 pl-11 pr-9 rounded-full bg-white border border-[#E6E6E2] text-sm text-[#0E241C] placeholder:text-[#52665D]/70 focus:outline-none focus:border-[#16A34A]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#52665D] hover:text-[#0E241C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#52665D] shrink-0">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Sort</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-11 px-4 rounded-full bg-white border border-[#E6E6E2] text-xs font-semibold text-[#0E241C] focus:outline-none focus:border-[#16A34A] cursor-pointer"
          >
            <option value="newest">Newest</option>
            <option value="popular">Popular</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </label>
      </div>

      {/* Product Grid */}
      {!catalogLoaded ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-[28px] border border-[#E6E6E2] soft-card-shadow space-y-4">
          <p className="text-2xl font-bold text-[#0E241C]">No matching products found</p>
          <p className="text-sm text-[#52665D]">
            Adjust your search term or clear active category filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategoryId('all');
              setSearchQuery('');
              setOffersOnly(false);
            }}
            className="px-7 py-3 rounded-full bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D] transition-colors cursor-pointer forest-glow-shadow"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

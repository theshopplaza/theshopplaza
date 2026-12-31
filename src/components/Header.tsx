import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Package, Search, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SmartImage } from './SmartImage';

export function Header() {
  const {
    view,
    navigate,
    siteSettings,
    cartCount,
    setCartOpen,
    searchQuery,
    setSearchQuery,
    unreadCustomerCount,
  } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    navigate('products');
  };

  return (
    <div className="sticky top-0 z-40">
      {showAnnouncement && siteSettings.announcementText && (
        <div className="hidden sm:flex items-center justify-center relative h-8 px-10 bg-[#0F3A2B] text-[#E6F6EE] text-[11px] font-medium tracking-[0.02em]">
          <span className="truncate">{siteSettings.announcementText}</span>
          <button
            type="button"
            onClick={() => setShowAnnouncement(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#E6F6EE]/70 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      <header className="bg-white/95 backdrop-blur-md border-b border-[#E6E6E2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] rounded-lg"
          >
            {siteSettings.logoUrl ? (
              <SmartImage
                src={siteSettings.logoUrl}
                alt={siteSettings.siteName}
                className="h-7 w-auto object-contain"
              />
            ) : (
              <span className="w-8 h-8 rounded-xl bg-[#16A34A] text-white flex items-center justify-center text-sm font-extrabold">
                {siteSettings.siteName.charAt(0)}
              </span>
            )}
            <span className="text-[20px] leading-none font-extrabold tracking-[-0.03em] text-[#0E241C]">
              {siteSettings.siteName}
            </span>
          </button>

          {/* Zone 2: Concise Single-Line Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-[13px] font-semibold text-[#5C7268]"
          >
            {[
              { id: 'home' as const, label: 'Home' },
              { id: 'products' as const, label: 'Catalog' },
              { id: 'chat' as const, label: 'Support' },
              { id: 'admin' as const, label: 'Admin' },
            ].map((item) => {
              const active = view === item.id || (item.id === 'products' && view === 'product-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#0F3A2B]' : 'hover:text-[#0F3A2B]'
                  }`}
                >
                  {item.label}
                  {item.id === 'chat' && unreadCustomerCount > 0 && (
                    <span className="ml-1 font-mono text-[11px] text-[#15803D] tabular-nums">
                      ({unreadCustomerCount})
                    </span>
                  )}
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-0 -bottom-[2px] h-[2.5px] rounded-full bg-[#16A34A]"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Search, Profile, Bag */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search products"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-[#F7F7F5] text-[#0E241C] hover:bg-[#ECFDF3] transition-colors cursor-pointer"
            >
              {searchOpen ? <X className="w-[18px] h-[18px]" strokeWidth={1.8} /> : <Search className="w-[18px] h-[18px]" strokeWidth={1.8} />}
            </button>

            <button
              type="button"
              onClick={() => navigate('profile')}
              aria-label="Track order"
              title="Track order"
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                view === 'profile'
                  ? 'bg-[#ECFDF3] text-[#16A34A]'
                  : 'bg-[#F7F7F5] text-[#0E241C] hover:bg-[#ECFDF3]'
              }`}
            >
              <Package className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Shopping bag with ${cartCount} items`}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#16A34A] text-white hover:bg-[#15803D] transition-colors cursor-pointer whitespace-nowrap shrink-0 forest-glow-shadow"
            >
              <ShoppingBag className="w-[16px] h-[16px]" strokeWidth={1.9} />
              <span className="font-mono text-xs font-bold tabular-nums">{cartCount}</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="border-t border-[#E6E6E2] bg-white"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3"
              >
                <div className="flex-1 flex items-center gap-2.5 h-11 px-4 rounded-full bg-[#F7F7F5] border border-[#E6E6E2] focus-within:border-[#16A34A]">
                  <Search className="w-4 h-4 text-[#52665D] shrink-0" />
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search watches, lighting, acoustics, leather goods..."
                    className="flex-1 bg-transparent text-sm text-[#0E241C] placeholder:text-[#52665D]/70 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-xs text-[#52665D] hover:text-[#0E241C] cursor-pointer whitespace-nowrap"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-5 h-11 rounded-full bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Search
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </div>
  );
}

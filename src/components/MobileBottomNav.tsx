import { motion } from 'framer-motion';
import { Grid2X2, Home, MessageCircle, Package, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function MobileBottomNav() {
  const { view, navigate, cartCount, setCartOpen, unreadCustomerCount } = useStore();

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-3 pointer-events-none">
      <nav
        aria-label="Mobile navigation"
        className="pointer-events-auto relative h-16 bg-[#0F3A2B] text-white rounded-[26px] forest-glow-shadow grid grid-cols-5 items-center px-2"
      >
        <button
          type="button"
          onClick={() => navigate('home')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
            view === 'home' ? 'text-[#42CE8A]' : 'text-white/70 hover:text-white'
          }`}
        >
          <Home className="w-5 h-5" strokeWidth={view === 'home' ? 2.2 : 1.7} />
          <span>Home</span>
          {view === 'home' && (
            <motion.span
              layoutId="mobile-nav-dot"
              className="absolute -bottom-1 w-1 h-1 rounded-full bg-[#42CE8A]"
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate('products')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
            view === 'products' || view === 'product-detail'
              ? 'text-[#42CE8A]'
              : 'text-white/70 hover:text-white'
          }`}
        >
          <Grid2X2
            className="w-5 h-5"
            strokeWidth={view === 'products' || view === 'product-detail' ? 2.2 : 1.7}
          />
          <span>Products</span>
          {(view === 'products' || view === 'product-detail') && (
            <motion.span
              layoutId="mobile-nav-dot"
              className="absolute -bottom-1 w-1 h-1 rounded-full bg-[#42CE8A]"
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            />
          )}
        </button>

        {/* Center raised emerald Cart button */}
        <div className="flex justify-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => setCartOpen(true)}
            aria-label={`Open shopping bag (${cartCount} items)`}
            className="-mt-7 relative w-14 h-14 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white ring-[5px] ring-[#F7F7F5] shadow-lg flex items-center justify-center cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-5 h-5" strokeWidth={2.2} />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#0F3A2B] text-white text-[10px] font-mono font-bold tabular-nums flex items-center justify-center ring-2 ring-white">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </motion.button>
        </div>

        <button
          type="button"
          onClick={() => navigate('chat')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
            view === 'chat' ? 'text-[#42CE8A]' : 'text-white/70 hover:text-white'
          }`}
        >
          <span className="relative">
            <MessageCircle className="w-5 h-5" strokeWidth={view === 'chat' ? 2.2 : 1.7} />
            {unreadCustomerCount > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#42CE8A] text-[#0F3A2B] text-[9px] font-mono font-bold tabular-nums flex items-center justify-center">
                {unreadCustomerCount}
              </span>
            )}
          </span>
          <span>Chat</span>
          {view === 'chat' && (
            <motion.span
              layoutId="mobile-nav-dot"
              className="absolute -bottom-1 w-1 h-1 rounded-full bg-[#42CE8A]"
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate('profile')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
            view === 'profile' ? 'text-[#42CE8A]' : 'text-white/70 hover:text-white'
          }`}
        >
          <Package className="w-5 h-5" strokeWidth={view === 'profile' ? 2.2 : 1.7} />
          <span>Orders</span>
          {view === 'profile' && (
            <motion.span
              layoutId="mobile-nav-dot"
              className="absolute -bottom-1 w-1 h-1 rounded-full bg-[#42CE8A]"
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            />
          )}
        </button>
      </nav>
    </div>
  );
}

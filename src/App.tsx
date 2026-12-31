/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { ToastStack } from './components/ToastStack';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ChatPage } from './pages/ChatPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPanel } from './pages/AdminPanel';
import type { AppView } from './types';

const VIEW_ORDER: Record<AppView, number> = {
  home: 0,
  products: 1,
  'product-detail': 2,
  checkout: 3,
  chat: 4,
  profile: 5,
  admin: 6,
};

const PREMIUM_EASE = [0.22, 1, 0.36, 1] as const;

const pageVariants = {
  initial: (direction: number) => ({
    opacity: 0,
    x: direction === 0 ? 0 : direction > 0 ? 22 : -22,
    y: 10,
    scale: 0.992,
  }),
  animate: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.36,
      ease: PREMIUM_EASE,
      opacity: { duration: 0.28, ease: PREMIUM_EASE },
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction === 0 ? 0 : direction > 0 ? -16 : 16,
    y: -6,
    scale: 0.995,
    transition: {
      duration: 0.18,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

function RouteProgressBar({ routeKey }: { routeKey: string }) {
  const [pulseId, setPulseId] = useState(0);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setPulseId((n) => n + 1);
  }, [routeKey]);

  return (
    <div className="fixed top-0 inset-x-0 z-50 h-[2.5px] pointer-events-none overflow-hidden">
      <AnimatePresence>
        {pulseId > 0 && (
          <motion.div
            key={pulseId}
            initial={{ scaleX: 0, opacity: 1 }}
            animate={{ scaleX: 1, opacity: [1, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{
              scaleX: { duration: 0.42, ease: PREMIUM_EASE },
              opacity: { duration: 0.52, times: [0, 0.72, 1], ease: 'easeOut' },
            }}
            style={{ transformOrigin: 'left' }}
            className="h-full w-full bg-gradient-to-r from-[#16A34A] via-[#22C55E] to-[#4ADE80]"
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function AppShell() {
  const { view, selectedProductId } = useStore();
  const [navState, setNavState] = useState<{ view: AppView; direction: number }>({
    view,
    direction: 0,
  });

  if (navState.view !== view) {
    const diff = VIEW_ORDER[view] - VIEW_ORDER[navState.view];
    setNavState({ view, direction: diff === 0 ? 0 : diff > 0 ? 1 : -1 });
  }

  const direction = navState.direction;
  const routeKey = view === 'product-detail' ? `${view}-${selectedProductId ?? 'none'}` : view;

  // Separate Admin Panel shell — completely isolated from customer storefront
  if (view === 'admin') {
    return (
      <motion.div
        key="admin-shell"
        initial={{ opacity: 0, scale: 0.992 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.28, ease: PREMIUM_EASE }}
      >
        <AdminPanel />
        <ToastStack />
      </motion.div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#0E241C] overflow-x-clip">
      <RouteProgressBar routeKey={routeKey} />
      <Header />

      <main className="flex-1 relative">
        <AnimatePresence
          mode="wait"
          custom={direction}
          onExitComplete={() => {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
        >
          <motion.div
            key={routeKey}
            custom={direction}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="will-change-transform"
          >
            {view === 'home' && <HomePage />}
            {view === 'products' && <ProductsPage />}
            {view === 'product-detail' && <ProductDetailPage />}
            {view === 'checkout' && <CheckoutPage />}
            {view === 'chat' && <ChatPage />}
            {view === 'profile' && <ProfilePage />}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer />
      <MobileBottomNav />
      <CartDrawer />
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <StoreProvider>
          <AppShell />
        </StoreProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

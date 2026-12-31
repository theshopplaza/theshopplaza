import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Banner } from '../types';
import { useStore } from '../context/StoreContext';
import { SmartImage } from './SmartImage';

interface HeroSliderProps {
  banners: Banner[];
}

export function HeroSlider({ banners }: HeroSliderProps) {
  const { navigate } = useStore();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = banners.length;
  const safeIndex = count > 0 ? index % count : 0;
  const activeBanner = banners[safeIndex];

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (!activeBanner) return null;

  const handleBannerAction = (url: string) => {
    if (!url) {
      navigate('products');
      return;
    }
    if (url.includes('offers')) {
      navigate('products', { offersOnly: true });
      return;
    }
    if (url.startsWith('/products') || url === 'products') {
      navigate('products');
      return;
    }
    if (url.startsWith('https://')) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    navigate('products');
  };

  const isEditorial = activeBanner.theme === 'editorial' || !activeBanner.imageUrl;

  return (
    <section
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Featured collections"
    >
      <div className="relative h-[380px] sm:h-[440px] lg:h-[500px] w-full rounded-[28px] sm:rounded-[34px] overflow-hidden soft-card-shadow bg-[#0F3A2B]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeBanner.id}
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            {isEditorial ? (
              <div className="w-full h-full bg-gradient-to-br from-[#0B2E22] via-[#13523B] to-[#3AC885] flex items-center">
                <div className="w-full px-7 sm:px-12 lg:px-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-5">
                    <h1 className="text-3xl sm:text-5xl lg:text-[56px] leading-[1.06] text-white font-bold tracking-tight max-w-xl">
                      {activeBanner.title}
                    </h1>
                    <p className="text-sm sm:text-base text-white/85 max-w-md leading-relaxed">
                      {activeBanner.subtitle}
                    </p>
                    {activeBanner.ctaLabel && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => handleBannerAction(activeBanner.destinationUrl)}
                          className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-white text-[#0F3A2B] text-sm font-bold hover:bg-[#E6F6EE] transition-colors cursor-pointer shadow-md"
                        >
                          {activeBanner.ctaLabel}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="hidden lg:flex lg:col-span-5 justify-end">
                    <div className="w-72 h-72 rounded-[32px] bg-white/12 backdrop-blur-md border border-white/25 flex flex-col justify-between p-8 text-white">
                      <span className="font-mono text-xs text-[#C7F7DE] tabular-nums">
                        0{safeIndex + 1} / 0{count}
                      </span>
                      <div className="space-y-2">
                        <p className="text-5xl font-extrabold tracking-tight text-white">15% Off</p>
                        <p className="text-xs text-white/80 leading-relaxed">
                          Seasonal privileges automatically applied on selected catalog editions.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="relative w-full h-full">
                <SmartImage
                  src={activeBanner.imageUrl}
                  alt={activeBanner.title}
                  className="w-full h-full object-cover object-center"
                  darkFallback
                />
                {/* Signature emerald-forest gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#0B2E22]/90 via-[#104632]/65 to-[#28A76E]/20" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B2E22]/65 via-transparent to-transparent" />

                <div className="absolute inset-0 flex items-center px-7 sm:px-12 lg:px-16">
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="max-w-xl space-y-4"
                  >
                    <h1 className="text-3xl sm:text-5xl lg:text-[54px] leading-[1.06] text-white font-bold tracking-tight">
                      {activeBanner.title}
                    </h1>
                    <p className="text-sm sm:text-base text-white/85 max-w-md leading-relaxed">
                      {activeBanner.subtitle}
                    </p>
                    {activeBanner.ctaLabel && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => handleBannerAction(activeBanner.destinationUrl)}
                          className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-white text-[#0F3A2B] text-sm font-bold hover:bg-[#E6F6EE] transition-colors cursor-pointer shadow-md"
                        >
                          {activeBanner.ctaLabel}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </motion.div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Controls */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + count) % count)}
              aria-label="Previous banner"
              className="hidden sm:flex items-center justify-center absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 text-white backdrop-blur-sm transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % count)}
              aria-label="Next banner"
              className="hidden sm:flex items-center justify-center absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 text-white backdrop-blur-sm transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2">
              {banners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Show banner ${i + 1}: ${b.title}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    i === safeIndex ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

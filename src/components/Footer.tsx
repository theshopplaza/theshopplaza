import { useStore } from '../context/StoreContext';
import { SmartImage } from './SmartImage';

export function Footer() {
  const { siteSettings, navigate } = useStore();

  return (
    <footer className="bg-[#0F3A2B] text-white mt-20 pb-24 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10 border-b border-white/10">
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-2.5">
            {siteSettings.logoUrl ? (
              <SmartImage
                src={siteSettings.logoUrl}
                alt={siteSettings.siteName}
                className="h-8 w-auto object-contain rounded-lg bg-white/95 p-1"
              />
            ) : (
              <span className="w-8 h-8 rounded-xl bg-[#16A34A] text-white flex items-center justify-center text-sm font-extrabold">
                {siteSettings.siteName.charAt(0)}
              </span>
            )}
            <p className="text-2xl font-extrabold tracking-tight">{siteSettings.siteName}</p>
          </div>
          <p className="text-sm text-white/75 max-w-sm leading-relaxed">
            {siteSettings.tagline}
          </p>
          <p className="text-xs text-white/55 max-w-sm leading-relaxed">
            {siteSettings.footerNote}
          </p>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7BE3B0]">Explore</h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li>
              <button type="button" onClick={() => navigate('home')} className="hover:text-white cursor-pointer">
                Home
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('products')} className="hover:text-white cursor-pointer">
                All Products
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('products', { offersOnly: true })}
                className="hover:text-white cursor-pointer"
              >
                Special Offers
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('chat')} className="hover:text-white cursor-pointer">
                Concierge Chat
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7BE3B0]">Orders</h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li>
              <button type="button" onClick={() => navigate('profile')} className="hover:text-white cursor-pointer">
                Track Order
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('checkout')} className="hover:text-white cursor-pointer">
                Checkout
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('admin')} className="hover:text-white cursor-pointer">
                Admin Panel
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7BE3B0]">Contact</h3>
          <div className="space-y-1.5 text-sm text-white/75">
            {siteSettings.contactEmail && <p>{siteSettings.contactEmail}</p>}
            {siteSettings.contactPhone && <p className="font-mono tabular-nums">{siteSettings.contactPhone}</p>}
            {siteSettings.contactAddress && <p className="text-xs leading-relaxed text-white/60">{siteSettings.contactAddress}</p>}
          </div>
          {(siteSettings.socialInstagram || siteSettings.socialFacebook || siteSettings.socialYoutube) && (
            <div className="flex items-center gap-4 pt-2 text-xs text-[#7BE3B0]">
              {siteSettings.socialInstagram && (
                <a href={siteSettings.socialInstagram} target="_blank" rel="noreferrer" className="hover:text-white">
                  Instagram
                </a>
              )}
              {siteSettings.socialFacebook && (
                <a href={siteSettings.socialFacebook} target="_blank" rel="noreferrer" className="hover:text-white">
                  Facebook
                </a>
              )}
              {siteSettings.socialYoutube && (
                <a href={siteSettings.socialYoutube} target="_blank" rel="noreferrer" className="hover:text-white">
                  YouTube
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/55">
        <p>© {new Date().getFullYear()} {siteSettings.siteName}. All rights reserved.</p>
        <p>Cash on Delivery · bKash · Nagad · Rocket</p>
      </div>
    </footer>
  );
}

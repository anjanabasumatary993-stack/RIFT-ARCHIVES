import type { PageView } from './Header';

interface FooterProps {
  onNavigate: (page: PageView) => void;
  onOpenPolicy: () => void;
}

export function Footer({ onNavigate, onOpenPolicy }: FooterProps) {
  return (
    <footer className="border-t border-zinc-800 bg-black">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand Column */}
        <div className="md:col-span-5 space-y-3">
          <p className="font-display text-2xl font-bold uppercase tracking-[0.14em] text-[#F4F4F0]">
            RIFT ARCHIVES
          </p>
          <p className="text-sm text-zinc-400 max-w-sm leading-relaxed">
            Curated vintage finds and streetwear. Y2K, vintage archive, and everyday rotation pieces shipped across India.
          </p>
        </div>

        {/* Navigation & Policies */}
        <div className="md:col-span-3 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500">
            Store &amp; Policies
          </h2>
          <ul className="space-y-2 text-sm text-zinc-300">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="hover:text-[#F4F4F0] transition-colors cursor-pointer"
              >
                Shop Collection
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="hover:text-[#F4F4F0] transition-colors cursor-pointer"
              >
                About RIFT ARCHIVES
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenPolicy}
                className="hover:text-[#F4F4F0] transition-colors cursor-pointer text-left"
              >
                Shipping &amp; Return Policy
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="text-zinc-500 hover:text-[#F4F4F0] transition-colors cursor-pointer text-left"
              >
                Admin Dashboard
              </button>
            </li>
          </ul>
        </div>

        {/* Contact & Instagram */}
        <div className="md:col-span-4 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500">
            Contact &amp; Social
          </h2>
          <ul className="space-y-2 text-sm text-zinc-300">
            <li>
              <a
                href="https://instagram.com/shopriftarchives"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F4F4F0] underline underline-offset-4 transition-colors"
              >
                Instagram (@shopriftarchives)
              </a>
            </li>
            <li>
              <a
                href="mailto:contact@riftarchives.com"
                className="hover:text-[#F4F4F0] transition-colors"
              >
                contact@riftarchives.com
              </a>
            </li>
            <li className="text-xs text-zinc-500 pt-1">
              Inquiries answered Monday – Saturday, 10:00 – 19:00 IST.
            </li>
          </ul>
        </div>
      </div>

      {/* Copyright Strip */}
      <div className="border-t border-zinc-900">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
          <p>© 2026 RIFT ARCHIVES. All rights reserved.</p>
          <p className="font-mono tracking-[0.14em] uppercase">
            India · INR (₹)
          </p>
        </div>
      </div>
    </footer>
  );
}

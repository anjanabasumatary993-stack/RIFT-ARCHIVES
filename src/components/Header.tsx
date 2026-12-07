import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';

export type PageView = 'home' | 'shop' | 'product' | 'about' | 'admin';

interface HeaderProps {
  currentPage: PageView;
  cartCount: number;
  announcementText: string;
  onNavigate: (page: PageView) => void;
  onOpenCart: () => void;
}

export function Header({
  currentPage,
  cartCount,
  announcementText,
  onNavigate,
  onOpenCart,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (page: PageView) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const navItems: { label: string; page: PageView }[] = [
    { label: 'Home', page: 'home' },
    { label: 'Shop', page: 'shop' },
    { label: 'About', page: 'about' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-black/95 backdrop-blur-sm border-b border-zinc-800">
      {/* Minimal Announcement Bar */}
      <div className="h-7 bg-[#0A0A0B] border-b border-zinc-900 flex items-center justify-center px-4">
        <p className="text-[11px] font-mono tracking-[0.22em] text-zinc-300 uppercase whitespace-nowrap truncate">
          {announcementText}
        </p>
      </div>

      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 -ml-2 text-zinc-300 hover:text-[#F4F4F0] transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="font-display text-xl sm:text-2xl font-bold tracking-[0.14em] uppercase text-[#F4F4F0] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
          >
            RIFT ARCHIVES
          </button>
        </div>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-8"
        >
          {navItems.map((item) => {
            const isActive =
              currentPage === item.page ||
              (item.page === 'shop' && currentPage === 'product');
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                aria-current={isActive ? 'page' : undefined}
                className={`text-xs uppercase tracking-[0.18em] whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#F4F4F0] border-[#F4F4F0]'
                    : 'text-zinc-400 border-transparent hover:text-[#F4F4F0]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action (Cart / Bag) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping bag with ${cartCount} items`}
            className="inline-flex items-center gap-2 px-4 py-2 border border-zinc-700 bg-[#121214] hover:border-[#F4F4F0] hover:bg-[#1A1A1D] text-xs uppercase tracking-[0.16em] text-[#F4F4F0] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Bag</span>
            <span className="font-mono tabular-nums text-zinc-300" data-testid="cart-count">
              ({cartCount})
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-zinc-800 bg-black px-4 py-4 flex flex-col gap-2"
        >
          {navItems.map((item) => {
            const isActive =
              currentPage === item.page ||
              (item.page === 'shop' && currentPage === 'product');
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                className={`w-full text-left py-2.5 px-2 text-sm uppercase tracking-[0.16em] border-b border-zinc-900 cursor-pointer ${
                  isActive ? 'text-[#F4F4F0] font-semibold' : 'text-zinc-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { AboutView } from './components/AboutView';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header, type PageView } from './components/Header';
import { HomeView } from './components/HomeView';
import { PolicyModal } from './components/PolicyModal';
import { ProductDetailView } from './components/ProductDetailView';
import { ShopView } from './components/ShopView';
import {
  BRAND_ASSETS,
  type Category,
  type Product,
  type StoreSettings,
} from './types/store';
import { fetchProducts, fetchStorefront } from './utils/api';
import {
  addToCart,
  calculateCartCount,
  reconcileCartWithCatalog,
  removeCartItem,
  updateCartItemQuantity,
  type CartItem,
} from './utils/cart';

const CART_STORAGE_KEY = 'rift_archives_cart_inr_v1';

function loadStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getInitialPageFromPath(): PageView {
  const path = window.location.pathname.toLowerCase();
  if (path === '/admin') return 'admin';
  if (path === '/shop') return 'shop';
  if (path === '/about') return 'about';
  return 'home';
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageView>(
    getInitialPageFromPath
  );
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [products, setProducts] = useState<Product[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [settings, setSettings] = useState<StoreSettings>({
    announcementText: 'FIRST DROP — COMING SOON.',
    heroEditorialImage: BRAND_ASSETS.defaultHeroEditorial,
    aboutEditorialImage: BRAND_ASSETS.defaultAboutEditorial,
  });

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cart, setCart] = useState<CartItem[]>(loadStoredCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  // Admin bearer token held strictly in memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const [storefront, allProducts] = await Promise.all([
        fetchStorefront(),
        fetchProducts('All'),
      ]);
      setSettings(storefront.settings);
      setFeaturedProducts(storefront.featuredProducts);
      setProducts(allProducts);
      setCart((prev) => reconcileCartWithCatalog(prev, allProducts));
      setSelectedProduct((prev) => {
        if (!prev) return allProducts[0] ?? null;
        return allProducts.find((p) => p.id === prev.id) ?? allProducts[0] ?? null;
      });
    } catch (err) {
      setCatalogError(
        err instanceof Error
          ? err.message
          : 'Unable to load store catalog. Please try again.'
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPage(getInitialPageFromPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (page: PageView) => {
    setCurrentPage(page);
    const nextPath =
      page === 'home'
        ? '/'
        : page === 'product'
          ? '/shop'
          : `/${page}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenProduct = (product: Product) => {
    setSelectedProduct(product);
    setCurrentPage('product');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleAddToCart = (product: Product, size: string) => {
    setCart((prev) => addToCart(prev, product, size));
    setCartOpen(true);
  };

  const handleUpdateQuantity = (
    productId: string,
    size: string,
    delta: number
  ) => {
    setCart((prev) => updateCartItemQuantity(prev, productId, size, delta));
  };

  const handleRemoveItem = (productId: string, size: string) => {
    setCart((prev) => removeCartItem(prev, productId, size));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const cartCount = calculateCartCount(cart);

  return (
    <div className="min-h-screen flex flex-col bg-black text-[#F4F4F0]">
      <Header
        currentPage={currentPage}
        cartCount={cartCount}
        announcementText={settings.announcementText}
        onNavigate={navigateTo}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomeView
            heroEditorialImage={settings.heroEditorialImage}
            featuredProducts={featuredProducts}
            loading={catalogLoading}
            onShopNow={() => navigateTo('shop')}
            onSelectProduct={handleOpenProduct}
            onOpenAdmin={() => navigateTo('admin')}
          />
        )}

        {currentPage === 'shop' && (
          <ShopView
            products={products}
            loading={catalogLoading}
            error={catalogError}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onSelectProduct={handleOpenProduct}
            onRetry={loadCatalog}
            onOpenAdmin={() => navigateTo('admin')}
          />
        )}

        {currentPage === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            onBackToShop={() => navigateTo('shop')}
            onAddToCart={handleAddToCart}
            onOpenPolicy={() => setPolicyOpen(true)}
          />
        )}

        {currentPage === 'product' && !selectedProduct && (
          <ShopView
            products={products}
            loading={catalogLoading}
            error={catalogError}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onSelectProduct={handleOpenProduct}
            onRetry={loadCatalog}
            onOpenAdmin={() => navigateTo('admin')}
          />
        )}

        {currentPage === 'about' && (
          <AboutView
            aboutEditorialImage={settings.aboutEditorialImage}
            onShopNow={() => navigateTo('shop')}
          />
        )}

        {currentPage === 'admin' && (
          <AdminDashboard
            adminToken={adminToken}
            settings={settings}
            onTokenChange={setAdminToken}
            onCatalogChanged={loadCatalog}
            onSettingsChanged={setSettings}
          />
        )}
      </main>

      <Footer
        onNavigate={navigateTo}
        onOpenPolicy={() => setPolicyOpen(true)}
      />

      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onOrderCompleted={loadCatalog}
        onBrowseShop={() => navigateTo('shop')}
      />

      <PolicyModal isOpen={policyOpen} onClose={() => setPolicyOpen(false)} />
    </div>
  );
}

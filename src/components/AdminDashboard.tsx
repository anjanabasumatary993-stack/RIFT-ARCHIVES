import {
  ArrowDown,
  ArrowUp,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ORDER_STATUS_OPTIONS,
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  type Order,
  type OrderStatus,
  type Product,
  type ProductAvailability,
  type ProductCategory,
  type ProductImage,
  type ProductImageView,
  type ProductSizeStock,
  type StoreSettings,
} from '../types/store';
import {
  createAdminProduct,
  deleteAdminProduct,
  fetchAdminAuthStatus,
  fetchAdminOrders,
  fetchAdminProducts,
  loginAdmin,
  setupAdminPassword,
  updateAdminOrderStatus,
  updateAdminProduct,
  updateAdminSettings,
  uploadAdminImages,
} from '../utils/api';
import { formatInr } from '../utils/cart';

interface AdminDashboardProps {
  adminToken: string | null;
  settings: StoreSettings;
  onTokenChange: (token: string | null) => void;
  onCatalogChanged: () => void;
  onSettingsChanged: (settings: StoreSettings) => void;
}

type AdminTab = 'products' | 'orders' | 'media';

interface ProductDraft {
  id: string | null;
  sku: string;
  name: string;
  category: ProductCategory;
  priceInr: string;
  sizes: ProductSizeStock[];
  condition: string;
  description: string;
  availability: ProductAvailability;
  images: ProductImage[];
}

const EMPTY_DRAFT: ProductDraft = {
  id: null,
  sku: '',
  name: '',
  category: 'Tees',
  priceInr: '',
  sizes: [{ size: 'M', stock: 1 }],
  condition: PRODUCT_CONDITIONS[1],
  description: '',
  availability: 'Available',
  images: [],
};

export function AdminDashboard({
  adminToken,
  settings,
  onTokenChange,
  onCatalogChanged,
  onSettingsChanged,
}: AdminDashboardProps) {
  const [authLoading, setAuthLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [usingEnvPasscode, setUsingEnvPasscode] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Product editor state
  const [showEditor, setShowEditor] = useState(false);
  const [draft, setDraft] = useState<ProductDraft>(EMPTY_DRAFT);
  const [newSizeLabel, setNewSizeLabel] = useState('');
  const [newSizeStock, setNewSizeStock] = useState('1');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  // Storefront media & announcement state
  const [announcementInput, setAnnouncementInput] = useState(
    settings.announcementText
  );
  const [heroImageInput, setHeroImageInput] = useState(
    settings.heroEditorialImage
  );
  const [aboutImageInput, setAboutImageInput] = useState(
    settings.aboutEditorialImage
  );
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setAnnouncementInput(settings.announcementText);
    setHeroImageInput(settings.heroEditorialImage);
    setAboutImageInput(settings.aboutEditorialImage);
  }, [settings]);

  useEffect(() => {
    let active = true;
    setAuthLoading(true);
    fetchAdminAuthStatus(adminToken)
      .then((status) => {
        if (!active) return;
        setNeedsSetup(status.needsSetup);
        setUsingEnvPasscode(status.usingEnvPasscode);
        if (!status.authenticated && adminToken) {
          onTokenChange(null);
        }
      })
      .catch(() => {
        if (active) setAuthError('Unable to check admin session status.');
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adminToken, onTokenChange]);

  const loadAdminData = async (token: string) => {
    setDataLoading(true);
    setErrorMessage('');
    try {
      const [prods, ords] = await Promise.all([
        fetchAdminProducts(token),
        fetchAdminOrders(token),
      ]);
      setProducts(prods);
      setOrders(ords);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to load admin data.'
      );
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (adminToken) {
      loadAdminData(adminToken);
    }
  }, [adminToken]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (needsSetup) {
      if (passwordInput.length < 8) {
        setAuthError('Password must be at least 8 characters.');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError('Passwords do not match.');
        return;
      }
      setAuthSubmitting(true);
      try {
        const token = await setupAdminPassword(passwordInput);
        setNeedsSetup(false);
        setPasswordInput('');
        setConfirmPasswordInput('');
        onTokenChange(token);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Admin setup failed.'
        );
      } finally {
        setAuthSubmitting(false);
      }
      return;
    }

    if (!passwordInput) {
      setAuthError('Enter your admin password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const token = await loginAdmin(passwordInput);
      setPasswordInput('');
      onTokenChange(token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleStartNewProduct = () => {
    setDraft(EMPTY_DRAFT);
    setShowEditor(true);
    setBannerMessage('');
    setErrorMessage('');
  };

  const handleEditProduct = (product: Product) => {
    setDraft({
      id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      priceInr: String(product.priceInr),
      sizes: product.sizes.map((s) => ({ ...s })),
      condition: product.condition,
      description: product.description,
      availability: product.availability,
      images: product.images.map((img) => ({ ...img })),
    });
    setShowEditor(true);
    setBannerMessage('');
    setErrorMessage('');
  };

  const handleProductPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !adminToken) return;
    setUploadingPhotos(true);
    setErrorMessage('');
    try {
      const uploaded = await uploadAdminImages(adminToken, files);
      const defaultViews: ProductImageView[] = ['Front', 'Back', 'Detail'];
      setDraft((prev) => {
        const startCount = prev.images.length;
        const added: ProductImage[] = uploaded.map((u, idx) => ({
          id: `img_${Date.now()}_${idx}`,
          url: u.url,
          viewType: defaultViews[startCount + idx] ?? 'Detail',
          alt: `${prev.name || 'Archive Piece'} — ${defaultViews[startCount + idx] ?? 'Detail'} view`,
        }));
        return { ...prev, images: [...prev.images, ...added] };
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Image upload failed.'
      );
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleAddSizeRow = () => {
    const label = newSizeLabel.trim().toUpperCase();
    if (!label) return;
    const stock = Math.max(0, Math.floor(Number(newSizeStock) || 0));
    setDraft((prev) => {
      const exists = prev.sizes.some((s) => s.size === label);
      if (exists) {
        return {
          ...prev,
          sizes: prev.sizes.map((s) =>
            s.size === label ? { ...s, stock } : s
          ),
        };
      }
      return { ...prev, sizes: [...prev.sizes, { size: label, stock }] };
    });
    setNewSizeLabel('');
    setNewSizeStock('1');
  };

  const applySizePreset = (labels: string[]) => {
    setDraft((prev) => ({
      ...prev,
      sizes: labels.map((size) => {
        const existing = prev.sizes.find((s) => s.size === size);
        return { size, stock: existing ? existing.stock : 1 };
      }),
    }));
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setErrorMessage('');
    setBannerMessage('');

    const priceNum = Number(draft.priceInr);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setErrorMessage('Enter a valid price in INR greater than 0.');
      return;
    }

    setSavingProduct(true);
    try {
      const payload = {
        sku: draft.sku.trim().toUpperCase(),
        name: draft.name.trim(),
        category: draft.category,
        priceInr: Math.round(priceNum),
        sizes: draft.sizes,
        condition: draft.condition.trim(),
        description: draft.description.trim(),
        availability: draft.availability,
        images: draft.images,
      };

      if (draft.id) {
        await updateAdminProduct(adminToken, draft.id, payload);
        setBannerMessage(`Updated "${payload.name}" (${payload.sku}).`);
      } else {
        await createAdminProduct(adminToken, payload);
        setBannerMessage(`Published "${payload.name}" (${payload.sku}).`);
      }

      setShowEditor(false);
      setDraft(EMPTY_DRAFT);
      await loadAdminData(adminToken);
      onCatalogChanged();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save product.'
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleAvailability = async (product: Product) => {
    if (!adminToken) return;
    setErrorMessage('');
    const nextAvailability: ProductAvailability =
      product.availability === 'Available' ? 'Sold Out' : 'Available';
    try {
      await updateAdminProduct(adminToken, product.id, {
        sku: product.sku,
        name: product.name,
        category: product.category,
        priceInr: product.priceInr,
        sizes: product.sizes,
        condition: product.condition,
        description: product.description,
        availability: nextAvailability,
        images: product.images,
      });
      await loadAdminData(adminToken);
      onCatalogChanged();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update availability.'
      );
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!adminToken) return;
    setErrorMessage('');
    try {
      await deleteAdminProduct(adminToken, product.id);
      setBannerMessage(`Removed ${product.name} (${product.sku}).`);
      await loadAdminData(adminToken);
      onCatalogChanged();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to delete product.'
      );
    }
  };

  const handleOrderStatusChange = async (
    orderId: string,
    nextStatus: OrderStatus
  ) => {
    if (!adminToken) return;
    setErrorMessage('');
    try {
      const updated = await updateAdminOrderStatus(
        adminToken,
        orderId,
        nextStatus
      );
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? updated : o))
      );
      setBannerMessage(
        `Order ${updated.orderNumber} updated to ${updated.orderStatus}.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    }
  };

  const handleMediaFileUpload = async (
    target: 'hero' | 'about',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !adminToken) return;
    setErrorMessage('');
    try {
      const uploaded = await uploadAdminImages(adminToken, [files[0]]);
      if (uploaded[0]) {
        if (target === 'hero') setHeroImageInput(uploaded[0].url);
        if (target === 'about') setAboutImageInput(uploaded[0].url);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to upload editorial photo.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSettings(true);
    setErrorMessage('');
    setBannerMessage('');
    try {
      const updated = await updateAdminSettings(adminToken, {
        announcementText: announcementInput,
        heroEditorialImage: heroImageInput,
        aboutEditorialImage: aboutImageInput,
      });
      onSettingsChanged(updated);
      setBannerMessage('Storefront media & announcement saved.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save storefront settings.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  if (authLoading) {
    return (
      <section className="max-w-md mx-auto px-6 py-24 text-center">
        <p className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-400">
          Verifying Admin Session...
        </p>
      </section>
    );
  }

  if (!adminToken) {
    return (
      <section className="max-w-md mx-auto px-6 py-16 sm:py-24">
        <div className="border border-zinc-800 bg-[#0A0A0B] p-8">
          <div className="flex items-center gap-2.5 text-xs font-mono uppercase tracking-[0.18em] text-zinc-400">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>RIFT ARCHIVES · Admin Access</span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
            {needsSetup ? 'Set Admin Password' : 'Admin Sign In'}
          </h1>

          <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
            {needsSetup
              ? 'Create your store owner password (minimum 8 characters) to lock and protect product uploads and order management.'
              : usingEnvPasscode
                ? 'Enter your configured server admin passcode to manage inventory and orders.'
                : 'Sign in with your store owner password to manage products, photographs, and orders.'}
          </p>

          {authError && (
            <p
              role="alert"
              className="mt-4 p-3 border border-zinc-600 bg-black text-xs text-zinc-100"
            >
              {authError}
            </p>
          )}

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
              >
                {needsSetup ? 'New Admin Password' : 'Admin Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0]"
              />
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3.5 px-6 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer"
            >
              {authSubmitting
                ? 'Verifying...'
                : needsSetup
                  ? 'Save Password & Enter'
                  : 'Sign In'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-10 sm:py-14">
      {/* Admin Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-zinc-800">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-400 mb-2">
            Server-Protected Store Management
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
            Admin Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => adminToken && loadAdminData(adminToken)}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-zinc-700 bg-[#0A0A0B] hover:border-[#F4F4F0] text-xs uppercase tracking-[0.14em] text-zinc-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => onTokenChange(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-zinc-700 bg-black hover:border-[#F4F4F0] text-xs uppercase tracking-[0.14em] text-zinc-300 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="mt-8 flex flex-wrap gap-2"
      >
        {(
          [
            { id: 'products', label: `Products (${products.length})` },
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'media', label: 'Storefront Media' },
          ] as { id: AdminTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-5 py-2.5 text-xs uppercase tracking-[0.16em] border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F4F4F0] text-black border-[#F4F4F0] font-semibold'
                  : 'bg-[#0A0A0B] text-zinc-300 border-zinc-800 hover:border-zinc-500'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {bannerMessage && (
        <div className="mt-6 p-4 border border-zinc-600 bg-[#0A0A0B] text-xs font-mono text-[#F4F4F0]">
          {bannerMessage}
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="mt-6 p-4 border border-zinc-500 bg-zinc-950 text-xs font-mono text-zinc-100"
        >
          {errorMessage}
        </div>
      )}

      {/* TAB 1: PRODUCTS */}
      {activeTab === 'products' && (
        <div className="mt-8 space-y-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
              Inventory Catalog
            </h2>
            {!showEditor && (
              <button
                type="button"
                onClick={handleStartNewProduct}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Product</span>
              </button>
            )}
          </div>

          {showEditor && (
            <form
              onSubmit={handleSaveProduct}
              className="border border-zinc-700 bg-[#0A0A0B] p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                <h3 className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
                  {draft.id ? `Edit ${draft.sku}` : 'New Archive Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="text-xs uppercase tracking-[0.16em] text-zinc-400 hover:text-[#F4F4F0] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="prod-name"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Product Name *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    value={draft.name}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. 2002 Washed Boxy Tee"
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prod-sku"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Unique SKU *
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    required
                    value={draft.sku}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        sku: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="e.g. RA-TEE-001"
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm font-mono uppercase text-[#F4F4F0]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prod-category"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Category *
                  </label>
                  <select
                    id="prod-category"
                    value={draft.category}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        category: e.target.value as ProductCategory,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0]"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="prod-price"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Price (INR ₹) *
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={draft.priceInr}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        priceInr: e.target.value,
                      }))
                    }
                    placeholder="1499"
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm font-mono text-[#F4F4F0]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prod-condition"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Condition *
                  </label>
                  <input
                    id="prod-condition"
                    type="text"
                    list="condition-presets"
                    required
                    value={draft.condition}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        condition: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0]"
                  />
                  <datalist id="condition-presets">
                    {PRODUCT_CONDITIONS.map((cond) => (
                      <option key={cond} value={cond} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="prod-availability"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Availability Status *
                  </label>
                  <select
                    id="prod-availability"
                    value={draft.availability}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        availability: e.target.value as ProductAvailability,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0]"
                  >
                    <option value="Available">Available</option>
                    <option value="Sold Out">Sold Out</option>
                    <option value="Draft">Draft (Hidden)</option>
                  </select>
                </div>
              </div>

              {/* Sizes & Stock */}
              <div className="border-t border-zinc-800 pt-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs uppercase tracking-[0.14em] text-zinc-300">
                    Sizes &amp; Stock Quantity
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applySizePreset(['S', 'M', 'L', 'XL'])}
                      className="px-2.5 py-1 border border-zinc-800 text-[11px] font-mono text-zinc-400 hover:text-[#F4F4F0] cursor-pointer"
                    >
                      Preset S–XL
                    </button>
                    <button
                      type="button"
                      onClick={() => applySizePreset(['28', '30', '32', '34'])}
                      className="px-2.5 py-1 border border-zinc-800 text-[11px] font-mono text-zinc-400 hover:text-[#F4F4F0] cursor-pointer"
                    >
                      Preset 28–34
                    </button>
                    <button
                      type="button"
                      onClick={() => applySizePreset(['OS'])}
                      className="px-2.5 py-1 border border-zinc-800 text-[11px] font-mono text-zinc-400 hover:text-[#F4F4F0] cursor-pointer"
                    >
                      One Size (OS)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {draft.sizes.map((entry, idx) => (
                    <div
                      key={entry.size}
                      className="flex items-center justify-between gap-2 p-2.5 border border-zinc-800 bg-black"
                    >
                      <span className="text-xs font-mono font-semibold text-[#F4F4F0]">
                        {entry.size}
                      </span>
                      <input
                        type="number"
                        min="0"
                        aria-label={`Stock for size ${entry.size}`}
                        value={entry.stock}
                        onChange={(e) => {
                          const val = Math.max(
                            0,
                            Math.floor(Number(e.target.value) || 0)
                          );
                          setDraft((prev) => ({
                            ...prev,
                            sizes: prev.sizes.map((s, sIdx) =>
                              sIdx === idx ? { ...s, stock: val } : s
                            ),
                          }));
                        }}
                        className="w-16 px-2 py-1 bg-[#111113] border border-zinc-700 text-xs font-mono text-[#F4F4F0] text-right"
                      />
                      {draft.sizes.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              sizes: prev.sizes.filter((_, sIdx) => sIdx !== idx),
                            }))
                          }
                          aria-label={`Remove size ${entry.size}`}
                          className="text-zinc-500 hover:text-[#F4F4F0] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newSizeLabel}
                    onChange={(e) => setNewSizeLabel(e.target.value)}
                    placeholder="Size label (e.g. XL)"
                    aria-label="New size label"
                    className="w-36 px-3 py-2 bg-black border border-zinc-700 text-xs font-mono uppercase text-[#F4F4F0]"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newSizeStock}
                    onChange={(e) => setNewSizeStock(e.target.value)}
                    aria-label="New size stock quantity"
                    className="w-24 px-3 py-2 bg-black border border-zinc-700 text-xs font-mono text-[#F4F4F0]"
                  />
                  <button
                    type="button"
                    onClick={handleAddSizeRow}
                    className="px-4 py-2 border border-zinc-700 bg-black hover:border-[#F4F4F0] text-xs uppercase tracking-[0.14em] text-zinc-200 cursor-pointer"
                  >
                    Add Size
                  </button>
                </div>
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="prod-description"
                  className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                >
                  Detailed Description &amp; Measurements *
                </label>
                <textarea
                  id="prod-description"
                  rows={4}
                  required
                  value={draft.description}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Describe fabric weight, wash, fit, era, and flat-lay measurements (chest, length, waist, inseam)..."
                  className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0]"
                />
              </div>

              {/* Multi-Image Upload */}
              <div className="border-t border-zinc-800 pt-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.14em] text-zinc-300">
                      Authentic Product Photographs (Front, Back, Detail)
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Upload JPEG, PNG, or WEBP photographs directly from your device.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 px-4 py-2.5 border border-zinc-600 bg-black hover:border-[#F4F4F0] text-xs uppercase tracking-[0.14em] text-[#F4F4F0] cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {uploadingPhotos ? 'Uploading...' : 'Upload Photographs'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={uploadingPhotos}
                      onChange={handleProductPhotoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                {draft.images.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {draft.images.map((img, idx) => (
                      <div
                        key={img.id || idx}
                        className="border border-zinc-800 bg-black p-3 space-y-2.5"
                      >
                        <div className="aspect-[4/5] w-full overflow-hidden border border-zinc-900 bg-[#111113]">
                          <img
                            src={img.url}
                            alt={img.alt}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <select
                            aria-label={`View label for photo ${idx + 1}`}
                            value={img.viewType}
                            onChange={(e) => {
                              const nextView = e.target.value as ProductImageView;
                              setDraft((prev) => ({
                                ...prev,
                                images: prev.images.map((item, i) =>
                                  i === idx ? { ...item, viewType: nextView } : item
                                ),
                              }));
                            }}
                            className="flex-1 px-2 py-1.5 bg-[#0A0A0B] border border-zinc-700 text-xs font-mono text-[#F4F4F0]"
                          >
                            <option value="Front">Front</option>
                            <option value="Back">Back</option>
                            <option value="Detail">Detail</option>
                            <option value="Lookbook">Lookbook</option>
                          </select>

                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              setDraft((prev) => {
                                const next = [...prev.images];
                                [next[idx - 1], next[idx]] = [
                                  next[idx],
                                  next[idx - 1],
                                ];
                                return { ...prev, images: next };
                              })
                            }
                            aria-label="Move photo up"
                            className="p-1.5 text-zinc-400 hover:text-[#F4F4F0] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.images.length - 1}
                            onClick={() =>
                              setDraft((prev) => {
                                const next = [...prev.images];
                                [next[idx], next[idx + 1]] = [
                                  next[idx + 1],
                                  next[idx],
                                ];
                                return { ...prev, images: next };
                              })
                            }
                            aria-label="Move photo down"
                            className="p-1.5 text-zinc-400 hover:text-[#F4F4F0] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                images: prev.images.filter((_, i) => i !== idx),
                              }))
                            }
                            aria-label="Remove photo"
                            className="p-1.5 text-zinc-400 hover:text-[#F4F4F0] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-zinc-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="px-5 py-3 border border-zinc-700 text-xs uppercase tracking-[0.16em] text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-6 py-3 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
                >
                  {savingProduct
                    ? 'Saving...'
                    : draft.id
                      ? 'Save Changes'
                      : 'Publish Product'}
                </button>
              </div>
            </form>
          )}

          {/* Product List */}
          {dataLoading ? (
            <p className="text-xs font-mono text-zinc-400">Loading products...</p>
          ) : products.length === 0 ? (
            <div className="border border-zinc-800 bg-[#0A0A0B] p-10 text-center">
              <p className="text-sm text-zinc-300">
                No products have been added yet.
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Click &ldquo;Add Product&rdquo; above to upload your first vintage garment and its photographs.
              </p>
            </div>
          ) : (
            <div className="border border-zinc-800 bg-[#0A0A0B] divide-y divide-zinc-800">
              {products.map((product) => {
                const thumb =
                  product.images.find((i) => i.viewType === 'Front')?.url ??
                  product.images[0]?.url;

                return (
                  <div
                    key={product.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-16 h-20 border border-zinc-800 bg-[#111113] shrink-0 overflow-hidden">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-zinc-500">
                            No Img
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400 uppercase">
                          <span>{product.sku}</span>
                          <span aria-hidden="true">·</span>
                          <span>{product.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-200">
                            {product.availability}
                          </span>
                        </div>
                        <h3 className="text-base font-medium text-[#F4F4F0] truncate">
                          {product.name}
                        </h3>
                        <p className="text-xs text-zinc-400 font-mono tabular-nums">
                          {formatInr(product.priceInr)} · Stock:{' '}
                          {product.stockQuantity} (
                          {product.sizes
                            .map((s) => `${s.size}:${s.stock}`)
                            .join(' ')}
                          )
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditProduct(product)}
                        className="px-3.5 py-2 border border-zinc-700 hover:border-[#F4F4F0] text-xs uppercase tracking-[0.14em] text-zinc-200 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleAvailability(product)}
                        className="px-3.5 py-2 border border-zinc-700 hover:border-[#F4F4F0] text-xs uppercase tracking-[0.14em] text-zinc-200 cursor-pointer"
                      >
                        {product.availability === 'Available'
                          ? 'Mark Sold Out'
                          : 'Mark Available'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(product)}
                        className="px-3.5 py-2 border border-zinc-800 hover:border-zinc-500 text-xs uppercase tracking-[0.14em] text-zinc-400 hover:text-[#F4F4F0] cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ORDERS */}
      {activeTab === 'orders' && (
        <div className="mt-8 space-y-6">
          <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
            Customer Orders (India)
          </h2>

          {dataLoading ? (
            <p className="text-xs font-mono text-zinc-400">Loading orders...</p>
          ) : orders.length === 0 ? (
            <div className="border border-zinc-800 bg-[#0A0A0B] p-10 text-center">
              <p className="text-sm text-zinc-300">No orders placed yet.</p>
              <p className="mt-1 text-xs text-zinc-500">
                Verified COD and UPI orders submitted at checkout appear here immediately.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="border border-zinc-800 bg-[#0A0A0B] p-6 space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400 uppercase">
                        <span className="text-[#F4F4F0] font-semibold">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {new Date(order.createdAt).toLocaleString('en-IN')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {order.paymentMethod} ({order.paymentStatus})
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-[#F4F4F0]">
                        {order.customer.fullName} · +91 {order.customer.phone}{' '}
                        · {order.customer.email}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {order.customer.addressLine1}
                        {order.customer.addressLine2
                          ? `, ${order.customer.addressLine2}`
                          : ''}
                        , {order.customer.city}, {order.customer.state} —{' '}
                        {order.customer.pinCode}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-base font-mono tabular-nums text-[#F4F4F0]">
                        {formatInr(order.totalInr)}
                      </span>
                      <select
                        aria-label={`Order status for ${order.orderNumber}`}
                        value={order.orderStatus}
                        onChange={(e) =>
                          handleOrderStatusChange(
                            order.id,
                            e.target.value as OrderStatus
                          )
                        }
                        className="px-3 py-2 bg-black border border-zinc-700 text-xs font-mono uppercase text-[#F4F4F0]"
                      >
                        {ORDER_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs text-zinc-300">
                    {order.items.map((item) => (
                      <li
                        key={`${item.productId}-${item.size}`}
                        className="flex items-center justify-between"
                      >
                        <span>
                          <span className="font-mono text-zinc-400">
                            {item.sku}
                          </span>{' '}
                          · {item.name} (Size {item.size}) × {item.quantity}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatInr(item.priceInr * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STOREFRONT MEDIA */}
      {activeTab === 'media' && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-8 border border-zinc-800 bg-[#0A0A0B] p-6 sm:p-8 space-y-6 max-w-3xl"
        >
          <div>
            <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
              Editorial Photography &amp; Announcement
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Replace the homepage and about lookbook images with your own genuine fashion photography.
            </p>
          </div>

          <div>
            <label
              htmlFor="setting-announcement"
              className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
            >
              Announcement Bar Text
            </label>
            <input
              id="setting-announcement"
              type="text"
              value={announcementInput}
              onChange={(e) => setAnnouncementInput(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm font-mono uppercase text-[#F4F4F0]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.14em] text-zinc-300">
                Homepage Hero Editorial Photo
              </p>
              <div className="aspect-[3/4] border border-zinc-800 bg-black overflow-hidden">
                <img
                  src={heroImageInput}
                  alt="Hero editorial preview"
                  className="w-full h-full object-cover"
                />
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 border border-zinc-700 bg-black hover:border-[#F4F4F0] text-xs uppercase tracking-[0.14em] text-zinc-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Hero Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleMediaFileUpload('hero', e)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.14em] text-zinc-300">
                About Page Studio Photo
              </p>
              <div className="aspect-[4/3] border border-zinc-800 bg-black overflow-hidden">
                <img
                  src={aboutImageInput}
                  alt="About studio preview"
                  className="w-full h-full object-cover"
                />
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 border border-zinc-700 bg-black hover:border-[#F4F4F0] text-xs uppercase tracking-[0.14em] text-zinc-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload About Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleMediaFileUpload('about', e)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-6 py-3 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
          >
            {savingSettings ? 'Saving...' : 'Save Storefront Media'}
          </button>
        </form>
      )}
    </section>
  );
}

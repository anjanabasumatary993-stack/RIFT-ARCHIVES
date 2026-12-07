import { CATEGORIES, type Category, type Product } from '../types/store';
import { filterProductsByCategory, formatInr } from '../utils/cart';

interface ShopViewProps {
  products: Product[];
  loading: boolean;
  error: string;
  selectedCategory: Category;
  onSelectCategory: (category: Category) => void;
  onSelectProduct: (product: Product) => void;
  onRetry: () => void;
  onOpenAdmin: () => void;
}

export function ShopView({
  products,
  loading,
  error,
  selectedCategory,
  onSelectCategory,
  onSelectProduct,
  onRetry,
  onOpenAdmin,
}: ShopViewProps) {
  const filteredProducts = filterProductsByCategory(products, selectedCategory);

  return (
    <section className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-12 sm:py-16">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-zinc-800">
        <div>
          <p className="text-xs font-mono tracking-[0.18em] text-zinc-400 uppercase mb-2">
            Curated Vintage &amp; Streetwear · INR (₹)
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
            Shop the Archive
          </h1>
          <p className="mt-2 text-sm text-zinc-400 max-w-xl">
            Individual vintage pieces and archival streetwear curated in limited drops.
          </p>
        </div>

        <p className="text-xs font-mono tabular-nums text-zinc-400 uppercase tracking-[0.14em] shrink-0">
          Showing {filteredProducts.length}{' '}
          {filteredProducts.length === 1 ? 'Piece' : 'Pieces'}
        </p>
      </div>

      {/* Category Filter Bar */}
      <div
        role="tablist"
        aria-label="Product Categories"
        className="mt-8 flex flex-wrap items-center gap-2"
      >
        {CATEGORIES.map((category) => {
          const isActive = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(category)}
              className={`px-4 py-2 text-xs uppercase tracking-[0.16em] whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#F4F4F0] text-black border-[#F4F4F0] font-semibold'
                  : 'bg-[#0A0A0B] text-zinc-300 border-zinc-800 hover:border-zinc-500 hover:text-[#F4F4F0]'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Loading / Error / Empty / Product Grid */}
      {loading ? (
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="border border-zinc-800 bg-[#0A0A0B] animate-pulse"
            >
              <div className="aspect-[3/4] bg-zinc-900" />
              <div className="p-5 space-y-2">
                <div className="h-3 w-28 bg-zinc-800" />
                <div className="h-4 w-52 bg-zinc-800" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="mt-14 py-14 border border-zinc-800 bg-[#0A0A0B] text-center px-6">
          <p className="text-sm text-zinc-200">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 px-5 py-2.5 bg-[#F4F4F0] text-black text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
          >
            Retry Loading Catalog
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="mt-14 py-16 border border-zinc-800 bg-[#0A0A0B] text-center px-6">
          {products.length === 0 ? (
            <>
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500">
                Drop 01 · Awaiting Releases
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
                No Archive Pieces Published Yet
              </h2>
              <p className="mt-2 text-sm text-zinc-400 max-w-md mx-auto">
                Upload genuine garment photographs, SKU details, INR pricing, and sizes through the Admin Dashboard to publish products here.
              </p>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="mt-6 px-6 py-3 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
              >
                Open Admin Dashboard
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-zinc-300">
                No pieces available in {selectedCategory} right now.
              </p>
              <button
                type="button"
                onClick={() => onSelectCategory('All')}
                className="mt-4 px-5 py-2.5 bg-[#F4F4F0] text-black text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
              >
                View All Categories
              </button>
            </>
          )}
        </div>
      ) : (
        <div
          data-testid="product-grid"
          className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8"
        >
          {filteredProducts.map((product) => {
            const frontImg =
              product.images.find((img) => img.viewType === 'Front') ??
              product.images[0];
            const backImg = product.images.find(
              (img) => img.viewType === 'Back'
            );
            const isSoldOut =
              product.availability === 'Sold Out' || product.stockQuantity === 0;
            const availableSizes = product.sizes
              .filter((s) => s.stock > 0)
              .map((s) => s.size);

            return (
              <button
                key={product.id}
                type="button"
                onClick={() => onSelectProduct(product)}
                className="group text-left bg-[#0A0A0B] border border-zinc-800 hover:border-zinc-500 transition-all duration-150 hover:-translate-y-0.5 flex flex-col cursor-pointer"
              >
                <div className="relative w-full aspect-[3/4] border-b border-zinc-800 bg-[#111113] overflow-hidden">
                  {frontImg ? (
                    <>
                      <img
                        src={frontImg.url}
                        alt={frontImg.alt || product.name}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover transition-opacity duration-200 ${
                          backImg ? 'group-hover:opacity-0' : ''
                        } ${isSoldOut ? 'opacity-70 grayscale' : ''}`}
                      />
                      {backImg && (
                        <img
                          src={backImg.url}
                          alt={backImg.alt || `${product.name} back view`}
                          referrerPolicy="no-referrer"
                          className={`absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-200 ${
                            isSoldOut ? 'grayscale' : ''
                          }`}
                        />
                      )}
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-mono text-zinc-500 uppercase tracking-widest">
                      No Image
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-zinc-400 uppercase tracking-[0.12em]">
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{product.sku}</span>
                      {isSoldOut && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-200 font-semibold">
                            Sold Out
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-base font-medium text-[#F4F4F0] group-hover:underline underline-offset-4">
                      {product.name}
                    </h2>
                  </div>

                  <div className="pt-3 border-t border-zinc-900 flex items-center justify-between gap-4">
                    <span className="text-xs text-zinc-500 truncate">
                      {isSoldOut
                        ? 'Out of stock'
                        : `Sizes: ${availableSizes.join(' / ')}`}
                    </span>
                    <span className="text-sm font-mono tabular-nums text-[#F4F4F0] shrink-0">
                      {formatInr(product.priceInr)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

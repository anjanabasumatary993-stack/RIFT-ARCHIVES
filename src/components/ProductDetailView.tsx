import { ArrowLeft, Check, ShieldCheck, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  SHIPPING_POLICY_SUMMARY_IN,
  type Product,
} from '../types/store';
import { formatInr, getSizeStock } from '../utils/cart';

interface ProductDetailViewProps {
  product: Product;
  onBackToShop: () => void;
  onAddToCart: (product: Product, size: string) => void;
  onOpenPolicy: () => void;
}

export function ProductDetailView({
  product,
  onBackToShop,
  onAddToCart,
  onOpenPolicy,
}: ProductDetailViewProps) {
  const inStockSizes = product.sizes.filter((s) => s.stock > 0);
  const isSoldOut =
    product.availability === 'Sold Out' || inStockSizes.length === 0;

  const [selectedSize, setSelectedSize] = useState<string>(
    inStockSizes.length === 1 ? inStockSizes[0].size : ''
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [sizeError, setSizeError] = useState<string>('');
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    const nextInStock = product.sizes.filter((s) => s.stock > 0);
    setSelectedSize(nextInStock.length === 1 ? nextInStock[0].size : '');
    setActiveImageIdx(0);
    setSizeError('');
    setJustAdded(false);
  }, [product]);

  const activeImage = product.images[activeImageIdx] ?? product.images[0];
  const selectedSizeStock = selectedSize
    ? getSizeStock(product, selectedSize)
    : 0;

  const handleSizeClick = (size: string) => {
    setSelectedSize(size);
    setSizeError('');
  };

  const handleAdd = () => {
    if (isSoldOut) return;
    if (!selectedSize) {
      setSizeError('Select a size before adding to bag.');
      return;
    }
    if (selectedSizeStock <= 0) {
      setSizeError('Selected size is out of stock.');
      return;
    }
    onAddToCart(product, selectedSize);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <section className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-10 sm:py-14">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-zinc-400 hover:text-[#F4F4F0] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Back to Shop</span>
      </button>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left: Multi-View Product Photography Gallery */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="relative border border-zinc-800 bg-[#0A0A0B] aspect-[4/5] w-full overflow-hidden">
            {activeImage ? (
              <img
                src={activeImage.url}
                alt={activeImage.alt || `${product.name} — ${activeImage.viewType}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-mono text-zinc-500 uppercase tracking-widest">
                No Photographs Uploaded
              </div>
            )}
            {activeImage && (
              <span className="absolute top-4 left-4 bg-black/80 px-3 py-1 border border-zinc-800 text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-200">
                {activeImage.viewType} View
              </span>
            )}
          </div>

          {/* Front / Back / Detail Thumbnails */}
          {product.images.length > 1 && (
            <div
              className="grid grid-cols-4 sm:grid-cols-5 gap-3"
              role="group"
              aria-label="Product photo views"
            >
              {product.images.map((img, idx) => {
                const isSelected = idx === activeImageIdx;
                return (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-pressed={isSelected}
                    className={`group text-left border transition-colors overflow-hidden bg-[#0A0A0B] cursor-pointer ${
                      isSelected
                        ? 'border-[#F4F4F0]'
                        : 'border-zinc-800 hover:border-zinc-500'
                    }`}
                  >
                    <div className="aspect-square w-full overflow-hidden">
                      <img
                        src={img.url}
                        alt={img.alt || `${product.name} ${img.viewType}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="px-2 py-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-zinc-300 truncate border-t border-zinc-900">
                      {img.viewType}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 flex flex-col justify-between border border-zinc-800 bg-[#0A0A0B] p-6 sm:p-8 lg:p-10">
          <div>
            {/* Metadata */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tracking-[0.14em] text-zinc-400 uppercase">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>{product.sku}</span>
              <span aria-hidden="true">·</span>
              <span>{isSoldOut ? 'Sold Out' : `${product.stockQuantity} in stock`}</span>
            </div>

            <h1
              className="mt-3 font-display text-3xl sm:text-4xl font-bold uppercase tracking-[0.03em] text-[#F4F4F0]"
              style={{ textWrap: 'balance' }}
            >
              {product.name}
            </h1>

            <p className="mt-3 text-2xl font-mono tabular-nums text-[#F4F4F0]">
              {formatInr(product.priceInr)}
            </p>

            {/* Size Selection */}
            <div className="mt-8 pt-6 border-t border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.16em] text-zinc-300 font-medium">
                  Select Size
                </span>
                <span className="text-xs text-zinc-400 font-mono">
                  {isSoldOut
                    ? 'Sold Out'
                    : selectedSize
                      ? `${selectedSize} · ${selectedSizeStock} left`
                      : 'Required'}
                </span>
              </div>

              <div
                className="mt-3 flex flex-wrap gap-2.5"
                role="group"
                aria-label="Available sizes"
              >
                {product.sizes.map((entry) => {
                  const active = selectedSize === entry.size;
                  const out = entry.stock <= 0 || isSoldOut;
                  return (
                    <button
                      key={entry.size}
                      type="button"
                      disabled={out}
                      onClick={() => handleSizeClick(entry.size)}
                      aria-pressed={active}
                      className={`min-w-[58px] px-4 py-2.5 text-xs font-mono uppercase tracking-[0.12em] border transition-colors ${
                        out
                          ? 'bg-zinc-950 text-zinc-600 border-zinc-900 line-through cursor-not-allowed'
                          : active
                            ? 'bg-[#F4F4F0] text-black border-[#F4F4F0] font-semibold cursor-pointer'
                            : 'bg-black text-zinc-300 border-zinc-700 hover:border-zinc-400 hover:text-[#F4F4F0] cursor-pointer'
                      }`}
                    >
                      {entry.size}
                    </button>
                  );
                })}
              </div>

              {sizeError && (
                <p
                  role="alert"
                  className="mt-2.5 text-xs text-zinc-200 underline underline-offset-4"
                >
                  {sizeError}
                </p>
              )}
            </div>

            {/* Add to Bag Button */}
            <div className="mt-6">
              <button
                type="button"
                disabled={isSoldOut}
                onClick={handleAdd}
                className={`w-full py-4 px-6 text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors ${
                  isSoldOut
                    ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    : 'bg-[#F4F4F0] text-black hover:bg-zinc-200 cursor-pointer'
                }`}
              >
                {isSoldOut ? (
                  <span>Sold Out</span>
                ) : justAdded ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <span>Add to Bag</span>
                )}
              </button>
            </div>

            {/* Condition & Description */}
            <div className="mt-8 pt-6 border-t border-zinc-800 space-y-3">
              <h2 className="text-xs uppercase tracking-[0.16em] text-zinc-300 font-medium flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                <span>Condition: {product.condition}</span>
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>
          </div>

          {/* Shipping Information */}
          <div className="mt-8 pt-6 border-t border-zinc-800 space-y-2.5">
            <h2 className="text-xs uppercase tracking-[0.16em] text-zinc-300 font-medium flex items-center gap-2">
              <Truck className="w-4 h-4 text-zinc-400" aria-hidden="true" />
              <span>Pan-India Shipping</span>
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {SHIPPING_POLICY_SUMMARY_IN}
            </p>
            <button
              type="button"
              onClick={onOpenPolicy}
              className="text-xs uppercase tracking-[0.14em] text-zinc-300 hover:text-[#F4F4F0] border-b border-zinc-700 hover:border-[#F4F4F0] pb-0.5 transition-colors cursor-pointer"
            >
              Read Shipping &amp; Return Policy
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

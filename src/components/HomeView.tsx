import { ArrowRight } from 'lucide-react';
import { BRAND_ASSETS, type Product } from '../types/store';
import { formatInr } from '../utils/cart';

interface HomeViewProps {
  heroEditorialImage: string;
  featuredProducts: Product[];
  loading: boolean;
  onShopNow: () => void;
  onSelectProduct: (product: Product) => void;
  onOpenAdmin: () => void;
}

export function HomeView({
  heroEditorialImage,
  featuredProducts,
  loading,
  onShopNow,
  onSelectProduct,
  onOpenAdmin,
}: HomeViewProps) {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative border-b border-zinc-800 bg-black overflow-hidden">
        <div className="pointer-events-none absolute inset-0 archive-grain z-10" />

        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch lg:min-h-[720px] lg:h-[calc(100vh-84px)] lg:max-h-[820px]">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 flex flex-col justify-between px-6 sm:px-10 lg:px-14 py-8 lg:py-10 border-b lg:border-b-0 lg:border-r border-zinc-800 bg-black">
            {/* Large RIFT ARCHIVES Brand Logo */}
            <div className="w-full max-w-[300px] sm:max-w-[340px]">
              <img
                src={BRAND_ASSETS.logo}
                alt="RIFT ARCHIVES — Curated Vintage & Streetwear"
                referrerPolicy="no-referrer"
                className="w-full h-auto object-contain select-none"
              />
            </div>

            {/* Headline + Copy + Primary CTA */}
            <div className="mt-8 lg:mt-6 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.18em] text-zinc-400 uppercase mb-3">
                <span>Y2K</span>
                <span aria-hidden="true">·</span>
                <span>Archive</span>
                <span aria-hidden="true">·</span>
                <span>Everyday</span>
              </div>

              <h1
                className="font-display text-5xl sm:text-6xl xl:text-7xl font-bold uppercase tracking-[0.03em] leading-[0.95] text-[#F4F4F0]"
                style={{ textWrap: 'balance' }}
              >
                A NEW ERA OF THRIFT.
              </h1>

              <p className="mt-4 text-base sm:text-lg text-zinc-300 leading-relaxed max-w-md">
                Curated vintage finds and streetwear.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onShopNow}
                  className="inline-flex items-center gap-3 px-7 py-3.5 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <span>SHOP THE COLLECTION</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Editorial Fashion Photograph */}
          <div className="lg:col-span-6 relative bg-[#0B0B0D] min-h-[460px] lg:min-h-full overflow-hidden">
            <img
              src={heroEditorialImage || BRAND_ASSETS.defaultHeroEditorial}
              alt="RIFT ARCHIVES editorial streetwear lookbook"
              referrerPolicy="no-referrer"
              className="w-full h-full lg:absolute lg:inset-0 object-cover object-top grayscale contrast-110"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
            <div className="absolute bottom-5 left-6 right-6 flex items-center justify-between text-[11px] font-mono tracking-[0.18em] text-zinc-300 uppercase">
              <span>Editorial Lookbook 01</span>
              <span>Est. 2026</span>
            </div>
          </div>
        </div>
      </section>

      {/* Latest Archive Releases Section */}
      <section className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-16 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-zinc-800">
          <div>
            <p className="text-xs font-mono tracking-[0.18em] text-zinc-400 uppercase mb-2">
              Curated Releases
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
              Archive Selection
            </h2>
          </div>

          <button
            type="button"
            onClick={onShopNow}
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-zinc-300 hover:text-[#F4F4F0] border-b border-zinc-700 hover:border-[#F4F4F0] pb-1 self-start sm:self-auto whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <span>View Full Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {[0, 1, 2].map((slot) => (
              <div
                key={slot}
                className="border border-zinc-800 bg-[#0A0A0B] animate-pulse"
              >
                <div className="aspect-[3/4] bg-zinc-900" />
                <div className="p-5 space-y-2">
                  <div className="h-3 w-24 bg-zinc-800" />
                  <div className="h-4 w-48 bg-zinc-800" />
                </div>
              </div>
            ))}
          </div>
        ) : featuredProducts.length === 0 ? (
          <div className="mt-10 border border-zinc-800 bg-[#0A0A0B] p-10 sm:p-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-400">
                Drop 01 Staging
              </p>
              <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold uppercase tracking-[0.05em] text-[#F4F4F0]">
                New Archive Pieces Uploading Soon
              </h3>
              <p className="mt-2 text-sm text-zinc-400 max-w-xl">
                Every piece published in the store dashboard appears here automatically with authentic garment photography and live inventory.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-6 py-3 border border-zinc-700 bg-black hover:border-[#F4F4F0] text-xs uppercase tracking-[0.16em] text-[#F4F4F0] whitespace-nowrap shrink-0 transition-colors cursor-pointer self-start sm:self-auto"
            >
              Manage Inventory
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {featuredProducts.map((product) => {
              const frontImg =
                product.images.find((i) => i.viewType === 'Front') ??
                product.images[0];
              const backImg = product.images.find((i) => i.viewType === 'Back');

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
                          }`}
                        />
                        {backImg && (
                          <img
                            src={backImg.url}
                            alt={backImg.alt || `${product.name} back view`}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                          />
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-mono text-zinc-500 uppercase tracking-widest">
                        No Photo Uploaded
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-xs text-zinc-400 uppercase tracking-[0.12em]">
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{product.sku}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 pt-1">
                      <h3 className="text-base font-medium text-[#F4F4F0] group-hover:underline underline-offset-4">
                        {product.name}
                      </h3>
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
    </div>
  );
}

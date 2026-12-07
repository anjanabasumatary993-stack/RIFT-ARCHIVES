import { ArrowRight } from 'lucide-react';
import { BRAND_ASSETS } from '../types/store';

interface AboutViewProps {
  aboutEditorialImage: string;
  onShopNow: () => void;
}

export function AboutView({
  aboutEditorialImage,
  onShopNow,
}: AboutViewProps) {
  const pillars = [
    {
      index: '01.',
      title: 'Individual Finds',
      description:
        'Every garment in RIFT ARCHIVES is sourced individually. Instead of bulk stock or mass reprints, each rack slot represents a single curated piece chosen for cut, fabric weight, and wash.',
    },
    {
      index: '02.',
      title: 'Y2K & Vintage Archive',
      description:
        'Our visual direction draws from early-2000s underground streetwear, technical utility trousers, faded heavyweight tees, and worn-in staples built to live in an everyday rotation.',
    },
    {
      index: '03.',
      title: 'Limited Pieces, Curated Drops',
      description:
        'Releases are assembled into numbered drops. Once an archive piece is claimed, it is gone—keeping the catalog focused, intentional, and free from disposable filler.',
    },
  ];

  return (
    <section className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-12 sm:py-16">
      {/* Header */}
      <div className="max-w-3xl pb-10 border-b border-zinc-800">
        <p className="text-xs font-mono tracking-[0.18em] text-zinc-400 uppercase mb-3">
          Est. 2026 · Brand Manifesto
        </p>
        <h1
          className="font-display text-4xl sm:text-6xl font-bold uppercase tracking-[0.04em] leading-[0.98] text-[#F4F4F0]"
          style={{ textWrap: 'balance' }}
        >
          Curated Vintage Finds &amp; Streetwear.
        </h1>
        <p className="mt-5 text-base sm:text-lg text-zinc-300 leading-relaxed">
          RIFT ARCHIVES is an independent vintage and streetwear store dedicated to a new era of thrift—bringing together one-of-one archival garments, Y2K silhouettes, and minimalist luxury presentation.
        </p>
      </div>

      {/* Editorial Lookbook & Official Poster Split */}
      <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 border border-zinc-800 bg-[#0A0A0B] overflow-hidden flex flex-col">
          <div className="aspect-[4/3] w-full overflow-hidden">
            <img
              src={aboutEditorialImage || BRAND_ASSETS.defaultAboutEditorial}
              alt="Curated vintage streetwear garments hanging on a minimalist steel rack"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover grayscale contrast-110"
            />
          </div>
          <div className="px-5 py-4 border-t border-zinc-800 flex items-center justify-between text-xs font-mono text-zinc-400 uppercase tracking-[0.14em]">
            <span>Studio Archive Rack</span>
            <span>Curated Selection</span>
          </div>
        </div>

        <div className="lg:col-span-5 border border-zinc-800 bg-black overflow-hidden flex flex-col justify-between">
          <div className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-black">
            <img
              src={BRAND_ASSETS.poster}
              alt="RIFT ARCHIVES EST. 2026 — A New Era of Thrift — Coming Soon poster"
              referrerPolicy="no-referrer"
              className="w-full max-w-[380px] h-auto object-contain"
            />
          </div>
          <div className="px-5 py-4 border-t border-zinc-800 flex items-center justify-between text-xs font-mono text-zinc-400 uppercase tracking-[0.14em]">
            <span>Drop 01 Campaign</span>
            <span>@shopriftarchives</span>
          </div>
        </div>
      </div>

      {/* Three Pillars */}
      <div className="mt-14 pt-12 border-t border-zinc-800 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
        {pillars.map((pillar) => (
          <div key={pillar.index} className="space-y-3">
            <span className="text-xs font-mono tracking-[0.18em] text-zinc-500">
              {pillar.index}
            </span>
            <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
              {pillar.title}
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {pillar.description}
            </p>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="mt-14 pt-10 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-[0.05em] text-[#F4F4F0]">
            Explore the Archive
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Browse curated vintage pieces and limited streetwear drops.
          </p>
        </div>

        <button
          type="button"
          onClick={onShopNow}
          className="inline-flex items-center gap-3 px-6 py-3.5 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <span>Explore Shop</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

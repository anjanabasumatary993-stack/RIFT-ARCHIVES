import { X } from 'lucide-react';
import { useEffect } from 'react';

interface PolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PolicyModal({ isOpen, onClose }: PolicyModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shipping and Return Policy"
    >
      <div className="w-full max-w-xl bg-[#0A0A0B] border border-zinc-800 p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-zinc-800">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-zinc-400">
              RIFT ARCHIVES · INDIA
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#F4F4F0]">
              Shipping &amp; Return Policy
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Shipping and Return Policy"
            className="p-2 text-zinc-400 hover:text-[#F4F4F0] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-6 space-y-6 text-sm text-zinc-300 leading-relaxed">
          <div>
            <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-[#F4F4F0] mb-2">
              01. Pan-India Dispatch &amp; Shipping Rates
            </h3>
            <p>
              Orders are inspected, packed, and dispatched across India within 2–3 business days with live courier tracking. Standard shipping is ₹149 on orders under ₹2,999, and complimentary on orders of ₹2,999 or above. Cash on Delivery (COD) and verified UPI payments are supported.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-[#F4F4F0] mb-2">
              02. Vintage Condition Transparency
            </h3>
            <p>
              Because RIFT ARCHIVES curates individual vintage and pre-owned streetwear pieces, natural wear, fading, or patina is part of each garment&apos;s provenance and is documented in the condition description alongside authentic photographs before purchase.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-[#F4F4F0] mb-2">
              03. Returns &amp; Exchanges
            </h3>
            <p>
              Unworn items with original archive tags intact are eligible for return within 14 days of delivery. To initiate a return or inquiry, email{' '}
              <a
                href="mailto:contact@riftarchives.com"
                className="text-[#F4F4F0] underline underline-offset-4"
              >
                contact@riftarchives.com
              </a>{' '}
              with your order number.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

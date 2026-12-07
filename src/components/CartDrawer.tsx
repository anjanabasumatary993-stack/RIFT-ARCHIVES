import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { INDIAN_STATES, type Order } from '../types/store';
import {
  createUpiOrder,
  fetchPaymentConfig,
  placeCodOrder,
  verifyUpiPayment,
  type PaymentConfig,
} from '../utils/api';
import {
  calculateCartTotals,
  formatInr,
  FREE_SHIPPING_THRESHOLD_INR,
  validateIndiaShippingForm,
  type CartItem,
  type IndiaCheckoutFormData,
} from '../utils/cart';

type DrawerStep = 'cart' | 'checkout' | 'confirmed';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onClearCart: () => void;
  onOrderCompleted: () => void;
  onBrowseShop: () => void;
}

const INITIAL_FORM: IndiaCheckoutFormData = {
  fullName: '',
  email: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  pinCode: '',
  country: 'India',
  paymentMethod: 'COD',
};

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CartDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onOrderCompleted,
  onBrowseShop,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [form, setForm] = useState<IndiaCheckoutFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<
    Partial<Record<keyof IndiaCheckoutFormData, string>>
  >({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>({
    currency: 'INR',
    codEnabled: true,
    upiEnabled: false,
    provider: null,
    keyId: null,
  });

  useEffect(() => {
    if (!isOpen) return;
    fetchPaymentConfig()
      .then((cfg) => setPaymentConfig(cfg))
      .catch(() => {
        // Keep COD active if config check fails
      });
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && step === 'confirmed' && items.length > 0) {
      setStep('cart');
      setConfirmedOrder(null);
      setSubmitError('');
    }
  }, [isOpen, step, items.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const totals = calculateCartTotals(items);

  const handleClose = () => {
    if (submitting) return;
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
      setForm(INITIAL_FORM);
      setErrors({});
      setSubmitError('');
    }
    onClose();
  };

  const updateField = <K extends keyof IndiaCheckoutFormData>(
    key: K,
    value: IndiaCheckoutFormData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (submitError) setSubmitError('');
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const validationErrors = validateIndiaShippingForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payloadItems = items.map((item) => ({
      productId: item.productId,
      size: item.size,
      quantity: item.quantity,
    }));

    const customerPayload = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      addressLine1: form.addressLine1.trim(),
      addressLine2: form.addressLine2.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pinCode: form.pinCode.trim(),
      country: 'India' as const,
    };

    if (form.paymentMethod === 'COD') {
      setSubmitting(true);
      try {
        const order = await placeCodOrder({
          items: payloadItems,
          customer: customerPayload,
        });
        setConfirmedOrder(order);
        onClearCart();
        onOrderCompleted();
        setStep('confirmed');
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : 'Unable to place order.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // UPI Payment through verified Razorpay gateway
    if (!paymentConfig.upiEnabled) {
      setSubmitError(
        'UPI online checkout requires Razorpay API keys (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) in Secrets. Please use Cash on Delivery until configured.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error(
          'Unable to load Razorpay UPI checkout. Check your connection or select Cash on Delivery.'
        );
      }

      const upiOrder = await createUpiOrder({
        items: payloadItems,
        customer: customerPayload,
      });

      const rzp = new window.Razorpay({
        key: upiOrder.keyId,
        amount: upiOrder.amountInPaise,
        currency: upiOrder.currency,
        name: 'RIFT ARCHIVES',
        description: 'Curated Vintage & Streetwear Order',
        order_id: upiOrder.razorpayOrderId,
        prefill: {
          name: customerPayload.fullName,
          email: customerPayload.email,
          contact: customerPayload.phone,
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: 'Pay via UPI',
                instruments: [{ method: 'upi' }],
              },
            },
            sequence: ['block.upi'],
            preferences: { show_default_blocks: true },
          },
        },
        theme: { color: '#000000' },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setSubmitError(
              'UPI payment was cancelled before completion. No order was placed.'
            );
          },
        },
        handler: async (response: RazorpaySuccessResponse) => {
          try {
            const verifiedOrder = await verifyUpiPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setConfirmedOrder(verifiedOrder);
            onClearCart();
            onOrderCompleted();
            setStep('confirmed');
          } catch (verifyErr) {
            setSubmitError(
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Payment verification failed. Contact support if debited.'
            );
          } finally {
            setSubmitting(false);
          }
        },
      });

      rzp.on('payment.failed', (failure) => {
        setSubmitting(false);
        setSubmitError(
          failure.error?.description ||
            'UPI payment failed. No order has been placed.'
        );
      });

      rzp.open();
    } catch (err) {
      setSubmitting(false);
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to start UPI payment.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and India Checkout"
    >
      <div className="flex-1" onClick={handleClose} aria-hidden="true" />

      <div className="w-full max-w-lg bg-[#0A0A0B] border-l border-zinc-800 h-full flex flex-col justify-between overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep('cart')}
                aria-label="Back to shopping bag"
                className="p-1.5 -ml-1.5 text-zinc-400 hover:text-[#F4F4F0] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-2xl font-bold uppercase tracking-[0.08em] text-[#F4F4F0]">
              {step === 'cart' && 'Shopping Bag'}
              {step === 'checkout' && 'Checkout — India'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleClose}
            aria-label="Close shopping bag"
            className="p-2 text-zinc-400 hover:text-[#F4F4F0] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center py-12">
                  <p className="text-sm text-zinc-300">
                    Your archive bag is currently empty.
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-500 max-w-xs">
                    Browse available vintage and streetwear pieces across Tees, Tops, Bottoms, Caps, and Accessories.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onBrowseShop();
                    }}
                    className="mt-6 px-6 py-3 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer"
                  >
                    Browse Archive
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <p className="text-xs font-mono text-zinc-400">
                    {totals.freeShippingRemainingInr > 0
                      ? `Add ${formatInr(totals.freeShippingRemainingInr)} more for free pan-India shipping (above ${formatInr(FREE_SHIPPING_THRESHOLD_INR)}).`
                      : 'Complimentary pan-India tracked shipping unlocked.'}
                  </p>

                  <ul className="divide-y divide-zinc-800 border-t border-b border-zinc-800">
                    {items.map((item) => (
                      <li
                        key={`${item.productId}-${item.size}`}
                        className="py-5 flex gap-4"
                      >
                        <div className="w-20 h-24 border border-zinc-800 bg-[#111113] shrink-0 overflow-hidden">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-zinc-500">
                              {item.sku}
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-mono text-zinc-400 uppercase">
                                {item.sku} · Size {item.size}
                              </p>
                              <h3 className="mt-0.5 text-sm font-medium text-[#F4F4F0] truncate">
                                {item.name}
                              </h3>
                            </div>
                            <span className="text-sm font-mono tabular-nums text-[#F4F4F0] shrink-0">
                              {formatInr(item.priceInr * item.quantity)}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center border border-zinc-700 bg-black">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateQuantity(item.productId, item.size, -1)
                                }
                                aria-label={`Decrease quantity of ${item.name} size ${item.size}`}
                                className="p-2 text-zinc-300 hover:text-[#F4F4F0] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-3 text-xs font-mono tabular-nums text-[#F4F4F0]">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={item.quantity >= item.maxStock}
                                onClick={() =>
                                  onUpdateQuantity(item.productId, item.size, 1)
                                }
                                aria-label={`Increase quantity of ${item.name} size ${item.size}`}
                                className={`p-2 ${
                                  item.quantity >= item.maxStock
                                    ? 'text-zinc-600 cursor-not-allowed'
                                    : 'text-zinc-300 hover:text-[#F4F4F0] cursor-pointer'
                                }`}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                onRemoveItem(item.productId, item.size)
                              }
                              aria-label={`Remove ${item.name} size ${item.size}`}
                              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-[#F4F4F0] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form
              id="checkout-form"
              onSubmit={handleCheckoutSubmit}
              noValidate
              className="space-y-4"
            >
              <div className="p-4 border border-zinc-800 bg-black space-y-2">
                <p className="text-xs font-mono uppercase tracking-[0.14em] text-zinc-400">
                  Order Summary ({items.reduce((s, i) => s + i.quantity, 0)}{' '}
                  items)
                </p>
                {items.map((item) => (
                  <div
                    key={`${item.productId}-${item.size}`}
                    className="flex items-center justify-between text-xs text-zinc-300"
                  >
                    <span className="truncate pr-3">
                      {item.name} ({item.size}) × {item.quantity}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatInr(item.priceInr * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="p-3.5 border border-zinc-500 bg-zinc-950 flex items-start gap-2.5 text-xs text-zinc-100"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="checkout-full-name"
                  className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                >
                  Full Name *
                </label>
                <input
                  id="checkout-full-name"
                  type="text"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0] placeholder:text-zinc-600"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-zinc-300">{errors.fullName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="checkout-email"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Email Address *
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0] placeholder:text-zinc-600"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-zinc-300">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Mobile Number (India) *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0] placeholder:text-zinc-600"
                  />
                  {errors.phone && (
                    <p className="mt-1 text-xs text-zinc-300">{errors.phone}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="checkout-address-1"
                  className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                >
                  Flat / House No., Building, Street *
                </label>
                <input
                  id="checkout-address-1"
                  type="text"
                  autoComplete="address-line1"
                  value={form.addressLine1}
                  onChange={(e) => updateField('addressLine1', e.target.value)}
                  placeholder="House / Flat No., Building, Street"
                  className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0] placeholder:text-zinc-600"
                />
                {errors.addressLine1 && (
                  <p className="mt-1 text-xs text-zinc-300">
                    {errors.addressLine1}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-address-2"
                  className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                >
                  Locality / Landmark (Optional)
                </label>
                <input
                  id="checkout-address-2"
                  type="text"
                  autoComplete="address-line2"
                  value={form.addressLine2}
                  onChange={(e) => updateField('addressLine2', e.target.value)}
                  placeholder="Area, Colony, or Landmark"
                  className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0] placeholder:text-zinc-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="checkout-city"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    City / Town *
                  </label>
                  <input
                    id="checkout-city"
                    type="text"
                    autoComplete="address-level2"
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    placeholder="City"
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0] placeholder:text-zinc-600"
                  />
                  {errors.city && (
                    <p className="mt-1 text-xs text-zinc-300">{errors.city}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-pincode"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    PIN Code *
                  </label>
                  <input
                    id="checkout-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="postal-code"
                    value={form.pinCode}
                    onChange={(e) => updateField('pinCode', e.target.value)}
                    placeholder="6-digit PIN code"
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm font-mono text-[#F4F4F0] placeholder:text-zinc-600"
                  />
                  {errors.pinCode && (
                    <p className="mt-1 text-xs text-zinc-300">
                      {errors.pinCode}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="checkout-state"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    State / Union Territory *
                  </label>
                  <select
                    id="checkout-state"
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-black border border-zinc-700 focus:border-[#F4F4F0] focus:outline-none text-sm text-[#F4F4F0]"
                  >
                    <option value="">Select state</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {errors.state && (
                    <p className="mt-1 text-xs text-zinc-300">{errors.state}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-country"
                    className="block text-xs uppercase tracking-[0.14em] text-zinc-300 mb-1.5"
                  >
                    Country
                  </label>
                  <input
                    id="checkout-country"
                    type="text"
                    readOnly
                    value={form.country}
                    className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 text-sm text-zinc-400 cursor-not-allowed"
                  />
                </div>
              </div>

              <fieldset className="pt-2">
                <legend className="text-xs uppercase tracking-[0.14em] text-zinc-300 mb-2">
                  Payment Method (INR)
                </legend>
                <div className="grid grid-cols-1 gap-2">
                  <label className="flex items-start gap-3 p-3 border border-zinc-800 bg-black cursor-pointer">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={form.paymentMethod === 'COD'}
                      onChange={() => updateField('paymentMethod', 'COD')}
                      className="accent-[#F4F4F0] mt-0.5"
                    />
                    <div className="text-xs">
                      <span className="text-zinc-200 font-medium block">
                        Cash on Delivery (COD)
                      </span>
                      <span className="text-zinc-500">
                        Pay in cash or UPI upon delivery across India.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 border border-zinc-800 bg-black cursor-pointer">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={form.paymentMethod === 'UPI'}
                      onChange={() => updateField('paymentMethod', 'UPI')}
                      className="accent-[#F4F4F0] mt-0.5"
                    />
                    <div className="text-xs">
                      <span className="text-zinc-200 font-medium block">
                        UPI Payment (Razorpay)
                      </span>
                      <span className="text-zinc-500">
                        {paymentConfig.upiEnabled
                          ? 'Verified instant UPI checkout (GPay, PhonePe, Paytm, BHIM).'
                          : 'Requires Razorpay credentials in server Secrets before live UPI payments can be verified.'}
                      </span>
                    </div>
                  </label>
                </div>
              </fieldset>
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-6 py-4">
              <div className="p-5 border border-zinc-700 bg-black space-y-2">
                <div className="flex items-center gap-2 text-[#F4F4F0]">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  <span className="text-xs font-mono uppercase tracking-[0.16em]">
                    Order {confirmedOrder.orderNumber} Placed
                  </span>
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Thank you,{' '}
                  <span className="text-[#F4F4F0]">
                    {confirmedOrder.customer.fullName}
                  </span>
                  . Your order has been recorded and dispatched to our fulfillment queue.
                </p>
                <p className="text-xs font-mono text-zinc-400">
                  Payment: {confirmedOrder.paymentMethod} ·{' '}
                  {confirmedOrder.paymentStatus}
                  {confirmedOrder.paymentReference
                    ? ` · Ref ${confirmedOrder.paymentReference}`
                    : ''}
                </p>
              </div>

              <div className="space-y-2 border-t border-zinc-800 pt-5">
                <h3 className="text-xs uppercase tracking-[0.16em] text-zinc-400">
                  Delivery Address (India)
                </h3>
                <p className="text-sm text-zinc-200">
                  {confirmedOrder.customer.addressLine1}
                  {confirmedOrder.customer.addressLine2
                    ? `, ${confirmedOrder.customer.addressLine2}`
                    : ''}
                  <br />
                  {confirmedOrder.customer.city}, {confirmedOrder.customer.state}{' '}
                  — {confirmedOrder.customer.pinCode}
                  <br />
                  Phone: +91 {confirmedOrder.customer.phone}
                </p>
              </div>

              <div className="space-y-3 border-t border-zinc-800 pt-5">
                <h3 className="text-xs uppercase tracking-[0.16em] text-zinc-400">
                  Items
                </h3>
                <ul className="space-y-2">
                  {confirmedOrder.items.map((item) => (
                    <li
                      key={`${item.productId}-${item.size}`}
                      className="flex items-center justify-between text-sm text-zinc-300"
                    >
                      <span>
                        {item.name} ({item.size}) × {item.quantity}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatInr(item.priceInr * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 border-t border-zinc-800 pt-4 text-sm">
                <div className="flex justify-between text-zinc-400">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(confirmedOrder.subtotalInr)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Shipping</span>
                  <span className="font-mono tabular-nums">
                    {confirmedOrder.shippingInr === 0
                      ? 'Free'
                      : formatInr(confirmedOrder.shippingInr)}
                  </span>
                </div>
                <div className="flex justify-between text-[#F4F4F0] font-semibold pt-2 border-t border-zinc-800">
                  <span>Total (INR)</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(confirmedOrder.totalInr)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step === 'cart' && items.length > 0 && (
          <div className="px-6 py-5 border-t border-zinc-800 bg-black space-y-4 shrink-0">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-zinc-400">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#F4F4F0]">
                  {formatInr(totals.subtotalInr)}
                </span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Pan-India Shipping</span>
                <span className="font-mono tabular-nums">
                  {totals.shippingInr === 0
                    ? 'Free'
                    : formatInr(totals.shippingInr)}
                </span>
              </div>
              <div className="flex justify-between text-[#F4F4F0] font-semibold pt-2 border-t border-zinc-800">
                <span>Total (INR)</span>
                <span className="font-mono tabular-nums">
                  {formatInr(totals.totalInr)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep('checkout')}
              className="w-full py-3.5 px-6 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer"
            >
              Proceed to checkout
            </button>
          </div>
        )}

        {step === 'checkout' && (
          <div className="px-6 py-5 border-t border-zinc-800 bg-black space-y-4 shrink-0">
            <div className="flex justify-between text-sm text-[#F4F4F0] font-semibold">
              <span>Total Payable (INR)</span>
              <span className="font-mono tabular-nums">
                {formatInr(totals.totalInr)}
              </span>
            </div>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full py-3.5 px-6 bg-[#F4F4F0] text-black hover:bg-zinc-200 disabled:bg-zinc-700 disabled:text-zinc-300 text-xs font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Processing Order...</span>
                </>
              ) : form.paymentMethod === 'UPI' ? (
                <span>Pay {formatInr(totals.totalInr)} via UPI</span>
              ) : (
                <span>Place COD Order</span>
              )}
            </button>
          </div>
        )}

        {step === 'confirmed' && (
          <div className="px-6 py-5 border-t border-zinc-800 bg-black shrink-0">
            <button
              type="button"
              onClick={() => {
                handleClose();
                onBrowseShop();
              }}
              className="w-full py-3.5 px-6 bg-[#F4F4F0] text-black hover:bg-zinc-200 text-xs font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

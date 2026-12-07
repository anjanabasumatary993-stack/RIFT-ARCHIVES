import type {
  Category,
  IndiaShippingAddress,
  PaymentMethod,
  Product,
  ProductCategory,
} from '../types/store';

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  priceInr: number;
  size: string;
  quantity: number;
  maxStock: number;
  imageUrl: string;
}

export interface IndiaCheckoutFormData extends IndiaShippingAddress {
  paymentMethod: PaymentMethod;
}

export const FREE_SHIPPING_THRESHOLD_INR = 2999;
export const STANDARD_SHIPPING_INR = 149;

export function filterProductsByCategory(
  products: Product[],
  category: Category
): Product[] {
  const visible = products.filter((item) => item.availability !== 'Draft');
  if (category === 'All') {
    return visible;
  }
  return visible.filter((item) => item.category === category);
}

export function getSizeStock(product: Product, size: string): number {
  const entry = product.sizes.find((s) => s.size === size);
  return entry ? entry.stock : 0;
}

export function addToCart(
  cart: CartItem[],
  product: Product,
  size: string
): CartItem[] {
  if (product.availability !== 'Available') {
    return cart;
  }
  const availableStock = getSizeStock(product, size);
  if (availableStock <= 0) {
    return cart;
  }

  const primaryImage =
    product.images.find((img) => img.viewType === 'Front')?.url ??
    product.images[0]?.url ??
    '';

  const existingIndex = cart.findIndex(
    (entry) => entry.productId === product.id && entry.size === size
  );

  if (existingIndex >= 0) {
    return cart.map((entry, idx) => {
      if (idx !== existingIndex) return entry;
      const nextQty = Math.min(availableStock, entry.quantity + 1);
      return {
        ...entry,
        quantity: nextQty,
        maxStock: availableStock,
        priceInr: product.priceInr,
        imageUrl: primaryImage || entry.imageUrl,
      };
    });
  }

  return [
    ...cart,
    {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      priceInr: product.priceInr,
      size,
      quantity: 1,
      maxStock: availableStock,
      imageUrl: primaryImage,
    },
  ];
}

export function updateCartItemQuantity(
  cart: CartItem[],
  productId: string,
  size: string,
  delta: number
): CartItem[] {
  return cart
    .map((entry) => {
      if (entry.productId === productId && entry.size === size) {
        const nextQty = Math.min(entry.maxStock, entry.quantity + delta);
        return { ...entry, quantity: nextQty };
      }
      return entry;
    })
    .filter((entry) => entry.quantity > 0);
}

export function removeCartItem(
  cart: CartItem[],
  productId: string,
  size: string
): CartItem[] {
  return cart.filter(
    (entry) => !(entry.productId === productId && entry.size === size)
  );
}

export function reconcileCartWithCatalog(
  cart: CartItem[],
  products: Product[]
): CartItem[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const updated: CartItem[] = [];

  for (const item of cart) {
    const live = byId.get(item.productId);
    if (!live || live.availability !== 'Available') {
      continue;
    }
    const stock = getSizeStock(live, item.size);
    if (stock <= 0) {
      continue;
    }
    const primaryImage =
      live.images.find((img) => img.viewType === 'Front')?.url ??
      live.images[0]?.url ??
      item.imageUrl;

    updated.push({
      ...item,
      sku: live.sku,
      name: live.name,
      category: live.category,
      priceInr: live.priceInr,
      maxStock: stock,
      quantity: Math.min(item.quantity, stock),
      imageUrl: primaryImage,
    });
  }

  return updated;
}

export function calculateCartCount(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

export function calculateCartTotals(cart: CartItem[]): {
  subtotalInr: number;
  shippingInr: number;
  totalInr: number;
  freeShippingRemainingInr: number;
} {
  const subtotalInr = cart.reduce(
    (sum, item) => sum + item.priceInr * item.quantity,
    0
  );
  if (subtotalInr === 0) {
    return {
      subtotalInr: 0,
      shippingInr: 0,
      totalInr: 0,
      freeShippingRemainingInr: FREE_SHIPPING_THRESHOLD_INR,
    };
  }
  const shippingInr =
    subtotalInr >= FREE_SHIPPING_THRESHOLD_INR ? 0 : STANDARD_SHIPPING_INR;
  const freeShippingRemainingInr = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_INR - subtotalInr
  );

  return {
    subtotalInr,
    shippingInr,
    totalInr: subtotalInr + shippingInr,
    freeShippingRemainingInr,
  };
}

export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function validateIndianPhone(input: string): boolean {
  const normalized = normalizeIndianPhone(input);
  return /^[6-9][0-9]{9}$/.test(normalized);
}

export function validateIndianPinCode(input: string): boolean {
  return /^[1-9][0-9]{5}$/.test(input.trim());
}

export function validateIndiaShippingForm(
  form: IndiaCheckoutFormData
): Partial<Record<keyof IndiaCheckoutFormData, string>> {
  const errors: Partial<Record<keyof IndiaCheckoutFormData, string>> = {};

  if (!form.fullName.trim() || form.fullName.trim().length < 2) {
    errors.fullName = 'Enter recipient full name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!validateIndianPhone(form.phone)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (!form.addressLine1.trim() || form.addressLine1.trim().length < 5) {
    errors.addressLine1 = 'Enter flat, building, and street address.';
  }
  if (!form.city.trim()) {
    errors.city = 'Enter city or town.';
  }
  if (!form.state.trim()) {
    errors.state = 'Select an Indian state or UT.';
  }
  if (!validateIndianPinCode(form.pinCode)) {
    errors.pinCode = 'Enter a valid 6-digit Indian PIN code.';
  }
  if (form.country !== 'India') {
    errors.country = 'Orders are currently delivered within India.';
  }

  return errors;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

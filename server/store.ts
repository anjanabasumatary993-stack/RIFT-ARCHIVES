import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  IndiaShippingAddress,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductAvailability,
  ProductCategory,
  ProductImage,
  ProductSizeStock,
  StoreSettings,
} from '../src/types/store.ts';
import {
  BRAND_ASSETS,
  ORDER_STATUS_OPTIONS,
  PRODUCT_CATEGORIES,
} from '../src/types/store.ts';

export interface StoreData {
  adminCredentialHash: string | null;
  nextOrderSeq: number;
  settings: StoreSettings;
  products: Product[];
  orders: Order[];
}

export interface PendingUpiIntent {
  razorpayOrderId: string;
  amountInPaise: number;
  items: { productId: string; size: string; quantity: number }[];
  customer: IndiaShippingAddress;
  createdAtMs: number;
}

const DEFAULT_SETTINGS: StoreSettings = {
  announcementText: 'FIRST DROP — COMING SOON.',
  heroEditorialImage: BRAND_ASSETS.defaultHeroEditorial,
  aboutEditorialImage: BRAND_ASSETS.defaultAboutEditorial,
};

export const FREE_SHIPPING_THRESHOLD_INR = 2999;
export const STANDARD_SHIPPING_INR = 149;

export function createInitialStoreData(): StoreData {
  return {
    adminCredentialHash: null,
    nextOrderSeq: 1001,
    settings: { ...DEFAULT_SETTINGS },
    products: [],
    orders: [],
  };
}

export class StoreRepository {
  private dataDir: string;
  private storeFile: string;
  public readonly uploadsDir: string;
  private data: StoreData;

  constructor(baseDir: string) {
    this.dataDir = path.resolve(baseDir);
    this.storeFile = path.resolve(this.dataDir, 'store.json');
    this.uploadsDir = path.resolve(this.dataDir, 'uploads');
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): StoreData {
    if (!fs.existsSync(this.storeFile)) {
      const initial = createInitialStoreData();
      this.writeToDisk(initial);
      return initial;
    }
    try {
      const raw = fs.readFileSync(this.storeFile, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      return {
        adminCredentialHash:
          typeof parsed.adminCredentialHash === 'string'
            ? parsed.adminCredentialHash
            : null,
        nextOrderSeq:
          typeof parsed.nextOrderSeq === 'number' && parsed.nextOrderSeq >= 1001
            ? parsed.nextOrderSeq
            : 1001,
        settings: {
          announcementText:
            parsed.settings?.announcementText ||
            DEFAULT_SETTINGS.announcementText,
          heroEditorialImage:
            parsed.settings?.heroEditorialImage ||
            DEFAULT_SETTINGS.heroEditorialImage,
          aboutEditorialImage:
            parsed.settings?.aboutEditorialImage ||
            DEFAULT_SETTINGS.aboutEditorialImage,
        },
        products: Array.isArray(parsed.products) ? parsed.products : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      };
    } catch {
      const fallback = createInitialStoreData();
      this.writeToDisk(fallback);
      return fallback;
    }
  }

  private writeToDisk(nextData: StoreData): void {
    const tmpFile = `${this.storeFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(nextData, null, 2), 'utf8');
    fs.renameSync(tmpFile, this.storeFile);
  }

  private persist(): void {
    this.writeToDisk(this.data);
  }

  public getSettings(): StoreSettings {
    return { ...this.data.settings };
  }

  public updateSettings(partial: Partial<StoreSettings>): StoreSettings {
    const next: StoreSettings = {
      announcementText:
        typeof partial.announcementText === 'string' &&
        partial.announcementText.trim()
          ? partial.announcementText.trim().slice(0, 120)
          : this.data.settings.announcementText,
      heroEditorialImage:
        typeof partial.heroEditorialImage === 'string' &&
        isAllowedImageUrl(partial.heroEditorialImage)
          ? partial.heroEditorialImage
          : this.data.settings.heroEditorialImage,
      aboutEditorialImage:
        typeof partial.aboutEditorialImage === 'string' &&
        isAllowedImageUrl(partial.aboutEditorialImage)
          ? partial.aboutEditorialImage
          : this.data.settings.aboutEditorialImage,
    };
    this.data.settings = next;
    this.persist();
    return { ...next };
  }

  public hasAdminCredentialHash(): boolean {
    return Boolean(this.data.adminCredentialHash);
  }

  public getAdminCredentialHash(): string | null {
    return this.data.adminCredentialHash;
  }

  public setAdminCredentialHash(hash: string): void {
    this.data.adminCredentialHash = hash;
    this.persist();
  }

  public listPublicProducts(): Product[] {
    return this.data.products
      .filter((p) => p.availability !== 'Draft')
      .map((p) => ({ ...p }));
  }

  public getPublicProduct(id: string): Product | null {
    const found = this.data.products.find(
      (p) => p.id === id && p.availability !== 'Draft'
    );
    return found ? { ...found } : null;
  }

  public listAllProducts(): Product[] {
    return this.data.products.map((p) => ({ ...p }));
  }

  public createProduct(input: ProductInput): {
    product?: Product;
    error?: string;
    status?: number;
  } {
    const validation = validateProductInput(input);
    if (validation) {
      return { error: validation, status: 400 };
    }

    const normalizedSku = input.sku.trim().toUpperCase();
    const duplicate = this.data.products.some(
      (p) => p.sku.trim().toUpperCase() === normalizedSku
    );
    if (duplicate) {
      return {
        error: `A product with SKU "${normalizedSku}" already exists.`,
        status: 409,
      };
    }

    const sizes = normalizeSizes(input.sizes);
    const totalStock = sizes.reduce((sum, s) => sum + s.stock, 0);
    const availability: ProductAvailability =
      input.availability === 'Draft'
        ? 'Draft'
        : totalStock === 0
          ? 'Sold Out'
          : input.availability;

    const now = new Date().toISOString();
    const product: Product = {
      id: `prod_${crypto.randomUUID().slice(0, 8)}`,
      sku: normalizedSku,
      name: input.name.trim(),
      category: input.category,
      priceInr: Math.round(input.priceInr),
      sizes,
      stockQuantity: totalStock,
      condition: input.condition.trim(),
      description: input.description.trim(),
      availability,
      images: input.images.map((img) => ({
        id: img.id || `img_${crypto.randomUUID().slice(0, 8)}`,
        url: img.url,
        viewType: img.viewType,
        alt: img.alt.trim() || `${input.name.trim()} — ${img.viewType} view`,
      })),
      createdAt: now,
      updatedAt: now,
    };

    this.data.products.unshift(product);
    this.persist();
    return { product };
  }

  public updateProduct(
    id: string,
    input: ProductInput
  ): { product?: Product; error?: string; status?: number } {
    const idx = this.data.products.findIndex((p) => p.id === id);
    if (idx < 0) {
      return { error: 'Product not found.', status: 404 };
    }

    const validation = validateProductInput(input);
    if (validation) {
      return { error: validation, status: 400 };
    }

    const normalizedSku = input.sku.trim().toUpperCase();
    const duplicate = this.data.products.some(
      (p) => p.id !== id && p.sku.trim().toUpperCase() === normalizedSku
    );
    if (duplicate) {
      return {
        error: `Another product already uses SKU "${normalizedSku}".`,
        status: 409,
      };
    }

    const sizes = normalizeSizes(input.sizes);
    const totalStock = sizes.reduce((sum, s) => sum + s.stock, 0);
    const availability: ProductAvailability =
      input.availability === 'Draft'
        ? 'Draft'
        : totalStock === 0
          ? 'Sold Out'
          : input.availability;

    const existing = this.data.products[idx];
    const updated: Product = {
      ...existing,
      sku: normalizedSku,
      name: input.name.trim(),
      category: input.category,
      priceInr: Math.round(input.priceInr),
      sizes,
      stockQuantity: totalStock,
      condition: input.condition.trim(),
      description: input.description.trim(),
      availability,
      images: input.images.map((img) => ({
        id: img.id || `img_${crypto.randomUUID().slice(0, 8)}`,
        url: img.url,
        viewType: img.viewType,
        alt: img.alt.trim() || `${input.name.trim()} — ${img.viewType} view`,
      })),
      updatedAt: new Date().toISOString(),
    };

    this.data.products[idx] = updated;
    this.persist();
    return { product: updated };
  }

  public deleteProduct(id: string): boolean {
    const idx = this.data.products.findIndex((p) => p.id === id);
    if (idx < 0) return false;
    this.data.products.splice(idx, 1);
    this.persist();
    return true;
  }

  public quoteCartItems(
    requestedItems: { productId: string; size: string; quantity: number }[]
  ): {
    orderItems?: OrderItem[];
    subtotalInr?: number;
    shippingInr?: number;
    totalInr?: number;
    error?: string;
    status?: number;
  } {
    if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
      return { error: 'Shopping bag is empty.', status: 400 };
    }

    const aggregated = new Map<string, number>();
    for (const item of requestedItems) {
      if (
        !item ||
        typeof item.productId !== 'string' ||
        typeof item.size !== 'string' ||
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        return { error: 'Invalid bag item payload.', status: 400 };
      }
      const key = `${item.productId}::${item.size}`;
      aggregated.set(key, (aggregated.get(key) ?? 0) + item.quantity);
    }

    const orderItems: OrderItem[] = [];
    for (const [key, qty] of aggregated.entries()) {
      const [productId, size] = key.split('::');
      const product = this.data.products.find((p) => p.id === productId);
      if (!product || product.availability !== 'Available') {
        return {
          error: `One or more items in your bag are no longer available.`,
          status: 409,
        };
      }
      const sizeEntry = product.sizes.find((s) => s.size === size);
      if (!sizeEntry || sizeEntry.stock < qty) {
        return {
          error: `Insufficient stock for ${product.name} (Size ${size}). Available: ${sizeEntry?.stock ?? 0}.`,
          status: 409,
        };
      }

      const imageUrl =
        product.images.find((img) => img.viewType === 'Front')?.url ??
        product.images[0]?.url ??
        '';

      orderItems.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        size,
        quantity: qty,
        priceInr: product.priceInr,
        imageUrl,
      });
    }

    const subtotalInr = orderItems.reduce(
      (sum, item) => sum + item.priceInr * item.quantity,
      0
    );
    const shippingInr =
      subtotalInr >= FREE_SHIPPING_THRESHOLD_INR ? 0 : STANDARD_SHIPPING_INR;
    const totalInr = subtotalInr + shippingInr;

    return { orderItems, subtotalInr, shippingInr, totalInr };
  }

  public finalizeOrder(params: {
    requestedItems: { productId: string; size: string; quantity: number }[];
    customer: IndiaShippingAddress;
    paymentMethod: 'COD' | 'UPI';
    paymentStatus: 'COD Pending' | 'Paid (Verified)';
    paymentReference?: string;
  }): { order?: Order; error?: string; status?: number } {
    const quote = this.quoteCartItems(params.requestedItems);
    if (
      quote.error ||
      !quote.orderItems ||
      quote.subtotalInr === undefined ||
      quote.shippingInr === undefined ||
      quote.totalInr === undefined
    ) {
      return { error: quote.error, status: quote.status ?? 400 };
    }

    // Decrement per-size stock atomically
    for (const item of quote.orderItems) {
      const product = this.data.products.find((p) => p.id === item.productId);
      if (!product) continue;
      product.sizes = product.sizes.map((s) =>
        s.size === item.size
          ? { ...s, stock: Math.max(0, s.stock - item.quantity) }
          : s
      );
      product.stockQuantity = product.sizes.reduce((sum, s) => sum + s.stock, 0);
      if (product.stockQuantity === 0 && product.availability === 'Available') {
        product.availability = 'Sold Out';
      }
      product.updatedAt = new Date().toISOString();
    }

    const orderNumber = `RA-${this.data.nextOrderSeq}`;
    this.data.nextOrderSeq += 1;

    const order: Order = {
      id: `ord_${crypto.randomUUID().slice(0, 8)}`,
      orderNumber,
      createdAt: new Date().toISOString(),
      items: quote.orderItems,
      subtotalInr: quote.subtotalInr,
      shippingInr: quote.shippingInr,
      totalInr: quote.totalInr,
      customer: { ...params.customer },
      paymentMethod: params.paymentMethod,
      paymentStatus: params.paymentStatus,
      paymentReference: params.paymentReference,
      orderStatus: params.paymentMethod === 'UPI' ? 'Confirmed' : 'Placed',
    };

    this.data.orders.unshift(order);
    this.persist();
    return { order };
  }

  public listOrders(): Order[] {
    return this.data.orders.map((o) => ({ ...o }));
  }

  public updateOrderStatus(
    orderId: string,
    status: OrderStatus
  ): { order?: Order; error?: string; status?: number } {
    if (!ORDER_STATUS_OPTIONS.includes(status)) {
      return { error: 'Invalid order status.', status: 400 };
    }
    const found = this.data.orders.find((o) => o.id === orderId);
    if (!found) {
      return { error: 'Order not found.', status: 404 };
    }
    found.orderStatus = status;
    this.persist();
    return { order: { ...found } };
  }
}

export interface ProductInput {
  sku: string;
  name: string;
  category: ProductCategory;
  priceInr: number;
  sizes: ProductSizeStock[];
  condition: string;
  description: string;
  availability: ProductAvailability;
  images: ProductImage[];
}

export function isAllowedImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/')
  );
}

export function normalizeSizes(sizes: ProductSizeStock[]): ProductSizeStock[] {
  const seen = new Set<string>();
  const cleaned: ProductSizeStock[] = [];
  for (const entry of sizes) {
    const label = String(entry.size || '').trim().toUpperCase();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    const stock = Math.max(0, Math.floor(Number(entry.stock) || 0));
    cleaned.push({ size: label, stock });
  }
  return cleaned;
}

export function validateProductInput(input: ProductInput): string | null {
  if (!input || typeof input !== 'object') {
    return 'Invalid product payload.';
  }
  if (!input.name || !input.name.trim()) {
    return 'Product name is required.';
  }
  if (!input.sku || !input.sku.trim()) {
    return 'Unique SKU is required.';
  }
  if (!PRODUCT_CATEGORIES.includes(input.category)) {
    return 'Select a valid product category.';
  }
  if (!Number.isFinite(input.priceInr) || input.priceInr <= 0) {
    return 'Price in INR must be greater than zero.';
  }
  const sizes = normalizeSizes(Array.isArray(input.sizes) ? input.sizes : []);
  if (sizes.length === 0) {
    return 'Add at least one size with stock quantity.';
  }
  if (!input.condition || !input.condition.trim()) {
    return 'Product condition is required.';
  }
  if (!input.description || !input.description.trim()) {
    return 'Detailed product description is required.';
  }
  if (!['Available', 'Sold Out', 'Draft'].includes(input.availability)) {
    return 'Invalid availability status.';
  }
  const images = Array.isArray(input.images) ? input.images : [];
  if (input.availability === 'Available' && images.length === 0) {
    return 'Upload at least one authentic product photograph before publishing as Available.';
  }
  for (const img of images) {
    if (!img || typeof img.url !== 'string' || !isAllowedImageUrl(img.url)) {
      return 'Invalid image reference. Upload genuine product photographs through the dashboard.';
    }
    if (!['Front', 'Back', 'Detail', 'Lookbook'].includes(img.viewType)) {
      return 'Invalid image view label.';
    }
  }
  return null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(
  password: string,
  storedHash: string
): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function constantTimeEqualStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function signAdminToken(secret: string, ttlMs = 12 * 60 * 60 * 1000): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      iat: Date.now(),
      exp: Date.now() + ttlMs,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token: string, secret: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { role?: string; exp?: number };
    return (
      payload.role === 'admin' &&
      typeof payload.exp === 'number' &&
      payload.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export function verifyRazorpaySignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secret: string;
}): boolean {
  const expected = crypto
    .createHmac('sha256', params.secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');
  const actualBuf = Buffer.from(params.razorpaySignature.trim(), 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function validateIndiaCustomerPayload(
  customer: Partial<IndiaShippingAddress>
): { validCustomer?: IndiaShippingAddress; error?: string } {
  if (!customer || typeof customer !== 'object') {
    return { error: 'Shipping details are required.' };
  }
  const fullName = String(customer.fullName || '').trim();
  const email = String(customer.email || '').trim();
  const rawPhone = String(customer.phone || '').replace(/[^0-9]/g, '');
  const phone =
    rawPhone.length === 12 && rawPhone.startsWith('91')
      ? rawPhone.slice(2)
      : rawPhone.length === 11 && rawPhone.startsWith('0')
        ? rawPhone.slice(1)
        : rawPhone;
  const addressLine1 = String(customer.addressLine1 || '').trim();
  const addressLine2 = String(customer.addressLine2 || '').trim();
  const city = String(customer.city || '').trim();
  const state = String(customer.state || '').trim();
  const pinCode = String(customer.pinCode || '').trim();

  if (fullName.length < 2) return { error: 'Enter recipient full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (!/^[6-9][0-9]{9}$/.test(phone)) {
    return { error: 'Enter a valid 10-digit Indian mobile number.' };
  }
  if (addressLine1.length < 5) {
    return { error: 'Enter complete street address.' };
  }
  if (!city) return { error: 'Enter city.' };
  if (!state) return { error: 'Select an Indian state or UT.' };
  if (!/^[1-9][0-9]{5}$/.test(pinCode)) {
    return { error: 'Enter a valid 6-digit Indian PIN code.' };
  }

  return {
    validCustomer: {
      fullName,
      email,
      phone,
      addressLine1,
      addressLine2,
      city,
      state,
      pinCode,
      country: 'India',
    },
  };
}

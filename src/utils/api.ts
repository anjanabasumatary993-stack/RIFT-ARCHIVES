import type {
  Category,
  IndiaShippingAddress,
  Order,
  OrderStatus,
  Product,
  ProductAvailability,
  ProductCategory,
  ProductImage,
  ProductSizeStock,
  StoreSettings,
} from '../types/store';

export interface PaymentConfig {
  currency: 'INR';
  codEnabled: boolean;
  upiEnabled: boolean;
  provider: 'razorpay' | null;
  keyId: string | null;
}

export interface StorefrontPayload {
  settings: StoreSettings;
  featuredProducts: Product[];
  totalActiveCount: number;
}

export interface ProductPayload {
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

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchStorefront(): Promise<StorefrontPayload> {
  const res = await fetch('/api/storefront');
  return parseJsonResponse<StorefrontPayload>(res);
}

export async function fetchProducts(category: Category = 'All'): Promise<Product[]> {
  const query = category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
  const res = await fetch(`/api/products${query}`);
  const data = await parseJsonResponse<{ products: Product[] }>(res);
  return data.products;
}

export async function fetchPaymentConfig(): Promise<PaymentConfig> {
  const res = await fetch('/api/payments/config');
  return parseJsonResponse<PaymentConfig>(res);
}

export async function placeCodOrder(params: {
  items: { productId: string; size: string; quantity: number }[];
  customer: IndiaShippingAddress;
}): Promise<Order> {
  const res = await fetch('/api/checkout/cod', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ order: Order }>(res);
  return data.order;
}

export async function createUpiOrder(params: {
  items: { productId: string; size: string; quantity: number }[];
  customer: IndiaShippingAddress;
}): Promise<{
  razorpayOrderId: string;
  amountInPaise: number;
  currency: string;
  keyId: string;
}> {
  const res = await fetch('/api/checkout/upi/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function verifyUpiPayment(params: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<Order> {
  const res = await fetch('/api/checkout/upi/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ order: Order }>(res);
  return data.order;
}

// Admin API (all protected endpoints require Bearer token held in memory)
export async function fetchAdminAuthStatus(token: string | null): Promise<{
  usingEnvPasscode: boolean;
  needsSetup: boolean;
  authenticated: boolean;
}> {
  const headers: HeadersInit = token
    ? { Authorization: `Bearer ${token}` }
    : {};
  const res = await fetch('/api/admin/auth/status', { headers });
  return parseJsonResponse(res);
}

export async function setupAdminPassword(password: string): Promise<string> {
  const res = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonResponse<{ token: string }>(res);
  return data.token;
}

export async function loginAdmin(password: string): Promise<string> {
  const res = await fetch('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonResponse<{ token: string }>(res);
  return data.token;
}

export async function fetchAdminProducts(token: string): Promise<Product[]> {
  const res = await fetch('/api/admin/products', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{ products: Product[] }>(res);
  return data.products;
}

export async function createAdminProduct(
  token: string,
  payload: ProductPayload
): Promise<Product> {
  const res = await fetch('/api/admin/products', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ product: Product }>(res);
  return data.product;
}

export async function updateAdminProduct(
  token: string,
  productId: string,
  payload: ProductPayload
): Promise<Product> {
  const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ product: Product }>(res);
  return data.product;
}

export async function deleteAdminProduct(
  token: string,
  productId: string
): Promise<void> {
  const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonResponse(res);
}

export async function uploadAdminImages(
  token: string,
  files: FileList | File[]
): Promise<{ url: string; originalName: string }[]> {
  const formData = new FormData();
  for (const file of Array.from(files)) {
    formData.append('files', file);
  }
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await parseJsonResponse<{
    files: { url: string; originalName: string }[];
  }>(res);
  return data.files;
}

export async function fetchAdminOrders(token: string): Promise<Order[]> {
  const res = await fetch('/api/admin/orders', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{ orders: Order[] }>(res);
  return data.orders;
}

export async function updateAdminOrderStatus(
  token: string,
  orderId: string,
  orderStatus: OrderStatus
): Promise<Order> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ orderStatus }),
  });
  const data = await parseJsonResponse<{ order: Order }>(res);
  return data.order;
}

export async function updateAdminSettings(
  token: string,
  settings: Partial<StoreSettings>
): Promise<StoreSettings> {
  const res = await fetch('/api/admin/settings', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(settings),
  });
  const data = await parseJsonResponse<{ settings: StoreSettings }>(res);
  return data.settings;
}

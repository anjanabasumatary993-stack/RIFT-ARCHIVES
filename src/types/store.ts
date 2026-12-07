export type Category =
  | 'All'
  | 'Tees'
  | 'Tops'
  | 'Bottoms'
  | 'Caps'
  | 'Accessories';

export type ProductCategory = Exclude<Category, 'All'>;

export const CATEGORIES: Category[] = [
  'All',
  'Tees',
  'Tops',
  'Bottoms',
  'Caps',
  'Accessories',
];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Tees',
  'Tops',
  'Bottoms',
  'Caps',
  'Accessories',
];

export type ProductImageView = 'Front' | 'Back' | 'Detail' | 'Lookbook';

export interface ProductImage {
  id: string;
  url: string;
  viewType: ProductImageView;
  alt: string;
}

export interface ProductSizeStock {
  size: string;
  stock: number;
}

export type ProductAvailability = 'Available' | 'Sold Out' | 'Draft';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  priceInr: number;
  sizes: ProductSizeStock[];
  stockQuantity: number;
  condition: string;
  description: string;
  availability: ProductAvailability;
  images: ProductImage[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreSettings {
  announcementText: string;
  heroEditorialImage: string;
  aboutEditorialImage: string;
}

export type OrderStatus =
  | 'Placed'
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'COD' | 'UPI';
export type PaymentStatus = 'COD Pending' | 'Paid (Verified)';

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  size: string;
  quantity: number;
  priceInr: number;
  imageUrl: string;
}

export interface IndiaShippingAddress {
  fullName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pinCode: string;
  country: 'India';
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  items: OrderItem[];
  subtotalInr: number;
  shippingInr: number;
  totalInr: number;
  customer: IndiaShippingAddress;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  orderStatus: OrderStatus;
}

export const BRAND_ASSETS = {
  logo: '/assets/aistudio/file_00000000bf588211a952e3fda9dbe032_f8082393.png',
  poster: '/assets/aistudio/file_000000003a5482119884bea5acd72848_f2926161.png',
  defaultHeroEditorial: '/src/assets/images/hero_editorial_streetwear_1796643689302.jpg',
  defaultAboutEditorial: '/src/assets/images/about_archive_lookbook_1796643689249.jpg',
} as const;

export const INDIAN_STATES: string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'Placed',
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export const PRODUCT_CONDITIONS: string[] = [
  'Deadstock / Unworn',
  'Mint Vintage (9.5/10)',
  'Gently Worn (8.5/10)',
  'Distressed Archive (8/10)',
];

export const SHIPPING_POLICY_SUMMARY_IN =
  'Pan-India tracked dispatch within 2–3 business days. Free shipping on orders ₹2,999 and above; ₹149 flat rate under ₹2,999.';

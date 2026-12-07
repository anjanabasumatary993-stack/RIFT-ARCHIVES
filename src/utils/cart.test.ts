import test from 'node:test';
import assert from 'node:assert/strict';
import type { Product } from '../types/store';
import {
  addToCart,
  calculateCartCount,
  calculateCartTotals,
  filterProductsByCategory,
  formatInr,
  normalizeIndianPhone,
  reconcileCartWithCatalog,
  removeCartItem,
  updateCartItemQuantity,
  validateIndiaShippingForm,
  validateIndianPhone,
  validateIndianPinCode,
  type IndiaCheckoutFormData,
} from './cart';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    sku: 'RA-TEE-01',
    name: 'Washed Heavyweight Archive Tee',
    category: 'Tees',
    priceInr: 1499,
    sizes: [
      { size: 'M', stock: 2 },
      { size: 'L', stock: 1 },
    ],
    stockQuantity: 3,
    condition: 'Mint Vintage (9.5/10)',
    description: 'Sun-faded boxy cotton tee.',
    availability: 'Available',
    images: [
      {
        id: 'img-1',
        url: '/uploads/sample-front.jpg',
        viewType: 'Front',
        alt: 'Front view',
      },
    ],
    createdAt: '2026-12-07T00:00:00.000Z',
    updatedAt: '2026-12-07T00:00:00.000Z',
  },
  {
    id: 'prod-2',
    sku: 'RA-BOT-01',
    name: 'Wide Cargo Utility Pant',
    category: 'Bottoms',
    priceInr: 3299,
    sizes: [{ size: '32', stock: 1 }],
    stockQuantity: 1,
    condition: 'Gently Worn (8.5/10)',
    description: 'Heavy twill multi-pocket cargo.',
    availability: 'Available',
    images: [
      {
        id: 'img-2',
        url: '/uploads/sample-cargo.jpg',
        viewType: 'Front',
        alt: 'Cargo front',
      },
    ],
    createdAt: '2026-12-07T00:00:00.000Z',
    updatedAt: '2026-12-07T00:00:00.000Z',
  },
  {
    id: 'prod-3',
    sku: 'RA-DRAFT-01',
    name: 'Hidden Draft Jacket',
    category: 'Tops',
    priceInr: 4500,
    sizes: [{ size: 'L', stock: 1 }],
    stockQuantity: 1,
    condition: 'Deadstock / Unworn',
    description: 'Not published yet.',
    availability: 'Draft',
    images: [],
    createdAt: '2026-12-07T00:00:00.000Z',
    updatedAt: '2026-12-07T00:00:00.000Z',
  },
];

test('filterProductsByCategory excludes Draft products and filters by category', () => {
  const all = filterProductsByCategory(SAMPLE_PRODUCTS, 'All');
  assert.equal(all.length, 2);

  const tees = filterProductsByCategory(SAMPLE_PRODUCTS, 'Tees');
  assert.equal(tees.length, 1);
  assert.equal(tees[0].sku, 'RA-TEE-01');

  const tops = filterProductsByCategory(SAMPLE_PRODUCTS, 'Tops');
  assert.equal(tops.length, 0);
});

test('addToCart respects available stock cap per size and preserves sizes', () => {
  const tee = SAMPLE_PRODUCTS[0]; // M stock: 2, L stock: 1
  let cart = addToCart([], tee, 'M');
  cart = addToCart(cart, tee, 'M');
  cart = addToCart(cart, tee, 'M'); // Should cap at 2
  assert.equal(cart[0].quantity, 2);

  cart = addToCart(cart, tee, 'L');
  assert.equal(cart.length, 2);
  assert.equal(calculateCartCount(cart), 3);

  cart = updateCartItemQuantity(cart, tee.id, 'L', 2); // Caps at 1
  assert.equal(cart[1].quantity, 1);

  cart = removeCartItem(cart, tee.id, 'M');
  assert.equal(cart.length, 1);
});

test('reconcileCartWithCatalog syncs live prices and drops sold-out items', () => {
  const tee = SAMPLE_PRODUCTS[0];
  const cart = addToCart([], tee, 'L');
  const updatedCatalog = [
    { ...tee, priceInr: 1699 },
    SAMPLE_PRODUCTS[1],
  ];
  const synced = reconcileCartWithCatalog(cart, updatedCatalog);
  assert.equal(synced.length, 1);
  assert.equal(synced[0].priceInr, 1699);

  const soldOutCatalog = [{ ...tee, availability: 'Sold Out' as const }];
  assert.equal(reconcileCartWithCatalog(cart, soldOutCatalog).length, 0);
});

test('calculateCartTotals computes INR shipping and free shipping threshold', () => {
  const tee = SAMPLE_PRODUCTS[0]; // 1499
  const under = calculateCartTotals(addToCart([], tee, 'M'));
  assert.equal(under.subtotalInr, 1499);
  assert.equal(under.shippingInr, 149);
  assert.equal(under.totalInr, 1648);
  assert.equal(under.freeShippingRemainingInr, 1500);

  const cargo = SAMPLE_PRODUCTS[1]; // 3299
  const over = calculateCartTotals(addToCart([], cargo, '32'));
  assert.equal(over.subtotalInr, 3299);
  assert.equal(over.shippingInr, 0);
  assert.equal(over.totalInr, 3299);
  assert.equal(over.freeShippingRemainingInr, 0);
});

test('Indian phone, PIN code, and checkout validation enforce strict Indian rules', () => {
  assert.equal(normalizeIndianPhone('+91 98765-43210'), '9876543210');
  assert.equal(validateIndianPhone('9876543210'), true);
  assert.equal(validateIndianPhone('1234567890'), false);
  assert.equal(validateIndianPinCode('560001'), true);
  assert.equal(validateIndianPinCode('060001'), false);
  assert.equal(validateIndianPinCode('12345'), false);

  const invalid: IndiaCheckoutFormData = {
    fullName: '',
    email: 'bad',
    phone: '11111',
    addressLine1: 'ab',
    addressLine2: '',
    city: '',
    state: '',
    pinCode: '000111',
    country: 'India',
    paymentMethod: 'COD',
  };
  const errors = validateIndiaShippingForm(invalid);
  assert.ok(errors.fullName);
  assert.ok(errors.email);
  assert.ok(errors.phone);
  assert.ok(errors.addressLine1);
  assert.ok(errors.city);
  assert.ok(errors.state);
  assert.ok(errors.pinCode);

  const valid: IndiaCheckoutFormData = {
    fullName: 'Rohan Sharma',
    email: 'rohan@example.in',
    phone: '+91 9820112233',
    addressLine1: '14 Linking Road, Bandra West',
    addressLine2: 'Near National College',
    city: 'Mumbai',
    state: 'Maharashtra',
    pinCode: '400050',
    country: 'India',
    paymentMethod: 'COD',
  };
  assert.deepEqual(validateIndiaShippingForm(valid), {});
});

test('formatInr formats Indian Rupees with en-IN grouping', () => {
  assert.equal(formatInr(1499), '₹1,499');
  assert.equal(formatInr(12999), '₹12,999');
});

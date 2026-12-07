import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  detectImageExtension,
  hashPassword,
  signAdminToken,
  StoreRepository,
  verifyAdminToken,
  verifyPasswordHash,
  verifyRazorpaySignature,
} from './store.ts';

function createTempRepo(): { repo: StoreRepository; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rift-store-test-'));
  return { repo: new StoreRepository(dir), dir };
}

test('StoreRepository creates products, enforces unique SKU, and hides Drafts from public catalog', () => {
  const { repo, dir } = createTempRepo();
  try {
    const created = repo.createProduct({
      sku: 'ra-001',
      name: 'Vintage Washed Tee',
      category: 'Tees',
      priceInr: 1499,
      sizes: [
        { size: 'M', stock: 2 },
        { size: 'L', stock: 1 },
      ],
      condition: 'Mint Vintage (9.5/10)',
      description: 'Heavyweight sun-faded tee.',
      availability: 'Available',
      images: [
        {
          id: 'i1',
          url: '/uploads/front.jpg',
          viewType: 'Front',
          alt: 'Front',
        },
      ],
    });
    assert.ok(created.product);
    assert.equal(created.product.sku, 'RA-001');
    assert.equal(created.product.stockQuantity, 3);

    const dup = repo.createProduct({
      sku: 'RA-001',
      name: 'Duplicate SKU Tee',
      category: 'Tees',
      priceInr: 1200,
      sizes: [{ size: 'M', stock: 1 }],
      condition: 'Deadstock / Unworn',
      description: 'Should fail',
      availability: 'Draft',
      images: [],
    });
    assert.equal(dup.status, 409);

    const draft = repo.createProduct({
      sku: 'RA-002',
      name: 'Draft Hoodie',
      category: 'Tops',
      priceInr: 2899,
      sizes: [{ size: 'L', stock: 1 }],
      condition: 'Mint Vintage (9.5/10)',
      description: 'Draft only',
      availability: 'Draft',
      images: [],
    });
    assert.ok(draft.product);

    assert.equal(repo.listPublicProducts().length, 1);
    assert.equal(repo.listAllProducts().length, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('StoreRepository finalizes COD order, computes INR shipping, decrements stock, and marks Sold Out', () => {
  const { repo, dir } = createTempRepo();
  try {
    const { product } = repo.createProduct({
      sku: 'RA-CAP-01',
      name: '6-Panel Washed Cap',
      category: 'Caps',
      priceInr: 1199,
      sizes: [{ size: 'OS', stock: 1 }],
      condition: 'Gently Worn (8.5/10)',
      description: 'Washed cotton twill cap.',
      availability: 'Available',
      images: [
        {
          id: 'i1',
          url: '/uploads/cap.jpg',
          viewType: 'Front',
          alt: 'Cap front',
        },
      ],
    });
    assert.ok(product);

    const result = repo.finalizeOrder({
      requestedItems: [{ productId: product.id, size: 'OS', quantity: 1 }],
      customer: {
        fullName: 'Aarav Mehta',
        email: 'aarav@example.in',
        phone: '9820112233',
        addressLine1: '12 Hill Road, Bandra West',
        addressLine2: '',
        city: 'Mumbai',
        state: 'Maharashtra',
        pinCode: '400050',
        country: 'India',
      },
      paymentMethod: 'COD',
      paymentStatus: 'COD Pending',
    });

    assert.ok(result.order);
    assert.equal(result.order.orderNumber, 'RA-1001');
    assert.equal(result.order.subtotalInr, 1199);
    assert.equal(result.order.shippingInr, 149);
    assert.equal(result.order.totalInr, 1348);

    const updated = repo.getPublicProduct(product.id);
    assert.ok(updated);
    assert.equal(updated.stockQuantity, 0);
    assert.equal(updated.availability, 'Sold Out');

    const secondTry = repo.finalizeOrder({
      requestedItems: [{ productId: product.id, size: 'OS', quantity: 1 }],
      customer: result.order.customer,
      paymentMethod: 'COD',
      paymentStatus: 'COD Pending',
    });
    assert.equal(secondTry.status, 409);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('scrypt password hashing, admin token signing, Razorpay HMAC verification, and magic bytes work accurately', () => {
  const hash = hashPassword('RiftSecret2026!');
  assert.equal(verifyPasswordHash('RiftSecret2026!', hash), true);
  assert.equal(verifyPasswordHash('WrongPass', hash), false);

  const secret = 'test-signing-secret';
  const token = signAdminToken(secret);
  assert.equal(verifyAdminToken(token, secret), true);
  assert.equal(verifyAdminToken(token, 'other-secret'), false);

  const rzSecret = 'rzp_test_secret';
  const rzOrderId = 'order_123';
  const rzPaymentId = 'pay_456';
  const sig = crypto
    .createHmac('sha256', rzSecret)
    .update(`${rzOrderId}|${rzPaymentId}`)
    .digest('hex');
  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId: rzOrderId,
      razorpayPaymentId: rzPaymentId,
      razorpaySignature: sig,
      secret: rzSecret,
    }),
    true
  );

  const pngMagic = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  assert.equal(detectImageExtension(pngMagic), 'png');
  assert.equal(detectImageExtension(Buffer.from('not an image')), null);
});

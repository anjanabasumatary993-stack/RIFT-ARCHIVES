import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  constantTimeEqualStrings,
  detectImageExtension,
  hashPassword,
  signAdminToken,
  StoreRepository,
  validateIndiaCustomerPayload,
  verifyAdminToken,
  verifyPasswordHash,
  verifyRazorpaySignature,
  type PendingUpiIntent,
  type ProductInput,
} from './server/store.ts';
import type { OrderStatus } from './src/types/store.ts';

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = path.resolve(process.cwd());
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const repo = new StoreRepository(DATA_DIR);

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const pendingUpiIntents = new Map<string, PendingUpiIntent>();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 8,
  },
});

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

function getRazorpayConfig(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const token = match[1].trim();
  if (!verifyAdminToken(token, SESSION_SECRET)) {
    res.status(401).json({ error: 'Invalid or expired admin session.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Serve uploaded authentic product & editorial images with strict path confinement
  app.get('/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename || '');
    if (!safeName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
      res.status(400).send('Invalid file name');
      return;
    }
    const resolved = path.resolve(repo.uploadsDir, safeName);
    if (!resolved.startsWith(repo.uploadsDir + path.sep)) {
      res.status(403).send('Forbidden');
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // Public Storefront & Catalog Routes
  app.get('/api/storefront', (_req, res) => {
    const products = repo.listPublicProducts();
    const featured = products
      .filter((p) => p.availability === 'Available')
      .slice(0, 3);
    res.json({
      settings: repo.getSettings(),
      featuredProducts: featured,
      totalActiveCount: products.length,
    });
  });

  app.get('/api/products', (req, res) => {
    const category =
      typeof req.query.category === 'string' ? req.query.category : 'All';
    const products = repo.listPublicProducts();
    const filtered =
      category === 'All'
        ? products
        : products.filter((p) => p.category === category);
    res.json({ products: filtered });
  });

  app.get('/api/products/:id', (req, res) => {
    const product = repo.getPublicProduct(req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ product });
  });

  // Payment Configuration (public Razorpay Key ID only, never Secret)
  app.get('/api/payments/config', (_req, res) => {
    const rzp = getRazorpayConfig();
    res.json({
      currency: 'INR',
      codEnabled: true,
      upiEnabled: Boolean(rzp),
      provider: rzp ? 'razorpay' : null,
      keyId: rzp ? rzp.keyId : null,
    });
  });

  // Cash on Delivery Checkout
  app.post('/api/checkout/cod', (req, res) => {
    const { items, customer } = req.body ?? {};
    const { validCustomer, error } = validateIndiaCustomerPayload(customer);
    if (error || !validCustomer) {
      res.status(400).json({ error: error || 'Invalid shipping details.' });
      return;
    }

    const result = repo.finalizeOrder({
      requestedItems: items,
      customer: validCustomer,
      paymentMethod: 'COD',
      paymentStatus: 'COD Pending',
    });

    if (result.error || !result.order) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }

    res.status(201).json({ order: result.order });
  });

  // UPI Payment — Step 1: Create Verified Razorpay Order
  app.post('/api/checkout/upi/create-order', async (req, res) => {
    const rzp = getRazorpayConfig();
    if (!rzp) {
      res.status(503).json({
        error:
          'UPI online payment is not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Secrets, or select Cash on Delivery.',
      });
      return;
    }

    const { items, customer } = req.body ?? {};
    const { validCustomer, error } = validateIndiaCustomerPayload(customer);
    if (error || !validCustomer) {
      res.status(400).json({ error: error || 'Invalid shipping details.' });
      return;
    }

    const quote = repo.quoteCartItems(items);
    if (quote.error || quote.totalInr === undefined || !quote.orderItems) {
      res.status(quote.status || 400).json({ error: quote.error });
      return;
    }

    const amountInPaise = Math.round(quote.totalInr * 100);
    const receiptId = `rcpt_${crypto.randomBytes(6).toString('hex')}`;

    try {
      const auth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString(
        'base64'
      );
      const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: 'INR',
          receipt: receiptId,
          notes: {
            brand: 'RIFT ARCHIVES',
            customerName: validCustomer.fullName,
          },
        }),
      });

      if (!rzpResponse.ok) {
        const errBody = await rzpResponse.text();
        res.status(502).json({
          error: `Payment provider rejected order creation (${rzpResponse.status}).`,
          detail: errBody.slice(0, 200),
        });
        return;
      }

      const rzpOrder = (await rzpResponse.json()) as {
        id: string;
        amount: number;
        currency: string;
      };

      pendingUpiIntents.set(rzpOrder.id, {
        razorpayOrderId: rzpOrder.id,
        amountInPaise: rzpOrder.amount,
        items: quote.orderItems.map((i) => ({
          productId: i.productId,
          size: i.size,
          quantity: i.quantity,
        })),
        customer: validCustomer,
        createdAtMs: Date.now(),
      });

      res.json({
        razorpayOrderId: rzpOrder.id,
        amountInPaise: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: rzp.keyId,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to reach Razorpay payment gateway. Try Cash on Delivery or retry shortly.',
      });
    }
  });

  // UPI Payment — Step 2: Cryptographic Signature & Gateway Status Verification
  app.post('/api/checkout/upi/verify', async (req, res) => {
    const rzp = getRazorpayConfig();
    if (!rzp) {
      res.status(503).json({ error: 'UPI payment provider is not configured.' });
      return;
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body ?? {};
    if (
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_payment_id !== 'string' ||
      typeof razorpay_signature !== 'string'
    ) {
      res.status(400).json({ error: 'Missing payment verification fields.' });
      return;
    }

    const intent = pendingUpiIntents.get(razorpay_order_id);
    if (!intent) {
      res.status(404).json({
        error: 'Checkout session expired or not found. No order was placed.',
      });
      return;
    }

    const validSignature = verifyRazorpaySignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      secret: rzp.keySecret,
    });

    if (!validSignature) {
      res.status(400).json({
        error: 'Payment signature verification failed. Order not confirmed.',
      });
      return;
    }

    try {
      const auth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString(
        'base64'
      );
      const paymentRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`,
        {
          headers: { Authorization: `Basic ${auth}` },
        }
      );

      if (!paymentRes.ok) {
        res.status(502).json({
          error: 'Could not verify payment status with Razorpay.',
        });
        return;
      }

      const paymentData = (await paymentRes.json()) as {
        id: string;
        order_id: string;
        amount: number;
        status: string;
      };

      if (
        paymentData.order_id !== razorpay_order_id ||
        paymentData.amount !== intent.amountInPaise ||
        !['captured', 'authorized'].includes(paymentData.status)
      ) {
        res.status(400).json({
          error: `Payment not settled (status: ${paymentData.status}). Order was not confirmed.`,
        });
        return;
      }

      pendingUpiIntents.delete(razorpay_order_id);

      const finalized = repo.finalizeOrder({
        requestedItems: intent.items,
        customer: intent.customer,
        paymentMethod: 'UPI',
        paymentStatus: 'Paid (Verified)',
        paymentReference: paymentData.id,
      });

      if (finalized.error || !finalized.order) {
        res.status(finalized.status || 409).json({ error: finalized.error });
        return;
      }

      res.status(201).json({ order: finalized.order });
    } catch {
      res.status(502).json({
        error: 'Payment verification failed due to gateway connectivity.',
      });
    }
  });

  // Admin Auth Routes
  app.get('/api/admin/auth/status', (req, res) => {
    const usingEnvPasscode = Boolean(getEnvAdminPasscode());
    const hasHash = repo.hasAdminCredentialHash();
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const authenticated = match
      ? verifyAdminToken(match[1].trim(), SESSION_SECRET)
      : false;

    res.json({
      usingEnvPasscode,
      needsSetup: !usingEnvPasscode && !hasHash,
      authenticated,
    });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    if (getEnvAdminPasscode() || repo.hasAdminCredentialHash()) {
      res.status(409).json({
        error: 'Admin password has already been configured. Please sign in.',
      });
      return;
    }

    const password = String(req.body?.password || '');
    if (password.length < 8) {
      res.status(400).json({
        error: 'Choose an admin password of at least 8 characters.',
      });
      return;
    }

    repo.setAdminCredentialHash(hashPassword(password));
    const token = signAdminToken(SESSION_SECRET);
    res.status(201).json({ token });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const password = String(req.body?.password || '');
    if (!password) {
      res.status(400).json({ error: 'Enter your admin password.' });
      return;
    }

    const envPasscode = getEnvAdminPasscode();
    if (envPasscode) {
      if (!constantTimeEqualStrings(password, envPasscode)) {
        res.status(401).json({ error: 'Invalid admin credentials.' });
        return;
      }
      res.json({ token: signAdminToken(SESSION_SECRET) });
      return;
    }

    const storedHash = repo.getAdminCredentialHash();
    if (!storedHash) {
      res.status(409).json({
        error: 'Admin password not initialized yet. Complete first-run setup.',
      });
      return;
    }

    if (!verifyPasswordHash(password, storedHash)) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    res.json({ token: signAdminToken(SESSION_SECRET) });
  });

  // Protected Admin Routes
  app.get('/api/admin/products', requireAdmin, (_req, res) => {
    res.json({ products: repo.listAllProducts() });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const result = repo.createProduct(req.body as ProductInput);
    if (result.error || !result.product) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.status(201).json({ product: result.product });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const result = repo.updateProduct(req.params.id, req.body as ProductInput);
    if (result.error || !result.product) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.json({ product: result.product });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const deleted = repo.deleteProduct(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post(
    '/api/admin/upload',
    requireAdmin,
    upload.array('files', 8),
    (req, res) => {
      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) {
        res.status(400).json({ error: 'Select one or more image files to upload.' });
        return;
      }

      const uploaded: { url: string; originalName: string }[] = [];
      for (const file of files) {
        const ext = detectImageExtension(file.buffer);
        if (!ext) {
          res.status(400).json({
            error: `Unsupported image file "${file.originalname}". Upload JPEG, PNG, or WEBP photographs.`,
          });
          return;
        }
        const safeFilename = `${crypto.randomUUID()}.${ext}`;
        const destPath = path.resolve(repo.uploadsDir, safeFilename);
        if (!destPath.startsWith(repo.uploadsDir + path.sep)) {
          res.status(403).json({ error: 'Invalid upload path.' });
          return;
        }
        fs.writeFileSync(destPath, file.buffer);
        uploaded.push({
          url: `/uploads/${safeFilename}`,
          originalName: file.originalname,
        });
      }

      res.status(201).json({ files: uploaded });
    }
  );

  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    res.json({ orders: repo.listOrders() });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const status = req.body?.orderStatus as OrderStatus;
    const result = repo.updateOrderStatus(req.params.id, status);
    if (result.error || !result.order) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.json({ order: result.order });
  });

  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    res.json({ settings: repo.getSettings() });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const settings = repo.updateSettings(req.body ?? {});
    res.json({ settings });
  });

  // Multer error handler
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof multer.MulterError) {
        res.status(400).json({ error: `Upload error: ${err.message}` });
        return;
      }
      next(err);
    }
  );

  // Vite dev middleware or production static files
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RIFT ARCHIVES server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

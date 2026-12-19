import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

type TransactionStatus =
  | 'created'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'canceled'
  | 'refunded'
  | 'review_required';

type TransactionSource =
  | 'create_intent'
  | 'redirect_verify'
  | 'webhook'
  | 'admin_manual';

interface UpsertTransactionParams {
  transactionId: string;
  orderId?: string;
  orderRef?: string;
  amount: number;
  currency?: string;
  status: TransactionStatus;
  ziinaStatus?: string;
  source: TransactionSource;
  customerName?: string;
  phone?: string;
  emirateOrDistrict?: string;
  isTestMode?: boolean;
  paymentReviewRequired?: boolean;
  paidAt?: number | null;
}

interface OrderItemEmail {
  id?: string;
  sku?: string;
  perfumeId?: string;
  productId?: string;
  name?: string;
  size?: string;
  qty?: number;
  quantity?: number;
  unitPrice?: number;
}

interface OrderEmailPayload {
  orderId: string;
  orderRef?: string;
  customerName?: string;
  email?: string;
  phone?: string;
  region?: string;
  currency?: string;
  emirateOrDistrict?: string;
  addressLine?: string;
  items?: OrderItemEmail[];
  subtotal?: number;
  deliveryFee?: number;
  total?: number;
  ziinaPaymentIntentId?: string;
  tabbyPaymentId?: string;
}

function initDb(): Firestore | null {
  try {
    let appInstance: App;
    const apps = getApps?.() ?? [];
    if (apps.length > 0) {
      appInstance = apps[0];
    } else {
      const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
      if (rawJson) {
        const parsed = JSON.parse(rawJson);
        if (typeof parsed.private_key === 'string') {
          parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
        }
        appInstance = initializeApp({
          credential: cert(parsed),
        });
      } else {
        appInstance = initializeApp({
          projectId: process.env.FIREBASE_PROJECT_ID || 'riox-parfumerie',
        });
      }
    }
    const firestore = getFirestore(appInstance);
    try {
      firestore.settings({ preferRest: true });
    } catch {}
    return firestore;
  } catch (err) {
    console.warn('Firestore Admin init warning (server will still run):', err);
    return null;
  }
}

const db = initDb();
const app = express();
const ZIINA_API_BASE = 'https://api-v2.ziina.com/api';
const TABBY_API_BASE = 'https://api.tabby.ai/api/v2';

function buildAppBaseUrl(): string {
  const rawOrigin = (process.env.APP_PUBLIC_URL || 'http://localhost:5173').trim().replace(/\/+$/, '');
  const rawBasePath = (process.env.APP_BASE_PATH || '/riox-parfumerie').trim();
  const normalizedBase =
    rawBasePath === '/' ? '' : `/${rawBasePath.replace(/^\/+|\/+$/g, '')}`;

  if (normalizedBase && !rawOrigin.endsWith(normalizedBase)) {
    return `${rawOrigin}${normalizedBase}`;
  }
  return rawOrigin;
}

app.use((req: Request, res: Response, next) => {
  const allowedOrigins = new Set<string>([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...(process.env.APP_PUBLIC_URL ? [process.env.APP_PUBLIC_URL.trim().replace(/\/+$/, '')] : []),
  ]);
  const origin = req.headers.origin;
  if (origin && (allowedOrigins.has(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-ziina-signature, x-signature');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

app.use(
  express.json({
    verify: (req, _res, buf) => {
      (req as RawBodyRequest).rawBody = buf;
    },
  }),
);

function verifyZiinaSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!rawBody || !signatureHeader || !secret) return false;
  const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const cleanSig = signatureHeader.trim().replace(/^sha256=/i, '');
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(cleanSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function upsertTransactionRecord(
  firestore: Firestore,
  params: UpsertTransactionParams,
): Promise<void> {
  if (!params.transactionId) return;

  const now = Date.now();
  const txRef = firestore.collection('transactions').doc(params.transactionId);
  const existingSnap = await txRef.get();
  const existingData = existingSnap.exists ? (existingSnap.data() ?? {}) : {};

  const payload: Record<string, unknown> = {
    transactionId: params.transactionId,
    ziinaPaymentIntentId: params.transactionId,
    orderId: params.orderId || existingData.orderId || '',
    orderRef: params.orderRef || existingData.orderRef || '',
    amount: Number(params.amount ?? existingData.amount ?? 0),
    currency: params.currency || existingData.currency || 'AED',
    provider: 'Ziina',
    paymentMethod: 'Ziina (Card / Apple Pay)',
    status: params.status,
    ziinaStatus: params.ziinaStatus ?? existingData.ziinaStatus ?? '',
    source: params.source,
    customerName: params.customerName ?? existingData.customerName ?? '',
    phone: params.phone ?? existingData.phone ?? '',
    emirateOrDistrict: params.emirateOrDistrict ?? existingData.emirateOrDistrict ?? '',
    isTestMode:
      typeof params.isTestMode === 'boolean'
        ? params.isTestMode
        : Boolean(existingData.isTestMode ?? false),
    updatedAt: now,
  };

  if (typeof params.paymentReviewRequired === 'boolean') {
    payload.paymentReviewRequired = params.paymentReviewRequired;
  }

  if (params.paidAt) {
    payload.paidAt = params.paidAt;
  } else if (!existingData.paidAt) {
    payload.paidAt = null;
  }

  if (!existingSnap.exists) {
    payload.createdAt = now;
  }

  await txRef.set(payload, { merge: true });
}

async function deductStockForPaidOrder(
  firestore: Firestore,
  orderId: string,
): Promise<void> {
  const orderDocRef = firestore.collection('orders').doc(orderId);

  await firestore.runTransaction(async (tx) => {
    const orderSnap = await tx.get(orderDocRef);
    if (!orderSnap.exists) return;

    const orderData = orderSnap.data() as {
      stockDeducted?: boolean;
      items?: OrderItemEmail[];
    };

    if (orderData.stockDeducted === true) {
      return;
    }

    const items = Array.isArray(orderData.items) ? orderData.items : [];
    const qtyByProductId = new Map<string, number>();

    for (const item of items) {
      const pid = (item.productId || item.perfumeId || item.id || '').trim();
      const rawQty = Number(item.qty ?? item.quantity ?? 0);
      if (!pid || !Number.isFinite(rawQty) || rawQty <= 0) continue;
      qtyByProductId.set(pid, (qtyByProductId.get(pid) ?? 0) + Math.floor(rawQty));
    }

    const entries = Array.from(qtyByProductId.entries());
    const productSnaps = await Promise.all(
      entries.map(async ([pid]) => {
        const prodRef = firestore.collection('products').doc(pid);
        const prodSnap = await tx.get(prodRef);
        return { prodRef, prodSnap };
      }),
    );

    for (const { prodRef, prodSnap } of productSnaps) {
      if (!prodSnap.exists) continue;
      const orderedQty = qtyByProductId.get(prodSnap.id) ?? 0;
      const prodData = prodSnap.data() as { stockQty?: number };
      const currentStock =
        typeof prodData.stockQty === 'number' && Number.isFinite(prodData.stockQty)
          ? prodData.stockQty
          : 0;
      const nextQty = Math.max(0, Math.floor(currentStock) - orderedQty);

      tx.update(prodRef, {
        stockQty: nextQty,
        inStock: nextQty > 0,
        updatedAt: Date.now(),
      });
    }

    tx.set(
      orderDocRef,
      {
        stockDeducted: true,
        stockDeductedAt: Date.now(),
      },
      { merge: true },
    );
  });
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'RIOX Parfumerie <onboarding@resend.dev>';

  if (!apiKey) {
    console.warn('RESEND_API_KEY is not set; skipping email to:', params.to);
    return false;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error(`Resend email failed (${res.status}) for ${params.to}:`, errText);
      return false;
    }

    return true;
  } catch (err) {
    console.error('Resend email network error:', err);
    return false;
  }
}

async function sendWelcomeEmail(params: {
  email: string;
  name?: string;
}): Promise<boolean> {
  const cleanName = (params.name || 'Valued Guest').trim();
  return sendResendEmail({
    to: params.email.trim(),
    subject: 'Welcome to RIOX Parfumerie',
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px;">
        <h2 style="margin-bottom: 8px;">Welcome to RIOX Parfumerie</h2>
        <p>Hello ${cleanName},</p>
        <p>Thank you for creating an account with <strong>RIOX Parfumerie</strong>. Your account is now ready for exploring our fragrance collection and placing orders across the UAE.</p>
        <p style="margin-top: 20px;">Warm regards,<br/><strong>RIOX Parfumerie Team</strong></p>
      </div>
    `,
  });
}

async function sendOrderPaidEmails(
  firestore: Firestore,
  order: OrderEmailPayload,
): Promise<void> {
  const orderRefCode = order.orderRef || order.orderId;
  const currency = order.currency || 'AED';
  const customerName = order.customerName || 'Customer';
  const itemsList = Array.isArray(order.items) ? order.items : [];

  const itemsHtml =
    itemsList.length > 0
      ? `<ul>${itemsList
          .map(
            (item) =>
              `<li><strong>${item.name || 'Perfume'}</strong> (${item.size || '-'}) × ${
                item.qty ?? item.quantity ?? 1
              } — ${currency} ${Number(item.unitPrice ?? 0)}</li>`,
          )
          .join('')}</ul>`
      : '<p>Perfume items recorded on order.</p>';

  const orderDocRef = firestore.collection('orders').doc(order.orderId);
  const orderSnap = await orderDocRef.get();
  const orderFlags = orderSnap.exists ? (orderSnap.data() ?? {}) : {};

  if (order.email && order.email.trim() && !orderFlags.customerPaidEmailSent) {
    const sentToCustomer = await sendResendEmail({
      to: order.email.trim(),
      subject: `Order Confirmed — ${orderRefCode} | RIOX Parfumerie`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px;">
          <h2>Payment Confirmed — ${orderRefCode}</h2>
          <p>Dear ${customerName},</p>
          <p>We have received your payment for order <strong>${orderRefCode}</strong>.</p>
          ${itemsHtml}
          <p>
            <strong>Subtotal:</strong> ${currency} ${Number(order.subtotal ?? 0)}<br/>
            <strong>Delivery Fee:</strong> ${currency} ${Number(order.deliveryFee ?? 0)}<br/>
            <strong>Total Paid:</strong> ${currency} ${Number(order.total ?? 0)}
          </p>
          <p>
            <strong>Delivery Location:</strong> ${order.emirateOrDistrict || ''}${
              order.addressLine ? `, ${order.addressLine}` : ''
            } (${order.region || 'UAE'})
          </p>
          <p>Thank you for shopping with <strong>RIOX Parfumerie</strong>.</p>
        </div>
      `,
    });

    if (sentToCustomer) {
      await orderDocRef.set({ customerPaidEmailSent: true }, { merge: true });
    }
  }

  const ownerEmail = process.env.OWNER_ALERT_EMAIL;
  if (ownerEmail && ownerEmail.trim() && !orderFlags.ownerPaidEmailSent) {
    const paymentRefLine = order.tabbyPaymentId
      ? `<strong>Tabby Payment ID:</strong> ${order.tabbyPaymentId}`
      : `<strong>Ziina Intent ID:</strong> ${order.ziinaPaymentIntentId || '-'}`;

    const sentToOwner = await sendResendEmail({
      to: ownerEmail.trim(),
      subject: `New Paid Order ${orderRefCode} (${currency} ${Number(order.total ?? 0)})`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px;">
          <h2>New Paid Order Received — ${orderRefCode}</h2>
          <p>
            <strong>Customer:</strong> ${customerName}<br/>
            <strong>Phone:</strong> ${order.phone || '-'}<br/>
            <strong>Email:</strong> ${order.email || '-'}<br/>
            <strong>Emirate / Area:</strong> ${order.emirateOrDistrict || '-'} — ${
              order.addressLine || '-'
            }<br/>
            <strong>Total Paid:</strong> ${currency} ${Number(order.total ?? 0)}<br/>
            ${paymentRefLine}
          </p>
          ${itemsHtml}
        </div>
      `,
    });

    if (sentToOwner) {
      await orderDocRef.set({ ownerPaidEmailSent: true }, { merge: true });
    }
  }
}

app.post('/api/send-welcome-email', async (req: Request, res: Response) => {
  try {
    const { email, name } = req.body as { email?: string; name?: string };
    const cleanEmail = (email ?? '').trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required' });
    }

    const sent = await sendWelcomeEmail({ email: cleanEmail, name });
    if (!sent) {
      return res.status(502).json({ error: 'Failed to send welcome email' });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('send-welcome-email error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/create-ziina-payment', async (req: Request, res: Response) => {
  try {
    const apiKey = process.env.ZIINA_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'ZIINA_API_KEY is missing on server' });
    }

    if (!db) {
      return res.status(500).json({ error: 'Firestore Admin is not initialized on server' });
    }

    const { orderId, success_url, cancel_url } = req.body as {
      orderId?: string;
      success_url?: string;
      cancel_url?: string;
    };

    const cleanOrderId = (orderId ?? '').trim().toUpperCase();
    if (!cleanOrderId) {
      return res.status(400).json({ error: 'orderId is required' });
    }

    const orderRef = db.collection('orders').doc(cleanOrderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
      return res.status(404).json({ error: 'Order not found in Firestore' });
    }

    const order = orderSnap.data() as {
      orderRef?: string;
      region?: string;
      currency?: string;
      total?: number;
      customerName?: string;
      phone?: string;
      emirateOrDistrict?: string;
      paymentStatus?: string;
    };

    if (order.region !== 'UAE' || order.currency !== 'AED') {
      return res.status(400).json({ error: 'Ziina is only enabled for UAE (AED) orders' });
    }

    if (order.paymentStatus === 'Paid') {
      return res.status(400).json({ error: 'Order is already paid' });
    }

    const amountAed = Number(order.total ?? 0);
    const amountFils = Math.round(amountAed * 100);
    if (!Number.isFinite(amountFils) || amountFils <= 0) {
      return res.status(400).json({ error: 'Invalid order total amount' });
    }

    const appBaseUrl = buildAppBaseUrl();
    const isTest = process.env.ZIINA_TEST_MODE === 'true';

    let ziinaRes: globalThis.Response;
    try {
      ziinaRes = await fetch(`${ZIINA_API_BASE}/payment_intent`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountFils,
          currency_code: 'AED',
          message: `RIOX Parfumerie — ${cleanOrderId}${order.customerName ? ` (${order.customerName})` : ''}`,
          success_url:
            success_url || `${appBaseUrl}/checkout?ziina=success&order=${encodeURIComponent(cleanOrderId)}`,
          cancel_url:
            cancel_url || `${appBaseUrl}/checkout?ziina=cancel&order=${encodeURIComponent(cleanOrderId)}`,
          test: isTest,
        }),
      });
    } catch (fetchErr) {
      const msg = fetchErr instanceof Error ? fetchErr.message : String(fetchErr);
      console.error('Ziina outbound fetch error:', msg);
      return res.status(502).json({
        error: `Outbound connection to Ziina failed (${msg}).`,
      });
    }

    const rawText = await ziinaRes.text().catch(() => '');
    let data: { id?: string; redirect_url?: string; status?: string; message?: string } = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = { message: rawText || `Non-JSON response from Ziina (HTTP ${ziinaRes.status})` };
    }

    if (!ziinaRes.ok || !data.id || !data.redirect_url) {
      return res.status(502).json({
        error: data.message || `Ziina payment intent creation failed (HTTP ${ziinaRes.status})`,
      });
    }

    const resolvedStatus = data.status || 'requires_payment_instrument';
    const resolvedOrderRef = order.orderRef || cleanOrderId;

    await orderRef.set(
      {
        ziinaPaymentIntentId: data.id,
        ziinaStatus: resolvedStatus,
        paymentStatus: 'PaymentLinkPending',
        updatedAt: Date.now(),
      },
      { merge: true },
    );

    await upsertTransactionRecord(db, {
      transactionId: data.id,
      orderId: cleanOrderId,
      orderRef: resolvedOrderRef,
      amount: amountAed,
      currency: 'AED',
      status: 'pending',
      ziinaStatus: resolvedStatus,
      source: 'create_intent',
      customerName: order.customerName,
      phone: order.phone,
      emirateOrDistrict: order.emirateOrDistrict,
      isTestMode: isTest,
    });

    return res.status(200).json({
      id: data.id,
      redirect_url: data.redirect_url,
      status: data.status,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('create-ziina-payment error:', err);
    return res.status(500).json({ error: `Internal server error: ${msg}` });
  }
});

app.post('/api/ziina-webhook', async (req: RawBodyRequest, res: Response) => {
  try {
    const secret = process.env.ZIINA_WEBHOOK_SECRET;
    if (!secret || secret === 'your_webhook_secret_when_hosted') {
      return res.status(500).json({ error: 'ZIINA_WEBHOOK_SECRET is not configured' });
    }

    const signature =
      (req.headers['x-ziina-signature'] as string | undefined) ||
      (req.headers['x-signature'] as string | undefined);

    if (!verifyZiinaSignature(req.rawBody, signature, secret)) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }

    if (!db) {
      return res.status(500).json({ error: 'Firestore Admin is not initialized on server' });
    }

    const payload = req.body as {
      event?: string;
      data?: {
        id?: string;
        status?: string;
        amount?: number;
        currency_code?: string;
      };
    };

    if (payload.event !== 'payment_intent.status.updated' || !payload.data?.id) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const intentId = payload.data.id;
    const webhookStatus = payload.data.status || '';
    const snap = await db
      .collection('orders')
      .where('ziinaPaymentIntentId', '==', intentId)
      .limit(1)
      .get();

    if (snap.empty) {
      await upsertTransactionRecord(db, {
        transactionId: intentId,
        amount: typeof payload.data.amount === 'number' ? payload.data.amount / 100 : 0,
        currency: payload.data.currency_code || 'AED',
        status: webhookStatus === 'completed' ? 'paid' : 'pending',
        ziinaStatus: webhookStatus,
        source: 'webhook',
      });
      return res.status(200).json({ received: true, unmatchedIntent: intentId });
    }

    const docSnap = snap.docs[0];
    const orderData = docSnap.data() as {
      orderRef?: string;
      total?: number;
      currency?: string;
      customerName?: string;
      email?: string;
      phone?: string;
      region?: string;
      emirateOrDistrict?: string;
      addressLine?: string;
      items?: OrderItemEmail[];
      subtotal?: number;
      deliveryFee?: number;
    };
    const orderAmountAed = Number(orderData.total ?? 0);
    const expectedFils = Math.round(orderAmountAed * 100);
    const resolvedOrderRef = orderData.orderRef || docSnap.id;
    const txAmountAed =
      typeof payload.data.amount === 'number' ? payload.data.amount / 100 : orderAmountAed;

    if (webhookStatus === 'completed') {
      const amountOk =
        typeof payload.data.amount === 'number' ? payload.data.amount === expectedFils : true;
      const currencyOk =
        !payload.data.currency_code ||
        payload.data.currency_code === (orderData.currency || 'AED');

      const paidTimestamp = Date.now();

      if (!amountOk || !currencyOk) {
        await docSnap.ref.set(
          {
            ziinaStatus: 'completed',
            paymentReviewRequired: true,
            updatedAt: paidTimestamp,
          },
          { merge: true },
        );

        await upsertTransactionRecord(db, {
          transactionId: intentId,
          orderId: docSnap.id,
          orderRef: resolvedOrderRef,
          amount: txAmountAed,
          currency: payload.data.currency_code || orderData.currency || 'AED',
          status: 'review_required',
          ziinaStatus: 'completed',
          source: 'webhook',
          customerName: orderData.customerName,
          phone: orderData.phone,
          emirateOrDistrict: orderData.emirateOrDistrict,
          paymentReviewRequired: true,
        });

        return res.status(200).json({ received: true, flagged: 'amount_mismatch' });
      }

      await docSnap.ref.set(
        {
          paymentStatus: 'Paid',
          ziinaStatus: 'completed',
          paidAt: paidTimestamp,
          updatedAt: paidTimestamp,
        },
        { merge: true },
      );

      await upsertTransactionRecord(db, {
        transactionId: intentId,
        orderId: docSnap.id,
        orderRef: resolvedOrderRef,
        amount: txAmountAed,
        currency: payload.data.currency_code || orderData.currency || 'AED',
        status: 'paid',
        ziinaStatus: 'completed',
        source: 'webhook',
        customerName: orderData.customerName,
        phone: orderData.phone,
        emirateOrDistrict: orderData.emirateOrDistrict,
        paymentReviewRequired: false,
        paidAt: paidTimestamp,
      });

      await deductStockForPaidOrder(db, docSnap.id);

      await sendOrderPaidEmails(db, {
        orderId: docSnap.id,
        orderRef: resolvedOrderRef,
        customerName: orderData.customerName,
        email: orderData.email,
        phone: orderData.phone,
        region: orderData.region,
        currency: orderData.currency || 'AED',
        emirateOrDistrict: orderData.emirateOrDistrict,
        addressLine: orderData.addressLine,
        items: orderData.items,
        subtotal: orderData.subtotal,
        deliveryFee: orderData.deliveryFee,
        total: orderData.total,
        ziinaPaymentIntentId: intentId,
      });
    } else if (webhookStatus === 'failed' || webhookStatus === 'canceled') {
      const now = Date.now();
      await docSnap.ref.set(
        {
          paymentStatus: 'Unpaid',
          ziinaStatus: webhookStatus,
          updatedAt: now,
        },
        { merge: true },
      );

      await upsertTransactionRecord(db, {
        transactionId: intentId,
        orderId: docSnap.id,
        orderRef: resolvedOrderRef,
        amount: txAmountAed,
        currency: payload.data.currency_code || orderData.currency || 'AED',
        status: webhookStatus === 'canceled' ? 'canceled' : 'failed',
        ziinaStatus: webhookStatus,
        source: 'webhook',
        customerName: orderData.customerName,
        phone: orderData.phone,
        emirateOrDistrict: orderData.emirateOrDistrict,
      });
    } else if (webhookStatus) {
      await upsertTransactionRecord(db, {
        transactionId: intentId,
        orderId: docSnap.id,
        orderRef: resolvedOrderRef,
        amount: txAmountAed,
        currency: payload.data.currency_code || orderData.currency || 'AED',
        status: 'pending',
        ziinaStatus: webhookStatus,
        source: 'webhook',
        customerName: orderData.customerName,
        phone: orderData.phone,
        emirateOrDistrict: orderData.emirateOrDistrict,
      });
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('ziina-webhook error:', err);
    return res.status(500).json({ error: 'Webhook processing error' });
  }
});

/* ─── Tabby (Pay in 4 Installments - UAE) ─── */
app.post('/api/create-tabby-payment', async (req: Request, res: Response) => {
  try {
    const secretKey = process.env.TABBY_SECRET_KEY;
    const merchantCode = process.env.TABBY_MERCHANT_CODE;
    if (!secretKey || !merchantCode) {
      return res.status(500).json({
        error: 'TABBY_SECRET_KEY or TABBY_MERCHANT_CODE is missing on server',
      });
    }

    if (!db) {
      return res.status(500).json({ error: 'Firestore Admin is not initialized on server' });
    }

    const { orderId, success_url, cancel_url, failure_url, customerEmail } = req.body as {
      orderId?: string;
      success_url?: string;
      cancel_url?: string;
      failure_url?: string;
      customerEmail?: string;
    };

    const cleanOrderId = (orderId ?? '').trim().toUpperCase();
    if (!cleanOrderId) {
      return res.status(400).json({ error: 'orderId is required' });
    }

    const orderSnap = await db.collection('orders').doc(cleanOrderId).get();
    if (!orderSnap.exists) {
      return res.status(404).json({ error: 'Order not found in Firestore' });
    }

    const order = orderSnap.data() as {
      orderRef?: string;
      region?: string;
      currency?: string;
      total?: number;
      subtotal?: number;
      deliveryFee?: number;
      customerName?: string;
      email?: string;
      phone?: string;
      emirateOrDistrict?: string;
      addressLine?: string;
      items?: OrderItemEmail[];
      paymentStatus?: string;
    };

    if (order.region !== 'UAE' || order.currency !== 'AED') {
      return res.status(400).json({ error: 'Tabby is only enabled for UAE (AED) orders' });
    }

    if (order.paymentStatus === 'Paid') {
      return res.status(400).json({ error: 'Order is already paid' });
    }

    const amountAed = Number(order.total ?? 0);
    if (!Number.isFinite(amountAed) || amountAed <= 0) {
      return res.status(400).json({ error: 'Invalid order total amount' });
    }

    const appBaseUrl = buildAppBaseUrl();
    const buyerEmail = (order.email || customerEmail || 'customer@rioxparfumerie.ae').trim();
    const buyerPhone = (order.phone || '+971500000000').trim();
    const buyerName = (order.customerName || 'RIOX Customer').trim();

    if (customerEmail && customerEmail.trim() && !order.email) {
      await db.collection('orders').doc(cleanOrderId).set(
        { email: customerEmail.trim() },
        { merge: true },
      );
    }

    const tabbyItems =
      Array.isArray(order.items) && order.items.length > 0
        ? order.items.map((it, idx) => ({
            title: `${it.name || 'Perfume'}${it.size ? ` (${it.size})` : ''}`,
            quantity: Number(it.qty ?? it.quantity ?? 1),
            unit_price: Number(it.unitPrice ?? amountAed).toFixed(2),
            category: 'Fragrances',
            reference_id: String(
              it.sku || it.productId || it.perfumeId || it.id || `ITEM-${idx + 1}`,
            ),
          }))
        : [
            {
              title: `RIOX Parfumerie Order ${cleanOrderId}`,
              quantity: 1,
              unit_price: amountAed.toFixed(2),
              category: 'Fragrances',
              reference_id: cleanOrderId,
            },
          ];

    const tabbyRes = await fetch(`${TABBY_API_BASE}/checkout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        payment: {
          amount: amountAed.toFixed(2),
          currency: 'AED',
          description: `RIOX Parfumerie Order ${cleanOrderId}`,
          buyer: {
            email: buyerEmail,
            phone: buyerPhone,
            name: buyerName,
          },
          shipping_address: {
            city: order.emirateOrDistrict || 'Dubai',
            address: order.addressLine || order.emirateOrDistrict || 'UAE',
            zip: '00000',
          },
          order: {
            reference_id: cleanOrderId,
            shipping_amount: Number(order.deliveryFee ?? 0).toFixed(2),
            items: tabbyItems,
          },
        },
        lang: 'en',
        merchant_code: merchantCode,
        merchant_urls: {
          success:
            success_url ||
            `${appBaseUrl}/checkout?tabby=success&order=${encodeURIComponent(cleanOrderId)}`,
          cancel:
            cancel_url ||
            `${appBaseUrl}/checkout?tabby=cancel&order=${encodeURIComponent(cleanOrderId)}`,
          failure:
            failure_url ||
            `${appBaseUrl}/checkout?tabby=failure&order=${encodeURIComponent(cleanOrderId)}`,
        },
      }),
    });

    const tabbyData = (await tabbyRes.json().catch(() => ({}))) as {
      id?: string;
      status?: string;
      payment?: { id?: string; status?: string };
      configuration?: {
        available_products?: {
          installments?: Array<{ web_url?: string }>;
        };
      };
      message?: string;
    };

    const checkoutUrl =
      tabbyData.configuration?.available_products?.installments?.[0]?.web_url;
    const resolvedTabbyRefId = (tabbyData.payment?.id || tabbyData.id || '').trim();

    if (!tabbyRes.ok || !resolvedTabbyRefId || !checkoutUrl) {
      console.error('Tabby checkout failed:', tabbyRes.status, tabbyData);
      return res.status(502).json({
        error: tabbyData.message || `Tabby checkout creation failed (HTTP ${tabbyRes.status})`,
      });
    }

    const now = Date.now();
    await db.collection('orders').doc(cleanOrderId).set(
      {
        tabbyPaymentId: resolvedTabbyRefId,
        tabbyCheckoutSessionId: tabbyData.id || '',
        tabbyStatus: tabbyData.status || 'created',
        paymentStatus: 'PaymentLinkPending',
        updatedAt: now,
      },
      { merge: true },
    );

    await db.collection('transactions').doc(resolvedTabbyRefId).set(
      {
        transactionId: resolvedTabbyRefId,
        tabbyCheckoutSessionId: tabbyData.id || '',
        orderId: cleanOrderId,
        orderRef: order.orderRef || cleanOrderId,
        amount: amountAed,
        currency: 'AED',
        provider: 'Tabby',
        paymentMethod: 'Tabby (Pay in 4 - 0% APR)',
        status: 'pending',
        customerName: buyerName,
        phone: buyerPhone,
        emirateOrDistrict: order.emirateOrDistrict || '',
        createdAt: now,
        updatedAt: now,
      },
      { merge: true },
    );

    return res.status(200).json({
      id: resolvedTabbyRefId,
      checkout_url: checkoutUrl,
      status: tabbyData.status,
    });
  } catch (err) {
    console.error('create-tabby-payment error:', err);
    return res.status(500).json({ error: 'Internal server error creating Tabby payment' });
  }
});

app.post('/api/capture-tabby-payment', async (req: Request, res: Response) => {
  try {
    const secretKey = process.env.TABBY_SECRET_KEY;
    if (!secretKey) {
      return res.status(500).json({ error: 'TABBY_SECRET_KEY is missing on server' });
    }
    if (!db) {
      return res.status(500).json({ error: 'Firestore Admin is not initialized on server' });
    }

    const { orderId, paymentId } = req.body as { orderId?: string; paymentId?: string };
    const cleanOrderId = (orderId ?? '').trim().toUpperCase();
    if (!cleanOrderId) {
      return res.status(400).json({ error: 'orderId is required' });
    }

    const orderDocRef = db.collection('orders').doc(cleanOrderId);
    const orderSnap = await orderDocRef.get();
    if (!orderSnap.exists) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const orderData = orderSnap.data() as {
      orderRef?: string;
      tabbyPaymentId?: string;
      tabbyCheckoutSessionId?: string;
      paymentStatus?: string;
      paidAt?: number;
      total?: number;
      subtotal?: number;
      deliveryFee?: number;
      currency?: string;
      region?: string;
      customerName?: string;
      email?: string;
      phone?: string;
      emirateOrDistrict?: string;
      addressLine?: string;
      items?: OrderItemEmail[];
    };

    const candidateIds = Array.from(
      new Set(
        [paymentId, orderData.tabbyPaymentId, orderData.tabbyCheckoutSessionId]
          .map((v) => (v || '').trim())
          .filter(Boolean),
      ),
    );

    if (candidateIds.length === 0) {
      return res.status(400).json({ error: 'Tabby paymentId not found on order' });
    }

    const authHeaders = {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    };

    let matchedPaymentId = '';
    let paymentStatusUpper = '';
    let lastLookupError = '';

    for (const candidateId of candidateIds) {
      const getPaymentRes = await fetch(
        `${TABBY_API_BASE}/payments/${encodeURIComponent(candidateId)}`,
        {
          method: 'GET',
          headers: authHeaders,
        },
      );

      const rawText = await getPaymentRes.text().catch(() => '');
      let parsed: { id?: string; status?: string; payment?: { id?: string; status?: string } } = {};
      try {
        parsed = rawText ? JSON.parse(rawText) : {};
      } catch {
        parsed = {};
      }

      if (getPaymentRes.ok) {
        matchedPaymentId = (parsed.payment?.id || parsed.id || candidateId).trim();
        paymentStatusUpper = String(parsed.payment?.status || parsed.status || '').toUpperCase();
        break;
      }

      lastLookupError = `Tabby GET payment failed (${getPaymentRes.status}): ${rawText}`;
      console.warn(lastLookupError, 'for id:', candidateId);
    }

    if (!matchedPaymentId) {
      if (orderData.paymentStatus === 'Paid') {
        return res.status(200).json({ ok: true, status: 'PAID', alreadyPaid: true });
      }
      console.error('All Tabby payment ID lookups failed:', lastLookupError);
      return res.status(502).json({
        error: lastLookupError || 'Tabby payment lookup failed',
      });
    }

    const amountAed = Number(orderData.total ?? 0);
    const alreadyPaidInDb = orderData.paymentStatus === 'Paid' && paymentStatusUpper === 'CLOSED';
    const captureRefId = orderData.orderRef || cleanOrderId;

    if (!alreadyPaidInDb && paymentStatusUpper !== 'CLOSED') {
      const captureRes = await fetch(
        `${TABBY_API_BASE}/payments/${encodeURIComponent(matchedPaymentId)}/captures`,
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            amount: amountAed.toFixed(2),
            tax_amount: '0.00',
            shipping_amount: Number(orderData.deliveryFee ?? 0).toFixed(2),
            reference_id: captureRefId,
            created_at: new Date().toISOString(),
          }),
        },
      );

      if (!captureRes.ok) {
        const errText = await captureRes.text().catch(() => '');
        console.error('Tabby capture failed:', captureRes.status, errText);
        return res.status(502).json({
          error: `Tabby capture failed (${captureRes.status}): ${errText}`,
        });
      }
    }

    const paidAt = orderData.paidAt || Date.now();
    await orderDocRef.set(
      {
        tabbyPaymentId: matchedPaymentId,
        paymentStatus: 'Paid',
        tabbyStatus: 'CLOSED',
        paidAt,
        updatedAt: Date.now(),
      },
      { merge: true },
    );

    await db.collection('transactions').doc(matchedPaymentId).set(
      {
        transactionId: matchedPaymentId,
        status: 'paid',
        tabbyStatus: 'CLOSED',
        paidAt,
        updatedAt: Date.now(),
      },
      { merge: true },
    );

    await deductStockForPaidOrder(db, cleanOrderId);

    await sendOrderPaidEmails(db, {
      orderId: cleanOrderId,
      orderRef: orderData.orderRef || cleanOrderId,
      customerName: orderData.customerName,
      email: orderData.email,
      phone: orderData.phone,
      region: orderData.region || 'UAE',
      currency: orderData.currency || 'AED',
      emirateOrDistrict: orderData.emirateOrDistrict,
      addressLine: orderData.addressLine,
      items: orderData.items,
      subtotal: orderData.subtotal,
      deliveryFee: orderData.deliveryFee,
      total: orderData.total,
      tabbyPaymentId: matchedPaymentId,
    });

    return res.status(200).json({ ok: true, status: 'PAID' });
  } catch (err) {
    console.error('capture-tabby-payment error:', err);
    return res.status(500).json({ error: 'Failed to capture Tabby payment' });
  }
});

app.post('/api/tabby-webhook', async (req: Request, res: Response) => {
  try {
    const secretKey = process.env.TABBY_SECRET_KEY;
    if (!secretKey) {
      return res.status(500).json({ error: 'TABBY_SECRET_KEY is missing on server' });
    }
    if (!db) {
      return res.status(500).json({ error: 'Firestore Admin is not initialized on server' });
    }

    const body = req.body as {
      id?: string;
      status?: string;
      order?: { reference_id?: string };
    };

    const paymentId = (body?.id || '').trim();
    if (!paymentId) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const verifyRes = await fetch(
      `${TABBY_API_BASE}/payments/${encodeURIComponent(paymentId)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json',
        },
      },
    );

    if (!verifyRes.ok) {
      const errText = await verifyRes.text().catch(() => '');
      console.error('Tabby webhook verify failed:', verifyRes.status, errText);
      return res.status(502).json({ error: 'Failed to verify Tabby payment' });
    }

    const paymentData = (await verifyRes.json()) as {
      id?: string;
      status?: string;
      amount?: string;
      order?: { reference_id?: string; shipping_amount?: string };
    };

    const statusUpper = String(paymentData.status || '').toUpperCase();
    const orderRefId = (
      paymentData.order?.reference_id ||
      body.order?.reference_id ||
      ''
    )
      .trim()
      .toUpperCase();

    let orderDocRef = orderRefId ? db.collection('orders').doc(orderRefId) : null;
    let orderSnap = orderDocRef ? await orderDocRef.get() : null;

    if (!orderSnap || !orderSnap.exists) {
      const byPayment = await db
        .collection('orders')
        .where('tabbyPaymentId', '==', paymentId)
        .limit(1)
        .get();
      if (!byPayment.empty) {
        orderSnap = byPayment.docs[0];
        orderDocRef = orderSnap.ref;
      }
    }

    if (!orderSnap || !orderSnap.exists || !orderDocRef) {
      return res.status(200).json({ received: true, unmatchedPaymentId: paymentId });
    }

    const orderData = orderSnap.data() as {
      orderRef?: string;
      paymentStatus?: string;
      paidAt?: number;
      total?: number;
      subtotal?: number;
      deliveryFee?: number;
      currency?: string;
      region?: string;
      customerName?: string;
      email?: string;
      phone?: string;
      emirateOrDistrict?: string;
      addressLine?: string;
      items?: OrderItemEmail[];
    };

    const resolvedOrderId = orderSnap.id;
    const captureRefId = orderData.orderRef || resolvedOrderId;

    if (statusUpper === 'AUTHORIZED') {
      const amountAed = Number(orderData.total ?? paymentData.amount ?? 0);
      const captureRes = await fetch(
        `${TABBY_API_BASE}/payments/${encodeURIComponent(paymentId)}/captures`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountAed.toFixed(2),
            tax_amount: '0.00',
            shipping_amount: Number(orderData.deliveryFee ?? 0).toFixed(2),
            reference_id: captureRefId,
            created_at: new Date().toISOString(),
          }),
        },
      );

      if (!captureRes.ok) {
        const errText = await captureRes.text().catch(() => '');
        console.error('Tabby webhook capture failed:', captureRes.status, errText);
        return res.status(502).json({ error: 'Tabby capture failed in webhook' });
      }
    }

    if (statusUpper === 'AUTHORIZED' || statusUpper === 'CLOSED') {
      const paidAt = orderData.paidAt || Date.now();
      await orderDocRef.set(
        {
          tabbyPaymentId: paymentId,
          paymentStatus: 'Paid',
          tabbyStatus: 'CLOSED',
          paidAt,
          updatedAt: Date.now(),
        },
        { merge: true },
      );

      await db.collection('transactions').doc(paymentId).set(
        {
          transactionId: paymentId,
          status: 'paid',
          tabbyStatus: 'CLOSED',
          paidAt,
          updatedAt: Date.now(),
        },
        { merge: true },
      );

      await deductStockForPaidOrder(db, resolvedOrderId);

      await sendOrderPaidEmails(db, {
        orderId: resolvedOrderId,
        orderRef: orderData.orderRef || resolvedOrderId,
        customerName: orderData.customerName,
        email: orderData.email,
        phone: orderData.phone,
        region: orderData.region || 'UAE',
        currency: orderData.currency || 'AED',
        emirateOrDistrict: orderData.emirateOrDistrict,
        addressLine: orderData.addressLine,
        items: orderData.items,
        subtotal: orderData.subtotal,
        deliveryFee: orderData.deliveryFee,
        total: orderData.total,
        tabbyPaymentId: paymentId,
      });
    }

    return res.status(200).json({ received: true, status: statusUpper });
  } catch (err) {
    console.error('tabby-webhook error:', err);
    return res.status(500).json({ error: 'Tabby webhook processing error' });
  }
});

const PORT = Number(process.env.PORT || 8787);
app.listen(PORT, () => {
  console.log(`RIOX Payment & Webhook server listening on http://localhost:${PORT}`);
});

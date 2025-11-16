import Stripe from 'stripe';
import dotenv from 'dotenv';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';

dotenv.config();
// Clean STRIPE key (remove accidental surrounding quotes) and initialize Stripe client.
const rawKey = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_KEY = rawKey.replace(/^'+|'+$/g, '').trim();
let stripe = null;
if (STRIPE_KEY) {
  try {
    stripe = new Stripe(STRIPE_KEY);
  } catch (e) {
    console.error('Stripe init error:', e);
  }
} else {
  console.warn('STRIPE_SECRET_KEY not set or empty. Stripe will run in DEV fallback mode.');
}

// In-memory store for development-mode sessions when Stripe is not configured.
// Keyed by a session id we generate (dev_session_<ts>). Values store items/amount/userId/metadata
const devSessions = {};

export const createCheckoutSession = async (req, res) => {
  try {
    const { items = [], amount, successUrl, cancelUrl, paymentMethod = 'card', upiApp = null } = req.body;

    // Build line_items for Stripe (used for card and UPI attempts)
    const line_items = (items.length ? items : [{ name: 'Order', amount: amount || 0, quantity: 1 }]).map(i => ({
      price_data: {
        currency: 'inr',
        product_data: { name: i.name || 'Order' },
        unit_amount: Math.round((i.amount || amount || 0) * 100)
      },
      quantity: i.quantity || 1
    }));

    // If UPI is selected, try to create a Stripe Checkout session with UPI when possible.
    if (paymentMethod && String(paymentMethod).toLowerCase() === 'upi') {
      const metadata = { paymentMethod: 'upi', upiApp: upiApp || 'generic' };
      if (req.user && (req.user._id || req.user.id)) {
        metadata.userId = String(req.user._id || req.user.id);
      }

      if (stripe) {
        // Map common UPI app names to Stripe-preferred keys (best-effort)
        const upiMap = {
          'google pay': 'google_pay',
          'googlepay': 'google_pay',
          'gpay': 'google_pay',
          'phonepe': 'phonepe',
          'paytm': 'paytm',
          'bhim': 'bhim',
          'whatsapp pay': 'whatsapp_pay',
          'whatsapp': 'whatsapp_pay'
        };
        const normalized = (upiApp || '').toString().toLowerCase().trim();
        const mappedApp = upiMap[normalized];

        let sessionParams = {
          line_items,
          mode: 'payment',
          success_url: successUrl || `${req.protocol}://${req.get('host')}/stripe-result?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: cancelUrl || `${req.protocol}://${req.get('host')}/cart`,
          metadata,
          locale: 'auto'
        };

        // Prefer UPI payment method type when attempting UPI. Include 'card' too so
        // Checkout can present both card and UPI options if supported by the account.
        sessionParams.payment_method_types = ['card', 'upi'];
        if (mappedApp) {
          sessionParams.payment_method_options = { upi: { preferred_app: mappedApp } };
        }

        try {
          console.log('Creating Stripe UPI session with params:', JSON.stringify(sessionParams, null, 2));
          const session = await stripe.checkout.sessions.create(sessionParams);
          console.log('✅ Stripe UPI session created:', session.id);
          res.json({ url: session.url, id: session.id });
          return;
        } catch (e) {
          console.warn('⚠️  Stripe UPI session creation failed (account may not support UPI). Attempting card-only fallback. Error:', e.message || e);
          // Fall through to create a card-only Stripe Checkout session instead
        }
      }

      // If Stripe is available but UPI failed, fall back to card-only Stripe Checkout
      if (stripe) {
        try {
          console.log('Creating fallback card-only Stripe session for UPI request...');
          const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items,
            mode: 'payment',
            success_url: successUrl || `${req.protocol}://${req.get('host')}/stripe-result?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: cancelUrl || `${req.protocol}://${req.get('host')}/cart`,
            metadata
          });
          console.log('✅ Card fallback session created:', session.id);
          res.json({ url: session.url, id: session.id });
          return;
        } catch (e) {
          console.error('❌ Even card-only session failed:', e.message || e);
        }
      }

      // Last resort: create a pseudo-session for UPI with app selection stored (only if Stripe completely unavailable)
      const devId = `upi_session_${Date.now()}_${Math.random().toString(36).substring(2,8)}`;
      devSessions[devId] = {
        items,
        amount,
        metadata: { paymentMethod: 'upi', upiApp: upiApp || 'generic', requestedPaymentMethod: 'upi' },
        createdAt: Date.now(),
        payment_status: 'paid'
      };

      console.log('✅ UPI Session created (dev mode fallback):', devId, 'with app:', upiApp);
      const successRedirect = successUrl || `${req.protocol}://${req.get('host')}/stripe-result?session_id=${devId}`;
      res.json({ url: successRedirect, id: devId, upiApp });
      return;
    }
    
    // 'card' payment method for Stripe
    const payment_method_types = ['card'];

    const metadata = {};
    if (req.user && (req.user._id || req.user.id)) {
      metadata.userId = String(req.user._id || req.user.id);
    }

    // If Stripe is configured, create a real Checkout session. Otherwise create a dev session.
    if (stripe) {
      try {
        const session = await stripe.checkout.sessions.create({
          payment_method_types,
          line_items,
          mode: 'payment',
          success_url: successUrl || `${req.protocol}://${req.get('host')}/stripe-result?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: cancelUrl || `${req.protocol}://${req.get('host')}/cart`,
          metadata
        });
        console.log('✅ Stripe card session created:', session.id);
        res.json({ url: session.url, id: session.id });
        return;
      } catch (e) {
        console.error('❌ Stripe card session creation failed:', e.message || e);
        // Fall through to dev fallback
      }
    }

    // DEV fallback: create an in-memory session and return a local redirect URL that mimics Stripe Checkout
    const devId = `dev_session_${Date.now()}_${Math.random().toString(36).substring(2,8)}`;
    devSessions[devId] = { items, amount, metadata, createdAt: Date.now() };
    const devUrl = `${req.protocol}://${req.get('host')}/stripe-result?session_id=${devId}`;
    res.json({ url: devUrl, id: devId });
  } catch (err) {
    console.error('Stripe create session error', err);
    res.status(500).json({ message: err.message || 'Failed to create stripe session' });
  }
};

export const confirmStripeSession = async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId) return res.status(400).json({ message: 'sessionId required' });

    // If running in DEV fallback and sessionId is a dev session, use stored data
    let session = null;
    let isDev = false;
    if (!stripe && devSessions[sessionId]) {
      isDev = true;
      session = { id: sessionId, metadata: devSessions[sessionId].metadata, amount_total: (devSessions[sessionId].amount || 0) * 100, payment_status: 'paid', payment_method_types: ['card'] };
    } else if (stripe) {
      session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent'] });
      if (!session) return res.status(404).json({ message: 'Session not found' });
      if (session.payment_status !== 'paid') return res.status(400).json({ message: 'Payment not completed' });
    } else {
      return res.status(500).json({ message: 'Stripe not configured and session not found' });
    }

    // Build order from cart items for the logged-in user
  const userId = req.user?._id || req.user?.id || session.metadata?.userId;
  // Ensure product.bakery is populated so we can attach bakery to order items
  const cartItems = await Cart.find({ user: userId }).populate({ path: 'product', populate: { path: 'bakery' } });
    let order = null;
    const cartHasItems = cartItems && cartItems.length > 0;
  if (cartHasItems) {
      const validItems = cartItems.filter(c => c.product);
      const orderItems = validItems.map(c => ({
        product: c.product._id,
        bakery: c.product?.bakery?._id || c.product?.bakery || null,
        quantity: c.quantity,
        customization: c.customization,
        price: c.product.price * c.quantity,
        unitPrice: c.product.price
      }));
      const totalAmount = orderItems.reduce((s, it) => s + it.price, 0);
      
      // Determine payment mode and way based on metadata
      const isUpi = session.metadata?.paymentMethod === 'upi';
      const paymentMode = isUpi ? 'UPI' : 'Card';
      const paymentWay = isUpi ? (session.metadata?.upiApp || 'UPI') : 'Debit/Credit Card';
      
      order = await Order.create({
        user: userId,
        orderItems,
        totalAmount,
        status: 'Placed',
        paymentMethod: 'online',
        paymentStatus: 'Paid',
        paymentMode,
        paymentWay,
        finalAmount: session.amount_total ? session.amount_total / 100 : totalAmount
      });
      console.log('Order created from cart during Stripe confirm:', order._id);
    } else {
      // Cart empty (maybe cleared before redirect). Create a minimal order from Stripe session data
      const amt = session.amount_total ? session.amount_total / 100 : 0;
      // If this is a dev session, we may have stored the original items in devSessions so include them in the order
      let orderItemsFromSession = [];
      if (isDev && devSessions[sessionId] && Array.isArray(devSessions[sessionId].items) && devSessions[sessionId].items.length) {
        // include name/unitPrice so UI can render product info for dev sessions
        orderItemsFromSession = devSessions[sessionId].items.map(i => ({
          product: null,
          name: i.name || (i.productName || 'Product'),
          unitPrice: Number(i.amount || 0),
          quantity: i.quantity || 1,
          customization: i.customization || '',
          price: Number(i.amount || amt) * (i.quantity || 1)
        }));
      }
      
      // Determine payment mode and way based on metadata
      const isUpi = session.metadata?.paymentMethod === 'upi';
      const paymentMode = isUpi ? 'UPI' : 'Card';
      const paymentWay = isUpi ? (session.metadata?.upiApp || 'UPI') : 'Debit/Credit Card';
      
      order = await Order.create({
        user: userId,
        orderItems: orderItemsFromSession,
        totalAmount: amt,
        status: 'Placed',
        paymentMethod: 'online',
        paymentStatus: 'Paid',
        paymentMode,
        paymentWay,
        finalAmount: amt
      });
      console.log('Order created from Stripe session (cart empty):', order._id, 'amount:', amt);
    }

    await Cart.deleteMany({ user: userId });

    // If demo requested, schedule auto-advance of this order (same behavior as orderRoutes demo)
    const enableDemo = req.body?.demo === true || String(process.env.AUTO_ADVANCE).toLowerCase() === 'true';
    if (enableDemo) {
      try {
        const orderId = order._id;
        // Confirm after 5s
        setTimeout(async () => {
          try { await Order.findByIdAndUpdate(orderId, { status: 'Confirmed' }); } catch (e) { console.error('Demo advance error (Confirmed):', e); }
        }, 5000);
        // Preparing after 15s
        setTimeout(async () => {
          try { await Order.findByIdAndUpdate(orderId, { status: 'Preparing' }); } catch (e) { console.error('Demo advance error (Preparing):', e); }
        }, 15000);
        // Out for delivery after 30s
        setTimeout(async () => {
          try { await Order.findByIdAndUpdate(orderId, { status: 'Out for Delivery' }); } catch (e) { console.error('Demo advance error (Out for Delivery):', e); }
        }, 30000);
        // Delivered after 50s — mark payment Paid for COD
        setTimeout(async () => {
          try {
            const o = await Order.findById(orderId);
            if (!o) return;
            o.status = 'Delivered';
            if (o.paymentMethod === 'cash') {
              o.paymentStatus = 'Paid';
            }
            await o.save();
          } catch (e) { console.error('Demo advance error (Delivered):', e); }
        }, 50000);
      } catch (e) {
        console.error('Failed to setup demo auto-advance for stripe-confirm order', e);
      }
    }

    res.json({ order });
  } catch (err) {
    console.error('Stripe confirm error', err);
    res.status(500).json({ message: 'Failed to confirm stripe session' });
  }
};

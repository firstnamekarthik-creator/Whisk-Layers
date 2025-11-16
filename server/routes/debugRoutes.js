import express from 'express';

const router = express.Router();

// Simple debug echo endpoint for testing UPI payloads without Stripe
router.post('/echo/upi', (req, res) => {
  try {
    const body = req.body || {};
    console.log('DEBUG /echo/upi received body:', body);
    return res.json({ received: body, timestamp: Date.now() });
  } catch (err) {
    console.error('Debug echo error', err);
    return res.status(500).json({ message: 'Debug route error' });
  }
});

export default router;

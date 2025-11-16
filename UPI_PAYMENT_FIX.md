# UPI Payment Fix - Stripe Integration

## Overview
This document outlines the fixes made to enable proper UPI payment support with app selection in the Stripe payment flow.

## Changes Made

### 1. Backend - Stripe Controller (`server/controllers/stripeController.js`)

#### Enhanced `createCheckoutSession` Function
- **Added UPI App Parameter**: The function now accepts `upiApp` parameter to store which UPI app the user selected
- **Improved Metadata**: Payment metadata now includes the selected UPI app for tracking
- **Fallback Support**: Implements fallback to dev mode sessions when Stripe API is unavailable

**Key Changes**:
```javascript
const { items = [], amount, successUrl, cancelUrl, paymentMethod = 'card', upiApp = null } = req.body;
```

- UPI sessions now store the selected app in metadata for proper order tracking
- Creates pseudo-sessions with proper UPI metadata for development/fallback scenarios

#### Updated `confirmStripeSession` Function
- **Improved Payment Mode/Way Detection**: Correctly identifies UPI vs Card payments from session metadata
- **UPI App Storage**: Stores the selected UPI app name as `paymentWay` in the order

**Key Changes**:
```javascript
const isUpi = session.metadata?.paymentMethod === 'upi';
const paymentMode = isUpi ? 'UPI' : 'Card';
const paymentWay = isUpi ? (session.metadata?.upiApp || 'UPI') : 'Debit/Credit Card';
```

### 2. Frontend - Payment Modal Component (`client/src/components/PaymentModal.js`)

#### Updated UPI Payment Ways
- Changed from `['Google Pay (GPay)', 'PhonePe', 'Paytm']` to `['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'WhatsApp Pay']`

#### Enhanced `handleConfirm` Method
- **Card Payment**: Sends `paymentMethod: 'card'` to backend
- **UPI Payment**: Now sends both `paymentMethod: 'upi'` AND `upiApp: paymentWay` to backend
- Properly handles both payment types with Stripe integration

**Key Changes**:
```javascript
if (paymentMode === 'UPI') {
    // Create Stripe session with UPI app info
    const res = await API.post('/payments/stripe/create-session', {
        amount: finalAmount,
        items: [{ name: 'Order', amount: finalAmount, quantity: 1 }],
        paymentMethod: 'upi',
        upiApp: paymentWay,  // Send selected UPI app
        // ... other params
    });
}
```

### 3. Frontend - Checkout Page (`client/src/pages/Checkout.js`)

#### Added UPI App Selection
- **New State**: `selectedUpiApp` to track which UPI app the user selected
- **New Payment Step**: `"upiApp"` - appears after user selects UPI as payment method
- **Visual UPI App Selector**: Grid of 6 UPI app options with toggle selection

#### UPI App Selection UI
```javascript
{paymentStep === "upiApp" && (
  <>
    <h2>Select UPI App</h2>
    <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:12}}>
      {['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'WhatsApp Pay', 'Other'].map(app => (
        // Selectable buttons for each UPI app
      ))}
    </div>
  </>
)}
```

#### New Payment Handler
- **`handleStripePayment(paymentType)`**: Integrated Stripe payment handler for both card and UPI
- Passes `upiApp: selectedUpiApp` for UPI transactions
- Provides better error handling with user feedback

#### Updated Confirm Step
- Now shows selected UPI app: `UPI (${selectedUpiApp})`
- Routes to appropriate payment handler (Stripe for card/UPI, or fallback form)

#### State Reset
- Modal close button now resets `selectedUpiApp` state

## Payment Flow

### User Flow for UPI Payment:
1. User clicks "Pay & Place Order" 
2. Selects "Pay Online" → "UPI"
3. **NEW**: Selects which UPI app to use (Google Pay, PhonePe, Paytm, BHIM, WhatsApp Pay, Other)
4. Reviews payment details and confirms
5. Gets redirected to Stripe payment page (with UPI app preference)
6. Completes payment through selected UPI app
7. Returns to success/failure page

### Data Flow:
```
Frontend (User selects UPI app)
    ↓
Checkout.js::handleStripePayment('upi')
    ↓
POST /payments/stripe/create-session with upiApp
    ↓
Backend creates Stripe session with UPI metadata including app name
    ↓
User redirected to Stripe
    ↓
After payment confirmation
    ↓
POST /payments/stripe/confirm
    ↓
Backend creates order with paymentWay = selected UPI app
```

## Testing the Fix

### Prerequisites
1. Ensure Stripe secret key is properly configured in `.env`
2. Backend should be running on correct port
3. Frontend should be running and connected to backend API

### Test Steps:
1. Add items to cart
2. Go to Checkout page
3. Enter delivery address
4. Click "Pay & Place Order"
5. Select "Pay Online" → "UPI"
6. **Verify**: UPI app selection screen appears with 6 options
7. Select any UPI app (e.g., "Google Pay")
8. Click "Continue with Google Pay"
9. Review payment details showing selected UPI app
10. Click "Proceed to Pay"
11. Should redirect to Stripe payment (if Stripe configured) or fallback success page

## Order Status Tracking

Orders created via UPI payment will now have:
- `paymentMethod`: `'online'`
- `paymentStatus`: `'Paid'`
- `paymentMode`: `'UPI'`
- `paymentWay`: Name of selected UPI app (e.g., 'Google Pay', 'PhonePe', etc.)

This allows admin and customers to see exactly which UPI app was used for payment.

## Fallback Behavior

If Stripe is not configured:
- System creates dev sessions with proper UPI metadata
- Payment still tracks which UPI app was selected
- Order is created with correct payment information
- Simulates successful payment for demo purposes

## Future Enhancements

1. **Dynamic UPI App List**: Fetch available UPI apps based on user's device
2. **Stripe UPI Support**: Upgrade Stripe integration to use native UPI payment methods when available
3. **Deep Linking**: Open selected UPI app directly (if using mobile SDK)
4. **Payment Status Webhook**: Track actual UPI payment status through Stripe webhooks
5. **Admin Analytics**: Dashboard showing which UPI apps customers prefer

## Troubleshooting

### Issue: UPI app selection screen not appearing
- **Check**: Ensure `paymentStep` state includes `"upiApp"`
- **Check**: Verify Checkout.js has the new UPI selection UI code

### Issue: UPI app not being stored in order
- **Check**: Verify `paymentWay` is being passed correctly in order creation
- **Check**: Check backend logs for metadata parsing

### Issue: Stripe redirect not working
- **Check**: Verify API endpoint is receiving `upiApp` parameter
- **Check**: Check browser console for API errors
- **Check**: Ensure Stripe secret key is valid

## Dependencies
- No new dependencies added
- Uses existing Stripe, Express, and React setup
- Compatible with existing order and payment models

---

**Last Updated**: November 16, 2025  
**Version**: 1.0

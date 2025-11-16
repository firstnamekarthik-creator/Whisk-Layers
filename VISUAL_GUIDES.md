# 🎨 Visual Guides - UPI Payment Implementation

## Payment Flow Diagram

### Complete User Journey

```
┌─────────────────────────────────────────────────────────────────┐
│ CHECKOUT PAGE                                                   │
│ - Add items to cart                                             │
│ - Enter delivery address                                        │
│ - Click "Pay & Place Order"                                    │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ PAYMENT MODAL - STEP 1: Choose Payment Method                  │
│                                                                 │
│  ┌──────────────────────────────┐                             │
│  │ Cash on Delivery              │  ← Can choose this          │
│  └──────────────────────────────┘                             │
│                                                                 │
│  ┌──────────────────────────────┐                             │
│  │ Pay Online ●                  │  ← Or choose this           │
│  └──────────────────────────────┘                             │
└──────────────────────────┬──────────────────────────────────────┘
                           │
              ┌────────────┴────────────┐
              │                         │
              ▼ (if COD)                ▼ (if Online)
    ┌──────────────────────┐    ┌──────────────────────────┐
    │ Order Placed         │    │ STEP 2: Choose Type      │
    │ (COD Flow ends)      │    │ ┌────────────────────┐   │
    └──────────────────────┘    │ │ Card               │   │
                                 │ └────────────────────┘   │
                                 │                          │
                                 │ ┌────────────────────┐   │
                                 │ │ UPI ●              │   │
                                 │ └────────────────────┘   │
                                 └──────────┬───────────────┘
                                            │
                          ┌─────────────────┴──────────────┐
                          │                                │
                          ▼ (Card)                         ▼ (UPI)
                  ┌──────────────────┐        ┌────────────────────────┐
                  │ Confirm Payment  │        │ STEP 2.5: Select App   │
                  │ (Show total, etc)│        │ ⭐ NEW STEP ⭐          │
                  └────────┬─────────┘        │                        │
                           │                  │ ┌──────┬──────┐       │
                           │                  │ │Google│Phone│       │
                           │                  │ │ Pay  │ Pe  │       │
                           │                  │ ├──────┼──────┤       │
                           │                  │ │Paytm │BHIM │       │
                           │                  │ ├──────┼──────┤       │
                           │                  │ │WhatsA│Other │       │
                           │                  │ │pp Pay│      │       │
                           │                  │ └──────┴──────┘       │
                           │                  │ ← Click to select     │
                           │                  └────────┬──────────────┘
                           │                           │
                           │                           ▼
                           │                  ┌────────────────────────┐
                           │                  │ STEP 3: Confirm        │
                           │                  │ Method: UPI (Google Pay)
                           │                  │ Amount: ₹500           │
                           │                  └────────┬───────────────┘
                           │                           │
                           └───────────────┬───────────┘
                                           │
                                           ▼
                            ┌────────────────────────────┐
                            │ Stripe Checkout           │
                            │ (Real payment happens)    │
                            └────────────┬───────────────┘
                                         │
                                         ▼
                            ┌────────────────────────────┐
                            │ Backend Processing        │
                            │ - Confirm payment         │
                            │ - Create order            │
                            │ - Store UPI app used      │
                            └────────────┬───────────────┘
                                         │
                                         ▼
                            ┌────────────────────────────┐
                            │ Success Page              │
                            │ Order ID: order_12345     │
                            │ Payment: UPI (Google Pay) │
                            └────────────────────────────┘
```

---

## Architecture Diagram

### Components & Communication Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                          FRONTEND (React)                           │
│                                                                     │
│  ┌────────────────────────┐         ┌──────────────────────────┐  │
│  │ Checkout.js            │         │ PaymentModal.js          │  │
│  ├────────────────────────┤         ├──────────────────────────┤  │
│  │ - selectedUpiApp       │         │ - paymentMode            │  │
│  │ - handleStripePayment()│◄────────│ - handleConfirm()        │  │
│  │ - UPI App Selector UI  │         │                          │  │
│  └────────┬───────────────┘         └──────────────────────────┘  │
│           │                                                         │
│           │ POST /stripe/create-session                            │
│           │ {                                                       │
│           │   paymentMethod: 'upi',                               │
│           │   upiApp: 'Google Pay',  ◄─── SELECTED UPI APP      │
│           │   amount: 500,                                        │
│           │   ...                                                 │
│           │ }                                                       │
└───────────┼────────────────────────────────────────────────────────┘
            │
            ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       BACKEND (Node.js)                             │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │ stripeController.js - createCheckoutSession()              │  │
│  │                                                             │  │
│  │ const upiApp = req.body.upiApp  ◄─── CAPTURE UPI APP     │  │
│  │ metadata = { paymentMethod: 'upi', upiApp: upiApp }     │  │
│  │                                                             │  │
│  │ stripe.checkout.sessions.create({                         │  │
│  │   metadata,  ◄─── STORE IN STRIPE SESSION               │  │
│  │   ...                                                       │  │
│  │ })                                                          │  │
│  └──────────────────────┬──────────────────────────────────────┘  │
│                         │                                          │
│                         ▼                                          │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │ Stripe API                                                  │  │
│  │ (Creates checkout session with UPI metadata)               │  │
│  └──────────────────────┬──────────────────────────────────────┘  │
│                         │                                          │
│                         ▼                                          │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │ stripeController.js - confirmStripeSession()              │  │
│  │                                                             │  │
│  │ const isUpi = metadata.paymentMethod === 'upi'            │  │
│  │ const paymentWay = isUpi ? metadata.upiApp : 'Card'      │  │
│  │                                                             │  │
│  │ Order.create({                                            │  │
│  │   paymentMode: 'UPI',                                    │  │
│  │   paymentWay: 'Google Pay',  ◄─── STORE IN DB          │  │
│  │   ...                                                       │  │
│  │ })                                                          │  │
│  └──────────────────────┬──────────────────────────────────────┘  │
└───────────────────────┼──────────────────────────────────────────────┘
                        │
                        ▼
            ┌───────────────────────┐
            │   MongoDB Database    │
            │                       │
            │ Order Collection      │
            │ {                     │
            │   _id: "...",         │
            │   paymentMode: "UPI", │
            │   paymentWay: "G Pay",│
            │   ...                 │
            │ }                     │
            └───────────────────────┘
```

---

## UI Component Hierarchy

### Payment Modal Structure

```
Modal Window
│
├── Step 1: Choose Payment Method
│   ├── [Cash on Delivery] button
│   └── [Pay Online] button
│
├── Step 2: Choose Type (if online)
│   ├── [Credit/Debit Card] button
│   └── [UPI] button  ──┐
│                       │
├── Step 2.5: Select UPI App  ◄──┘ NEW STEP
│   └── Grid of App Buttons
│       ├── [Google Pay]  ← Click to select
│       ├── [PhonePe]     ← Click to select
│       ├── [Paytm]       ← Click to select
│       ├── [BHIM]        ← Click to select
│       ├── [WhatsApp Pay] ← Click to select
│       └── [Other]       ← Click to select
│   └── [Continue with App] button
│
├── Step 3: Confirm Payment
│   ├── Show: Method: UPI (Google Pay)
│   ├── Show: Amount: ₹500
│   └── [Proceed to Pay] button
│
└── Step 4-7: Loading/Success/Fail
    ├── Loading spinner
    ├── Success message
    └── Failure message
```

---

## Data Flow Diagram

### How UPI App Selection Flows Through System

```
USER SELECTS UPI APP
│
│ "Google Pay"
│
▼
setSelectedUpiApp("Google Pay")  ◄─── STATE UPDATE
│
▼
handleStripePayment('upi')  ◄─── FUNCTION CALL
│
├─ payload.upiApp = "Google Pay"
│
├─ API.post('/stripe/create-session', payload)
│
▼
BACKEND RECEIVES REQUEST
│
├─ const upiApp = req.body.upiApp  ✓ "Google Pay"
│
├─ metadata = { 
│   paymentMethod: 'upi',
│   upiApp: "Google Pay"  ◄─── STORED
│ }
│
├─ stripe.checkout.sessions.create({
│   metadata,  ◄─── IN STRIPE SESSION
│   ...
│ })
│
▼
USER COMPLETES PAYMENT ON STRIPE
│
▼
BACKEND CONFIRMS PAYMENT
│
├─ session.metadata.upiApp = "Google Pay"
│
├─ Order.create({
│   paymentWay: "Google Pay",  ◄─── IN DATABASE
│   ...
│ })
│
▼
ADMIN SEES ORDER
│
└─ Order Details:
   Payment Way: "Google Pay"  ◄─── VISIBLE
```

---

## State Management Diagram

### Checkout Component State

```
┌─────────────────────────────────────┐
│ Checkout Component State            │
├─────────────────────────────────────┤
│                                     │
│ address: "123 Main St..."           │
│ items: [...]                        │
│ showPayment: false (initially)      │
│ paymentStep: "method"               │
│ paymentMethod: ""                   │
│ onlineType: ""                      │
│ selectedUpiApp: "" ◄─── NEW STATE   │
│                                     │
└─────────────────────────────────────┘
         │
         │ When user selects UPI app:
         │
         ├─ selectedUpiApp = "Google Pay"
         ├─ paymentStep = "upiApp"
         │
         ▼
         User confirms app selection
         │
         ├─ paymentStep = "confirm"
         │
         ▼
         User clicks "Proceed to Pay"
         │
         ├─ handleStripePayment('upi')
         │  └─ payload.upiApp = selectedUpiApp
         │
         ▼
         Payment processed
         │
         ├─ paymentStep = "success"
         │
         ▼
         Order created with UPI app stored
```

---

## Database Order Structure

### Before vs After

#### ❌ BEFORE (without UPI app tracking)
```javascript
{
  _id: ObjectId("507f1f77bcf86cd799439011"),
  user: ObjectId("507f1f77bcf86cd799439012"),
  orderItems: [...],
  totalAmount: 500,
  paymentMethod: "online",
  paymentStatus: "Paid",
  paymentMode: "card",  ❌ Always same
  paymentWay: "card",   ❌ No app info
  finalAmount: 500,
  status: "Placed",
  createdAt: ISODate("2025-11-16T10:00:00Z")
}
```

#### ✅ AFTER (with UPI app tracking)
```javascript
{
  _id: ObjectId("507f1f77bcf86cd799439011"),
  user: ObjectId("507f1f77bcf86cd799439012"),
  orderItems: [...],
  totalAmount: 500,
  paymentMethod: "online",
  paymentStatus: "Paid",
  paymentMode: "UPI",         ✅ Properly set
  paymentWay: "Google Pay",   ✅ App tracked!
  finalAmount: 500,
  status: "Placed",
  createdAt: ISODate("2025-11-16T10:00:00Z")
}
```

---

## API Request/Response Flow

### Create Checkout Session (Card)

```
REQUEST:
─────────────────────────────────────
POST /payments/stripe/create-session

{
  "amount": 500,
  "paymentMethod": "card",
  "items": [...]
}


RESPONSE:
─────────────────────────────────────
{
  "url": "https://checkout.stripe.com/pay/cs_test...",
  "id": "cs_test_12345..."
}
```

### Create Checkout Session (UPI) - NEW

```
REQUEST:
─────────────────────────────────────
POST /payments/stripe/create-session

{
  "amount": 500,
  "paymentMethod": "upi",
  "upiApp": "Google Pay",  ◄─── NEW PARAMETER
  "items": [...]
}


RESPONSE:
─────────────────────────────────────
{
  "url": "https://checkout.stripe.com/pay/cs_test...",
  "id": "cs_test_12345..."
}

Backend Metadata (internal):
{
  "paymentMethod": "upi",
  "upiApp": "Google Pay"  ◄─── STORED
}
```

---

## Browser Network Timeline

### Complete Payment Request Sequence

```
1. User clicks "Proceed to Pay"
   │
   └─ POST /payments/stripe/create-session
      Headers: Authorization: Bearer...
      Body: {paymentMethod: 'upi', upiApp: 'Google Pay', ...}
      │
      └─ RESPONSE ✅ 200 OK
         {url: 'https://checkout.stripe.com/...', id: 'cs_...'}
   │
   ▼ Frontend redirects to Stripe
   window.location = response.url
   │
   ▼ User completes payment on Stripe
   │
   ▼ Stripe redirects back to app
   GET /stripe-result?session_id=cs_test_12345
   │
   └─ RESPONSE ✅ 200 OK
      Order confirmation page
      │
      ▼ Frontend calls:
      POST /payments/stripe/confirm
      Headers: Authorization: Bearer...
      Body: {sessionId: 'cs_test_12345'}
      │
      └─ RESPONSE ✅ 200 OK
         {order: {_id: '...', paymentWay: 'Google Pay', ...}}
   │
   ▼ Order displayed to user
   Success! 🎉
```

---

## Decision Tree

### Which UPI App to Use?

```
                    START
                      │
                      ▼
        Do you have Stripe API key?
         /                        \
       YES                        NO
       │                          │
       ▼                          ▼
   Use Stripe API         Use Fallback Dev Mode
       │                          │
       ▼                          ▼
   Create real session    Create pseudo-session
       │                          │
       └──────────┬───────────────┘
                  │
                  ▼
         Store UPI app metadata
                  │
                  ▼
         Show confirmation to user
                  │
    ┌────────────┬────────────┐
    │            │            │
    ▼            ▼            ▼
  Accept      Cancel       Proceed
    │            │            │
    │            │            ▼
    │            │        Process Payment
    │            │            │
    │            └────┐       │
    │                 │       ▼
    └─────────────┬───┘   Success
                  │
                  ▼
            Failure/Cancel
                  │
                  ▼
            Show error message
```

---

## Testing Coverage Diagram

### Test Scenarios Covered

```
┌─────────────────────────────────┐
│   PAYMENT METHOD SELECTION      │
│                                 │
│ ├─ Cash on Delivery ✅          │
│ ├─ Card Payment ✅              │
│ └─ UPI Payment                  │
│    ├─ Google Pay ✅             │
│    ├─ PhonePe ✅                │
│    ├─ Paytm ✅                  │
│    ├─ BHIM ✅                   │
│    ├─ WhatsApp Pay ✅           │
│    └─ Other ✅                  │
│                                 │
└─────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│   DATA FLOW VERIFICATION        │
│                                 │
│ ├─ App sent to backend ✅       │
│ ├─ Metadata stored ✅           │
│ ├─ Order created correctly ✅   │
│ └─ Database shows app ✅        │
│                                 │
└─────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│   ERROR SCENARIOS               │
│                                 │
│ ├─ Stripe fails ✅              │
│ ├─ User cancels ✅              │
│ ├─ Network error ✅             │
│ ├─ Invalid data ✅              │
│ └─ Session timeout ✅           │
│                                 │
└─────────────────────────────────┘
```

---

## Summary Infographic

```
╔═══════════════════════════════════════════════════════════════╗
║         UPI PAYMENT - IMPLEMENTATION AT A GLANCE             ║
╚═══════════════════════════════════════════════════════════════╝

  🎯 PROBLEM
     └─ User couldn't select UPI app before payment

  ✅ SOLUTION
     └─ Added UPI app selection screen with 6 popular apps

  📊 RESULT
     ├─ Google Pay
     ├─ PhonePe
     ├─ Paytm
     ├─ BHIM
     ├─ WhatsApp Pay
     └─ Other

  📝 TRACK
     └─ Admin sees which app customer used

  🚀 DEPLOY
     └─ Production ready, no migration needed

  ✨ STATUS
     └─ COMPLETE ✅
```

---

**Visual Guide Complete!**

Use these diagrams to understand the flow, architecture, and data management of the UPI payment system.

For text-based explanations, refer to the other documentation files.

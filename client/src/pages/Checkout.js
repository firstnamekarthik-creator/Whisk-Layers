import React, { useEffect, useState } from "react";
import API from "../api";
import { useNavigate } from "react-router-dom";
import { getImageSrc } from "../utils/images";

export default function Checkout(){
  const [address, setAddress] = useState("");
  const [items, setItems] = useState([]);
  const [showPayment, setShowPayment] = useState(false);
  const [paymentStep, setPaymentStep] = useState("method"); // method | onlineType | upiApp | confirm | form | loading | success | fail
  const [paymentMethod, setPaymentMethod] = useState(""); // 'cash' | 'online'
  const [onlineType, setOnlineType] = useState(""); // 'card' | 'upi'
  const [selectedUpiApp, setSelectedUpiApp] = useState(""); // selected UPI app
  const [attemptingUpi, setAttemptingUpi] = useState(false);
  const [upiDeepLink, setUpiDeepLink] = useState('');
  const nav = useNavigate();

  useEffect(()=> {
    API.get("/cart").then(r => {
      let backendItems = r.data.items || [];
      let virtualCart = [];
      try {
        virtualCart = JSON.parse(localStorage.getItem('virtualCart') || '[]');
      } catch {}
      // Convert virtual cart to same shape as backend items
      const virtualItems = virtualCart.map(item => ({
        _id: item._id,
        product: item,
        quantity: item.quantity,
        price: item.price * item.quantity,
        customization: item.customization || ''
      }));
      setItems([...backendItems, ...virtualItems]);
    }).catch(console.error);
  }, []);

  // Try to pre-fill delivery address from saved user profile (improves visibility of Pay button)
  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}');
      if (u && u.address) setAddress(u.address);
    } catch (e) { /* ignore */ }
  }, []);

  const total = items.reduce((s,it)=> s + ((it.product?.price || 0) * it.quantity), 0);


  // Simulate payment process
  const handleStripePayment = async (paymentType = 'card') => {
    // For UPI, MUST have app selected
    if (paymentType === 'upi' && !selectedUpiApp) {
      alert('Please select a UPI app first!');
      setPaymentStep('upiApp');
      return;
    }

    if (!address || address.trim().length < 5) {
      alert('Please enter a valid delivery address.');
      return;
    }
    setPaymentStep("loading");
    try {
      const payload = {
        amount: total,
        items: [{ name: 'Order', amount: total, quantity: 1 }],
        successUrl: window.location.origin + '/stripe-result?session_id={CHECKOUT_SESSION_ID}',
        cancelUrl: window.location.origin + '/cart',
        paymentMethod: paymentType,
      };
      
      // For UPI, include the selected app
      if (paymentType === 'upi') {
        payload.upiApp = selectedUpiApp;
      }
      
      const res = await API.post("/payments/stripe/create-session", payload);
      const data = res.data;
      
      if (data && data.url) {
        window.location = data.url;
      } else {
        setPaymentStep("fail");
        alert('Failed to initiate payment. Please try again.');
      }
    } catch (err) {
      console.error('Stripe payment error:', err);
      setPaymentStep("fail");
      alert('Payment failed. Please try again');
    }
  };

  // Simulate payment process (fallback form)
  const handleFakePayment = async (e) => {
    if (e) e.preventDefault();
    setPaymentStep("loading");
    setTimeout(async () => {
      // Simulate random success/failure (90% success)
      if (Math.random() < 0.9) {
        setPaymentStep("success");
        setTimeout(async () => {
          // Check if any items (real or virtual) exist
          const virtualCart = JSON.parse(localStorage.getItem('virtualCart') || '[]');
          const hasReal = items.some(it => !it._id.startsWith('p'));
          const hasVirtual = items.some(it => it._id.startsWith('p'));
          if (hasVirtual && !hasReal) {
            // Only virtual: simulate order
            localStorage.removeItem('virtualCart');
            nav(`/success?orderId=virtual_${Date.now()}`);
            return;
          }
          if (!hasReal && !hasVirtual) {
            setPaymentStep("fail");
            alert("Cart is empty. Please add products to cart.");
            return;
          }
          try {
            const res = await API.post("/orders", {
              address,
              paymentMethod: 'online',
              paymentStatus: 'Paid',
              onlineType,
              paymentMode: onlineType === 'card' ? 'Card' : 'UPI',
              paymentWay: onlineType === 'card' ? 'Debit/Credit Card' : selectedUpiApp,
              finalAmount: total
            });
            localStorage.removeItem('virtualCart');
            nav(`/success?orderId=${res.data.order._id}`);
          } catch (err) {
            setPaymentStep("fail");
          }
        }, 1200);
      } else {
        setPaymentStep("fail");
      }
    }, 1800);
  };

  // Build a demo UPI deep link (merchant VPA is a demo placeholder)
  const buildUpiDeepLink = (appName, amount) => {
    const pa = 'whisklayers@upi'; // demo merchant VPA - replace with real VPA in production
    const pn = 'Whisk Layers';
    const am = (Number(amount) || 0).toFixed(2);
    const tn = `Order from ${pn}`;
    const cu = 'INR';
    const params = `pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&am=${encodeURIComponent(am)}&tn=${encodeURIComponent(tn)}&cu=${encodeURIComponent(cu)}`;
    // Many UPI apps accept the generic upi://pay scheme
    return `upi://pay?${params}`;
  };

  const attemptOpenUpiApp = (e) => {
    if (e) e.preventDefault();
    const link = buildUpiDeepLink(selectedUpiApp || 'UPI', total);
    setUpiDeepLink(link);
    setAttemptingUpi(true);

    // Try to open the UPI app. In browsers this may navigate away; on desktop it will likely do nothing.
    // Use location change as a best-effort attempt; user can click "I have paid" to continue.
    try {
      window.location.href = link;
    } catch (err) {
      // Ignore - some browsers block direct URI schemes
      console.warn('Deep link open attempt blocked', err);
    }
  };

  // Simulate cash payment (just show status, no form)
  const handleCashPayment = async () => {
    setPaymentStep("loading");
    setTimeout(async () => {
      setPaymentStep("success");
      setTimeout(async () => {
        const virtualCart = JSON.parse(localStorage.getItem('virtualCart') || '[]');
        const hasReal = items.some(it => !it._id.startsWith('p'));
        const hasVirtual = items.some(it => it._id.startsWith('p'));
        if (hasVirtual && !hasReal) {
          localStorage.removeItem('virtualCart');
          nav(`/success?orderId=virtual_${Date.now()}`);
          return;
        }
        if (!hasReal && !hasVirtual) {
          setPaymentStep("fail");
          alert("Cart is empty. Please add products to cart.");
          return;
        }
        try {
          const res = await API.post("/orders", {
            address,
            paymentMethod: 'cash',
            paymentStatus: 'Pending',
            paymentMode: 'Cash on Delivery',
            paymentWay: 'Exact Change',
            finalAmount: total
          });
          localStorage.removeItem('virtualCart');
          nav(`/success?orderId=${res.data.order._id}`);
        } catch (err) {
          setPaymentStep("fail");
        }
      }, 1200);
    }, 1200);
  };

  return (
    <main className="page container">
      <h1 style={{color:'#8b1533', marginBottom:20}}>🛒 Checkout</h1>
      <div className="card" style={{maxWidth:900}}>
        
        {/* Delivery Address Section - enhanced */}
        <div style={{marginBottom:24, padding:16, backgroundColor:'#f8feff', borderRadius:8, border:'1px solid #d9f0ff'}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
            <h3 style={{color:'#8b1533', marginBottom:12, marginTop:0}}>📍 Delivery Address *</h3>
            <button className="btn" style={{fontSize:12, padding:'6px 10px'}} onClick={() => {
              try { const u = JSON.parse(localStorage.getItem('user') || '{}'); if (u.address) setAddress(u.address); else alert('No saved address'); } catch { alert('No saved address'); }
            }}>Use saved</button>
          </div>
          <textarea 
            className="form-input" 
            placeholder="Enter your full delivery address (house no., street, area, city, postal code)" 
            value={address} 
            onChange={e=>setAddress(e.target.value)}
            style={{minHeight:110, resize:'vertical', width:'100%', padding:12, borderRadius:8, border:'1px solid #d9f0ff', background:'#fff'}}
            required
          />
          <div style={{display:'flex', justifyContent:'space-between', marginTop:8}}>
            {!address ? (
              <div style={{color:'#dc3545', fontSize:12}}>⚠️ Delivery address is required to place order</div>
            ) : (
              <div style={{color:'#28a745', fontSize:12}}>✓ Address looks good</div>
            )}
            <div style={{fontSize:12, color:'#6b6b6b'}}>{address.length}/512</div>
          </div>
        </div>

        <h3 style={{color:'#8b1533', marginTop:24}}>📦 Order Summary</h3>
        {items.map(it=>(
          <div key={it._id} style={{display:'flex',justifyContent:'space-between',padding:'8px 0',borderBottom:'1px dashed #eee'}}>
            <div>{it.product?.name} x {it.quantity}</div>
            <div>₹{it.product?.price * it.quantity}</div>
          </div>
        ))}
        <h3 style={{textAlign:'right', color:'#28a745', marginTop:16}}>Total: ₹{total}</h3>
        <div style={{textAlign:'right'}}>
          <button 
            className="btn" 
            onClick={()=>{
              // Ensure modal step state is reset when opening so UPI step appears reliably
              setPaymentMethod('');
              setOnlineType('');
              setSelectedUpiApp('');
              setPaymentStep('method');
              setShowPayment(true);
            }}
            disabled={!address}
            style={{opacity: !address ? 0.5 : 1, cursor: !address ? 'not-allowed' : 'pointer'}}
          >
            Pay & Place Order
          </button>
          {!address && (
            <div style={{marginTop:8, fontSize:13, color:'#6b6b6b'}}>
              Enter a delivery address to enable checkout. You can click "Use saved" to autofill.
            </div>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      {showPayment && (
        <>
          <div style={{
            position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
            background: 'rgba(0,0,0,0.18)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <div className="card" style={{minWidth:340, maxWidth:400, padding:32, textAlign:'center', position:'relative'}}>
            <button onClick={()=>{setShowPayment(false); setPaymentStep('method'); setPaymentMethod(''); setOnlineType(''); setSelectedUpiApp('');}} style={{position:'absolute',top:12,right:16,background:'none',border:'none',fontSize:20,cursor:'pointer',color:'#8b1533'}}>×</button>
            {/* Step 1: Choose payment method */}
            {paymentStep === "method" && (
              <>
                <h2 style={{color:'#8b1533',marginBottom:16}}>Choose Payment Method</h2>
                <button className="btn" style={{width:'100%',marginBottom:12}} onClick={()=>{setPaymentMethod('cash'); setPaymentStep('confirm');}}>Cash on Delivery</button>
                <button className="btn" style={{width:'100%',background:'#ff6f8e'}} onClick={()=>{setPaymentMethod('online'); setPaymentStep('onlineType');}}>Pay Online</button>
              </>
            )}
            {/* Step 2: If online, choose type */}
            {paymentStep === "onlineType" && (
              <>
                <h2 style={{color:'#8b1533',marginBottom:16}}>Pay Online</h2>
                <button className="btn" style={{width:'100%',marginBottom:12}} onClick={()=>{
                  setOnlineType('card');
                  setSelectedUpiApp('');
                  setPaymentStep('confirm');
                }}>Credit/Debit Card</button>
                <button className="btn" style={{width:'100%',background:'#ff6f8e'}} onClick={()=>{
                  setOnlineType('upi');
                  setSelectedUpiApp('');
                  setPaymentStep('upiApp');
                }}>UPI</button>
              </>
            )}
            {/* Step 2.5: If UPI, select which UPI app to use */}
            {(paymentStep === "upiApp" || onlineType === 'upi') && (
              <>
                <h2 style={{color:'#8b1533',marginBottom:16}}>📱 Select UPI App</h2>
                <p style={{color:'#666',marginBottom:16,fontSize:'14px'}}>Choose your preferred UPI payment app:</p>
                <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:20}}>
                  {['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'WhatsApp Pay', 'Other'].map(app => (
                    <button 
                      key={app}
                      type="button"
                      className="btn" 
                      style={{
                        width:'100%',
                        background: selectedUpiApp === app ? '#8b1533' : '#ffffff',
                        color: selectedUpiApp === app ? 'white' : '#333',
                        border: '2px solid ' + (selectedUpiApp === app ? '#8b1533' : '#ddd'),
                        padding: '14px 8px',
                        fontSize: '14px',
                        fontWeight: selectedUpiApp === app ? 'bold' : 'normal',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        boxShadow: selectedUpiApp === app ? '0 2px 8px rgba(139,21,51,0.3)' : 'none'
                      }}
                      onClick={() => {
                        console.log('Selected UPI app:', app);
                        setSelectedUpiApp(app);
                      }}
                    >
                      {selectedUpiApp === app && '✓ '}{app}
                    </button>
                  ))}
                </div>
                {selectedUpiApp && (
                  <div style={{backgroundColor:'#f0f7ff',padding:'12px',borderRadius:'8px',marginBottom:'16px',color:'#004085',fontSize:'12px'}}>
                    ✓ You selected: <strong>{selectedUpiApp}</strong>
                  </div>
                )}
                <button 
                  className="btn" 
                  style={{
                    width:'100%', 
                    opacity: selectedUpiApp ? 1 : 0.5,
                    cursor: selectedUpiApp ? 'pointer' : 'not-allowed'
                  }}
                  disabled={!selectedUpiApp}
                  onClick={() => {
                    console.log('Proceeding with UPI app:', selectedUpiApp);
                    setPaymentStep('confirm');
                  }}
                >
                  ✓ Continue with {selectedUpiApp || 'UPI'}
                </button>
                <button 
                  style={{
                    width:'100%',
                    marginTop:'8px',
                    background:'transparent',
                    border:'1px solid #ddd',
                    padding:'10px',
                    borderRadius:'8px',
                    cursor:'pointer',
                    color:'#666'
                  }}
                  onClick={() => {
                    console.log('Going back to payment type selection');
                    setPaymentStep('onlineType');
                    setSelectedUpiApp('');
                  }}
                >
                  ← Back
                </button>
              </>
            )}
            {/* Step 3: Confirm payment */}
            {paymentStep === "confirm" && (
              <>
                <h2 style={{color:'#8b1533',marginBottom:16}}>Confirm Payment</h2>
                <div style={{marginBottom:16}}>
                  <strong>Method:</strong> {paymentMethod === 'cash' ? 'Cash on Delivery' : (onlineType === 'card' ? 'Card' : `UPI (${selectedUpiApp})`)}
                </div>
                <div style={{marginBottom:16}}>
                  <strong>Amount:</strong> ₹{total}
                </div>
                {onlineType === 'upi' && !selectedUpiApp && (
                  <div style={{backgroundColor:'#fff3cd',padding:'12px',borderRadius:'8px',marginBottom:'16px',color:'#856404',fontSize:'12px',border:'1px solid #ffc107'}}>
                    ⚠️ Please select a UPI app first
                  </div>
                )}
                <button 
                  className="btn" 
                  style={{
                    width:'100%',
                    opacity: (onlineType === 'upi' && !selectedUpiApp) ? 0.5 : 1,
                    cursor: (onlineType === 'upi' && !selectedUpiApp) ? 'not-allowed' : 'pointer'
                  }}
                  disabled={onlineType === 'upi' && !selectedUpiApp}
                  onClick={()=>{
                    if(paymentMethod === 'cash') handleCashPayment();
                    else if(onlineType === 'card') handleStripePayment('card');
                    else if(onlineType === 'upi') {
                      if (selectedUpiApp) {
                        handleStripePayment('upi');
                      } else {
                        alert('Please select a UPI app');
                        setPaymentStep('upiApp');
                      }
                    }
                  }}
                >
                  Proceed to Pay
                </button>
              </>
            )}
            {/* Step 4: UPI form for direct UPI payment (not Stripe Checkout) */}
            {paymentStep === "upiForm" && (
              <div>
                {!attemptingUpi ? (
                  <form onSubmit={attemptOpenUpiApp}>
                    <h2 style={{color:'#8b1533',marginBottom:16}}>📱 {selectedUpiApp} Payment</h2>
                    <div style={{backgroundColor:'#e8f5e9', padding:'12px', borderRadius:'8px', marginBottom:'16px', color:'#2e7d32', fontSize:'13px', textAlign:'center'}}>
                      ✅ Ready to pay ₹{total} using {selectedUpiApp}
                    </div>
                    <div style={{backgroundColor:'#fff3e0', padding:'12px', borderRadius:'8px', marginBottom:'16px', color:'#e65100', fontSize:'13px'}}>
                      💡 <strong>Note:</strong> We'll try to open {selectedUpiApp} on your device. If it doesn't open, use the "I have paid" button after completing payment in your UPI app.
                    </div>
                    <input placeholder="Enter UPI ID (optional)" style={{width:'100%',padding:10,marginBottom:12,borderRadius:8,border:'1px solid #eee'}} />
                    <button className="btn" type="submit" style={{width:'100%',marginTop:8}}>Open {selectedUpiApp} to Pay ₹{total}</button>
                  </form>
                ) : (
                  <div style={{padding:12, textAlign:'center'}}>
                    <div style={{fontSize:16, fontWeight:700, marginBottom:8}}>Attempting to open {selectedUpiApp}…</div>
                    <div style={{color:'#6b6b6b', marginBottom:12}}>If your UPI app opened, complete the payment there and then click "I Have Paid".</div>
                    <div style={{display:'flex', gap:8}}>
                      <button className="btn" onClick={() => { try { window.location.href = upiDeepLink; } catch { } }} style={{flex:1}}>Open app again</button>
                      <button className="btn" onClick={() => { setAttemptingUpi(false); handleFakePayment(); }} style={{flex:1, background:'#28a745'}}>I Have Paid</button>
                    </div>
                    <div style={{marginTop:10}}><button className="btn" style={{background:'transparent', border:'1px solid #ddd'}} onClick={() => setAttemptingUpi(false)}>Cancel</button></div>
                  </div>
                )}
              </div>
            )}
            {/* Step 5: Loading */}
            {paymentStep === "loading" && (
              <div style={{padding:32}}>
                <div className="spinner" style={{margin:'24px auto',width:48,height:48,border:'5px solid #eee',borderTop:'5px solid #8b1533',borderRadius:'50%',animation:'spin 1s linear infinite'}} />
                <p style={{color:'#8b1533',marginTop:24}}>Processing payment...</p>
              </div>
            )}
            {/* Step 6: Success */}
            {paymentStep === "success" && (
              <div style={{padding:32}}>
                <img src={getImageSrc('/images/success.png')} alt="success" style={{width:64,marginBottom:16}} />
                <h3 style={{color:'#388e3c'}}>Payment Successful!</h3>
                <p style={{color:'#6b6b6b'}}>Placing your order...</p>
              </div>
            )}
            {/* Step 7: Fail */}
            {paymentStep === "fail" && (
              <div style={{padding:32}}>
                <div style={{fontSize:48,color:'#d32f2f',marginBottom:16}}>✖</div>
                <h3 style={{color:'#d32f2f'}}>Payment Failed</h3>
                <button className="btn" style={{marginTop:16}} onClick={()=>setPaymentStep("form")}>Try Again</button>
              </div>
            )}
          </div>
        </div>
        </>
      )}
    </main>
  );
}

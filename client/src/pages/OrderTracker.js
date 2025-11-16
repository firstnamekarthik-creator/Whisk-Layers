import React, { useEffect, useState } from "react";
import API from "../api";
import { useNavigate } from "react-router-dom";

export default function OrderTracker(){
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const nav = useNavigate();

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const { data } = await API.get("/orders");
        setOrders(data || []);
      } catch (err) {
        console.error("Failed to fetch orders:", err);
        if (err.response?.status === 401) {
          nav("/login");
        }
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [nav]);

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'placed': return '#ff9800';
      case 'accepted': return '#2196f3';
      case 'confirmed': return '#2196f3';
      case 'preparing': return '#9c27b0';
      case 'out for delivery': return '#ff5722';
      case 'delivered': return '#4caf50';
      case 'rejected': return '#f44336';
      default: return '#6b6b6b';
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case 'placed': return '⏳';
      case 'accepted': return '✅';
      case 'confirmed': return '✅';
      case 'preparing': return '👨‍🍳';
      case 'out for delivery': return '🚚';
      case 'delivered': return '🎉';
      case 'rejected': return '❌';
      default: return '📦';
    }
  };

  const statusTimeline = ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'];

  const getStatusIndex = (status) => {
    const index = statusTimeline.findIndex(s => s.toLowerCase() === status?.toLowerCase());
    return index >= 0 ? index : 0;
  };

  const isStatusReached = (targetStatus, currentStatus) => {
    const currentIndex = getStatusIndex(currentStatus);
    const targetIndex = statusTimeline.findIndex(s => s.toLowerCase() === targetStatus.toLowerCase());
    return targetIndex <= currentIndex;
  };

  if (loading) {
    return (
      <div className="page container">
        <div style={{textAlign: 'center', padding: '60px'}}>
          <div style={{fontSize: '18px', color: '#8b1533'}}>Loading your orders...</div>
        </div>
      </div>
    );
  }

  return (
    <main className="page container">
      <h1 style={{fontSize: '32px', color: '#8b1533', marginBottom: '32px', textAlign: 'center'}}>
        📦 Order Tracking
      </h1>
      
      {orders.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px',
          background: '#fff0f2',
          borderRadius: '16px',
          border: '1px solid #f1e6e9'
        }}>
          <div style={{fontSize: '48px', marginBottom: '16px'}}>📦</div>
          <h3 style={{color: '#8b1533', marginBottom: '12px'}}>No orders yet</h3>
          <p style={{color: '#6b6b6b', marginBottom: '24px'}}>
            Start shopping to see your orders here
          </p>
          <button 
            className="btn"
            onClick={() => nav('/bakeries')}
            style={{padding: '12px 24px'}}
          >
            Start Shopping
          </button>
        </div>
      ) : (
        <div style={{display: 'flex', flexDirection: 'column', gap: '24px'}}>
          {orders.map(order => {
            const currentStatusIndex = getStatusIndex(order.status);
            
            return (
              <div 
                key={order._id} 
                className="card"
                style={{
                  padding: '24px',
                  border: '2px solid #f1e6e9',
                  borderRadius: '16px',
                  background: 'white',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
                }}
              >
                {/* Header with Order ID and Status */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: '24px',
                  paddingBottom: '16px',
                  borderBottom: '2px solid #f1e6e9'
                }}>
                  <div>
                    <h3 style={{color: '#8b1533', marginBottom: '4px', fontSize: '18px'}}>
                      Order #{order._id?.slice(-8)}
                    </h3>
                    <p style={{color: '#6b6b6b', fontSize: '13px'}}>
                      📅 {new Date(order.createdAt).toLocaleDateString('en-IN', { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 16px',
                    borderRadius: '20px',
                    background: `${getStatusColor(order.status)}20`,
                    border: `2px solid ${getStatusColor(order.status)}`
                  }}>
                    <span style={{fontSize: '20px'}}>{getStatusIcon(order.status)}</span>
                    <span style={{
                      color: getStatusColor(order.status),
                      fontWeight: '700',
                      fontSize: '14px',
                      textTransform: 'capitalize'
                    }}>
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* Status Timeline */}
                {order.status?.toLowerCase() !== 'rejected' && (
                  <div style={{marginBottom: '24px'}}>
                    <div style={{fontSize: '13px', fontWeight: '700', color: '#6b6b6b', marginBottom: '16px'}}>
                      📍 Order Progress
                    </div>
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${statusTimeline.length}, 1fr)`,
                      gap: '8px'
                    }}>
                      {statusTimeline.map((status, index) => {
                        const isReached = isStatusReached(status, order.status);
                        const isCurrentStatus = status.toLowerCase() === order.status?.toLowerCase();
                        
                        return (
                          <div key={index} style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
                            {/* Timeline Circle */}
                            <div style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '50%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '18px',
                              fontWeight: '700',
                              background: isCurrentStatus ? getStatusColor(order.status) : isReached ? '#4caf50' : '#e0e0e0',
                              color: (isReached || isCurrentStatus) ? 'white' : '#999',
                              border: isCurrentStatus ? `3px solid ${getStatusColor(order.status)}` : 'none',
                              boxShadow: isCurrentStatus ? `0 0 12px ${getStatusColor(order.status)}40` : 'none',
                              marginBottom: '8px'
                            }}>
                              {isReached ? '✓' : index + 1}
                            </div>
                            
                            {/* Status Label */}
                            <div style={{
                              fontSize: '11px',
                              fontWeight: '700',
                              textAlign: 'center',
                              color: isCurrentStatus ? getStatusColor(order.status) : isReached ? '#4caf50' : '#999',
                              minHeight: '30px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              lineHeight: '1.2'
                            }}>
                              {status}
                            </div>
                            
                            {/* Timeline Connector */}
                            {index < statusTimeline.length - 1 && (
                              <div style={{
                                width: '2px',
                                height: '40px',
                                background: isReached ? '#4caf50' : '#e0e0e0',
                                marginTop: '-8px',
                                marginBottom: '-8px'
                              }} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Order Items */}
                <div style={{marginBottom: '24px'}}>
                  <h4 style={{color: '#8b1533', marginBottom: '12px', fontSize: '14px', fontWeight: '700'}}>
                    📦 Order Items
                  </h4>
                  
                  {/* Status Alerts */}
                  {order.status?.toLowerCase() === 'rejected' && (
                    <div style={{
                      padding: '12px 16px',
                      backgroundColor: '#ffebee',
                      border: '2px solid #ef5350',
                      borderRadius: '8px',
                      marginBottom: '16px',
                      color: '#c41c3b',
                      fontSize: '13px',
                      fontWeight: '600'
                    }}>
                      <span style={{fontSize: '18px', marginRight: '8px'}}>❌</span>
                      Order Rejected: The requested products are not available. Your payment has been refunded.
                    </div>
                  )}

                  {order.status?.toLowerCase() === 'placed' && (
                    <div style={{
                      padding: '12px 16px',
                      backgroundColor: '#e3f2fd',
                      border: '2px solid #2196f3',
                      borderRadius: '8px',
                      marginBottom: '16px',
                      color: '#1565c0',
                      fontSize: '13px',
                      fontWeight: '600'
                    }}>
                      <span style={{fontSize: '18px', marginRight: '8px'}}>⏳</span>
                      Awaiting Confirmation: Your order is being checked. Tracking will begin once confirmed.
                    </div>
                  )}

                  {/* Items Display */}
                  <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
                    {(order.orderItems && order.orderItems.length > 0) ? (
                      order.orderItems.map((item, index) => (
                        <div key={index} style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '12px 14px',
                          background: '#f8f9fa',
                          borderRadius: '8px',
                          border: '1px solid #e0e0e0'
                        }}>
                          <div style={{flex: 1}}>
                            <div style={{fontWeight: '600', color: '#333', marginBottom: '4px'}}>
                              {item.product?.name || item.name || 'Product'}
                            </div>
                            {item.product?.bakery && (
                              <div style={{fontSize: '12px', color: '#8b1533', fontWeight: '500'}}>
                                From: {item.product.bakery.name || 'Unknown Bakery'}
                              </div>
                            )}
                            {item.customization && (
                              <div style={{fontSize: '11px', color: '#666', marginTop: '4px', fontStyle: 'italic'}}>
                                🎨 {item.customization}
                              </div>
                            )}
                          </div>
                          <div style={{textAlign: 'right', marginLeft: '16px'}}>
                            <div style={{fontWeight: '600', color: '#333', marginBottom: '4px'}}>
                              Qty: <strong style={{color: '#8b1533'}}>{item.quantity}</strong>
                            </div>
                            <div style={{color: '#8b1533', fontWeight: '700', fontSize: '14px'}}>
                              ₹{item.price}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div style={{
                        padding: '16px',
                        backgroundColor: '#f5f5f5',
                        borderRadius: '8px',
                        border: '1px solid #ddd',
                        fontSize: '13px',
                        color: '#666',
                        textAlign: 'center'
                      }}>
                        <div style={{marginBottom: '8px'}}>💡 Item details will appear once the order is confirmed.</div>
                        <div style={{fontSize: '12px', fontWeight: '600', color: '#8b1533'}}>
                          Order Total: ₹{order.totalAmount || order.finalAmount}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Order Summary Footer */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '12px',
                  paddingTop: '16px',
                  paddingBottom: '16px',
                  borderTop: '1px solid #f1e6e9',
                  borderBottom: '1px solid #f1e6e9',
                  marginBottom: '16px'
                }}>
                  <div>
                    <div style={{fontSize: '11px', color: '#6b6b6b', fontWeight: '700', marginBottom: '4px'}}>TOTAL AMOUNT</div>
                    <div style={{fontSize: '18px', fontWeight: '700', color: '#8b1533'}}>
                      ₹{order.finalAmount || order.totalAmount}
                    </div>
                  </div>
                  <div>
                    <div style={{fontSize: '11px', color: '#6b6b6b', fontWeight: '700', marginBottom: '4px'}}>PAYMENT STATUS</div>
                    <div style={{fontSize: '14px', fontWeight: '600', color: order.paymentStatus === 'Paid' ? '#4caf50' : '#ff9800'}}>
                      {order.paymentStatus}
                    </div>
                  </div>
                  <div>
                    <div style={{fontSize: '11px', color: '#6b6b6b', fontWeight: '700', marginBottom: '4px'}}>PAYMENT METHOD</div>
                    <div style={{fontSize: '14px', fontWeight: '600', color: '#333'}}>
                      {order.paymentMode || order.paymentWay || 'N/A'}
                    </div>
                  </div>
                </div>

                {/* Delivery Address */}
                {(order.address || order.user?.address) && (
                  <div style={{
                    padding: '14px 16px',
                    backgroundColor: '#f0f8ff',
                    border: '2px solid #004085',
                    borderRadius: '8px',
                    marginBottom: '16px'
                  }}>
                    <div style={{fontSize: '12px', fontWeight: '700', color: '#004085', marginBottom: '8px'}}>
                      📍 DELIVERY ADDRESS
                    </div>
                    <div style={{
                      fontSize: '13px',
                      color: '#0c5460',
                      lineHeight: '1.6',
                      backgroundColor: '#ffffff',
                      padding: '10px',
                      borderRadius: '6px',
                      border: '1px solid #d9f0ff'
                    }}>
                      {order.address || order.user?.address}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div style={{
                  display: 'flex',
                  gap: '12px',
                  justifyContent: 'flex-end'
                }}>
                  {order.status?.toLowerCase() !== 'rejected' && (
                    <>
                      <button
                        onClick={() => nav(`/order/${order._id}`)}
                        className="btn"
                        style={{
                          padding: '10px 20px',
                          fontSize: '14px',
                          fontWeight: '600'
                        }}
                      >
                        {order.status?.toLowerCase() === 'placed' ? '⏳ View Details' : '📍 View Order'}
                      </button>
                      {order.status?.toLowerCase() === 'delivered' && (
                        <button
                          onClick={() => nav('/products')}
                          style={{
                            background: 'transparent',
                            border: '2px solid #8b1533',
                            color: '#8b1533',
                            padding: '10px 20px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontWeight: '600'
                          }}
                        >
                          🛒 Order Again
                        </button>
                      )}
                    </>
                  )}
                  {order.status?.toLowerCase() === 'rejected' && (
                    <button
                      onClick={() => nav('/bakeries')}
                      className="btn"
                      style={{padding: '10px 20px', fontSize: '14px', fontWeight: '600'}}
                    >
                      🛒 Continue Shopping
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}

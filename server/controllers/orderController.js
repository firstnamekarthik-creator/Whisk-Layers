import Order from "../models/Order.js";
import Cart from "../models/Cart.js";

// Create Order - UPDATED
export const createOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { address, paymentMode, paymentWay, finalAmount } = req.body;
    
    // Get all cart items for this user - populate product and its bakery reference
    const cartDocs = await Cart.find({ user: userId }).populate({ path: 'product', populate: { path: 'bakery' } });
    if (!cartDocs || cartDocs.length === 0) {
      return res.status(400).json({ message: "Cart empty" });
    }

    // Map cart items to order items with proper product references
    const orderItems = cartDocs.map(cartItem => ({
      product: cartItem.product?._id || cartItem.product || null,
      bakery: cartItem.product?.bakery?._id || cartItem.product?.bakery || null,
      name: cartItem.product?.name || null,
      unitPrice: cartItem.product?.price || cartItem.price || 0,
      quantity: cartItem.quantity || 1,
      customization: cartItem.customization || '',
      price: (cartItem.product?.price || cartItem.price || 0) * (cartItem.quantity || 1)
    }));

    const total = orderItems.reduce((s, it) => s + (it.price || 0), 0);

    const order = new Order({
      user: userId,
      orderItems,
      totalAmount: total,
      address,
      status: "Placed",
      paymentStatus: "Paid",
      paymentMode: paymentMode || 'cash',
      paymentWay: paymentWay || 'Exact Change',
      finalAmount: finalAmount || total
    });

    await order.save();
    
    // Clear carts for this user
    try { 
      await Cart.deleteMany({ user: userId }); 
    } catch(e){ 
      console.error("Failed to clear cart:", e);
    }
    
    // Return populated order
    const populatedOrder = await Order.findById(order._id).populate('orderItems.product orderItems.bakery');
    res.status(201).json({ order: populatedOrder });
  } catch (err) {
    console.error("Create order error:", err);
    res.status(500).json({ message: "Failed to create order" });
  }
// Get Orders - UPDATED to populate product.bakery nested reference and user details
export const getOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const orders = await Order.find({ user: userId })
      .sort({ createdAt: -1 })
      .populate('user', 'name email phone address')
      .populate({
        path: 'orderItems.product',
        select: 'name price image',
        populate: { path: 'bakery', select: 'name location' }
      })
      .populate({
        path: 'orderItems.bakery',
        select: 'name location'
      })
      .lean();
    
    res.json(orders);
  } catch (err) {
    console.error('getOrders error:', err);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
};

// Get Single Order - UPDATED to populate product.bakery nested reference and user details
export const getOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'name email phone address')
      .populate({
        path: 'orderItems.product',
        select: 'name price image',
        populate: { path: 'bakery', select: 'name location' }
      })
      .populate({
        path: 'orderItems.bakery',
        select: 'name location'
      })
      .lean();
    
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (order.user._id.toString() !== req.user.id) return res.status(403).json({ message: "Not authorized" });
    
    res.json(order);
  } catch (err) {
    console.error('getOrder error:', err);
    res.status(500).json({ message: "Failed to fetch order" });
  }
};
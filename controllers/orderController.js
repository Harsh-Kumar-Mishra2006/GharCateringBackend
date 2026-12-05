const { Order, OrderItem, FoodItem, User, Payment, sequelize } = require('../models');
const generateOrderNumber = require('../utils/generateOrderNumber');

const DELIVERY_FEE = 30;
const CONVENIENCE_FEE_PERCENT = Number(process.env.CONVENIENCE_FEE_PERCENT || 2);

// ─────────────────────────────────────────────
// CUSTOMER: PLACE ORDER
// body: { items: [{foodItemId, quantity}], deliveryAddress, contactPhone, customerNotes }
// ─────────────────────────────────────────────
exports.placeOrder = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const customerId = req.user.id;
    const { items, deliveryAddress, contactPhone, customerNotes } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      await t.rollback();
      return res.status(400).json({ message: 'Order must contain at least one item' });
    }
    if (!deliveryAddress || !contactPhone) {
      await t.rollback();
      return res.status(400).json({ message: 'deliveryAddress and contactPhone are required' });
    }

    // Fetch food items & validate
    const ids = items.map(i => i.foodItemId);
    const dbItems = await FoodItem.findAll({
      where: { id: ids, isAvailable: true },
      transaction: t
    });

    if (dbItems.length !== new Set(ids).size) {
      await t.rollback();
      return res.status(400).json({ message: 'One or more food items are unavailable or invalid' });
    }

    const itemMap = new Map(dbItems.map(i => [i.id, i]));

    let subtotal = 0;
    const lineItems = items.map(({ foodItemId, quantity }) => {
      if (!quantity || quantity < 1) throw new Error('Quantity must be at least 1');
      const food = itemMap.get(foodItemId);
      const lineTotal = Number(food.price) * quantity;
      subtotal += lineTotal;
      return {
        foodItemId,
        name: food.name,
        priceAtOrder: food.price,
        quantity,
        lineTotal
      };
    });

    const convenienceFee = Math.round(subtotal * (CONVENIENCE_FEE_PERCENT / 100));
    const totalAmount = subtotal + DELIVERY_FEE + convenienceFee;

    // Determine chefId (if all items share a chef, set it; otherwise null)
    const chefIds = [...new Set(dbItems.map(i => i.chefId).filter(Boolean))];
    const chefId = chefIds.length === 1 ? chefIds[0] : null;

    const customer = await User.findByPk(customerId, { transaction: t });

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      customerId,
      chefId,
      customerSnapshot: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone
      },
      deliveryAddress,
      contactPhone,
      subtotal,
      deliveryFee: DELIVERY_FEE,
      convenienceFee,
      totalAmount,
      status: 'pending_payment',
      paymentStatus: 'unpaid',
      customerNotes
    }, { transaction: t });

    await OrderItem.bulkCreate(
      lineItems.map(li => ({ ...li, orderId: order.id })),
      { transaction: t }
    );

    await t.commit();

    const full = await Order.findByPk(order.id, {
      include: [{ model: OrderItem, as: 'items' }]
    });

    res.status(201).json({
      message: 'Order placed. Please complete payment.',
      order: full
    });
  } catch (error) {
    await t.rollback();
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CUSTOMER: MY ORDERS
// ─────────────────────────────────────────────
exports.getMyOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await Order.findAndCountAll({
      where: { customerId: req.user.id },
      include: [
        { model: OrderItem, as: 'items' },
        { model: Payment, as: 'payment', attributes: ['paymentId', 'paymentStatus', 'totalAmount'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: Number(limit),
      offset
    });

    res.json({
      total: count,
      page: Number(page),
      pages: Math.ceil(count / limit),
      orders: rows
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CUSTOMER: GET SINGLE ORDER
// ─────────────────────────────────────────────
exports.getMyOrderById = async (req, res) => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, customerId: req.user.id },
      include: [
        { model: OrderItem, as: 'items' },
        { model: Payment, as: 'payment' }
      ]
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json({ order });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CUSTOMER: CANCEL ORDER (before payment/confirmation)
// ─────────────────────────────────────────────
exports.cancelOrder = async (req, res) => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, customerId: req.user.id }
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (!['pending_payment', 'payment_under_review'].includes(order.status)) {
      return res.status(400).json({
        message: `Cannot cancel an order that is ${order.status}`
      });
    }

    order.status = 'cancelled';
    await order.save();
    res.json({ message: 'Order cancelled', order });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: LIST ALL ORDERS
//   ?status=payment_under_review&page=1&limit=20
// ─────────────────────────────────────────────
exports.getAllOrdersAdmin = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const where = {};
    if (status) where.status = status;

    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await Order.findAndCountAll({
      where,
      include: [
        { model: OrderItem, as: 'items' },
        { model: Payment, as: 'payment' },
        { model: User, as: 'customer', attributes: ['id', 'name', 'email', 'phone'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: Number(limit),
      offset
    });

    res.json({
      total: count,
      page: Number(page),
      pages: Math.ceil(count / limit),
      orders: rows
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: UPDATE ORDER STATUS
// body: { status: 'preparing' | 'out_for_delivery' | 'delivered' | ... }
// ─────────────────────────────────────────────
exports.updateOrderStatusAdmin = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    order.status = status;
    await order.save();
    res.json({ message: 'Order status updated', order });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CHEF: VIEW ORDERS ASSIGNED TO ME
// ─────────────────────────────────────────────
exports.getMyChefOrders = async (req, res) => {
  try {
    const orders = await Order.findAll({
      where: { chefId: req.user.id },
      include: [{ model: OrderItem, as: 'items' }],
      order: [['createdAt', 'DESC']]
    });
    res.json({ count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CUSTOMER: MARK ORDER AS NOT DELIVERED
// PUT /api/orders/:id/not-delivered
// body: { reason }
// Only allowed when chef has marked delivered and customer says otherwise
// ─────────────────────────────────────────────
exports.markNotDelivered = async (req, res) => {
  try {
    const { reason } = req.body;

    const order = await Order.findOne({
      where: { id: req.params.id, customerId: req.user.id }
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    // Only allowed after chef marked delivered
    if (order.status !== 'delivered') {
      return res.status(400).json({
        message: 'You can only report non-delivery after the chef marks it delivered'
      });
    }

    // Guard: don't allow dispute too late (e.g. 24h window)
    const hoursSinceDelivery =
      (Date.now() - new Date(order.deliveredAt).getTime()) / 36e5;
    if (hoursSinceDelivery > 24) {
      return res.status(400).json({
        message: 'Dispute window (24h) has passed. Contact support.'
      });
    }

    order.status = 'disputed';
    order.deliveryDisputedAt = new Date();
    order.deliveryDisputeReason = (reason || '').trim() || 'Customer reports not received';
    await order.save();

    res.json({
      message: 'Dispute recorded. Admin will review.',
      data: { orderId: order.id, status: order.status }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
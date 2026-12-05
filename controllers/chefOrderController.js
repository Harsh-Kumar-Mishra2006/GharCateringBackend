const { Order, OrderItem, User, sequelize } = require('../models');
const { Op } = require('sequelize');

// ─────────────────────────────────────────────
// CHEF: LIST MY ASSIGNED ORDERS (with filters)
// GET /api/chef/orders?status=chef_assigned
// ─────────────────────────────────────────────
exports.getMyAssignedOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const where = { chefId: req.user.id };
    if (status) where.status = status;

    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await Order.findAndCountAll({
      where,
      include: [
        { model: OrderItem, as: 'items' },
        { model: User, as: 'customer', attributes: ['id', 'name', 'phone'] }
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
// CHEF: GET SINGLE ASSIGNED ORDER
// GET /api/chef/orders/:id
// ─────────────────────────────────────────────
exports.getAssignedOrderById = async (req, res) => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, chefId: req.user.id },
      include: [
        { model: OrderItem, as: 'items' },
        { model: User, as: 'customer', attributes: ['id', 'name', 'phone'] }
      ]
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json({ order });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CHEF: ACCEPT ORDER
// PUT /api/chef/orders/:id/accept
// ─────────────────────────────────────────────
exports.acceptOrder = async (req, res) => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, chefId: req.user.id }
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.status !== 'chef_assigned') {
      return res.status(400).json({
        message: `Cannot accept order in status '${order.status}'`
      });
    }

    order.status = 'chef_accepted';
    order.chefAcceptedAt = new Date();
    await order.save();

    res.json({
      message: 'Order accepted. You can start preparing when ready.',
      data: { orderId: order.id, status: order.status }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CHEF: REJECT / DECLINE ORDER
// PUT /api/chef/orders/:id/reject
// body: { reason }
// ─────────────────────────────────────────────
exports.rejectOrder = async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || reason.trim().length < 3) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }

    const order = await Order.findOne({
      where: { id: req.params.id, chefId: req.user.id }
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.status !== 'chef_assigned') {
      return res.status(400).json({
        message: `Cannot reject order in status '${order.status}'`
      });
    }

    order.status = 'awaiting_chef_assignment';
    order.chefId = null;
    order.chefAssignedAt = null;
    order.chefAssignedBy = null;
    order.chefRejectionReason = reason;
    await order.save();

    res.json({
      message: 'Order rejected. Admin will reassign.',
      data: { orderId: order.id, status: order.status }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CHEF: START PREPARING
// PUT /api/chef/orders/:id/start-preparing
// ─────────────────────────────────────────────
exports.startPreparing = async (req, res) => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, chefId: req.user.id }
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.status !== 'chef_accepted') {
      return res.status(400).json({
        message: `Cannot start preparing. Order status is '${order.status}'`
      });
    }

    order.status = 'preparing';
    await order.save();

    res.json({
      message: 'Order is now being prepared.',
      data: { orderId: order.id, status: order.status }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CHEF: MARK READY FOR DELIVERY
// PUT /api/chef/orders/:id/ready
// ─────────────────────────────────────────────
exports.markReady = async (req, res) => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, chefId: req.user.id }
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.status !== 'preparing') {
      return res.status(400).json({
        message: `Cannot mark ready. Order status is '${order.status}'`
      });
    }

    order.status = 'out_for_delivery'; // or 'ready_for_pickup' if you add a new status
    await order.save();

    res.json({
      message: 'Order is ready for delivery.',
      data: { orderId: order.id, status: order.status }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CHEF: MARK DELIVERED (chef is the deliverer)
// PUT /api/chef/orders/:id/delivered
// ─────────────────────────────────────────────
exports.markDelivered = async (req, res) => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, chefId: req.user.id }
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.status !== 'out_for_delivery') {
      return res.status(400).json({
        message: `Cannot mark delivered. Order status is '${order.status}'`
      });
    }

    order.status = 'delivered';
    order.deliveredAt = new Date();   // add this field to model if not present
    await order.save();

    res.json({
      message: 'Order marked as delivered.',
      data: { orderId: order.id, status: order.status, deliveredAt: order.deliveredAt }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
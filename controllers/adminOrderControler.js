const { Order, OrderItem, User, Payment, sequelize } = require('../models');
const { Op } = require('sequelize');

// ─────────────────────────────────────────────
// ADMIN: LIST ORDERS AWAITING CHEF ASSIGNMENT
// GET /api/admin/orders/unassigned
// Shows confirmed+paid orders with no chefId
// ─────────────────────────────────────────────
exports.getUnassignedOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await Order.findAndCountAll({
      where: {
        chefId: null,
        status: { [Op.in]: ['confirmed', 'awaiting_chef_assignment'] },
        paymentStatus: 'paid'
      },
      include: [
        { model: OrderItem, as: 'items' },
        { model: User, as: 'customer', attributes: ['id', 'name', 'email', 'phone'] }
      ],
      order: [['createdAt', 'ASC']], // oldest first — FIFO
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
// ADMIN: GET SINGLE ORDER DETAILS (for review before assigning)
// GET /api/admin/orders/:id
// ─────────────────────────────────────────────
exports.getOrderDetailsAdmin = async (req, res) => {
  try {
    const order = await Order.findByPk(req.params.id, {
      include: [
        { model: OrderItem, as: 'items' },
        { model: Payment, as: 'payment' },
        { model: User, as: 'customer', attributes: ['id', 'name', 'email', 'phone', 'address'] },
        { model: User, as: 'chef', attributes: ['id', 'name', 'email', 'specialty'] }
      ]
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json({ order });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: LIST AVAILABLE CHEFS (with current workload)
// GET /api/admin/chefs/available
// Optional query: ?available=true to filter active only
// ─────────────────────────────────────────────
exports.getAvailableChefs = async (req, res) => {
  try {
    const chefs = await User.findAll({
      where: { role: 'chef', isActive: true },
      attributes: ['id', 'name', 'email', 'phone', 'specialty', 'address'],
      order: [['name', 'ASC']]
    });

    // Attach active order count per chef
    const chefIds = chefs.map(c => c.id);
    const activeCounts = await Order.findAll({
      where: {
        chefId: { [Op.in]: chefIds },
        status: {
          [Op.in]: ['chef_assigned', 'chef_accepted', 'preparing', 'out_for_delivery']
        }
      },
      attributes: [
        'chefId',
        [sequelize.fn('COUNT', sequelize.col('id')), 'activeOrders']
      ],
      group: ['chefId'],
      raw: true
    });

    const countMap = new Map(activeCounts.map(r => [r.chefId, Number(r.activeOrders)]));

    const enriched = chefs.map(c => ({
      ...c.toJSON(),
      activeOrders: countMap.get(c.id) || 0
    }));

    res.json({ count: enriched.length, chefs: enriched });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: ASSIGN CHEF TO ORDER
// PUT /api/admin/orders/:id/assign-chef
// body: { chefId, notes }
// ─────────────────────────────────────────────
exports.assignChefToOrder = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { chefId, notes } = req.body;

    if (!chefId) {
      await t.rollback();
      return res.status(400).json({ message: 'chefId is required' });
    }

    const order = await Order.findByPk(req.params.id, { transaction: t });
    if (!order) {
      await t.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }

    // Guard: payment must be verified before chef assignment
    if (order.paymentStatus !== 'paid') {
      await t.rollback();
      return res.status(400).json({
        message: 'Payment must be verified before assigning a chef'
      });
    }

    // Guard: cannot reassign after chef accepted
    if (['chef_accepted', 'preparing', 'out_for_delivery', 'delivered'].includes(order.status)) {
      await t.rollback();
      return res.status(400).json({
        message: `Cannot reassign chef. Order is already ${order.status}`
      });
    }

    // Validate chef
    const chef = await User.findOne({
      where: { id: chefId, role: 'chef', isActive: true },
      transaction: t
    });
    if (!chef) {
      await t.rollback();
      return res.status(400).json({ message: 'Invalid or inactive chef' });
    }

    order.chefId = chef.id;
    order.chefAssignedAt = new Date();
    order.chefAssignedBy = req.user.id;
    order.chefAcceptedAt = null;
    order.chefRejectionReason = null;
    order.status = 'chef_assigned';
    if (notes) order.adminNotes = notes; // add adminNotes field if not present

    await order.save({ transaction: t });
    await t.commit();

    res.json({
      message: `Order assigned to chef ${chef.name}. Awaiting chef acceptance.`,
      data: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        chef: {
          id: chef.id,
          name: chef.name,
          email: chef.email,
          phone: chef.phone
        }
      }
    });
  } catch (error) {
    await t.rollback();
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: LIST DISPUTED ORDERS
// GET /api/admin/orders/disputed
// ─────────────────────────────────────────────
exports.getDisputedOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await Order.findAndCountAll({
      where: { status: 'disputed' },
      include: [
        { model: OrderItem, as: 'items' },
        { model: User, as: 'customer', attributes: ['id', 'name', 'email', 'phone'] },
        { model: User, as: 'chef', attributes: ['id', 'name', 'email', 'phone'] }
      ],
      order: [['deliveryDisputedAt', 'DESC']],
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
// ADMIN: RESOLVE DISPUTE
// PUT /api/admin/orders/:id/resolve-dispute
// body: { resolution: 'upheld' | 'rejected', notes }
//   upheld   = customer was right, order effectively not delivered
//   rejected = chef was right, order stays delivered
// ─────────────────────────────────────────────
exports.resolveDispute = async (req, res) => {
  try {
    const { resolution, notes } = req.body;
    if (!['upheld', 'rejected'].includes(resolution)) {
      return res.status(400).json({
        message: 'resolution must be "upheld" or "rejected"'
      });
    }

    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'disputed') {
      return res.status(400).json({ message: 'Order is not under dispute' });
    }

    if (resolution === 'upheld') {
      order.status = 'not_delivered';   // new terminal status
    } else {
      order.status = 'delivered';       // revert
    }
    order.adminNotes = notes || order.adminNotes;
    await order.save();

    res.json({
      message: `Dispute ${resolution}. Order status: ${order.status}`,
      data: { orderId: order.id, status: order.status }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
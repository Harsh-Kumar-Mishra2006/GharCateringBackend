const { Payment, Order, sequelize } = require('../models');
const cloudinary = require('../config/cloudinary');

// ─────────────────────────────────────────────
// CUSTOMER: UPLOAD PAYMENT SCREENSHOT
// POST /api/payments/upload-screenshot
// multipart: screenshot, orderId
// ─────────────────────────────────────────────
exports.uploadPaymentScreenshot = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { orderId } = req.body;

    if (!req.file) {
      await t.rollback();
      return res.status(400).json({ message: 'Payment screenshot is required' });
    }
    if (!orderId) {
      await cloudinary.uploader.destroy(req.file.filename).catch(() => {});
      await t.rollback();
      return res.status(400).json({ message: 'orderId is required' });
    }

    const order = await Order.findOne({
      where: { id: orderId, customerId: req.user.id },
      transaction: t
    });

    if (!order) {
      await cloudinary.uploader.destroy(req.file.filename).catch(() => {});
      await t.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.paymentStatus === 'paid') {
      await cloudinary.uploader.destroy(req.file.filename).catch(() => {});
      await t.rollback();
      return res.status(400).json({ message: 'Order already paid' });
    }

    let payment = await Payment.findOne({ where: { orderId: order.id }, transaction: t });

    // Delete old screenshot if re-uploading
    if (payment?.screenshotPublicId) {
      await cloudinary.uploader.destroy(payment.screenshotPublicId).catch(() => {});
    }

    const shot = {
      screenshotUrl: req.file.path || req.file.secure_url,
      screenshotPublicId: req.file.filename || req.file.public_id,
      screenshotFileName: req.file.originalname
    };

    if (payment) {
      Object.assign(payment, shot, {
        paymentStatus: 'pending',
        verifiedBy: null,
        verifiedAt: null,
        verificationNotes: null
      });
      await payment.save({ transaction: t });
    } else {
      payment = await Payment.create({
        orderId: order.id,
        customerId: req.user.id,
        amount: order.totalAmount,
        paymentStatus: 'pending',
        ...shot
      }, { transaction: t });
    }

    order.paymentStatus = 'pending';
    order.status = 'payment_under_review';
    await order.save({ transaction: t });

    await t.commit();

    res.json({
      message: 'Screenshot uploaded. Awaiting admin verification.',
      data: {
        paymentId: payment.paymentId,
        paymentStatus: payment.paymentStatus,
        orderStatus: order.status
      }
    });
  } catch (error) {
    await t.rollback();
    if (req.file?.filename) await cloudinary.uploader.destroy(req.file.filename).catch(() => {});
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// CUSTOMER: GET MY PAYMENT STATUS FOR AN ORDER
// GET /api/payments/status/:orderId
// ─────────────────────────────────────────────
exports.getPaymentStatus = async (req, res) => {
  try {
    const payment = await Payment.findOne({
      where: { orderId: req.params.orderId, customerId: req.user.id }
    });
    if (!payment) return res.status(404).json({ message: 'Payment not found' });

    const order = await Order.findByPk(payment.orderId);

    res.json({
      data: {
        paymentId: payment.paymentId,
        amount: payment.amount,
        paymentStatus: payment.paymentStatus,
        orderStatus: order?.status,
        screenshotUrl: payment.screenshotUrl,
        verificationNotes: payment.verificationNotes
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: LIST PENDING PAYMENTS
// GET /api/payments/admin/pending
// ─────────────────────────────────────────────
exports.getPendingPayments = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await Payment.findAndCountAll({
      where: { paymentStatus: 'pending' },
      include: [{ model: Order, as: 'order', attributes: ['id', 'orderNumber', 'customerSnapshot', 'status'] }],
      order: [['createdAt', 'ASC']],
      limit: Number(limit),
      offset
    });

    res.json({
      total: count,
      page: Number(page),
      pages: Math.ceil(count / limit),
      payments: rows
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: VERIFY (APPROVE / REJECT)
// PUT /api/payments/admin/verify/:paymentId
// body: { action: 'approve' | 'reject', notes }
// ─────────────────────────────────────────────
exports.verifyPayment = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { action, notes } = req.body;
    if (!['approve', 'reject'].includes(action)) {
      await t.rollback();
      return res.status(400).json({ message: 'action must be "approve" or "reject"' });
    }

    const payment = await Payment.findOne({
      where: { paymentId: req.params.paymentId },
      transaction: t
    });
    if (!payment) {
      await t.rollback();
      return res.status(404).json({ message: 'Payment not found' });
    }
    if (payment.paymentStatus !== 'pending') {
      await t.rollback();
      return res.status(400).json({ message: `Already ${payment.paymentStatus}` });
    }

    const order = await Order.findByPk(payment.orderId, { transaction: t });
    if (!order) {
      await t.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }

    payment.verifiedBy = req.user.id;
    payment.verifiedAt = new Date();
    payment.verificationNotes = notes || '';

    if (action === 'approve') {
      payment.paymentStatus = 'paid';
      order.paymentStatus = 'paid';
      order.status = 'awaiting_chef_assignment'; 
    } else {
      payment.paymentStatus = 'rejected';
      order.paymentStatus = 'rejected';
      order.status = 'payment_rejected';
    }

    await payment.save({ transaction: t });
    await order.save({ transaction: t });
    await t.commit();

    res.json({
      message: action === 'approve'
        ? 'Payment verified. Order confirmed.'
        : 'Payment rejected.',
      data: {
        paymentId: payment.paymentId,
        orderNumber: order.orderNumber,
        paymentStatus: payment.paymentStatus,
        orderStatus: order.status
      }
    });
  } catch (error) {
    await t.rollback();
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
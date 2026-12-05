const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/orderController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { authorize } = require('../middlewares/roleMiddleware');

// Customer
router.post('/', protect, authorize('customer'), ctrl.placeOrder);
router.get('/my-orders', protect, authorize('customer'), ctrl.getMyOrders);
router.get('/my-orders/:id', protect, authorize('customer'), ctrl.getMyOrderById);
router.patch('/my-orders/:id/cancel', protect, authorize('customer'), ctrl.cancelOrder);

// Chef
router.get('/chef/my-orders', protect, authorize('chef'), ctrl.getMyChefOrders);

// Admin
router.get('/admin/all', protect, authorize('admin'), ctrl.getAllOrdersAdmin);
router.patch('/admin/:id/status', protect, authorize('admin'), ctrl.updateOrderStatusAdmin);

// routes/orderRoutes.js
router.put('/:id/not-delivered', protect, restrictTo('customer'), ctrl.markNotDelivered);

module.exports = router;
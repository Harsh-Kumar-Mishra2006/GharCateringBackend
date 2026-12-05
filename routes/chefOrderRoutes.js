const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/chefOrderController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');

router.use(protect, restrictTo('chef'));

router.get('/orders', ctrl.getMyAssignedOrders);
router.get('/orders/:id', ctrl.getAssignedOrderById);
router.put('/orders/:id/accept', ctrl.acceptOrder);
router.put('/orders/:id/reject', ctrl.rejectOrder);
router.put('/orders/:id/start-preparing', ctrl.startPreparing);
router.put('/orders/:id/ready', ctrl.markReady);
// routes/chefOrderRoutes.js
router.put('/orders/:id/delivered', ctrl.markDelivered);

module.exports = router;
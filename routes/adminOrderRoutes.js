const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/adminOrderControler');
const { protect, restrictTo } = require('../middlewares/authMiddleware'); // your existing auth

router.use(protect, restrictTo('admin'));

router.get('/orders/unassigned', ctrl.getUnassignedOrders);
router.get('/orders/:id', ctrl.getOrderDetailsAdmin);
router.get('/chefs/available', ctrl.getAvailableChefs);
router.put('/orders/:id/assign-chef', ctrl.assignChefToOrder);

// routes/adminOrderRoutes.js
router.get('/orders/disputed', ctrl.getDisputedOrders);
router.put('/orders/:id/resolve-dispute', ctrl.resolveDispute);

module.exports = router;
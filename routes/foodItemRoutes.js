const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/foodItemController');
const { protect } = require('../middlewares/authMiddleware');
const { authorize } = require('../middlewares/roleMiddleware');

// ── ADMIN ONLY (Must be above /:id) ──────────
router.get('/admin/all', protect, authorize('admin'), ctrl.getAllFoodItemsAdmin);
router.post('/', protect, authorize('admin'), ctrl.createFoodItem);
router.put('/:id', protect, authorize('admin'), ctrl.updateFoodItem);
router.patch('/:id/toggle-availability', protect, authorize('admin'), ctrl.toggleAvailability);
router.delete('/:id', protect, authorize('admin'), ctrl.deleteFoodItem);

// ── PUBLIC (customers + anyone) ──────────────
router.get('/grouped', ctrl.getFoodItemsGroupedByCategory);
router.get('/', ctrl.getAvailableFoodItems);
router.get('/:id', ctrl.getFoodItemById);

module.exports = router;
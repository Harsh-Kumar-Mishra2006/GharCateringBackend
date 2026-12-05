const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/menuController');
const { protect } = require('../middlewares/authMiddleware');
const { authorize } = require('../middlewares/roleMiddleware');

// ── ADMIN ONLY (Must go BEFORE /:id) ──────────
router.get('/admin/all', protect, authorize('admin'), ctrl.getAllMenusAdmin);
router.post('/', protect, authorize('admin'), ctrl.createMenu);
router.put('/:id', protect, authorize('admin'), ctrl.updateMenu);
router.post('/:id/items', protect, authorize('admin'), ctrl.addItemsToMenu);
router.delete('/:id/items', protect, authorize('admin'), ctrl.removeItemsFromMenu);
router.delete('/:id', protect, authorize('admin'), ctrl.deleteMenu);

// ── PUBLIC (customer) ─────────────────────────
router.get('/', ctrl.getActiveMenus);
router.get('/:id', ctrl.getMenuById);

module.exports = router;
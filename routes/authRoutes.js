const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');
const { authorize } = require('../middlewares/roleMiddleware');

// ── Public (anonymous) ───────────────────────────────
router.post('/register',        authController.registerCustomer); // customer self-register
router.post('/register-admin',  authController.registerAdmin);    // admin self-register
router.post('/login',           authController.login);            // all roles

// ── Protected (any logged-in user) ───────────────────
router.get('/me',                protect, authController.getMe);
router.put('/change-password',   protect, authController.changePassword);

// ── Admin only — chef management ─────────────────────
router.post('/admin/chefs',         protect, authorize('admin'), authController.createChef);
router.get('/admin/chefs',          protect, authorize('admin'), authController.getAllChefs);
router.put('/admin/chefs/:id',      protect, authorize('admin'), authController.updateChef);
router.delete('/admin/chefs/:id',   protect, authorize('admin'), authController.deleteChef);

// ── Admin only — user management ─────────────────────
router.get('/admin/users', protect, authorize('admin'), authController.getAllUsers);

module.exports = router;
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/paymentController');
const { protect } = require('../middlewares/authMiddleware');
const { authorize } = require('../middlewares/roleMiddleware');
const upload = require('../middlewares/uploadMiddleware');

// Customer
router.post(
  '/upload-screenshot',
  protect,
  authorize('customer'),
  upload.single('screenshot'),
  ctrl.uploadPaymentScreenshot
);
router.get('/status/:orderId', protect, authorize('customer'), ctrl.getPaymentStatus);

// Admin
router.get('/admin/pending', protect, authorize('admin'), ctrl.getPendingPayments);
router.put('/admin/verify/:paymentId', protect, authorize('admin'), ctrl.verifyPayment);

module.exports = router;
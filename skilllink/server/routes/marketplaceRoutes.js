import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { uploadVerificationDocuments } from '../middleware/uploadMiddleware.js';
import {
  acceptQuote,
  confirmCashPayment,
  createCategory,
  createDispute,
  createPayment,
  createPromotion,
  createReview,
  createServiceRequest,
  downloadVerificationDocument,
  getCurrentUser,
  getMyWorkerProfile,
  getServiceRequest,
  getWorker,
  listBookings,
  listCategories,
  listDisputes,
  listMessages,
  listNotifications,
  listPayments,
  listPromotions,
  listQuotes,
  listReviews,
  listServiceRequests,
  listVerificationRequests,
  listWorkers,
  listUsers,
  markNotificationRead,
  rejectQuote,
  razorpayWebhook,
  reviewVerification,
  saveWorkerProfile,
  submitQuote,
  sendMessage,
  updateCategory,
  updateDispute,
  updatePromotion,
  updateQuote,
  updateUserStatus,
  validatePromotion,
  updateRequestStatus,
  uploadWorkerDocuments
} from '../controllers/marketplaceController.js';

const router = express.Router();

router.get('/categories', listCategories);
router.post('/categories', protect, requireRole('admin'), createCategory);
router.patch('/categories/:categoryId', protect, requireRole('admin'), updateCategory);

router.get('/workers', listWorkers);
router.get('/workers/me/profile', protect, requireRole('worker'), getMyWorkerProfile);
router.put('/workers/me/profile', protect, requireRole('worker'), saveWorkerProfile);
router.post(
  '/workers/me/documents',
  protect,
  requireRole('worker'),
  uploadVerificationDocuments.array('documents', 5),
  uploadWorkerDocuments
);
router.get('/workers/:workerId/reviews', listReviews);
router.get('/workers/:workerId', getWorker);
router.get('/admin/worker-verifications', protect, requireRole('admin'), listVerificationRequests);
router.get(
  '/admin/worker-verifications/:profileId/documents/:filename',
  protect,
  requireRole('admin'),
  downloadVerificationDocument
);
router.patch('/admin/worker-verifications/:profileId', protect, requireRole('admin'), reviewVerification);

router.post('/requests', protect, requireRole('customer'), createServiceRequest);
router.get('/requests', protect, listServiceRequests);
router.get('/requests/:requestId', protect, getServiceRequest);
router.patch('/requests/:requestId/status', protect, updateRequestStatus);
router.post('/requests/:requestId/quotes', protect, requireRole('worker'), submitQuote);
router.get('/requests/:requestId/quotes', protect, listQuotes);
router.post('/quotes/:quoteId/accept', protect, requireRole('customer'), acceptQuote);
router.post('/quotes/:quoteId/reject', protect, requireRole('customer'), rejectQuote);
router.patch('/quotes/:quoteId', protect, requireRole('worker'), updateQuote);

router.get('/bookings', protect, listBookings);
router.post('/requests/:requestId/reviews', protect, requireRole('customer'), createReview);
router.post('/requests/:requestId/disputes', protect, createDispute);
router.get('/disputes', protect, listDisputes);
router.patch('/disputes/:disputeId', protect, requireRole('admin'), updateDispute);

router.get('/requests/:requestId/messages', protect, listMessages);
router.post('/requests/:requestId/messages', protect, sendMessage);
router.post('/requests/:requestId/payments', protect, requireRole('customer'), createPayment);
router.get('/payments', protect, listPayments);
router.post('/payments/razorpay/webhook', razorpayWebhook);
router.patch('/payments/:paymentId/cash-received', protect, requireRole('worker'), confirmCashPayment);

router.get('/promotions', listPromotions);
router.post('/promotions/validate', protect, requireRole('customer'), validatePromotion);
router.post('/admin/promotions', protect, requireRole('admin'), createPromotion);
router.patch('/admin/promotions/:promotionId', protect, requireRole('admin'), updatePromotion);
router.get('/admin/users', protect, requireRole('admin'), listUsers);
router.patch('/admin/users/:userId/status', protect, requireRole('admin'), updateUserStatus);

router.get('/notifications', protect, listNotifications);
router.patch('/notifications/:notificationId/read', protect, markNotificationRead);
router.get('/me', protect, getCurrentUser);

export default router;

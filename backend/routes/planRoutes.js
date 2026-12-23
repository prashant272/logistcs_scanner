const express = require('express');
const router = express.Router();
const planController = require('../controllers/planController');
const authMiddleware = require('../middleware/authMiddleware');

// Public Meta Ads Quick Checkout Routes
router.post('/public-lookup-vendor', planController.publicLookupVendor);
router.post('/public-razorpay-order', planController.publicCreateRazorpayOrder);
router.post('/public-razorpay-verify', planController.publicVerifyRazorpayPayment);

// All plan routes
router.get('/', planController.getPlans);
router.post('/upgrade', authMiddleware, planController.upgradeUserPlan);
router.post('/razorpay-order', authMiddleware, planController.createRazorpayOrder);
router.post('/razorpay-verify', authMiddleware, planController.verifyRazorpayPayment);
router.post('/wallet-pay', authMiddleware, planController.payPlanViaWallet);
router.post('/', planController.createPlan);
router.put('/:id', planController.updatePlan);
router.delete('/:id', planController.deletePlan);

// Upgrade Tracking Routes
router.post('/activity', authMiddleware, planController.logUpgradeActivity);
router.get('/admin/upgrade-requests', authMiddleware, planController.getUpgradeRequests);

module.exports = router;
